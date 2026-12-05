import * as THREE from 'three';
import {
  Model,
  AnimName,
  RoundedBoxGeometry,
  toon,
  addOutlines,
  shadowAll,
  box,
  sphere,
  cyl,
  cone,
  capsule,
  torus,
  extrude,
  joint,
  ease,
  lerp,
} from './common';

export type DieValue = 1 | 2 | 3 | 4 | 5 | 6;

type FaceKey = 'px' | 'nx' | 'py' | 'ny' | 'pz' | 'nz';
type FacePipMap = Partial<Record<FaceKey, DieValue>>;

const RED_PIP_COLOR = 0xd9242b;

/** Normalized [-1, 1]^2 coordinates for standard dice faces 1..6 */
function getPipCoords(n: DieValue): [number, number][] {
  switch (n) {
    case 1:
      return [[0, 0]];
    case 2:
      return [
        [-1, -1],
        [1, 1],
      ];
    case 3:
      return [
        [-1, -1],
        [0, 0],
        [1, 1],
      ];
    case 4:
      return [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ];
    case 5:
      return [
        [-1, -1],
        [1, -1],
        [0, 0],
        [-1, 1],
        [1, 1],
      ];
    case 6:
      return [
        [-0.82, -1],
        [0.82, -1],
        [-0.82, 0],
        [0.82, 0],
        [-0.82, 1],
        [0.82, 1],
      ];
  }
}

/**
 * Builds a rounded box die body with genuine 3D recessed concave pips on specified faces.
 * Faces without pips keep their smooth flush ivory quad.
 */
function buildRecessedDieGroup(
  w: number,
  h: number,
  d: number,
  bevelRadius: number,
  faces: FacePipMap,
  bodyColor: number,
  darkPipColor: number,
  outlineThickness = 0.018,
): THREE.Group {
  const group = new THREE.Group();
  const bodyMat = toon(bodyColor);
  const redMat = toon(RED_PIP_COLOR);
  const darkMat = toon(darkPipColor);

  const r = Math.min(bevelRadius, w * 0.25, h * 0.25, d * 0.25);
  const baseBox = new RoundedBoxGeometry(w, h, d, 4, r);
  const posArr = baseBox.attributes.position.array as Float32Array;
  const normArr = baseBox.attributes.normal.array as Float32Array;

  // Determine which faces need custom ShapeGeometry holes
  const hasFace: Record<FaceKey, boolean> = {
    px: !!faces.px,
    nx: !!faces.nx,
    py: !!faces.py,
    ny: !!faces.ny,
    pz: !!faces.pz,
    nz: !!faces.nz,
  };

  // Filter out the flat central triangles ONLY for faces that have recessed pips
  const keptPos: number[] = [];
  const keptNorm: number[] = [];
  for (let i = 0; i < posArr.length; i += 9) {
    let flatAxis: FaceKey | null = null;
    const nx0 = normArr[i], ny0 = normArr[i + 1], nz0 = normArr[i + 2];
    const nx1 = normArr[i + 3], ny1 = normArr[i + 4], nz1 = normArr[i + 5];
    const nx2 = normArr[i + 6], ny2 = normArr[i + 7], nz2 = normArr[i + 8];

    if (nx0 > 0.999 && nx1 > 0.999 && nx2 > 0.999) flatAxis = 'px';
    else if (nx0 < -0.999 && nx1 < -0.999 && nx2 < -0.999) flatAxis = 'nx';
    else if (ny0 > 0.999 && ny1 > 0.999 && ny2 > 0.999) flatAxis = 'py';
    else if (ny0 < -0.999 && ny1 < -0.999 && ny2 < -0.999) flatAxis = 'ny';
    else if (nz0 > 0.999 && nz1 > 0.999 && nz2 > 0.999) flatAxis = 'pz';
    else if (nz0 < -0.999 && nz1 < -0.999 && nz2 < -0.999) flatAxis = 'nz';

    if (flatAxis && hasFace[flatAxis]) continue;

    for (let k = 0; k < 9; k++) {
      keptPos.push(posArr[i + k]);
      keptNorm.push(normArr[i + k]);
    }
  }

  const shellGeo = new THREE.BufferGeometry();
  shellGeo.setAttribute('position', new THREE.Float32BufferAttribute(keptPos, 3));
  shellGeo.setAttribute('normal', new THREE.Float32BufferAttribute(keptNorm, 3));
  const shellMesh = new THREE.Mesh(shellGeo, bodyMat);
  shellMesh.userData.noOutline = true;
  group.add(shellMesh);

  // Clean continuous inverted-hull outline using an intact RoundedBoxGeometry
  if (outlineThickness > 0) {
    const outGeo = new RoundedBoxGeometry(w, h, d, 3, r);
    const outMat = new THREE.MeshBasicMaterial({ color: 0x14101c, side: THREE.BackSide });
    const outMesh = new THREE.Mesh(outGeo, outMat);
    outMesh.userData.isOutline = true;
    const avg = (w + h + d) / 3;
    outMesh.scale.setScalar(1 + (outlineThickness * 2) / avg);
    outMesh.castShadow = false;
    outMesh.receiveShadow = false;
    group.add(outMesh);
  }

  const hx = w / 2, hy = h / 2, hz = d / 2;
  const fx = hx - r, fy = hy - r, fz = hz - r;

  const faceConfigs: {
    key: FaceKey;
    uf: number;
    vf: number;
    rot: [number, number, number];
    pos: [number, number, number];
  }[] = [
    { key: 'pz', uf: fx, vf: fy, rot: [0, 0, 0], pos: [0, 0, hz] },
    { key: 'nz', uf: fx, vf: fy, rot: [0, Math.PI, 0], pos: [0, 0, -hz] },
    { key: 'py', uf: fx, vf: fz, rot: [-Math.PI / 2, 0, 0], pos: [0, hy, 0] },
    { key: 'ny', uf: fx, vf: fz, rot: [Math.PI / 2, 0, 0], pos: [0, -hy, 0] },
    { key: 'px', uf: fz, vf: fy, rot: [0, Math.PI / 2, 0], pos: [hx, 0, 0] },
    { key: 'nx', uf: fz, vf: fy, rot: [0, -Math.PI / 2, 0], pos: [-hx, 0, 0] },
  ];

  // Helper to build a concave cup opening toward +Z at z=0 and going into -Z
  const makeCup = (outerR: number, innerR: number, lipD: number, totalD: number) => {
    const lipPts: THREE.Vector2[] = [
      new THREE.Vector2(outerR, 0),
      new THREE.Vector2(lerp(outerR, innerR, 0.65), -lipD * 0.45),
      new THREE.Vector2(innerR, -lipD),
    ];
    const lipGeo = new THREE.LatheGeometry(lipPts, 18);
    lipGeo.rotateX(Math.PI / 2);

    const bowlPts: THREE.Vector2[] = [];
    const steps = 6;
    for (let s = 0; s <= steps; s++) {
      const a = (Math.PI / 2) * (1 - s / steps); // pi/2 -> 0
      const rad = innerR * Math.sin(a);
      const dep = -lipD - (totalD - lipD) * Math.cos(a);
      bowlPts.push(new THREE.Vector2(rad, dep));
    }
    const bowlGeo = new THREE.LatheGeometry(bowlPts, 18);
    bowlGeo.rotateX(Math.PI / 2);
    return { lipGeo, bowlGeo };
  };

  for (const fc of faceConfigs) {
    const val = faces[fc.key];
    if (!val) continue;

    const minF = Math.min(fc.uf, fc.vf);
    const coords = getPipCoords(val);
    const isOne = val === 1;
    const isRed = val === 1 || val === 4;
    const pipMat = isRed ? redMat : darkMat;

    const pipR = minF * (isOne ? 0.36 : val === 6 ? 0.175 : val === 5 ? 0.185 : 0.2);
    const holeR = pipR * 1.14;
    const spread = minF * 0.56;
    const lipDepth = pipR * 0.16;
    const totalDepth = pipR * (isOne ? 0.52 : 0.58);

    const shape = new THREE.Shape();
    shape.moveTo(-fc.uf, -fc.vf);
    shape.lineTo(fc.uf, -fc.vf);
    shape.lineTo(fc.uf, fc.vf);
    shape.lineTo(-fc.uf, fc.vf);
    shape.closePath();

    const centers: [number, number][] = coords.map(([cu, cv]) => [cu * spread, cv * spread]);
    for (const [cx, cy] of centers) {
      const hole = new THREE.Path();
      hole.absarc(cx, cy, holeR, 0, Math.PI * 2, false);
      shape.holes.push(hole);
    }

    const faceHolder = new THREE.Group();
    faceHolder.position.set(...fc.pos);
    faceHolder.rotation.set(...fc.rot);

    const plateGeo = new THREE.ShapeGeometry(shape, 18);
    const plateMesh = new THREE.Mesh(plateGeo, bodyMat);
    plateMesh.userData.noOutline = true;
    faceHolder.add(plateMesh);

    const { lipGeo, bowlGeo } = makeCup(holeR, pipR, lipDepth, totalDepth);
    for (const [cx, cy] of centers) {
      const lipMesh = new THREE.Mesh(lipGeo, bodyMat);
      lipMesh.position.set(cx, cy, 0);
      lipMesh.userData.noOutline = true;
      faceHolder.add(lipMesh);

      const bowlMesh = new THREE.Mesh(bowlGeo, pipMat);
      bowlMesh.position.set(cx, cy, 0);
      bowlMesh.userData.noOutline = true;
      faceHolder.add(bowlMesh);
    }

    group.add(faceHolder);
  }

  return group;
}

/** Quaternion that rotates face `value` of Die3D so its outward normal points strictly +Y */
function faceToUpQuaternion(value: DieValue, yaw = 0): THREE.Quaternion {
  const base = new THREE.Quaternion();
  switch (value) {
    case 1: // +Y -> +Y
      base.identity();
      break;
    case 6: // -Y -> +Y
      base.setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI);
      break;
    case 2: // +Z -> +Y
      base.setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
      break;
    case 5: // -Z -> +Y
      base.setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);
      break;
    case 3: // +X -> +Y
      base.setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);
      break;
    case 4: // -X -> +Y
      base.setFromAxisAngle(new THREE.Vector3(0, 0, 1), -Math.PI / 2);
      break;
  }
  const yawQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
  return yawQ.multiply(base);
}

/**
 * Classic Japanese Sugoroku 3D Die with real recessed pips (1 & 4 red, 1 oversized; opposite faces sum to 7).
 * Animates an inner child group so callers can freely move `root`.
 */
export class Die3D {
  root = new THREE.Group();
  private inner = new THREE.Group();
  private size: number;
  private baseY: number;

  private _isRolling = false;
  private _spinning = false;
  private _spinTime = 0;

  private _rollElapsed = 0;
  private _rollDuration = 1.15;
  private _startQuat = new THREE.Quaternion();
  private _targetQuat = new THREE.Quaternion();
  private _startY = 0;
  private _onDone?: () => void;
  private _rollCount = 0;

  constructor(opts?: { size?: number; color?: number; pipColor?: number }) {
    this.size = opts?.size ?? 0.68;
    const color = opts?.color ?? 0xfaf2dc;
    const pipColor = opts?.pipColor ?? 0x181828;
    this.baseY = this.size / 2;

    const dieMeshGroup = buildRecessedDieGroup(
      this.size,
      this.size,
      this.size,
      this.size * 0.16,
      { py: 1, ny: 6, pz: 2, nz: 5, px: 3, nx: 4 },
      color,
      pipColor,
      0.018,
    );
    this.inner.add(dieMeshGroup);
    this.inner.position.set(0, this.baseY, 0);
    this.root.add(this.inner);
    shadowAll(this.root);
  }

  get isRolling(): boolean {
    return this._isRolling;
  }

  /** Snap immediately to a resting face pointing strictly +Y. */
  setValue(value: DieValue) {
    this._isRolling = false;
    this._spinning = false;
    this.inner.position.set(0, this.baseY, 0);
    this.inner.scale.set(1, 1, 1);
    this.inner.quaternion.copy(faceToUpQuaternion(value, 0));
  }

  /** Gentle floating spin mode while waiting to roll (cancelled when roll() starts). */
  spinIdle() {
    this._isRolling = false;
    this._spinning = true;
    this.inner.scale.set(1, 1, 1);
  }

  /**
   * ~1.15s animated throw: toss up to y~1.8, tumble multiple rotations,
   * bounce 3 times with squash & spin damping, settle with `value` strictly UP (+Y).
   */
  roll(value: DieValue, onDone?: () => void) {
    this._spinning = false;
    this._isRolling = true;
    this._rollElapsed = 0;
    this._onDone = onDone;
    this._rollCount++;

    this._startQuat.copy(this.inner.quaternion);
    this._startY = this.inner.position.y;
    // Deterministic slight yaw variation that keeps top face strictly +Y
    const yaw = ((this._rollCount * 0.67) % 1 - 0.5) * 0.35;
    this._targetQuat.copy(faceToUpQuaternion(value, yaw));
  }

  update(dt: number) {
    if (this._spinning) {
      this._spinTime += dt;
      const t = this._spinTime;
      this.inner.position.set(
        Math.sin(t * 1.4) * 0.04,
        this.baseY + 0.38 + Math.sin(t * 2.8) * 0.08,
        Math.cos(t * 1.7) * 0.03,
      );
      this.inner.rotation.set(t * 1.55 + 0.4, t * 2.35, Math.sin(t * 1.2) * 0.45);
      this.inner.scale.set(1, 1, 1);
      return;
    }

    if (!this._isRolling) return;

    this._rollElapsed += dt;
    const u = Math.min(1, this._rollElapsed / this._rollDuration);

    // Multi-bounce vertical curve (tossed to y ~ 1.82, 3 bounces onto baseY)
    let y = this.baseY;
    let squash = 0;

    if (u < 0.50) {
      // Main high toss: startY -> peak 1.82 -> baseY
      const p = u / 0.50;
      const lin = lerp(this._startY, this.baseY, p);
      const arc = 4 * p * (1 - p) * (1.82 - (this._startY + this.baseY) * 0.5);
      y = Math.max(this.baseY, lin + arc);
    } else if (u < 0.76) {
      // Bounce 1: peak baseY + 0.52
      const p = (u - 0.50) / 0.26;
      y = this.baseY + 4 * p * (1 - p) * 0.52;
      if (p < 0.22) squash = ease.bell(p / 0.22) * 0.16;
    } else if (u < 0.92) {
      // Bounce 2: peak baseY + 0.17
      const p = (u - 0.76) / 0.16;
      y = this.baseY + 4 * p * (1 - p) * 0.17;
      if (p < 0.28) squash = ease.bell(p / 0.28) * 0.09;
    } else {
      // Bounce 3: tiny final hop + settle
      const p = (u - 0.92) / 0.08;
      y = this.baseY + 4 * p * (1 - p) * 0.035;
      if (p < 0.35) squash = ease.bell(p / 0.35) * 0.04;
    }

    // Subtle horizontal drift during toss that damps to 0 at u=1
    const driftEnv = Math.sin(u * Math.PI) * (1 - u);
    this.inner.position.set(
      Math.sin(u * Math.PI * 2.5) * 0.08 * driftEnv,
      y,
      Math.cos(u * Math.PI * 2.0) * 0.06 * driftEnv,
    );

    // Squash & stretch on impact
    this.inner.scale.set(1 + squash * 0.75, 1 - squash, 1 + squash * 0.75);

    // Smooth orientation: slerp base to targetQuat while sweeping full 2*PI*k spins down to 0
    const rotEase = 1 - Math.pow(1 - u, 2.4);
    const baseQ = new THREE.Quaternion().slerpQuaternions(
      this._startQuat,
      this._targetQuat,
      Math.min(1, u / 0.72),
    );
    const rem = 1 - rotEase;
    const extraEuler = new THREE.Euler(
      Math.PI * 6 * rem, // 3 full X revolutions
      Math.PI * 4 * rem, // 2 full Y revolutions
      Math.PI * 2 * rem, // 1 full Z revolution
      'XYZ',
    );
    const spinQ = new THREE.Quaternion().setFromEuler(extraEuler);
    this.inner.quaternion.copy(baseQ).multiply(spinQ);

    if (u >= 1) {
      this._isRolling = false;
      this.inner.position.set(0, this.baseY, 0);
      this.inner.scale.set(1, 1, 1);
      this.inner.quaternion.copy(this._targetQuat);
      const cb = this._onDone;
      this._onDone = undefined;
      cb?.();
    }
  }
}

// ============================================================================
// DICEMEN — Living Dice Helper Creatures (Ranks 1..6)
// ============================================================================

function addDicemanEye(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  style: 'droopy' | 'sly' | 'sweet' | 'fierce' | 'cool' | 'hero',
  irisColor: number,
) {
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const r = style === 'sweet' || style === 'hero' ? 0.044 : 0.04;
  const sclera = sphere(r, toon(0xffffff), 14, 10);
  sclera.scale.set(0.95, 1.12, 0.45);
  sclera.userData.noOutline = true;
  g.add(sclera);

  // Dark upper lash rim
  const lash = torus(r * 0.95, 0.006, toon(0x1b1426), Math.PI * 0.95);
  lash.rotation.z = Math.PI * 0.025;
  lash.position.set(0, r * 0.06, r * 0.2);
  lash.userData.noOutline = true;
  g.add(lash);

  // Colored iris + dark pupil
  const iris = sphere(r * 0.66, toon(irisColor), 12, 10);
  iris.scale.set(0.92, 1.05, 0.38);
  iris.position.set(0, -r * 0.04, r * 0.28);
  iris.userData.noOutline = true;
  g.add(iris);

  const pupil = sphere(r * 0.38, toon(0x140e1c), 10, 8);
  pupil.scale.set(1, 1.05, 0.35);
  pupil.position.set(0, -r * 0.04, r * 0.42);
  pupil.userData.noOutline = true;
  g.add(pupil);

  // Specular highlights
  const hiMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const h1 = sphere(r * 0.22, hiMat, 8, 6);
  h1.position.set(r * 0.22, r * 0.24, r * 0.52);
  h1.userData.noOutline = true;
  g.add(h1);

  const h2 = sphere(r * 0.11, hiMat, 6, 6);
  h2.position.set(-r * 0.2, -r * 0.22, r * 0.5);
  h2.userData.noOutline = true;
  g.add(h2);

  // Expression eyelids / brows
  const side = Math.sign(x) || 1;
  if (style === 'droopy') {
    const lid = sphere(r * 1.04, toon(0xf0e4c8), 12, 8);
    lid.scale.set(1.02, 0.55, 0.52);
    lid.position.set(0, r * 0.46, r * 0.16);
    lid.rotation.z = -side * 0.24;
    lid.userData.noOutline = true;
    g.add(lid);

    const brow = box(0.055, 0.012, 0.012, toon(0x5c4028), 0.004);
    brow.position.set(0, r * 1.25, r * 0.2);
    brow.rotation.z = -side * 0.32;
    brow.userData.noOutline = true;
    g.add(brow);
  } else if (style === 'sly') {
    const brow = box(0.068, 0.015, 0.014, toon(0x1c2826), 0.004);
    brow.position.set(0, r * 1.05, r * 0.24);
    brow.rotation.z = side * 0.28;
    brow.userData.noOutline = true;
    g.add(brow);
  } else if (style === 'sweet') {
    const brow = torus(0.032, 0.0055, toon(0x7c4b32), Math.PI * 0.7);
    brow.rotation.z = Math.PI * 0.15;
    brow.position.set(0, r * 1.12, r * 0.18);
    brow.userData.noOutline = true;
    g.add(brow);
  } else if (style === 'fierce') {
    const brow = box(0.085, 0.024, 0.02, toon(0x231618), 0.005);
    brow.position.set(-side * 0.006, r * 1.08, r * 0.3);
    brow.rotation.z = side * 0.42;
    brow.userData.noOutline = true;
    g.add(brow);
  } else if (style === 'cool') {
    const brow = box(0.064, 0.014, 0.014, toon(0x165e7a), 0.004);
    brow.position.set(0, r * 1.18, r * 0.22);
    brow.rotation.z = side * 0.18;
    brow.userData.noOutline = true;
    g.add(brow);
  } else if (style === 'hero') {
    const brow = box(0.07, 0.017, 0.015, toon(0x8c5a18), 0.005);
    brow.position.set(0, r * 1.2, r * 0.24);
    brow.rotation.z = side * 0.22;
    brow.userData.noOutline = true;
    g.add(brow);
  }

  parent.add(g);
}

class DicemanModel extends Model {
  bodyRoot!: THREE.Group;
  cubePivot!: THREE.Group;
  armL!: THREE.Group;
  armR!: THREE.Group;
  legL!: THREE.Group;
  legR!: THREE.Group;
  cape?: THREE.Group;
  magic?: THREE.Object3D;
  rank: DieValue;

  constructor(n: DieValue) {
    super();
    this.rank = n;
    this.durations = {
      idle: 0,
      walk: 0,
      attack: 0.62,
      cast: 0.85,
      hurt: 0.45,
      victory: 0,
      die: 0.95,
    };
  }

  protected reset() {
    this.bodyRoot.position.set(0, 0, 0);
    this.bodyRoot.rotation.set(0, 0, 0);
    this.bodyRoot.scale.set(1, 1, 1);

    this.cubePivot.position.set(0, 0.35, 0);
    this.cubePivot.rotation.set(0, 0, 0);
    this.cubePivot.scale.set(1, 1, 1);

    this.armL.rotation.set(0, 0, 0.28);
    this.armR.rotation.set(0, 0, -0.28);
    this.legL.rotation.set(0, 0, 0);
    this.legR.rotation.set(0, 0, 0);
    if (this.cape) this.cape.rotation.set(0.14, 0, 0);
  }

  protected pose(name: AnimName, p: number, at: number, t: number) {
    this.reset();

    if (this.magic) {
      this.magic.rotation.y = t * 2.6;
    }

    if (name === 'idle') {
      const b = Math.sin(t * 3.2);
      this.cubePivot.position.y = 0.35 + b * 0.014;
      this.cubePivot.scale.set(1 - b * 0.018, 1 + b * 0.022, 1 - b * 0.018);
      this.cubePivot.rotation.z = Math.sin(t * 1.6) * 0.03;
      this.armL.rotation.x = Math.sin(t * 2.4) * 0.08;
      this.armR.rotation.x = -Math.sin(t * 2.4) * 0.08;
      if (this.cape) this.cape.rotation.x = 0.16 + Math.sin(t * 2.8 - 0.6) * 0.07;
      return;
    }

    if (name === 'walk') {
      const s = at * 10.5;
      const hop = Math.abs(Math.sin(s));
      const sw = Math.sin(s);
      this.bodyRoot.position.y = hop * 0.075;
      this.cubePivot.rotation.z = sw * 0.11;
      this.cubePivot.rotation.x = 0.07 + hop * 0.05;
      this.cubePivot.scale.set(1 + (1 - hop) * 0.03, 1 - (1 - hop) * 0.03, 1);
      this.legL.rotation.x = sw * 0.65;
      this.legR.rotation.x = -sw * 0.65;
      this.armL.rotation.x = -sw * 0.55;
      this.armR.rotation.x = sw * 0.55;
      if (this.cape) this.cape.rotation.x = 0.32 + hop * 0.16;
      return;
    }

    if (name === 'attack') {
      // Jumping slam / strike!
      if (p < 0.24) {
        const k = p / 0.24;
        this.cubePivot.position.y = 0.35 - k * 0.05;
        this.cubePivot.scale.set(1 + k * 0.1, 1 - k * 0.14, 1 + k * 0.1);
        this.cubePivot.rotation.x = -k * 0.2;
        this.armR.rotation.x = -k * 2.1;
        this.armL.rotation.x = this.rank === 2 || this.rank === 4 ? -k * 1.9 : -k * 0.6;
      } else if (p < 0.68) {
        const k = (p - 0.24) / 0.44;
        const jump = ease.bell(k);
        this.bodyRoot.position.y = jump * 0.38;
        this.bodyRoot.position.z = Math.sin(k * Math.PI) * 0.22;
        this.cubePivot.rotation.x = lerp(-0.2, 0.42, ease.out(k));
        this.armR.rotation.x = lerp(-2.1, 1.15, ease.inOut(k));
        this.armL.rotation.x =
          this.rank === 2 || this.rank === 4
            ? lerp(-1.9, 1.1, ease.inOut(k))
            : lerp(-0.6, 0.35, k);
        if (this.cape) this.cape.rotation.x = 0.55;
      } else {
        const k = (p - 0.68) / 0.32;
        const sq = ease.bell(Math.min(1, k * 2)) * 0.12;
        this.cubePivot.scale.set(1 + sq, 1 - sq, 1 + sq);
        this.cubePivot.rotation.x = lerp(0.42, 0, ease.out(k));
        this.armR.rotation.x = lerp(1.15, 0, ease.out(k));
        this.armL.rotation.x = lerp(this.rank === 2 || this.rank === 4 ? 1.1 : 0.35, 0, ease.out(k));
      }
      return;
    }

    if (name === 'cast') {
      // Energetic spin + hop!
      const hop = ease.bell(p);
      this.bodyRoot.position.y = hop * 0.42;
      this.bodyRoot.rotation.y = ease.inOut(p) * Math.PI * 4;
      this.cubePivot.rotation.z = Math.sin(p * Math.PI * 2) * 0.12;
      this.armL.rotation.z = 0.28 + hop * 1.15;
      this.armR.rotation.z = -0.28 - hop * 1.15;
      this.armR.rotation.x = -hop * 1.3;
      if (this.cape) this.cape.rotation.x = 0.48 + hop * 0.25;
      if (this.magic) this.magic.scale.setScalar(1 + hop * 0.45);
      return;
    }

    if (name === 'hurt') {
      const flinch = ease.bell(p);
      this.bodyRoot.position.z = -flinch * 0.14;
      this.bodyRoot.position.x = Math.sin(p * Math.PI * 10) * 0.03 * (1 - p);
      this.cubePivot.rotation.x = -flinch * 0.42;
      this.cubePivot.scale.set(1 + flinch * 0.12, 1 - flinch * 0.14, 1 + flinch * 0.1);
      this.armL.rotation.z = 0.28 + flinch * 1.1;
      this.armR.rotation.z = -0.28 - flinch * 1.1;
      this.legL.rotation.x = -flinch * 0.5;
      this.legR.rotation.x = -flinch * 0.5;
      return;
    }

    if (name === 'victory') {
      const s = at * 8.5;
      const hop = Math.abs(Math.sin(s));
      this.bodyRoot.position.y = hop * 0.16;
      this.bodyRoot.rotation.y = Math.sin(s * 0.5) * 0.28;
      this.cubePivot.rotation.z = Math.sin(s * 0.5) * 0.12;
      this.armR.rotation.x = -2.35 + Math.sin(s * 2) * 0.2;
      this.armR.rotation.z = -0.18;
      this.armL.rotation.x = -1.9 + Math.cos(s * 2) * 0.2;
      this.armL.rotation.z = 0.22;
      this.legL.rotation.x = -hop * 0.4;
      this.legR.rotation.x = hop * 0.25;
      if (this.cape) this.cape.rotation.x = 0.35 + hop * 0.2;
      return;
    }

    if (name === 'die') {
      if (p < 0.32) {
        const k = p / 0.32;
        this.bodyRoot.rotation.y = Math.sin(k * Math.PI * 3) * 0.25;
        this.cubePivot.rotation.z = Math.sin(k * Math.PI * 2) * 0.22;
      } else {
        const k = Math.min(1, (p - 0.32) / 0.55);
        const e = ease.out(k);
        this.bodyRoot.position.y = lerp(0, 0.18, e);
        this.bodyRoot.position.z = lerp(0, -0.1, e);
        this.bodyRoot.rotation.x = lerp(0, -Math.PI / 2, e);
        this.armL.rotation.z = lerp(0.28, 1.35, e);
        this.armR.rotation.z = lerp(-0.28, -1.35, e);
        this.legL.rotation.x = lerp(0, 0.35, e);
        this.legR.rotation.x = lerp(0, 0.2, e);
      }
    }
  }
}

function buildHeartMesh(mat: THREE.Material): THREE.Mesh {
  const s = new THREE.Shape();
  s.moveTo(0, -0.055);
  s.bezierCurveTo(0.01, -0.045, 0.068, -0.005, 0.068, 0.032);
  s.bezierCurveTo(0.068, 0.062, 0.036, 0.072, 0, 0.042);
  s.bezierCurveTo(-0.036, 0.072, -0.068, 0.062, -0.068, 0.032);
  s.bezierCurveTo(-0.068, -0.005, -0.01, -0.045, 0, -0.055);
  const g = new THREE.ExtrudeGeometry(s, {
    depth: 0.032,
    bevelEnabled: true,
    bevelSize: 0.012,
    bevelThickness: 0.012,
    bevelSegments: 2,
  });
  g.translate(0, 0, -0.016);
  return new THREE.Mesh(g, mat);
}

function buildStarPoints(outerR: number, innerR: number, pts = 5): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < pts * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i * Math.PI) / pts + Math.PI / 2;
    out.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return out;
}

/**
 * Creates a cute living Diceman warrior (ranks 1..6) ~0.65 tall.
 * Shows `n` recessed pips on top (+Y) and back (-Z), expressive cartoon face on front (+Z),
 * stubby gloved hands & booted feet, and signature rank-themed equipment.
 */
export function createDiceman(n: DieValue): Model {
  const m = new DicemanModel(n);
  m.height = n === 5 ? 0.78 : n === 6 ? 0.72 : 0.66;

  const bodyRoot = joint(m.root, 0, 0, 0);
  m.bodyRoot = bodyRoot;

  // Palette per rank
  const cubeW = n === 4 ? 0.40 : 0.37;
  const cubeH = 0.36;
  const cubeD = 0.35;
  const bodyColor = n === 6 ? 0xfff3ce : 0xfaf2dc;
  const bootColors: Record<DieValue, number> = {
    1: 0x8a542e,
    2: 0x263238,
    3: 0xf47b9c,
    4: 0xb82028,
    5: 0x1e56b8,
    6: 0xe8b428,
  };
  const gloveColors: Record<DieValue, number> = {
    1: 0xf5efe0,
    2: 0x2d3c42,
    3: 0xffffff,
    4: 0x3a3d48,
    5: 0xd8f4ff,
    6: 0xf7c93c,
  };

  // ---- Stubby Legs & Boots (feet bottom at y = 0) ----
  const makeLeg = (side: -1 | 1) => {
    const leg = joint(bodyRoot, side * (n === 4 ? 0.115 : 0.095), 0.18, 0);
    const thigh = cyl(0.036, 0.034, 0.09, toon(0x3a3248), 10);
    thigh.position.y = -0.045;
    leg.add(thigh);

    const bootMat = toon(bootColors[n]);
    const bootBody = box(0.105, 0.082, 0.135, bootMat, 0.032);
    bootBody.position.set(0, -0.13, 0.018);
    leg.add(bootBody);

    const cuff = cyl(0.052, 0.048, 0.028, toon(n === 3 ? 0xffffff : n === 6 ? 0xfff0b8 : 0x5c3c24), 12);
    cuff.position.set(0, -0.088, 0.004);
    leg.add(cuff);

    const sole = box(0.112, 0.022, 0.144, toon(0x2a1f1d), 0.008);
    sole.position.set(0, -0.169, 0.018); // bottom sits cleanly at y = 0!
    leg.add(sole);

    return leg;
  };
  m.legL = makeLeg(-1);
  m.legR = makeLeg(1);

  // ---- Main Rounded Die Cube Head/Torso (centered at y = 0.35 -> y: 0.17..0.53) ----
  const cubePivot = joint(bodyRoot, 0, 0.35, 0);
  m.cubePivot = cubePivot;

  // Real recessed `n` pips on TOP (+Y) and BACK (-Z)!
  const dieBody = buildRecessedDieGroup(
    cubeW,
    cubeH,
    cubeD,
    0.062,
    { py: n, nz: n },
    bodyColor,
    0x181828,
    0.017,
  );
  cubePivot.add(dieBody);

  // ---- Stubby Gloved Arms ----
  const makeArm = (side: -1 | 1) => {
    const arm = joint(cubePivot, side * (cubeW / 2 + 0.015), -0.01, 0.01);
    const upper = capsule(0.032, 0.075, toon(n === 5 ? 0x1e56c8 : n === 6 ? 0xd82232 : 0x433b54));
    upper.position.set(side * 0.022, -0.055, 0);
    arm.add(upper);

    const cuff = cyl(0.044, 0.04, 0.028, toon(n === 6 ? 0xfff2c2 : gloveColors[n]), 12);
    cuff.position.set(side * 0.028, -0.095, 0);
    arm.add(cuff);

    const hand = sphere(n === 4 ? 0.068 : 0.052, toon(gloveColors[n]), 14, 12);
    hand.position.set(side * 0.032, -0.132, 0.012);
    arm.add(hand);

    const thumb = sphere(0.022, toon(gloveColors[n]), 10, 8);
    thumb.position.set(side * 0.01, -0.125, 0.048);
    arm.add(thumb);

    return arm;
  };
  m.armL = makeArm(-1);
  m.armR = makeArm(1);

  const zFace = cubeD / 2 + 0.004;

  // Rosy cartoon cheeks (for ranks without full lower mask)
  if (n !== 2) {
    for (const sx of [-1, 1]) {
      const blush = sphere(0.028, toon(0xff8da1), 10, 8);
      blush.scale.set(1.3, 0.75, 0.25);
      blush.position.set(sx * 0.115, -0.035, zFace);
      blush.userData.noOutline = true;
      cubePivot.add(blush);
    }
  }

  // ---- Rank-Specific Face, Headgear, Accessories & Weapons ----
  if (n === 1) {
    // 1 = Clumsy Rookie: droopy eyes, band-aid, wobbly mouth, crooked wooden stick with sprout leaf
    addDicemanEye(cubePivot, -0.076, 0.025, zFace, 'droopy', 0x3b6ee8);
    addDicemanEye(cubePivot, 0.076, 0.025, zFace, 'droopy', 0x3b6ee8);

    // Cute surprised/worried small 'o' mouth
    const mouth = sphere(0.022, toon(0x9e2b3b), 10, 8);
    mouth.scale.set(0.95, 1.15, 0.35);
    mouth.position.set(0, -0.075, zFace);
    mouth.userData.noOutline = true;
    cubePivot.add(mouth);

    // Crossed Band-Aid on upper-left brow/cheek!
    const aidGroup = new THREE.Group();
    aidGroup.position.set(-0.095, 0.115, zFace + 0.004);
    aidGroup.rotation.z = 0.42;
    const strip1 = box(0.095, 0.028, 0.008, toon(0xe8b482), 0.006);
    strip1.userData.noOutline = true;
    const pad = box(0.032, 0.026, 0.01, toon(0xfce3c8), 0.004);
    pad.userData.noOutline = true;
    aidGroup.add(strip1, pad);
    cubePivot.add(aidGroup);

    // Crooked wooden stick in right hand + sprout leaf
    const stick = new THREE.Group();
    stick.position.set(0.035, -0.14, 0.03);
    stick.rotation.x = Math.PI * 0.38;
    const seg1 = cyl(0.016, 0.021, 0.22, toon(0x7c4a24), 8);
    seg1.position.y = 0.08;
    const seg2 = cyl(0.013, 0.016, 0.16, toon(0x8a542c), 8);
    seg2.position.set(0.022, 0.25, 0.012);
    seg2.rotation.z = -0.26;
    const knob = sphere(0.02, toon(0x7c4a24), 8, 6);
    knob.position.set(0.042, 0.325, 0.015);
    // Cute green rookie leaf!
    const leaf = sphere(0.028, toon(0x42c84c), 10, 8);
    leaf.scale.set(0.55, 1.35, 0.25);
    leaf.position.set(0.068, 0.355, 0.02);
    leaf.rotation.z = -0.65;
    stick.add(seg1, seg2, knob, leaf);
    m.armR.add(stick);
  } else if (n === 2) {
    // 2 = Sneaky Thief: sly eyes, bandana mask, green fluttering scarf, twin daggers
    addDicemanEye(cubePivot, -0.078, 0.052, zFace, 'sly', 0x26b870);
    addDicemanEye(cubePivot, 0.078, 0.052, zFace, 'sly', 0x26b870);

    // Dark ninja/thief bandana mask over lower half of face
    const mask = box(cubeW + 0.022, 0.155, cubeD + 0.022, toon(0x23303d), 0.035);
    mask.position.set(0, -0.088, 0.004);
    cubePivot.add(mask);

    // Mask nose bridge crease + green trim stripe
    const trim = box(cubeW + 0.028, 0.022, cubeD + 0.028, toon(0x24b462), 0.008);
    trim.position.set(0, -0.018, 0.004);
    trim.userData.noOutline = true;
    cubePivot.add(trim);

    // Green thief scarf collar + fluttering twin tails on back
    const scarfCollar = torus(0.145, 0.032, toon(0x1fa458));
    scarfCollar.rotation.x = Math.PI / 2;
    scarfCollar.position.set(0, -0.17, 0);
    cubePivot.add(scarfCollar);

    const cape = joint(cubePivot, 0, -0.13, -cubeD / 2 - 0.01);
    for (const sx of [-1, 1]) {
      const tail = extrude(
        [
          [-0.03, 0],
          [0.03, 0],
          [0.048, -0.22],
          [0.0, -0.27],
          [-0.042, -0.21],
        ],
        0.018,
        toon(0x24b462),
        0.005,
      );
      tail.position.set(sx * 0.045, 0, -0.01);
      tail.rotation.z = sx * 0.18;
      cape.add(tail);
    }
    m.cape = cape;

    // Twin silver daggers (right forward, left reverse backhand!)
    const makeDagger = (reverse: boolean) => {
      const dg = new THREE.Group();
      const grip = cyl(0.014, 0.014, 0.075, toon(0x4a2e1b), 8);
      const pommel = sphere(0.02, toon(0xf2c238), 8, 8);
      pommel.position.y = -0.042;
      const guard = box(0.085, 0.018, 0.026, toon(0xf2c238), 0.005);
      guard.position.y = 0.04;
      const blade = extrude(
        [
          [-0.024, 0],
          [0.024, 0],
          [0, 0.19],
        ],
        0.012,
        toon(0xe6eefc),
        0.004,
      );
      blade.position.y = 0.046;
      dg.add(grip, pommel, guard, blade);
      if (reverse) {
        dg.rotation.x = -Math.PI * 0.62;
        dg.position.set(-0.032, -0.145, -0.01);
      } else {
        dg.rotation.x = Math.PI * 0.45;
        dg.position.set(0.032, -0.14, 0.035);
      }
      return dg;
    };
    m.armR.add(makeDagger(false));
    m.armL.add(makeDagger(true));
  } else if (n === 3) {
    // 3 = Nurse / Healer: white nurse cap w/ red cross, sweet eyes, glowing heart wand
    addDicemanEye(cubePivot, -0.078, 0.025, zFace, 'sweet', 0xe84a8a);
    addDicemanEye(cubePivot, 0.078, 0.025, zFace, 'sweet', 0xe84a8a);

    // Happy curved smile
    const smile = torus(0.032, 0.0065, toon(0xb82848), Math.PI * 0.85);
    smile.rotation.z = Math.PI * 1.08;
    smile.position.set(0, -0.055, zFace);
    smile.userData.noOutline = true;
    cubePivot.add(smile);

    // Cute white & pink healer collar/bib
    const collar = box(cubeW * 0.82, 0.04, 0.03, toon(0xffb6cc), 0.01);
    collar.position.set(0, -0.165, zFace - 0.01);
    cubePivot.add(collar);

    // Crisp White Nurse Cap perched near front-brow so top 3 pips remain visible behind it!
    const capGroup = new THREE.Group();
    capGroup.position.set(0, cubeH / 2 + 0.01, 0.075);
    capGroup.rotation.x = -0.14;

    const wing = extrude(
      [
        [-0.12, 0],
        [0.12, 0],
        [0.145, 0.105],
        [-0.145, 0.105],
      ],
      0.032,
      toon(0xffffff),
      0.008,
    );
    const backBand = box(0.21, 0.045, 0.075, toon(0xf4f6fb), 0.012);
    backBand.position.set(0, 0.022, -0.038);
    capGroup.add(wing, backBand);

    // Red Cross emblem on nurse cap front
    const crossMat = toon(0xe62438);
    const cV = box(0.022, 0.062, 0.008, crossMat, 0.002);
    cV.position.set(0, 0.055, 0.024);
    cV.userData.noOutline = true;
    const cH = box(0.062, 0.022, 0.008, crossMat, 0.002);
    cH.position.set(0, 0.055, 0.024);
    cH.userData.noOutline = true;
    capGroup.add(cV, cH);
    cubePivot.add(capGroup);

    // Glowing Heart Wand in right hand
    const wand = new THREE.Group();
    wand.position.set(0.035, -0.135, 0.025);
    wand.rotation.x = Math.PI * 0.34;
    const shaft = cyl(0.013, 0.016, 0.28, toon(0xf7c942), 10);
    shaft.position.y = 0.11;
    const ring = torus(0.034, 0.008, toon(0xfff4c2));
    ring.position.y = 0.24;
    wand.add(shaft, ring);

    // Little white angel wings flanking wand collar
    for (const sx of [-1, 1]) {
      const wng = extrude(
        [
          [0, 0],
          [sx * 0.055, 0.035],
          [sx * 0.045, 0.005],
          [sx * 0.035, -0.02],
        ],
        0.01,
        toon(0xffffff),
        0.004,
      );
      wng.position.set(sx * 0.015, 0.235, 0);
      wand.add(wng);
    }

    const heartMat = toon(0xff4da6, { emissive: 0xff2a88, emissiveIntensity: 0.45 });
    const heart = buildHeartMesh(heartMat);
    heart.position.set(0, 0.305, 0);
    wand.add(heart);
    m.magic = heart;
    m.armR.add(wand);
  } else if (n === 4) {
    // 4 = Sumo / Brawler: red headband, fierce brows, sumo belt, spiked gauntlets
    addDicemanEye(cubePivot, -0.082, 0.018, zFace, 'fierce', 0xd94818);
    addDicemanEye(cubePivot, 0.082, 0.018, zFace, 'fierce', 0xd94818);

    // Gritted-teeth fierce grin!
    const grinBg = box(0.115, 0.038, 0.01, toon(0x24141c), 0.008);
    grinBg.position.set(0, -0.075, zFace);
    grinBg.userData.noOutline = true;
    const teeth = box(0.10, 0.024, 0.012, toon(0xffffff), 0.004);
    teeth.position.set(0, -0.075, zFace + 0.002);
    teeth.userData.noOutline = true;
    cubePivot.add(grinBg, teeth);

    // Thick Red Hachimaki Headband around upper forehead (keeps top 4 red pips completely clear!)
    const hachi = box(cubeW + 0.03, 0.048, cubeD + 0.03, toon(0xdc2424), 0.016);
    hachi.position.set(0, 0.115, 0);
    cubePivot.add(hachi);

    // Gold front medallion stud on headband + knot & tails in back
    const badge = cyl(0.024, 0.024, 0.014, toon(0xf5c53a), 12);
    badge.rotation.x = Math.PI / 2;
    badge.position.set(0, 0.115, zFace + 0.014);
    cubePivot.add(badge);

    const knot = sphere(0.032, toon(0xdc2424), 10, 8);
    knot.position.set(0, 0.115, -cubeD / 2 - 0.02);
    cubePivot.add(knot);

    const cape = joint(cubePivot, 0, 0.11, -cubeD / 2 - 0.025);
    for (const sx of [-1, 1]) {
      const tail = box(0.032, 0.14, 0.012, toon(0xdc2424), 0.005);
      tail.position.set(sx * 0.032, -0.065, -0.01);
      tail.rotation.z = sx * 0.28;
      cape.add(tail);
    }
    m.cape = cape;

    // Red & Gold Sumo Mawashi / Champion Belt at waist
    const belt = box(cubeW + 0.026, 0.058, cubeD + 0.026, toon(0xc81e24), 0.018);
    belt.position.set(0, -0.15, 0);
    const buckle = box(0.095, 0.064, 0.024, toon(0xf5c53a), 0.01);
    buckle.position.set(0, -0.15, zFace + 0.012);
    cubePivot.add(belt, buckle);

    // Heavy Spiked Gauntlets on BOTH hands!
    const decorateSpikedFist = (arm: THREE.Group, side: -1 | 1) => {
      const plate = box(0.095, 0.088, 0.098, toon(0x4b5262), 0.024);
      plate.position.set(side * 0.035, -0.132, 0.015);
      const band = box(0.102, 0.024, 0.104, toon(0xf2be34), 0.008);
      band.position.set(side * 0.035, -0.095, 0.012);
      arm.add(plate, band);

      for (const sz of [-0.026, 0, 0.026]) {
        const spk = cone(0.016, 0.048, toon(0xeef4ff), 8);
        spk.position.set(side * 0.088, -0.135, 0.015 + sz);
        spk.rotation.z = -side * (Math.PI / 2);
        arm.add(spk);

        const fSpk = cone(0.015, 0.044, toon(0xeef4ff), 8);
        fSpk.position.set(side * 0.035 + sz * 0.9, -0.145, 0.072);
        fSpk.rotation.x = Math.PI / 2;
        arm.add(fSpk);
      }
    };
    decorateSpikedFist(m.armL, -1);
    decorateSpikedFist(m.armR, 1);
  } else if (n === 5) {
    // 5 = Frost Mage: cyan wizard hat, ice crystal rod, royal blue cape
    addDicemanEye(cubePivot, -0.078, 0.024, zFace, 'cool', 0x16c8f0);
    addDicemanEye(cubePivot, 0.078, 0.024, zFace, 'cool', 0x16c8f0);

    const mouth = torus(0.024, 0.0055, toon(0x284068), Math.PI * 0.75);
    mouth.rotation.z = Math.PI * 1.12;
    mouth.position.set(0, -0.058, zFace);
    mouth.userData.noOutline = true;
    cubePivot.add(mouth);

    // Royal-blue mage Cape with cyan border
    const collar = torus(0.155, 0.03, toon(0x1b52c4));
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, -0.165, 0);
    cubePivot.add(collar);

    const gemBrooch = sphere(0.026, toon(0x5ef4ff, { emissive: 0x1ac8ff, emissiveIntensity: 0.45 }), 10, 8);
    gemBrooch.position.set(0, -0.155, zFace + 0.012);
    cubePivot.add(gemBrooch);

    const cape = joint(cubePivot, 0, -0.08, -cubeD / 2 - 0.01);
    const capeCloth = extrude(
      [
        [-0.14, 0],
        [0.14, 0],
        [0.21, -0.25],
        [0, -0.28],
        [-0.21, -0.25],
      ],
      0.022,
      toon(0x1b52c4),
      0.008,
    );
    const capeTrim = extrude(
      [
        [-0.21, -0.235],
        [0.21, -0.235],
        [0.215, -0.26],
        [0, -0.292],
        [-0.215, -0.26],
      ],
      0.025,
      toon(0x5ce8ff),
      0.005,
    );
    cape.add(capeCloth, capeTrim);
    m.cape = cape;

    // Jaunty Cyan Wizard Hat (tilted back-left so front pips & face read clearly!)
    const hat = new THREE.Group();
    hat.position.set(-0.025, cubeH / 2 + 0.005, -0.025);
    hat.rotation.set(-0.22, 0, 0.16);

    const brim = cyl(0.24, 0.25, 0.024, toon(0x18a8d8), 20);
    const band = cyl(0.142, 0.152, 0.036, toon(0xf5c53a), 16);
    band.position.y = 0.024;
    const coneMid = cyl(0.072, 0.14, 0.14, toon(0x1eb8e6), 16);
    coneMid.position.y = 0.10;
    const coneTip = cone(0.074, 0.14, toon(0x28c8f5), 14);
    coneTip.position.set(-0.032, 0.22, -0.02);
    coneTip.rotation.set(-0.28, 0, 0.38);
    const tipStar = sphere(0.022, toon(0x7ef8ff, { emissive: 0x3ad8ff, emissiveIntensity: 0.5 }), 8, 8);
    tipStar.position.set(-0.065, 0.285, -0.04);
    hat.add(brim, band, coneMid, coneTip, tipStar);
    cubePivot.add(hat);

    // Ice Crystal Rod in right hand
    const rod = new THREE.Group();
    rod.position.set(0.035, -0.135, 0.025);
    rod.rotation.x = Math.PI * 0.28;
    const shaft = cyl(0.014, 0.017, 0.34, toon(0xb8d8f8), 10);
    shaft.position.y = 0.12;
    const cradle = torus(0.048, 0.01, toon(0xf5c842), Math.PI * 1.4);
    cradle.rotation.z = -Math.PI * 0.2;
    cradle.position.y = 0.31;
    rod.add(shaft, cradle);

    const crystalCluster = new THREE.Group();
    crystalCluster.position.y = 0.325;
    const iceMat = toon(0x6ef6ff, { emissive: 0x1ec8ff, emissiveIntensity: 0.55, flat: true });
    const mainGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.052, 0), iceMat);
    mainGem.scale.set(0.75, 1.35, 0.75);
    crystalCluster.add(mainGem);
    for (const sx of [-1, 1]) {
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.028, 0), iceMat);
      shard.scale.set(0.65, 1.3, 0.65);
      shard.position.set(sx * 0.042, -0.01, 0);
      shard.rotation.z = -sx * 0.45;
      crystalCluster.add(shard);
    }
    const frostRing = torus(0.068, 0.006, toon(0xaefbff, { emissive: 0x38d8ff, emissiveIntensity: 0.4 }));
    frostRing.rotation.x = Math.PI * 0.38;
    crystalCluster.add(frostRing);
    rod.add(crystalCluster);
    m.magic = crystalCluster;
    m.armR.add(rod);
  } else if (n === 6) {
    // 6 = Golden Champion: jeweled crown, royal red cape, holy sword & star shield
    addDicemanEye(cubePivot, -0.08, 0.026, zFace, 'hero', 0x2468e8);
    addDicemanEye(cubePivot, 0.08, 0.026, zFace, 'hero', 0x2468e8);

    // Confident heroic smile
    const smile = torus(0.034, 0.0065, toon(0x9e2632), Math.PI * 0.85);
    smile.rotation.z = Math.PI * 1.07;
    smile.position.set(0, -0.056, zFace);
    smile.userData.noOutline = true;
    cubePivot.add(smile);

    // Golden Champion Belt & ruby buckle
    const belt = box(cubeW + 0.024, 0.044, cubeD + 0.024, toon(0xe8b024), 0.014);
    belt.position.set(0, -0.155, 0);
    const buckle = box(0.076, 0.056, 0.022, toon(0xffe066), 0.01);
    buckle.position.set(0, -0.155, zFace + 0.012);
    const bGem = sphere(0.018, toon(0xe62438, { emissive: 0xaa1020, emissiveIntensity: 0.3 }), 8, 8);
    bGem.position.set(0, -0.155, zFace + 0.024);
    bGem.userData.noOutline = true;
    cubePivot.add(belt, buckle, bGem);

    // Royal Red Cape with white ermine collar & gold hem
    const ermine = torus(0.158, 0.032, toon(0xfaf8f2));
    ermine.rotation.x = Math.PI / 2;
    ermine.position.set(0, -0.14, -0.01);
    cubePivot.add(ermine);

    const cape = joint(cubePivot, 0, -0.06, -cubeD / 2 - 0.012);
    const capeRed = extrude(
      [
        [-0.155, 0],
        [0.155, 0],
        [0.23, -0.27],
        [0, -0.30],
        [-0.23, -0.27],
      ],
      0.024,
      toon(0xd81e2e),
      0.008,
    );
    const capeGold = extrude(
      [
        [-0.23, -0.255],
        [0.23, -0.255],
        [0.236, -0.28],
        [0, -0.312],
        [-0.236, -0.28],
      ],
      0.027,
      toon(0xf7c832),
      0.005,
    );
    cape.add(capeRed, capeGold);
    m.cape = cape;

    // Jeweled Golden Crown (open royal circlet around perimeter so top 6 pips also peek inside!)
    const crown = new THREE.Group();
    crown.position.set(0, cubeH / 2 + 0.002, 0);
    const crownGold = toon(0xf7c832);
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.158, 0.15, 0.048, 20, 1, true),
      toon(0xf7c832, { side: THREE.DoubleSide }),
    );
    band.position.y = 0.024;
    const rim = torus(0.152, 0.012, crownGold);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.006;
    crown.add(band, rim);

    const gemPalette = [0xe62438, 0x2478ff, 0x24d878, 0x2478ff, 0xe62438, 0x24d878];
    const pts = 6;
    for (let i = 0; i < pts; i++) {
      const a = (i / pts) * Math.PI * 2;
      const px = Math.sin(a) * 0.154;
      const pz = Math.cos(a) * 0.154;
      const prong = cone(0.034, 0.068, crownGold, 6);
      prong.position.set(px, 0.075, pz);
      const pearl = sphere(0.015, toon(0xfff6d8), 8, 6);
      pearl.position.set(px, 0.112, pz);
      const gem = sphere(0.016, toon(gemPalette[i], { emissive: gemPalette[i], emissiveIntensity: 0.25 }), 8, 6);
      gem.position.set(Math.sin(a) * 0.163, 0.026, Math.cos(a) * 0.163);
      gem.userData.noOutline = true;
      crown.add(prong, pearl, gem);
    }
    cubePivot.add(crown);

    // Miniature Holy Sword in right hand
    const sword = new THREE.Group();
    sword.position.set(0.036, -0.135, 0.03);
    sword.rotation.x = Math.PI * 0.36;
    const grip = cyl(0.015, 0.015, 0.08, toon(0x9e1c28), 8);
    const pommel = sphere(0.024, toon(0xf7c832), 10, 8);
    pommel.position.y = -0.048;
    const guard = extrude(
      [
        [-0.075, 0.015],
        [-0.02, -0.012],
        [0.02, -0.012],
        [0.075, 0.015],
        [0.055, 0.032],
        [0, 0.014],
        [-0.055, 0.032],
      ],
      0.022,
      toon(0xf7c832),
      0.005,
    );
    guard.position.y = 0.042;
    const sGem = sphere(0.016, toon(0x38b6ff, { emissive: 0x1e88ff, emissiveIntensity: 0.4 }), 8, 6);
    sGem.position.set(0, 0.05, 0.016);
    sGem.userData.noOutline = true;
    const blade = extrude(
      [
        [-0.028, 0],
        [0.028, 0],
        [0.022, 0.21],
        [0, 0.27],
        [-0.022, 0.21],
      ],
      0.014,
      toon(0xf0f7ff, { emissive: 0x6ec8ff, emissiveIntensity: 0.15 }),
      0.005,
    );
    blade.position.y = 0.052;
    sword.add(grip, pommel, guard, sGem, blade);
    m.armR.add(sword);

    // Star Shield in left hand
    const shield = new THREE.Group();
    shield.position.set(-0.055, -0.125, 0.055);
    shield.rotation.set(-0.18, -0.42, 0.12);
    const shieldRim = cyl(0.125, 0.125, 0.024, toon(0xf7c832), 20);
    shieldRim.rotation.x = Math.PI / 2;
    const shieldFace = cyl(0.102, 0.102, 0.028, toon(0x1f52c8), 20);
    shieldFace.rotation.x = Math.PI / 2;
    shieldFace.position.z = 0.002;
    shieldFace.userData.noOutline = true;
    const star = extrude(buildStarPoints(0.072, 0.032, 5), 0.016, toon(0xffe055), 0.004);
    star.position.z = 0.016;
    star.userData.noOutline = true;
    shield.add(shieldRim, shieldFace, star);
    m.armL.add(shield);
  }

  addOutlines(m.root, 0.015, 0.018);
  shadowAll(m.root);
  m.play('idle');
  return m;
}
