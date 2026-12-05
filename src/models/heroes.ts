import * as THREE from 'three';
import { HeroClass } from './types';
import {
  Model,
  AnimName,
  toon,
  addOutlines,
  shadowAll,
  box,
  sphere,
  cyl,
  cone,
  capsule,
  torus,
  lathe,
  extrude,
  joint,
  ease,
  lerp,
} from './common';

/** Signature UI hex color for each playable hero class. */
export const HERO_COLORS: Record<HeroClass, number> = {
  fighter: 0xe03838,
  elf: 0x24b868,
  dwarf: 0xe28422,
  halfelf: 0x6c52ec,
};

/** Builds a detailed anime/JRPG chibi eye facing +Z (subparts marked noOutline to stay crisp). */
function addChibiEye(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  irisColor: number,
  opts: {
    scaleX?: number;
    scaleY?: number;
    browColor?: number;
    browTilt?: number;
    browThick?: number;
    lashCurve?: boolean;
  } = {},
) {
  const side = Math.sign(x) || 1;
  const sx = opts.scaleX ?? 1;
  const sy = opts.scaleY ?? 1;

  const g = new THREE.Group();
  g.position.set(x, y, z);

  const r = 0.039;
  const sclera = sphere(r, toon(0xffffff), 14, 10);
  sclera.scale.set(0.96 * sx, 1.16 * sy, 0.42);
  sclera.userData.noOutline = true;
  g.add(sclera);

  // Colored iris
  const iris = sphere(r * 0.72, toon(irisColor), 12, 10);
  iris.scale.set(0.92 * sx, 1.1 * sy, 0.38);
  iris.position.set(-side * 0.002, -0.002, r * 0.25);
  iris.userData.noOutline = true;
  g.add(iris);

  // Dark pupil core
  const pupil = sphere(r * 0.42, toon(0x140d1e), 10, 8);
  pupil.scale.set(0.95 * sx, 1.08 * sy, 0.35);
  pupil.position.set(-side * 0.002, -0.003, r * 0.39);
  pupil.userData.noOutline = true;
  g.add(pupil);

  // Crisp upper eyelash arch
  const lash = torus(r * 0.98 * sx, 0.0065, toon(0x1b1224), Math.PI * 0.92);
  lash.rotation.z = Math.PI * 0.04;
  lash.scale.y = sy * 1.12;
  lash.position.set(0, 0.003, r * 0.2);
  lash.userData.noOutline = true;
  g.add(lash);

  if (opts.lashCurve) {
    const wing = cone(0.007, 0.022, toon(0x1b1224), 6);
    wing.position.set(side * r * 0.98, r * 0.38, r * 0.18);
    wing.rotation.z = -side * 0.9;
    wing.userData.noOutline = true;
    g.add(wing);
  }

  // Dual specular highlights
  const hiMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const h1 = sphere(r * 0.24, hiMat, 8, 6);
  h1.position.set(r * 0.24, r * 0.28, r * 0.5);
  h1.userData.noOutline = true;
  g.add(h1);

  const h2 = sphere(r * 0.12, hiMat, 6, 6);
  h2.position.set(-r * 0.22, -r * 0.24, r * 0.48);
  h2.userData.noOutline = true;
  g.add(h2);

  // Expressive eyebrow
  const bCol = opts.browColor ?? 0x4a2c18;
  const bTilt = opts.browTilt ?? 0.18;
  const bThick = opts.browThick ?? 0.015;
  const brow = box(0.072 * sx, bThick, 0.016, toon(bCol), 0.005);
  brow.position.set(-side * 0.003, r * 1.38 * sy, r * 0.24);
  brow.rotation.z = side * bTilt;
  brow.userData.noOutline = true;
  g.add(brow);

  parent.add(g);
}

/** Builds a pointed elf/half-elf ear or rounded human ear attached to head. */
function addEar(
  head: THREE.Object3D,
  side: -1 | 1,
  skinColor: number,
  kind: 'human' | 'elf' | 'halfelf',
  y = 0.175,
) {
  const mat = toon(skinColor);
  if (kind === 'human') {
    const e = sphere(0.036, mat, 10, 8);
    e.scale.set(0.55, 0.95, 0.7);
    e.position.set(side * 0.19, y, 0.01);
    head.add(e);
    return;
  }

  const len = kind === 'elf' ? 0.165 : 0.105;
  const ear = cone(0.036, len, mat, 10);
  ear.scale.set(0.62, 1, 0.82);
  ear.position.set(side * (0.185 + len * 0.36), y + 0.018, -0.015);
  ear.rotation.z = -side * (kind === 'elf' ? 1.18 : 1.12);
  ear.rotation.y = -side * 0.24;
  head.add(ear);
}

class HeroModel extends Model {
  cls: HeroClass;
  bodyRoot!: THREE.Group;
  hip!: THREE.Group;
  torso!: THREE.Group;
  head!: THREE.Group;
  armL!: THREE.Group;
  armR!: THREE.Group;
  handL!: THREE.Group;
  handR!: THREE.Group;
  legL!: THREE.Group;
  legR!: THREE.Group;
  cape?: THREE.Group;
  hairBack?: THREE.Group;
  beard?: THREE.Group;
  magicCrystal?: THREE.Object3D;
  magicRings: THREE.Object3D[] = [];
  hipBaseY = 0.28;

  // Neutral arm/hand pose per class
  armRestL: [number, number, number] = [0.08, 0, 0.22];
  armRestR: [number, number, number] = [0.12, 0, -0.22];
  handRestL: [number, number, number] = [0, 0, 0];
  handRestR: [number, number, number] = [0, 0, 0];

  constructor(cls: HeroClass) {
    super();
    this.cls = cls;
    this.durations = {
      idle: 0,
      walk: 0,
      attack: 0.65,
      cast: 0.95,
      hurt: 0.45,
      victory: 0,
      die: 1.0,
    };
  }

  protected reset() {
    this.bodyRoot.position.set(0, 0, 0);
    this.bodyRoot.rotation.set(0, 0, 0);
    this.bodyRoot.scale.set(1, 1, 1);

    this.hip.position.set(0, this.hipBaseY, 0);
    this.hip.rotation.set(0, 0, 0);

    this.torso.rotation.set(0, 0, 0);
    this.torso.scale.set(1, 1, 1);

    this.head.rotation.set(0, 0, 0);

    this.armL.rotation.set(...this.armRestL);
    this.armR.rotation.set(...this.armRestR);
    this.handL.rotation.set(...this.handRestL);
    this.handR.rotation.set(...this.handRestR);

    this.legL.rotation.set(0, 0, 0);
    this.legR.rotation.set(0, 0, 0);

    if (this.cape) this.cape.rotation.set(0.14, 0, 0);
    if (this.hairBack) this.hairBack.rotation.set(0.08, 0, 0);
    if (this.beard) this.beard.rotation.set(0, 0, 0);
    if (this.magicCrystal) this.magicCrystal.scale.setScalar(1);
  }

  protected pose(name: AnimName, p: number, at: number, t: number) {
    this.reset();

    // Continuous ambient animation for magic crystals & orbiting rings
    if (this.magicCrystal) {
      this.magicCrystal.rotation.y = t * 2.2;
      if (this.cls === 'halfelf') {
        this.magicCrystal.position.y = 0.075 + Math.sin(t * 3.6) * 0.015;
      }
    }
    if (this.magicRings.length > 0) {
      this.magicRings[0].rotation.z = t * 2.5;
      this.magicRings[0].rotation.x = Math.PI * 0.35 + Math.sin(t * 1.8) * 0.2;
      if (this.magicRings[1]) {
        this.magicRings[1].rotation.y = -t * 2.9;
        this.magicRings[1].rotation.z = -Math.PI * 0.28 + Math.cos(t * 1.6) * 0.2;
      }
    }

    if (name === 'idle') {
      const b = Math.sin(t * 2.6);
      this.hip.position.y = this.hipBaseY + b * 0.01;
      this.torso.scale.set(1 + b * 0.014, 1 - b * 0.01, 1 + b * 0.014);
      this.torso.rotation.x = b * 0.02;
      this.head.rotation.x = -b * 0.025;
      this.head.rotation.y = Math.sin(t * 1.1) * 0.06;

      this.armL.rotation.x = this.armRestL[0] + Math.sin(t * 2.6 + 0.5) * 0.05;
      this.armR.rotation.x = this.armRestR[0] - Math.sin(t * 2.6 + 0.5) * 0.05;
      this.armL.rotation.z = this.armRestL[2] + (b + 1) * 0.025;
      this.armR.rotation.z = this.armRestR[2] - (b + 1) * 0.025;

      if (this.cape) {
        this.cape.rotation.x = 0.15 + Math.sin(t * 2.4 - 0.7) * 0.06;
        this.cape.rotation.y = Math.sin(t * 1.5) * 0.05;
      }
      if (this.hairBack) {
        this.hairBack.rotation.x = 0.09 + Math.sin(t * 2.2 - 0.5) * 0.045;
      }
      if (this.beard) {
        this.beard.rotation.x = Math.sin(t * 2.6 - 0.4) * 0.03;
      }
      return;
    }

    if (name === 'walk') {
      // Hop-y Sugoroku board-piece walk cycle!
      const speed = this.cls === 'dwarf' ? 9.5 : 10.2;
      const s = at * speed;
      const hop = Math.abs(Math.sin(s));
      const sw = Math.sin(s);

      this.bodyRoot.position.y = hop * 0.075;
      this.hip.rotation.y = sw * 0.14;
      this.hip.rotation.z = sw * 0.05;
      this.torso.rotation.x = 0.08 + hop * 0.04;
      this.torso.rotation.y = -sw * 0.12;
      this.head.rotation.x = -0.05 - hop * 0.03;
      this.head.rotation.y = sw * 0.06;

      this.legL.rotation.x = sw * 0.68;
      this.legR.rotation.x = -sw * 0.68;
      this.armL.rotation.x = this.armRestL[0] - sw * 0.55;
      this.armR.rotation.x = this.armRestR[0] + sw * 0.55;

      if (this.cape) {
        this.cape.rotation.x = 0.34 + hop * 0.18;
        this.cape.rotation.z = -sw * 0.1;
      }
      if (this.hairBack) {
        this.hairBack.rotation.x = 0.22 + hop * 0.12;
      }
      if (this.beard) {
        this.beard.rotation.x = -0.06 + hop * 0.1;
      }
      return;
    }

    if (name === 'attack') {
      if (this.cls === 'fighter') {
        // Heroic diagonal/horizontal longsword slash + shield brace
        if (p < 0.28) {
          const k = ease.out(p / 0.28);
          this.torso.rotation.y = -0.55 * k;
          this.torso.rotation.x = -0.12 * k;
          this.armR.rotation.set(-1.65 * k, -0.45 * k, -0.65 * k);
          this.handR.rotation.x = -0.35 * k;
          this.armL.rotation.set(-0.45 * k, 0.55 * k, 0.25);
        } else if (p < 0.66) {
          const k = ease.inOut((p - 0.28) / 0.38);
          this.bodyRoot.position.z = Math.sin(k * Math.PI) * 0.22;
          this.torso.rotation.y = lerp(-0.55, 0.68, k);
          this.torso.rotation.x = lerp(-0.12, 0.26, k);
          this.armR.rotation.set(lerp(-1.65, 0.45, k), lerp(-0.45, 0.72, k), lerp(-0.65, -0.35, k));
          this.handR.rotation.x = lerp(-0.35, 0.75, k);
          this.armL.rotation.set(-0.35, -0.35 * k, 0.45);
          this.legR.rotation.x = -0.35 * k;
          this.legL.rotation.x = 0.35 * k;
          if (this.cape) this.cape.rotation.x = 0.52;
        } else {
          const k = ease.out((p - 0.66) / 0.34);
          this.torso.rotation.y = lerp(0.68, 0, k);
          this.torso.rotation.x = lerp(0.26, 0, k);
          this.armR.rotation.x = lerp(0.45, this.armRestR[0], k);
          this.armR.rotation.y = lerp(0.72, this.armRestR[1], k);
          this.handR.rotation.x = lerp(0.75, 0, k);
        }
      } else if (this.cls === 'elf') {
        // Swift arcane staff forward thrust + crystal flare
        if (p < 0.28) {
          const k = ease.out(p / 0.28);
          this.bodyRoot.position.z = -0.08 * k;
          this.torso.rotation.y = -0.4 * k;
          this.armR.rotation.set(-0.55 * k, -0.25 * k, -0.25);
          this.handR.rotation.x = 0.65 * k;
        } else if (p < 0.65) {
          const k = ease.out((p - 0.28) / 0.37);
          this.bodyRoot.position.z = lerp(-0.08, 0.24, Math.sin(k * Math.PI * 0.85));
          this.torso.rotation.y = lerp(-0.4, 0.42, k);
          this.torso.rotation.x = 0.22 * k;
          this.armR.rotation.set(lerp(-0.55, -1.28, k), 0.15 * k, -0.12);
          this.handR.rotation.x = lerp(0.65, 1.05, k);
          this.armL.rotation.set(0.35 * k, 0, 0.55);
          if (this.magicCrystal) this.magicCrystal.scale.setScalar(1 + 0.55 * Math.sin(k * Math.PI));
          if (this.hairBack) this.hairBack.rotation.x = 0.36;
        } else {
          const k = ease.out((p - 0.65) / 0.35);
          this.torso.rotation.y = lerp(0.42, 0, k);
          this.torso.rotation.x = lerp(0.22, 0, k);
          this.armR.rotation.x = lerp(-1.28, this.armRestR[0], k);
          this.handR.rotation.x = lerp(1.05, this.handRestR[0], k);
        }
      } else if (this.cls === 'dwarf') {
        // Thunderous jumping overhead double-bladed battle axe chop!
        if (p < 0.34) {
          const k = ease.out(p / 0.34);
          this.bodyRoot.position.y = k * 0.16;
          this.torso.rotation.x = -0.28 * k;
          this.armR.rotation.set(-2.55 * k, 0.15 * k, -0.12);
          this.armL.rotation.set(-2.15 * k, -0.25 * k, 0.15);
          this.handR.rotation.x = -0.35 * k;
        } else if (p < 0.66) {
          const k = ease.in((p - 0.34) / 0.32);
          this.bodyRoot.position.y = lerp(0.16, 0, k);
          this.bodyRoot.position.z = k * 0.2;
          this.torso.rotation.x = lerp(-0.28, 0.42, k);
          this.armR.rotation.set(lerp(-2.55, 0.65, k), 0.1, -0.18);
          this.armL.rotation.set(lerp(-2.15, 0.4, k), -0.1, 0.25);
          this.handR.rotation.x = lerp(-0.35, 0.85, k);
          if (this.beard) this.beard.rotation.x = -0.35 * k;
        } else {
          const k = ease.out((p - 0.66) / 0.34);
          this.bodyRoot.position.z = lerp(0.2, 0, k);
          this.torso.rotation.x = lerp(0.42, 0, k);
          this.armR.rotation.x = lerp(0.65, this.armRestR[0], k);
          this.armL.rotation.x = lerp(0.4, this.armRestL[0], k);
          this.handR.rotation.x = lerp(0.85, this.handRestR[0], k);
        }
      } else {
        // Half-elf agile duelist lunge & rapier stab!
        if (p < 0.24) {
          const k = ease.out(p / 0.24);
          this.bodyRoot.position.z = -0.1 * k;
          this.hip.position.y = this.hipBaseY - 0.04 * k;
          this.torso.rotation.y = -0.5 * k;
          this.armR.rotation.set(-0.65 * k, -0.3 * k, -0.2);
        } else if (p < 0.62) {
          const k = ease.out((p - 0.24) / 0.38);
          this.bodyRoot.position.z = lerp(-0.1, 0.3, Math.sin(k * Math.PI * 0.8));
          this.torso.rotation.y = lerp(-0.5, 0.55, k);
          this.torso.rotation.x = 0.24 * k;
          this.armR.rotation.set(-1.38 * k, 0.2 * k, -0.08);
          this.handR.rotation.x = 0.95 * k;
          // Duelist counter-balance left arm back!
          this.armL.rotation.set(0.65 * k, -0.3 * k, 0.78 * k);
          this.legR.rotation.x = -0.55 * k;
          this.legL.rotation.x = 0.52 * k;
          if (this.cape) this.cape.rotation.x = 0.58;
        } else {
          const k = ease.out((p - 0.62) / 0.38);
          this.torso.rotation.y = lerp(0.55, 0, k);
          this.torso.rotation.x = lerp(0.24, 0, k);
          this.armR.rotation.x = lerp(-1.38, this.armRestR[0], k);
          this.handR.rotation.x = lerp(0.95, this.handRestR[0], k);
          this.armL.rotation.x = lerp(0.65, this.armRestL[0], k);
          this.armL.rotation.z = lerp(0.78, this.armRestL[2], k);
          this.legR.rotation.x = lerp(-0.55, 0, k);
          this.legL.rotation.x = lerp(0.52, 0, k);
        }
      }
      return;
    }

    if (name === 'cast') {
      const bell = ease.bell(p);
      if (this.cls === 'dwarf') {
        // Dwarf has no magic -> fierce Warcry Chest-Pound!
        const pound = Math.abs(Math.sin(p * Math.PI * 3));
        this.hip.position.y = this.hipBaseY - 0.03 * bell;
        this.torso.rotation.x = -0.22 * bell;
        this.torso.scale.set(1 + bell * 0.08, 1 + bell * 0.05, 1 + bell * 0.08);
        this.head.rotation.x = -0.32 * bell;
        this.head.rotation.y = Math.sin(p * Math.PI * 4) * 0.12;
        // Left fist pounds chest rhythmically while right hand shakes battle axe skyward!
        this.armL.rotation.set(-1.15 - pound * 0.25, 0.75 - pound * 0.45, 0.2);
        this.armR.rotation.set(-2.2 + pound * 0.25, 0, -0.35);
        this.legL.rotation.z = 0.14 * bell;
        this.legR.rotation.z = -0.14 * bell;
        if (this.beard) this.beard.rotation.x = 0.18 * bell;
        return;
      }

      // Spell / skill cast: levitation / heroic raise + glowing crystal surge
      this.bodyRoot.position.y = (this.cls === 'elf' ? 0.14 : 0.06) * bell;
      this.torso.rotation.x = -0.16 * bell;
      this.head.rotation.x = -0.2 * bell;

      if (this.cls === 'elf') {
        this.armR.rotation.set(-2.25 * bell, 0, -0.15);
        this.handR.rotation.x = -0.35 * bell;
        this.armL.rotation.set(-1.65 * bell, 0.3 * bell, 0.45);
      } else if (this.cls === 'halfelf') {
        // Raise left arcane orb high while sweeping silver rapier
        this.armL.rotation.set(-2.15 * bell, -0.15, 0.25);
        this.armR.rotation.set(-0.65 * bell, 0.4 * bell, -0.75 * bell);
      } else {
        // Fighter raises sword skyward in battle-cry aura
        this.armR.rotation.set(-2.4 * bell, 0, -0.12);
        this.handR.rotation.x = -0.4 * bell;
        this.armL.rotation.set(-0.5 * bell, 0.45 * bell, 0.25);
      }

      if (this.magicCrystal) {
        this.magicCrystal.scale.setScalar(1 + bell * 0.65);
        this.magicCrystal.rotation.y = t * 8.0;
      }
      if (this.cape) this.cape.rotation.x = 0.42 * bell + 0.14;
      if (this.hairBack) this.hairBack.rotation.x = 0.32 * bell + 0.08;
      return;
    }

    if (name === 'hurt') {
      const f = ease.bell(p);
      this.bodyRoot.position.z = -f * 0.15;
      this.bodyRoot.position.x = Math.sin(p * Math.PI * 10) * 0.028 * (1 - p);
      this.torso.rotation.x = -f * 0.38;
      this.torso.rotation.z = f * 0.12;
      this.head.rotation.x = -f * 0.32;
      this.armL.rotation.set(-0.4 * f, 0, 0.95 * f + 0.2);
      this.armR.rotation.set(-0.4 * f, 0, -0.95 * f - 0.2);
      this.legL.rotation.x = -0.3 * f;
      this.legR.rotation.x = 0.2 * f;
      if (this.cape) this.cape.rotation.x = 0.5 * f + 0.14;
      return;
    }

    if (name === 'victory') {
      const s = at * 8.0;
      const hop = Math.abs(Math.sin(s));
      this.bodyRoot.position.y = hop * 0.15;
      this.bodyRoot.rotation.y = Math.sin(s * 0.5) * 0.22;
      this.torso.rotation.x = -0.1 + hop * 0.08;
      this.head.rotation.x = -0.12;
      this.head.rotation.z = Math.sin(s * 0.5) * 0.08;

      this.armR.rotation.set(-2.45 + Math.sin(s * 2) * 0.18, 0, -0.18);
      this.handR.rotation.x = -0.35;
      this.armL.rotation.set(-1.35 + Math.cos(s * 2) * 0.18, 0.2, 0.45);
      this.legL.rotation.x = -hop * 0.35;
      this.legR.rotation.x = hop * 0.25;
      if (this.cape) this.cape.rotation.x = 0.38 + hop * 0.22;
      if (this.hairBack) this.hairBack.rotation.x = 0.28 + hop * 0.16;
      return;
    }

    if (name === 'die') {
      if (p < 0.32) {
        const k = p / 0.32;
        this.bodyRoot.position.z = -0.08 * k;
        this.torso.rotation.x = -0.3 * Math.sin(k * Math.PI);
        this.torso.rotation.y = Math.sin(k * Math.PI * 2) * 0.28;
        this.head.rotation.x = 0.25 * k;
      } else {
        const k = Math.min(1, (p - 0.32) / 0.58);
        const e = ease.out(k);
        this.bodyRoot.position.y = lerp(0, 0.15, e);
        this.bodyRoot.position.z = lerp(-0.08, -0.22, e);
        this.bodyRoot.rotation.x = lerp(0, -Math.PI / 2, e);
        this.armL.rotation.set(0, 0, lerp(0.22, 1.25, e));
        this.armR.rotation.set(0, 0, lerp(-0.22, -1.25, e));
        this.legL.rotation.z = lerp(0, 0.15, e);
        this.legR.rotation.z = lerp(0, -0.15, e);
        if (this.cape) this.cape.rotation.x = lerp(0.14, 0.02, e);
      }
    }
  }
}

/** Shared chibi head base: cranium, cheeks, nose, blush, mouth. Centered at y = 0.185 above neck. */
function buildChibiHeadBase(
  headJoint: THREE.Group,
  skinColor: number,
  opts: {
    widthScale?: number;
    mouthKind?: 'smile' | 'smirk' | 'serene' | 'hidden';
    bigNose?: boolean;
  } = {},
) {
  const skinMat = toon(skinColor);
  const neck = cyl(0.055, 0.062, 0.08, skinMat, 12);
  neck.position.y = 0.03;
  headJoint.add(neck);

  const cranium = sphere(0.184, skinMat, 22, 16);
  cranium.scale.set(opts.widthScale ?? 1.06, 0.98, 0.96);
  cranium.position.set(0, 0.185, 0);
  headJoint.add(cranium);

  // Cute nose
  if (opts.bigNose) {
    const nose = sphere(0.04, toon(0xea9872), 12, 10);
    nose.scale.set(1.15, 0.92, 0.95);
    nose.position.set(0, 0.162, 0.19);
    headJoint.add(nose);
  } else {
    const nose = sphere(0.018, skinMat, 10, 8);
    nose.scale.set(0.95, 0.85, 1.1);
    nose.position.set(0, 0.15, 0.178);
    nose.userData.noOutline = true;
    headJoint.add(nose);
  }

  // Soft rosy cheek blush
  for (const sx of [-1, 1]) {
    const blush = sphere(0.026, toon(0xff94a2), 10, 8);
    blush.scale.set(1.35, 0.72, 0.25);
    blush.position.set(sx * 0.115, 0.138, 0.155);
    blush.userData.noOutline = true;
    headJoint.add(blush);
  }

  // Mouth
  const mk = opts.mouthKind ?? 'smile';
  if (mk !== 'hidden') {
    const mArc = torus(mk === 'serene' ? 0.022 : 0.028, 0.0055, toon(0x8e2e3a), Math.PI * 0.8);
    mArc.rotation.z = Math.PI * (mk === 'smirk' ? 1.16 : 1.1);
    mArc.position.set(mk === 'smirk' ? 0.008 : 0, 0.108, 0.17);
    mArc.userData.noOutline = true;
    headJoint.add(mArc);
  }
}

// ============================================================================
// 1. FIGHTER — Steel Plate, Gold Trim, Red Cape, Spiky Hair, Sword & Shield
// ============================================================================
function buildFighter(): HeroModel {
  const m = new HeroModel('fighter');
  m.height = 1.08;
  m.hipBaseY = 0.28;
  m.armRestL = [-0.22, 0.28, 0.22];
  m.armRestR = [-0.18, -0.12, -0.24];

  const skin = 0xffd5b6;
  const steel = toon(0xd4deec);
  const darkSteel = toon(0x8f9eb5);
  const gold = toon(0xf4c238);
  const tunicBlue = toon(0x2252ad);
  const capeRed = toon(0xd8262c);
  const leather = toon(0x5c361e);
  const hairMat = toon(0x6b3820);
  const hairHi = toon(0x8a4d2e);

  const bodyRoot = joint(m.root, 0, 0, 0);
  m.bodyRoot = bodyRoot;
  const hip = joint(bodyRoot, 0, m.hipBaseY, 0);
  m.hip = hip;

  // ---- Armored Greaves & Hero Boots (soles on y = 0) ----
  const makeLeg = (side: -1 | 1) => {
    const leg = joint(hip, side * 0.098, 0, 0);
    const thigh = cyl(0.052, 0.046, 0.14, tunicBlue, 12);
    thigh.position.y = -0.07;
    const knee = sphere(0.052, steel, 12, 10);
    knee.scale.set(0.95, 0.85, 1.05);
    knee.position.set(0, -0.125, 0.018);
    const kneeWing = box(0.078, 0.026, 0.045, gold, 0.008);
    kneeWing.position.set(0, -0.122, 0.032);

    const greave = cyl(0.054, 0.048, 0.10, steel, 12);
    greave.position.y = -0.185;
    const bootFoot = box(0.108, 0.078, 0.155, leather, 0.03);
    bootFoot.position.set(0, -0.235, 0.024);
    const toePlate = box(0.096, 0.055, 0.085, steel, 0.022);
    toePlate.position.set(0, -0.238, 0.058);
    const sole = box(0.114, 0.022, 0.162, toon(0x2c1b12), 0.006);
    sole.position.set(0, -0.269, 0.024); // bottom at -0.28 -> world y = 0!

    leg.add(thigh, knee, kneeWing, greave, bootFoot, toePlate, sole);
    return leg;
  };
  m.legL = makeLeg(-1);
  m.legR = makeLeg(1);

  // ---- Pelvis Tunic & Layered Waist Tassets ----
  const pelvis = cyl(0.135, 0.148, 0.11, tunicBlue, 16);
  pelvis.position.y = 0.01;
  hip.add(pelvis);

  for (const side of [-1, 1]) {
    const tasset = box(0.105, 0.115, 0.165, steel, 0.02);
    tasset.position.set(side * 0.125, -0.015, 0.005);
    tasset.rotation.z = -side * 0.24;
    const trim = box(0.11, 0.022, 0.17, gold, 0.006);
    trim.position.set(0, -0.048, 0);
    tasset.add(trim);
    hip.add(tasset);
  }
  const frontTabard = extrude(
    [
      [-0.06, 0.04],
      [0.06, 0.04],
      [0.072, -0.09],
      [0, -0.13],
      [-0.072, -0.09],
    ],
    0.022,
    capeRed,
    0.005,
  );
  frontTabard.position.set(0, 0.01, 0.135);
  hip.add(frontTabard);

  // ---- Steel Breastplate & Torso ----
  const torso = joint(hip, 0, 0.03, 0);
  m.torso = torso;

  const cuirass = lathe(
    [
      [0.125, 0],
      [0.132, 0.07],
      [0.162, 0.19],
      [0.148, 0.27],
      [0.09, 0.29],
    ],
    steel,
    18,
  );
  cuirass.scale.z = 0.82;
  torso.add(cuirass);

  // Gold chest V-trim + central ruby crest
  const chestTrim = torus(0.125, 0.016, gold, Math.PI * 0.95);
  chestTrim.rotation.x = Math.PI * 0.36;
  chestTrim.rotation.z = Math.PI * 1.025;
  chestTrim.position.set(0, 0.22, 0.045);
  torso.add(chestTrim);

  const chestGem = sphere(0.024, toon(0xe62438, { emissive: 0xaa1020, emissiveIntensity: 0.3 }), 10, 8);
  chestGem.position.set(0, 0.185, 0.132);
  torso.add(chestGem);

  // Leather belt & ornate gold buckle
  const belt = cyl(0.138, 0.14, 0.048, leather, 18);
  belt.scale.z = 0.85;
  belt.position.y = 0.025;
  const buckle = box(0.072, 0.062, 0.026, gold, 0.01);
  buckle.position.set(0, 0.026, 0.122);
  torso.add(belt, buckle);

  // Twin gold cloak clasps on chest + Flowing Red Hero Cape
  for (const sx of [-1, 1]) {
    const brooch = cyl(0.03, 0.03, 0.016, gold, 12);
    brooch.rotation.x = Math.PI / 2;
    brooch.position.set(sx * 0.098, 0.235, 0.105);
    torso.add(brooch);
  }
  const collarCape = torus(0.122, 0.026, capeRed);
  collarCape.rotation.x = Math.PI / 2;
  collarCape.position.set(0, 0.268, -0.01);
  torso.add(collarCape);

  const cape = joint(torso, 0, 0.26, -0.105);
  const capeMain = extrude(
    [
      [-0.145, 0],
      [0.145, 0],
      [0.245, -0.44],
      [0.11, -0.49],
      [0, -0.47],
      [-0.11, -0.49],
      [-0.245, -0.44],
    ],
    0.024,
    capeRed,
    0.008,
  );
  const capeGoldHem = extrude(
    [
      [-0.245, -0.425],
      [0.245, -0.425],
      [0.25, -0.452],
      [0.11, -0.502],
      [0, -0.482],
      [-0.11, -0.502],
      [-0.25, -0.452],
    ],
    0.027,
    gold,
    0.005,
  );
  cape.add(capeMain, capeGoldHem);
  m.cape = cape;

  // ---- Arms, Layered Pauldrons, Longsword & Heraldic Kite Shield ----
  const makeArm = (side: -1 | 1) => {
    const arm = joint(torso, side * 0.175, 0.235, 0);

    // Layered Steel Shoulder Pauldron with gold rim
    const pauldron = sphere(0.078, steel, 14, 10);
    pauldron.scale.set(1.15, 0.78, 1.05);
    pauldron.position.set(side * 0.025, 0.015, 0);
    pauldron.rotation.z = -side * 0.35;
    const pRim = torus(0.074, 0.012, gold, Math.PI * 1.15);
    pRim.rotation.x = Math.PI * 0.48;
    pRim.rotation.y = side * 0.3;
    pRim.position.set(side * 0.028, -0.008, 0);
    arm.add(pauldron, pRim);

    const sleeve = capsule(0.038, 0.08, tunicBlue);
    sleeve.position.set(side * 0.015, -0.075, 0);
    const vambrace = cyl(0.046, 0.042, 0.085, steel, 12);
    vambrace.position.set(side * 0.018, -0.145, 0.008);
    const cuff = torus(0.045, 0.009, gold);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(side * 0.018, -0.105, 0.006);
    arm.add(sleeve, vambrace, cuff);

    const hand = joint(arm, side * 0.02, -0.205, 0.015);
    const fist = sphere(0.046, leather, 12, 10);
    const knucklePlate = box(0.056, 0.036, 0.055, steel, 0.012);
    knucklePlate.position.set(side * 0.006, 0.008, 0.012);
    hand.add(fist, knucklePlate);

    return { arm, hand };
  };
  const leftA = makeArm(-1);
  const rightA = makeArm(1);
  m.armL = leftA.arm;
  m.handL = leftA.hand;
  m.armR = rightA.arm;
  m.handR = rightA.hand;

  // Detailed Hero's Longsword in handR
  const sword = new THREE.Group();
  sword.position.set(0, -0.01, 0.025);
  sword.rotation.x = Math.PI * 0.36;

  const grip = cyl(0.018, 0.018, 0.11, leather, 10);
  const pommel = sphere(0.03, gold, 10, 8);
  pommel.position.y = -0.068;
  const crossguard = extrude(
    [
      [-0.11, 0.022],
      [-0.035, -0.016],
      [0.035, -0.016],
      [0.11, 0.022],
      [0.085, 0.044],
      [0.025, 0.018],
      [-0.025, 0.018],
      [-0.085, 0.044],
    ],
    0.028,
    gold,
    0.006,
  );
  crossguard.position.y = 0.055;
  const guardGem = sphere(0.02, toon(0x2888ff, { emissive: 0x1860cc, emissiveIntensity: 0.4 }), 8, 8);
  guardGem.position.set(0, 0.068, 0.018);
  guardGem.userData.noOutline = true;

  const blade = extrude(
    [
      [-0.036, 0],
      [0.036, 0],
      [0.03, 0.38],
      [0, 0.48],
      [-0.03, 0.38],
    ],
    0.016,
    toon(0xeef5ff),
    0.006,
  );
  blade.position.y = 0.072;
  const fuller = box(0.018, 0.32, 0.022, darkSteel, 0.004);
  fuller.position.set(0, 0.24, 0);
  fuller.userData.noOutline = true;
  sword.add(grip, pommel, crossguard, guardGem, blade, fuller);
  m.handR.add(sword);

  // Heraldic Kite Shield in handL
  const shield = new THREE.Group();
  shield.position.set(-0.048, 0.02, 0.055);
  shield.rotation.set(-0.12, -0.48, 0.08);

  const shieldBorder = extrude(
    [
      [-0.145, 0.165],
      [0, 0.19],
      [0.145, 0.165],
      [0.135, -0.02],
      [0.085, -0.14],
      [0, -0.225],
      [-0.085, -0.14],
      [-0.135, -0.02],
    ],
    0.026,
    gold,
    0.008,
  );
  const shieldField = extrude(
    [
      [-0.118, 0.138],
      [0, 0.16],
      [0.118, 0.138],
      [0.11, -0.015],
      [0.068, -0.115],
      [0, -0.188],
      [-0.068, -0.115],
      [-0.11, -0.015],
    ],
    0.028,
    tunicBlue,
    0.005,
  );
  shieldField.position.z = 0.004;
  shieldField.userData.noOutline = true;

  // Raised golden crest cross + ruby boss
  const crestV = box(0.03, 0.25, 0.016, gold, 0.004);
  crestV.position.set(0, -0.005, 0.022);
  crestV.userData.noOutline = true;
  const crestH = box(0.16, 0.03, 0.016, gold, 0.004);
  crestH.position.set(0, 0.045, 0.022);
  crestH.userData.noOutline = true;
  const bossGem = sphere(0.028, capeRed, 10, 8);
  bossGem.position.set(0, 0.045, 0.03);
  bossGem.userData.noOutline = true;
  shield.add(shieldBorder, shieldField, crestV, crestH, bossGem);
  m.handL.add(shield);

  // ---- Head, Spiky Chestnut Hair & Red/Gold Hero Headband ----
  const head = joint(torso, 0, 0.285, 0);
  m.head = head;
  buildChibiHeadBase(head, skin, { mouthKind: 'smirk' });
  addEar(head, -1, skin, 'human');
  addEar(head, 1, skin, 'human');
  addChibiEye(head, -0.074, 0.175, 0.168, 0x2468e8, { browColor: 0x4e2816, browTilt: 0.22 });
  addChibiEye(head, 0.074, 0.175, 0.168, 0x2468e8, { browColor: 0x4e2816, browTilt: 0.22 });

  // Hair skull cap
  const hairCap = sphere(0.194, hairMat, 18, 14);
  hairCap.scale.set(1.07, 1.0, 1.02);
  hairCap.position.set(0, 0.215, -0.022);
  head.add(hairCap);

  // Red & Gold Headband around brow + fluttering tails in back
  const headband = cyl(0.198, 0.196, 0.044, capeRed, 20);
  headband.scale.set(1.06, 1, 0.98);
  headband.position.set(0, 0.252, 0.002);
  const browCrest = extrude(
    [
      [-0.055, -0.018],
      [0, -0.032],
      [0.055, -0.018],
      [0.04, 0.026],
      [0, 0.042],
      [-0.04, 0.026],
    ],
    0.018,
    gold,
    0.005,
  );
  browCrest.position.set(0, 0.258, 0.195);
  const browGem = sphere(0.016, capeRed, 8, 6);
  browGem.position.set(0, 0.258, 0.208);
  browGem.userData.noOutline = true;
  head.add(headband, browCrest, browGem);

  // Headband knot & tails at back
  for (const sx of [-1, 1]) {
    const tail = box(0.034, 0.15, 0.014, capeRed, 0.005);
    tail.position.set(sx * 0.04, 0.18, -0.205);
    tail.rotation.set(0.25, 0, sx * 0.28);
    head.add(tail);
  }

  // Dynamic spiky anime JRPG hair tufts!
  const spikes: { pos: [number, number, number]; rot: [number, number, number]; r: number; h: number; hi?: boolean }[] = [
    // Front bangs peeking over/under headband
    { pos: [-0.045, 0.26, 0.18], rot: [2.55, 0, -0.22], r: 0.042, h: 0.12 },
    { pos: [0.04, 0.265, 0.178], rot: [2.5, 0, 0.28], r: 0.04, h: 0.115, hi: true },
    { pos: [-0.135, 0.20, 0.145], rot: [2.85, 0, -0.18], r: 0.038, h: 0.14 },
    { pos: [0.135, 0.20, 0.145], rot: [2.85, 0, 0.18], r: 0.038, h: 0.14 },
    // Crown hero spikes!
    { pos: [0, 0.39, 0.04], rot: [0.35, 0, 0.08], r: 0.068, h: 0.18, hi: true },
    { pos: [-0.085, 0.375, 0.02], rot: [0.22, 0, 0.48], r: 0.062, h: 0.17 },
    { pos: [0.088, 0.375, 0.02], rot: [0.22, 0, -0.48], r: 0.062, h: 0.17 },
    { pos: [-0.155, 0.31, -0.02], rot: [0.05, 0, 0.88], r: 0.055, h: 0.155 },
    { pos: [0.155, 0.31, -0.02], rot: [0.05, 0, -0.88], r: 0.055, h: 0.155, hi: true },
    // Back spikes
    { pos: [0, 0.35, -0.11], rot: [-0.55, 0, 0], r: 0.068, h: 0.18 },
    { pos: [-0.11, 0.29, -0.14], rot: [-0.65, -0.3, 0.45], r: 0.058, h: 0.16 },
    { pos: [0.11, 0.29, -0.14], rot: [-0.65, 0.3, -0.45], r: 0.058, h: 0.16 },
  ];
  for (const sp of spikes) {
    const c = cone(sp.r, sp.h, sp.hi ? hairHi : hairMat, 8);
    c.scale.z = 0.68;
    c.position.set(...sp.pos);
    c.rotation.set(...sp.rot);
    head.add(c);
  }

  return m;
}

// ============================================================================
// 2. ELF — Slender Mage, Long Ears, Blond Hair, Emerald/White Robe, Crystal Staff
// ============================================================================
function buildElf(): HeroModel {
  const m = new HeroModel('elf');
  m.height = 1.12;
  m.hipBaseY = 0.30;
  m.armRestL = [0.05, 0, 0.24];
  m.armRestR = [-0.42, -0.08, -0.16];

  const skin = 0xffe3cc;
  const emerald = toon(0x1ba664);
  const emeraldDark = toon(0x117847);
  const whiteRobe = toon(0xf8f6ee);
  const gold = toon(0xf5c63c);
  const blond = toon(0xf8dc72);
  const blondHi = toon(0xfff1a8);
  const wood = toon(0x7c4a24);

  const bodyRoot = joint(m.root, 0, 0, 0);
  m.bodyRoot = bodyRoot;
  const hip = joint(bodyRoot, 0, m.hipBaseY, 0);
  m.hip = hip;

  // ---- Slender Legs & Emerald/Gold Mage Boots (soles on y = 0) ----
  const makeLeg = (side: -1 | 1) => {
    const leg = joint(hip, side * 0.08, 0, 0);
    const tight = cyl(0.038, 0.034, 0.16, whiteRobe, 10);
    tight.position.y = -0.08;
    const bootShaft = cyl(0.044, 0.038, 0.11, emerald, 12);
    bootShaft.position.y = -0.195;
    const cuff = torus(0.044, 0.008, gold);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = -0.145;
    const foot = box(0.088, 0.068, 0.145, emeraldDark, 0.026);
    foot.position.set(0, -0.255, 0.024);
    const sole = box(0.092, 0.02, 0.15, toon(0x3b2618), 0.006);
    sole.position.set(0, -0.29, 0.024); // bottom at -0.30 -> world y = 0!
    leg.add(tight, bootShaft, cuff, foot, sole);
    return leg;
  };
  m.legL = makeLeg(-1);
  m.legR = makeLeg(1);

  // ---- Layered Flared White & Emerald Robe Skirt ----
  const innerSkirt = lathe(
    [
      [0.195, -0.21],
      [0.178, -0.11],
      [0.125, 0.02],
    ],
    whiteRobe,
    22,
  );
  innerSkirt.scale.z = 0.85;
  hip.add(innerSkirt);

  const skirtGoldHem = torus(0.192, 0.011, gold);
  skirtGoldHem.rotation.x = Math.PI / 2;
  skirtGoldHem.scale.y = 0.85;
  skirtGoldHem.position.y = -0.205;
  hip.add(skirtGoldHem);

  // Emerald outer split robe panels + ornamental front stole
  for (const sx of [-1, 1]) {
    const panel = box(0.115, 0.21, 0.165, emerald, 0.022);
    panel.position.set(sx * 0.105, -0.09, 0);
    panel.rotation.z = -sx * 0.18;
    hip.add(panel);
  }
  const stole = extrude(
    [
      [-0.048, 0.03],
      [0.048, 0.03],
      [0.058, -0.17],
      [0, -0.22],
      [-0.058, -0.17],
    ],
    0.02,
    whiteRobe,
    0.005,
  );
  stole.position.set(0, 0.01, 0.135);
  const stoleTrim = extrude(
    [
      [-0.024, -0.04],
      [0, -0.01],
      [0.024, -0.04],
      [0, -0.13],
    ],
    0.014,
    gold,
    0.003,
  );
  stoleTrim.position.set(0, 0, 0.012);
  stoleTrim.userData.noOutline = true;
  stole.add(stoleTrim);
  hip.add(stole);

  // ---- Slender Torso, Emerald Sash & White/Gold Arcane Mantle ----
  const torso = joint(hip, 0, 0.02, 0);
  m.torso = torso;

  const bodice = lathe(
    [
      [0.105, 0],
      [0.102, 0.08],
      [0.132, 0.20],
      [0.118, 0.27],
      [0.075, 0.29],
    ],
    emerald,
    18,
  );
  bodice.scale.z = 0.8;
  torso.add(bodice);

  // Wide gold-trimmed waist sash
  const sash = cyl(0.118, 0.122, 0.058, emeraldDark, 18);
  sash.scale.z = 0.84;
  sash.position.y = 0.035;
  const sashGold = torus(0.118, 0.011, gold);
  sashGold.rotation.x = Math.PI / 2;
  sashGold.scale.y = 0.84;
  sashGold.position.y = 0.062;
  const sashGem = sphere(0.022, toon(0x38ff9c, { emissive: 0x18cc72, emissiveIntensity: 0.45 }), 10, 8);
  sashGem.position.set(0, 0.038, 0.105);
  torso.add(sash, sashGold, sashGem);

  // Layered White & Gold High Mage Mantle over shoulders
  const mantle = cyl(0.115, 0.168, 0.095, whiteRobe, 20);
  mantle.scale.z = 0.84;
  mantle.position.y = 0.235;
  const mantleHem = torus(0.166, 0.011, gold);
  mantleHem.rotation.x = Math.PI / 2;
  mantleHem.scale.y = 0.84;
  mantleHem.position.y = 0.19;
  const collar = cyl(0.085, 0.105, 0.05, gold, 16);
  collar.position.y = 0.282;
  torso.add(mantle, mantleHem, collar);

  // ---- Flared Robe Sleeves & Tall Crystal Staff ----
  const makeArm = (side: -1 | 1) => {
    const arm = joint(torso, side * 0.148, 0.235, 0);
    const upper = cyl(0.036, 0.058, 0.14, whiteRobe, 12);
    upper.position.set(side * 0.012, -0.075, 0);
    const bellCuff = cyl(0.052, 0.072, 0.075, emerald, 14);
    bellCuff.position.set(side * 0.016, -0.155, 0.006);
    const cuffRim = torus(0.07, 0.008, gold);
    cuffRim.rotation.x = Math.PI / 2;
    cuffRim.position.set(side * 0.016, -0.19, 0.006);

    const hand = joint(arm, side * 0.018, -0.195, 0.012);
    const palm = sphere(0.038, toon(skin), 10, 8);
    hand.add(palm);

    arm.add(upper, bellCuff, cuffRim);
    return { arm, hand };
  };
  const leftA = makeArm(-1);
  const rightA = makeArm(1);
  m.armL = leftA.arm;
  m.handL = leftA.hand;
  m.armR = rightA.arm;
  m.handR = rightA.hand;

  // Tall Wooden & Gold Crystal Staff in handR (with floating emissive crystal + 2 orbiting rings!)
  const staff = new THREE.Group();
  staff.position.set(0, -0.02, 0.02);
  staff.rotation.x = 0.35; // mostly upright with graceful slight tilt forward

  const shaft = cyl(0.019, 0.016, 0.92, wood, 12);
  shaft.position.y = 0.22;
  const buttCap = cone(0.022, 0.055, gold, 10);
  buttCap.rotation.x = Math.PI;
  buttCap.position.y = -0.265;
  staff.add(shaft, buttCap);

  for (const ry of [-0.05, 0.16, 0.38, 0.62]) {
    const band = torus(0.022, 0.006, gold);
    band.rotation.x = Math.PI / 2;
    band.position.y = ry;
    staff.add(band);
  }

  // Ornate Golden Crescent Finial cradling floating mana crystal
  const finial = torus(0.088, 0.016, gold, Math.PI * 1.48);
  finial.rotation.z = -Math.PI * 0.24;
  finial.position.y = 0.755;
  const finialBase = sphere(0.032, gold, 10, 8);
  finialBase.position.y = 0.67;
  staff.add(finial, finialBase);

  const crystalMat = toon(0x52ffc8, { emissive: 0x1ee8a0, emissiveIntensity: 0.7, flat: true });
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.052, 0), crystalMat);
  crystal.scale.set(0.78, 1.38, 0.78);
  crystal.position.y = 0.76;
  staff.add(crystal);
  m.magicCrystal = crystal;

  const ringMat = toon(0xffe670, { emissive: 0xf5b820, emissiveIntensity: 0.4 });
  const r1 = torus(0.072, 0.0055, ringMat);
  r1.position.y = 0.76;
  const r2 = torus(0.095, 0.0045, toon(0x7effdc, { emissive: 0x24e0b0, emissiveIntensity: 0.5 }));
  r2.position.y = 0.76;
  staff.add(r1, r2);
  m.magicRings.push(r1, r2);

  m.handR.add(staff);

  // Subtle mana spark in left palm
  const leftSpark = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.026, 0),
    toon(0x6affd2, { emissive: 0x20e0a0, emissiveIntensity: 0.6, flat: true }),
  );
  leftSpark.position.set(-0.01, -0.02, 0.045);
  m.handL.add(leftSpark);

  // ---- Head, Long Pointed Elf Ears, Flowing Blond Hair & Golden Circlet ----
  const head = joint(torso, 0, 0.285, 0);
  m.head = head;
  buildChibiHeadBase(head, skin, { widthScale: 1.02, mouthKind: 'serene' });
  addEar(head, -1, skin, 'elf', 0.18);
  addEar(head, 1, skin, 'elf', 0.18);
  addChibiEye(head, -0.072, 0.176, 0.166, 0x12a87e, {
    browColor: 0xc89a28,
    browTilt: 0.08,
    browThick: 0.011,
    lashCurve: true,
  });
  addChibiEye(head, 0.072, 0.176, 0.166, 0x12a87e, {
    browColor: 0xc89a28,
    browTilt: 0.08,
    browThick: 0.011,
    lashCurve: true,
  });

  // Golden Crown Dome of blond hair + parted sweeping bangs + cheek locks
  const hairDome = sphere(0.194, blond, 20, 14);
  hairDome.scale.set(1.06, 1.02, 1.02);
  hairDome.position.set(0, 0.215, -0.02);
  head.add(hairDome);

  for (const sx of [-1, 1]) {
    const bang = sphere(0.095, sx > 0 ? blondHi : blond, 14, 10);
    bang.scale.set(1.18, 0.55, 0.55);
    bang.position.set(sx * 0.075, 0.295, 0.138);
    bang.rotation.set(0.25, sx * 0.22, -sx * 0.28);
    head.add(bang);

    // Long front chest-framing locks with gold hair rings!
    const lock = capsule(0.028, 0.22, blond);
    lock.position.set(sx * 0.158, 0.065, 0.095);
    lock.rotation.z = sx * 0.08;
    const hRing = torus(0.03, 0.007, gold);
    hRing.rotation.x = Math.PI / 2;
    hRing.position.set(sx * 0.162, 0.01, 0.095);
    head.add(lock, hRing);
  }

  // Long Flowing Waist-Length Blond Hair on Back (`hairBack` joint sways!)
  const hairBack = joint(head, 0, 0.20, -0.145);
  const hairSheet = extrude(
    [
      [-0.175, 0.05],
      [0.175, 0.05],
      [0.215, -0.34],
      [0.13, -0.44],
      [0, -0.48],
      [-0.13, -0.44],
      [-0.215, -0.34],
    ],
    0.055,
    blond,
    0.018,
  );
  hairBack.add(hairSheet);
  m.hairBack = hairBack;

  // Golden Circlet with Emerald Teardrop Gem on Forehead
  const circlet = torus(0.188, 0.013, gold);
  circlet.rotation.x = Math.PI * 0.47;
  circlet.scale.set(1.04, 0.98, 1);
  circlet.position.set(0, 0.268, 0.006);
  const circletCrest = extrude(
    [
      [0, 0.042],
      [0.032, 0],
      [0, -0.036],
      [-0.032, 0],
    ],
    0.016,
    gold,
    0.004,
  );
  circletCrest.position.set(0, 0.275, 0.192);
  const circletGem = sphere(0.018, toon(0x32ffa4, { emissive: 0x16cc78, emissiveIntensity: 0.6 }), 8, 8);
  circletGem.scale.y = 1.25;
  circletGem.position.set(0, 0.275, 0.204);
  circletGem.userData.noOutline = true;
  head.add(circlet, circletCrest, circletGem);

  return m;
}

// ============================================================================
// 3. DWARF — Stocky, Huge Braided Red Beard, Horned Helm, Tankard, Double Battle Axe
// ============================================================================
function buildDwarf(): HeroModel {
  const m = new HeroModel('dwarf');
  m.height = 1.04;
  m.hipBaseY = 0.22;
  m.armRestL = [0.1, 0.1, 0.3];
  m.armRestR = [-0.22, 0.35, -0.46];

  const skin = 0xf6bc96;
  const iron = toon(0x6e788a);
  const chainmail = toon(0x8d98ab);
  const brightSteel = toon(0xe6eefc);
  const gold = toon(0xf2be34);
  const beardRed = toon(0xc93b14);
  const beardHi = toon(0xe4551e);
  const leather = toon(0x4e2d16);
  const hornIvory = toon(0xf4ead0);

  const bodyRoot = joint(m.root, 0, 0, 0);
  m.bodyRoot = bodyRoot;
  const hip = joint(bodyRoot, 0, m.hipBaseY, 0);
  m.hip = hip;

  // ---- Heavy Iron-Plated Dwarven Boots (soles on y = 0) ----
  const makeLeg = (side: -1 | 1) => {
    const leg = joint(hip, side * 0.125, 0, 0);
    const thigh = cyl(0.068, 0.064, 0.11, chainmail, 12);
    thigh.position.y = -0.055;
    const bootShaft = cyl(0.072, 0.068, 0.095, leather, 12);
    bootShaft.position.y = -0.135;
    const bootCuff = torus(0.071, 0.011, gold);
    bootCuff.rotation.x = Math.PI / 2;
    bootCuff.position.y = -0.09;
    const bootFoot = box(0.135, 0.082, 0.175, iron, 0.032);
    bootFoot.position.set(0, -0.172, 0.025);
    const toeGold = box(0.115, 0.05, 0.065, gold, 0.018);
    toeGold.position.set(0, -0.18, 0.082);
    const sole = box(0.142, 0.024, 0.182, toon(0x281912), 0.008);
    sole.position.set(0, -0.208, 0.025); // bottom at -0.22 -> world y = 0!
    leg.add(thigh, bootShaft, bootCuff, bootFoot, toeGold, sole);
    return leg;
  };
  m.legL = makeLeg(-1);
  m.legR = makeLeg(1);

  // Chainmail hauberk skirt & side armor plates
  const mailSkirt = cyl(0.185, 0.20, 0.11, chainmail, 18);
  mailSkirt.scale.z = 0.84;
  mailSkirt.position.y = -0.01;
  hip.add(mailSkirt);

  for (const sx of [-1, 1]) {
    const tasset = box(0.12, 0.105, 0.185, iron, 0.022);
    tasset.position.set(sx * 0.165, -0.015, 0);
    tasset.rotation.z = -sx * 0.22;
    hip.add(tasset);
  }

  // ---- Wide Stocky Barrel Chest, Belt & Frothy Beer Tankard ----
  const torso = joint(hip, 0, 0.02, 0);
  m.torso = torso;

  const barrelChest = lathe(
    [
      [0.175, 0],
      [0.192, 0.10],
      [0.205, 0.20],
      [0.182, 0.27],
      [0.115, 0.29],
    ],
    iron,
    20,
  );
  barrelChest.scale.z = 0.84;
  torso.add(barrelChest);

  // Gold dwarven rune collar & vertical trim
  const collar = torus(0.148, 0.018, gold);
  collar.rotation.x = Math.PI / 2;
  collar.scale.y = 0.84;
  collar.position.y = 0.258;
  torso.add(collar);

  // Heavy leather belt + Big Golden Anvil/Rune Buckle
  const belt = cyl(0.188, 0.192, 0.062, leather, 20);
  belt.scale.z = 0.86;
  belt.position.y = 0.032;
  const buckle = box(0.11, 0.082, 0.032, gold, 0.012);
  buckle.position.set(0, 0.034, 0.162);
  const buckleInner = box(0.055, 0.042, 0.036, iron, 0.006);
  buckleInner.position.set(0, 0.034, 0.164);
  buckleInner.userData.noOutline = true;
  torso.add(belt, buckle, buckleInner);

  // Frothy Wooden & Gold Tankard hanging on left hip!
  const tankard = new THREE.Group();
  tankard.position.set(-0.195, 0.005, 0.055);
  tankard.rotation.set(0.12, 0.25, 0.26);
  const mugBody = cyl(0.046, 0.052, 0.115, toon(0x8a5228), 12);
  const mugBand1 = torus(0.048, 0.007, gold);
  mugBand1.rotation.x = Math.PI / 2;
  mugBand1.position.y = 0.032;
  const mugBand2 = torus(0.051, 0.007, gold);
  mugBand2.rotation.x = Math.PI / 2;
  mugBand2.position.y = -0.032;
  const mugHandle = torus(0.032, 0.009, gold, Math.PI * 1.1);
  mugHandle.rotation.z = -Math.PI / 2;
  mugHandle.position.set(-0.048, 0, 0);
  const foam = sphere(0.048, toon(0xfffdf6), 10, 8);
  foam.scale.set(1.05, 0.58, 1.05);
  foam.position.y = 0.062;
  tankard.add(mugBody, mugBand1, mugBand2, mugHandle, foam);
  torso.add(tankard);

  // ---- Thick Muscular Arms, Spiked Pauldrons & Massive Double-Bladed Battle Axe ----
  const makeArm = (side: -1 | 1) => {
    const arm = joint(torso, side * 0.225, 0.22, 0);

    const pauldron = sphere(0.095, iron, 14, 10);
    pauldron.scale.set(1.18, 0.82, 1.06);
    pauldron.position.set(side * 0.03, 0.02, 0);
    pauldron.rotation.z = -side * 0.3;
    const pRim = torus(0.092, 0.014, gold, Math.PI * 1.15);
    pRim.rotation.x = Math.PI * 0.48;
    pRim.position.set(side * 0.032, -0.005, 0);
    const pSpike = cone(0.022, 0.065, gold, 8);
    pSpike.position.set(side * 0.055, 0.088, 0);
    pSpike.rotation.z = -side * 0.45;
    arm.add(pauldron, pRim, pSpike);

    const bicep = capsule(0.048, 0.065, toon(skin));
    bicep.position.set(side * 0.022, -0.068, 0);
    const bracer = cyl(0.056, 0.052, 0.085, iron, 12);
    bracer.position.set(side * 0.026, -0.135, 0.008);
    const bracerGold = torus(0.056, 0.009, gold);
    bracerGold.rotation.x = Math.PI / 2;
    bracerGold.position.set(side * 0.026, -0.098, 0.008);

    const hand = joint(arm, side * 0.028, -0.19, 0.015);
    const gauntlet = sphere(0.056, leather, 12, 10);
    const gPlate = box(0.068, 0.042, 0.065, gold, 0.014);
    gPlate.position.set(side * 0.008, 0.006, 0.012);
    hand.add(gauntlet, gPlate);

    arm.add(bicep, bracer, bracerGold);
    return { arm, hand };
  };
  const leftA = makeArm(-1);
  const rightA = makeArm(1);
  m.armL = leftA.arm;
  m.handL = leftA.hand;
  m.armR = rightA.arm;
  m.handR = rightA.hand;

  // Massive Double-Bladed Dwarven Battle Axe in handR!
  const axe = new THREE.Group();
  axe.position.set(0.01, -0.01, 0.025);
  axe.rotation.set(Math.PI * 0.28, 0.18, -0.12);

  const haft = cyl(0.024, 0.026, 0.78, toon(0x5c3418), 10);
  haft.position.y = 0.22;
  const pommelCap = sphere(0.038, gold, 10, 8);
  pommelCap.position.y = -0.18;
  const axeHub = box(0.095, 0.135, 0.068, gold, 0.016);
  axeHub.position.y = 0.48;
  const topSpike = cone(0.028, 0.11, brightSteel, 8);
  topSpike.position.y = 0.65;
  axe.add(haft, pommelCap, axeHub, topSpike);

  for (const sx of [-1, 1]) {
    // Inner forged iron crescent body
    const bladeCore = extrude(
      [
        [sx * 0.03, 0.055],
        [sx * 0.18, 0.135],
        [sx * 0.235, 0.06],
        [sx * 0.245, 0],
        [sx * 0.235, -0.06],
        [sx * 0.18, -0.135],
        [sx * 0.03, -0.055],
      ],
      0.026,
      iron,
      0.007,
    );
    bladeCore.position.y = 0.48;

    // Gleaming bright silver outer cutting edge!
    const bladeEdge = extrude(
      [
        [sx * 0.17, 0.14],
        [sx * 0.255, 0.165],
        [sx * 0.295, 0.075],
        [sx * 0.308, 0],
        [sx * 0.295, -0.075],
        [sx * 0.255, -0.165],
        [sx * 0.17, -0.14],
        [sx * 0.22, -0.05],
        [sx * 0.22, 0.05],
      ],
      0.016,
      brightSteel,
      0.005,
    );
    bladeEdge.position.y = 0.48;
    axe.add(bladeCore, bladeEdge);
  }
  const hubGem = sphere(0.024, toon(0xff5228, { emissive: 0xcc2808, emissiveIntensity: 0.35 }), 8, 8);
  hubGem.position.set(0, 0.48, 0.038);
  hubGem.userData.noOutline = true;
  axe.add(hubGem);
  m.handR.add(axe);

  // ---- Head, Huge Braided Red Beard & Mustache, Horned Iron/Gold Helmet ----
  const head = joint(torso, 0, 0.275, 0);
  m.head = head;
  buildChibiHeadBase(head, skin, { widthScale: 1.12, mouthKind: 'hidden', bigNose: true });
  addChibiEye(head, -0.076, 0.182, 0.172, 0xc86418, {
    browColor: 0xc93b14,
    browTilt: 0.34,
    browThick: 0.026,
  });
  addChibiEye(head, 0.076, 0.182, 0.172, 0xc86418, {
    browColor: 0xc93b14,
    browTilt: 0.34,
    browThick: 0.026,
  });

  // Back/side red hair peeking under helm
  const backHair = sphere(0.195, beardRed, 16, 12);
  backHair.scale.set(1.12, 0.85, 0.98);
  backHair.position.set(0, 0.16, -0.035);
  head.add(backHair);

  // Glorious Braided Red Beard & Sweeping Handlebar Mustache!
  const beard = joint(head, 0, 0.135, 0.135);
  m.beard = beard;

  // Sweeping twin mustache wings
  for (const sx of [-1, 1]) {
    const stache = capsule(0.032, 0.095, beardHi);
    stache.position.set(sx * 0.068, 0.0, 0.048);
    stache.rotation.z = sx * 1.25;
    stache.rotation.y = -sx * 0.22;
    const tip = cone(0.026, 0.055, beardHi, 8);
    tip.position.set(sx * 0.135, 0.015, 0.03);
    tip.rotation.z = -sx * 1.15;
    beard.add(stache, tip);
  }

  // Full upper beard mass
  const beardMass = sphere(0.145, beardRed, 16, 12);
  beardMass.scale.set(1.22, 0.95, 0.72);
  beardMass.position.set(0, -0.065, -0.01);
  beard.add(beardMass);

  // Three sculpted long braids with golden dwarven beard-rings!
  const braidSpecs: { x: number; y: number; z: number; s: number; rotZ: number }[] = [
    { x: 0, y: -0.175, z: 0.025, s: 1.08, rotZ: 0 },
    { x: -0.095, y: -0.155, z: 0.01, s: 0.9, rotZ: -0.14 },
    { x: 0.095, y: -0.155, z: 0.01, s: 0.9, rotZ: 0.14 },
  ];
  for (const br of braidSpecs) {
    const bGroup = new THREE.Group();
    bGroup.position.set(br.x, br.y, br.z);
    bGroup.rotation.z = br.rotZ;
    for (let seg = 0; seg < 3; seg++) {
      const puff = sphere(0.044 * br.s * (1 - seg * 0.12), seg % 2 === 0 ? beardRed : beardHi, 10, 8);
      puff.scale.set(1.05, 0.85, 0.82);
      puff.position.y = -seg * 0.052 * br.s;
      bGroup.add(puff);
    }
    const ring = torus(0.034 * br.s, 0.0085, gold);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -0.128 * br.s;
    const tuft = cone(0.032 * br.s, 0.065 * br.s, beardHi, 8);
    tuft.rotation.x = Math.PI;
    tuft.position.y = -0.165 * br.s;
    bGroup.add(ring, tuft);
    beard.add(bGroup);
  }

  // Heavy Horned Iron & Gold Dwarven Helmet
  const helmGroup = new THREE.Group();
  helmGroup.position.set(0, 0.245, -0.005);

  const dome = sphere(0.202, iron, 20, 14, );
  dome.scale.set(1.13, 0.86, 1.02);
  dome.position.y = 0.02;
  const browRim = cyl(0.228, 0.226, 0.048, gold, 22);
  browRim.scale.set(1.02, 1, 0.92);
  browRim.position.y = -0.01;
  const crestRidge = box(0.044, 0.14, 0.39, gold, 0.012);
  crestRidge.position.set(0, 0.095, 0);
  const noseGuard = box(0.036, 0.072, 0.028, gold, 0.008);
  noseGuard.position.set(0, -0.042, 0.205);
  helmGroup.add(dome, browRim, crestRidge, noseGuard);

  // Two Big Curved Ivory/Bone Horns sweeping outward & upward!
  for (const sx of [-1, 1]) {
    const socket = cyl(0.052, 0.058, 0.036, gold, 12);
    socket.position.set(sx * 0.215, 0.035, 0.01);
    socket.rotation.z = -sx * (Math.PI / 2 - 0.25);

    const hornArc = torus(0.115, 0.042, hornIvory, Math.PI * 0.58);
    hornArc.position.set(sx * 0.21, 0.145, 0.01);
    if (sx > 0) {
      hornArc.rotation.z = -Math.PI * 0.52;
    } else {
      hornArc.rotation.y = Math.PI;
      hornArc.rotation.z = -Math.PI * 0.52;
    }

    const hornTip = cone(0.038, 0.125, toon(0xdcc89e), 10);
    hornTip.position.set(sx * 0.322, 0.195, 0.01);
    hornTip.rotation.z = sx * 0.18;

    helmGroup.add(socket, hornArc, hornTip);
  }
  head.add(helmGroup);

  return m;
}

// ============================================================================
// 4. HALF-ELF — Agile Spellblade/Ranger, Hooded Cloak, Leather, Rapier + Arcane Orb, Bow/Quiver
// ============================================================================
function buildHalfElf(): HeroModel {
  const m = new HeroModel('halfelf');
  m.height = 1.08;
  m.hipBaseY = 0.29;
  m.armRestL = [-0.45, 0.15, 0.26]; // Left palm upturned holding floating arcane orb!
  m.armRestR = [-0.24, -0.14, -0.22]; // Right hand poised with silver rapier!

  const skin = 0xffd9be;
  const cloakBlue = toon(0x3f32ad);
  const cloakViolet = toon(0x5f43dc);
  const leather = toon(0x6b3e22);
  const darkLeather = toon(0x462714);
  const silver = toon(0xe6eefc);
  const gold = toon(0xf2c23c);
  const hairSilver = toon(0xdce2f6);
  const hairShade = toon(0xb8c2e4);

  const bodyRoot = joint(m.root, 0, 0, 0);
  m.bodyRoot = bodyRoot;
  const hip = joint(bodyRoot, 0, m.hipBaseY, 0);
  m.hip = hip;

  // ---- Agile Cuffed Ranger Boots (soles on y = 0) ----
  const makeLeg = (side: -1 | 1) => {
    const leg = joint(hip, side * 0.09, 0, 0);
    const trousers = cyl(0.045, 0.04, 0.15, toon(0x2d2452), 12);
    trousers.position.y = -0.075;
    const bootShaft = cyl(0.05, 0.044, 0.11, leather, 12);
    bootShaft.position.y = -0.185;
    // Folded ranger boot cuff + silver buckle
    const foldCuff = cyl(0.058, 0.05, 0.042, darkLeather, 12);
    foldCuff.position.y = -0.132;
    const strap = box(0.068, 0.018, 0.068, silver, 0.005);
    strap.position.set(0, -0.20, 0.015);
    const bootFoot = box(0.096, 0.072, 0.152, darkLeather, 0.028);
    bootFoot.position.set(0, -0.245, 0.025);
    const sole = box(0.102, 0.022, 0.158, toon(0x26160e), 0.006);
    sole.position.set(0, -0.279, 0.025); // bottom at -0.29 -> world y = 0!
    leg.add(trousers, bootShaft, foldCuff, strap, bootFoot, sole);
    return leg;
  };
  m.legL = makeLeg(-1);
  m.legR = makeLeg(1);

  // Tunic tail & belt pouches
  const tunicSkirt = cyl(0.125, 0.152, 0.12, cloakViolet, 16);
  tunicSkirt.scale.z = 0.84;
  tunicSkirt.position.y = -0.02;
  hip.add(tunicSkirt);

  const pouch = box(0.062, 0.068, 0.048, leather, 0.014);
  pouch.position.set(0.135, 0.01, 0.045);
  pouch.rotation.z = -0.15;
  hip.add(pouch);

  // ---- Fitted Leather Cuirass, Diagonal Baldric Strap, Mantle & Back Quiver/Bow ----
  const torso = joint(hip, 0, 0.025, 0);
  m.torso = torso;

  const cuirass = lathe(
    [
      [0.115, 0],
      [0.118, 0.08],
      [0.146, 0.19],
      [0.132, 0.27],
      [0.085, 0.29],
    ],
    leather,
    18,
  );
  cuirass.scale.z = 0.82;
  torso.add(cuirass);

  // Diagonal chest baldric strap + silver ring buckle
  const baldric = torus(0.145, 0.016, darkLeather);
  baldric.scale.set(0.95, 1.15, 0.88);
  baldric.rotation.set(0.35, 0.45, 0.72);
  baldric.position.set(0, 0.145, 0);
  const chestRing = torus(0.024, 0.006, silver);
  chestRing.position.set(-0.035, 0.165, 0.122);
  torso.add(baldric, chestRing);

  const belt = cyl(0.125, 0.128, 0.044, darkLeather, 18);
  belt.scale.z = 0.85;
  belt.position.y = 0.025;
  const buckle = box(0.062, 0.052, 0.024, silver, 0.008);
  buckle.position.set(0, 0.026, 0.112);
  torso.add(belt, buckle);

  // Royal-Blue & Violet Mantle over Shoulders + Flowing Half-Cloak
  const mantle = cyl(0.115, 0.168, 0.088, cloakBlue, 20);
  mantle.scale.z = 0.86;
  mantle.position.y = 0.24;
  const mantleTrim = torus(0.166, 0.01, gold);
  mantleTrim.rotation.x = Math.PI / 2;
  mantleTrim.scale.y = 0.86;
  mantleTrim.position.y = 0.198;
  const clasp = extrude(
    [
      [0, 0.03],
      [0.026, 0],
      [0, -0.03],
      [-0.026, 0],
    ],
    0.016,
    silver,
    0.004,
  );
  clasp.position.set(0.025, 0.238, 0.132);
  const claspGem = sphere(0.015, toon(0xb266ff, { emissive: 0x7a28ee, emissiveIntensity: 0.5 }), 8, 8);
  claspGem.position.set(0.025, 0.238, 0.144);
  claspGem.userData.noOutline = true;
  torso.add(mantle, mantleTrim, clasp, claspGem);

  // Flowing Royal-Blue/Violet Cloak on Back (`cape` joint)
  const cape = joint(torso, 0, 0.255, -0.105);
  const cloakCloth = extrude(
    [
      [-0.14, 0],
      [0.14, 0],
      [0.21, -0.38],
      [-0.04, -0.44],
      [-0.22, -0.36],
    ],
    0.022,
    cloakBlue,
    0.008,
  );
  const cloakLining = extrude(
    [
      [-0.22, -0.345],
      [-0.04, -0.425],
      [0.21, -0.365],
      [0.214, -0.388],
      [-0.04, -0.452],
      [-0.224, -0.368],
    ],
    0.025,
    gold,
    0.004,
  );
  cape.add(cloakCloth, cloakLining);
  m.cape = cape;

  // Quiver with 3 Feathered Arrows + Recurve Ranger Bow on Back!
  const backGear = new THREE.Group();
  backGear.position.set(0, 0.15, -0.135);

  const quiver = cyl(0.045, 0.036, 0.28, leather, 12);
  quiver.position.set(-0.065, 0.05, -0.025);
  quiver.rotation.z = 0.42;
  const qRim = torus(0.046, 0.008, gold);
  qRim.rotation.x = Math.PI / 2;
  qRim.position.y = 0.138;
  quiver.add(qRim);

  // 3 arrow shafts + crisp white/cyan fletchings peeking above left shoulder!
  for (const [ax, az] of [
    [-0.014, 0],
    [0.012, 0.01],
    [0.004, -0.014],
  ]) {
    const shaft = cyl(0.005, 0.005, 0.14, toon(0xd8b47c), 6);
    shaft.position.set(ax, 0.19, az);
    const fletch = box(0.026, 0.045, 0.006, toon(0x7ef6ff), 0.002);
    fletch.position.set(ax, 0.245, az);
    const fletch2 = box(0.006, 0.045, 0.026, toon(0xffffff), 0.002);
    fletch2.position.set(ax, 0.245, az);
    quiver.add(shaft, fletch, fletch2);
  }
  backGear.add(quiver);

  // Slung Recurve Bow + Bowstring
  const bow = new THREE.Group();
  bow.position.set(0.03, 0.02, -0.045);
  bow.rotation.z = -0.52;
  const bowArc = torus(0.24, 0.015, toon(0x8c5226), Math.PI * 0.88);
  bowArc.rotation.z = -Math.PI * 0.44;
  bowArc.position.x = -0.08;
  const bowGrip = cyl(0.02, 0.02, 0.08, silver, 8);
  bowGrip.position.set(0.16, 0, 0);
  const bowString = cyl(0.003, 0.003, 0.46, toon(0xeee8d8), 6);
  bowString.position.set(-0.035, 0, 0);
  bowString.userData.noOutline = true;
  bow.add(bowArc, bowGrip, bowString);
  backGear.add(bow);
  torso.add(backGear);

  // ---- Arms, Silver Rapier (Right) & Glowing Arcane Orb (Left) ----
  const makeArm = (side: -1 | 1) => {
    const arm = joint(torso, side * 0.162, 0.23, 0);
    const sleeve = capsule(0.036, 0.08, cloakViolet);
    sleeve.position.set(side * 0.014, -0.075, 0);
    const bracer = cyl(0.044, 0.038, 0.085, leather, 12);
    bracer.position.set(side * 0.018, -0.145, 0.008);
    const cuff = torus(0.044, 0.008, silver);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(side * 0.018, -0.105, 0.008);

    const hand = joint(arm, side * 0.02, -0.198, 0.014);
    const glove = sphere(0.042, darkLeather, 10, 8);
    hand.add(glove);

    arm.add(sleeve, bracer, cuff);
    return { arm, hand };
  };
  const leftA = makeArm(-1);
  const rightA = makeArm(1);
  m.armL = leftA.arm;
  m.handL = leftA.hand;
  m.armR = rightA.arm;
  m.handR = rightA.hand;

  // Silver Rapier with Swept Basket Hilt in handR
  const rapier = new THREE.Group();
  rapier.position.set(0, -0.01, 0.025);
  rapier.rotation.x = Math.PI * 0.38;

  const rGrip = cyl(0.014, 0.014, 0.095, cloakViolet, 8);
  const rPommel = sphere(0.024, gold, 10, 8);
  rPommel.position.y = -0.058;
  // Cup & swept guard
  const cup = sphere(0.052, silver, 14, 10);
  cup.scale.set(1, 0.55, 1);
  cup.position.y = 0.048;
  const knuckleBow = torus(0.052, 0.008, gold, Math.PI * 1.1);
  knuckleBow.rotation.z = -Math.PI * 0.55;
  knuckleBow.position.set(0, 0.005, 0.01);
  const crossQuillon = cyl(0.007, 0.007, 0.16, silver, 8);
  crossQuillon.rotation.z = Math.PI / 2;
  crossQuillon.position.y = 0.042;
  const rBlade = cone(0.019, 0.54, toon(0xf2f7ff), 8);
  rBlade.scale.z = 0.55;
  rBlade.position.y = 0.335;
  rapier.add(rGrip, rPommel, cup, knuckleBow, crossQuillon, rBlade);
  m.handR.add(rapier);

  // Floating Glowing Arcane Orb above upturned Left Hand (`handL`)!
  const orbHolder = new THREE.Group();
  orbHolder.position.set(-0.015, 0.075, 0.055);
  const orbCore = sphere(
    0.048,
    toon(0xb86eff, { emissive: 0x7e2cff, emissiveIntensity: 0.78 }),
    16,
    12,
  );
  orbHolder.add(orbCore);
  m.magicCrystal = orbHolder;

  const aRing1 = torus(0.072, 0.0055, toon(0xe5c4ff, { emissive: 0xa458ff, emissiveIntensity: 0.55 }));
  const aRing2 = torus(0.086, 0.0045, toon(0x74e8ff, { emissive: 0x28b8ff, emissiveIntensity: 0.5 }));
  orbHolder.add(aRing1, aRing2);
  m.magicRings.push(aRing1, aRing2);
  m.handL.add(orbHolder);

  // ---- Head, Medium Pointed Ears, Silver-Lavender Hair & Royal-Blue/Violet Hood ----
  const head = joint(torso, 0, 0.285, 0);
  m.head = head;
  buildChibiHeadBase(head, skin, { widthScale: 1.04, mouthKind: 'smirk' });
  addEar(head, -1, skin, 'halfelf', 0.178);
  addEar(head, 1, skin, 'halfelf', 0.178);
  addChibiEye(head, -0.073, 0.176, 0.167, 0x8e44ff, { browColor: 0x6e78a8, browTilt: 0.2 });
  addChibiEye(head, 0.073, 0.176, 0.167, 0x8e44ff, { browColor: 0x6e78a8, browTilt: 0.2 });

  // Swept Silver-Lavender Hair peeking beneath the ranger hood
  const hairCap = sphere(0.188, hairSilver, 18, 14);
  hairCap.scale.set(1.05, 0.98, 0.98);
  hairCap.position.set(0, 0.21, -0.01);
  head.add(hairCap);

  // Asymmetrical stylish bangs & side locks
  const bangMain = cone(0.062, 0.155, hairSilver, 10);
  bangMain.scale.z = 0.52;
  bangMain.position.set(0.035, 0.255, 0.172);
  bangMain.rotation.set(2.55, 0.15, 0.42);
  const bangSide = cone(0.048, 0.135, hairShade, 8);
  bangSide.scale.z = 0.52;
  bangSide.position.set(-0.065, 0.258, 0.168);
  bangSide.rotation.set(2.62, -0.1, -0.35);
  head.add(bangMain, bangSide);

  for (const sx of [-1, 1]) {
    const sideTuft = cone(0.04, 0.14, hairSilver, 8);
    sideTuft.scale.z = 0.55;
    sideTuft.position.set(sx * 0.155, 0.14, 0.11);
    sideTuft.rotation.set(3.0, 0, -sx * 0.12);
    head.add(sideTuft);
  }

  // Open Peaked Royal-Blue & Violet Hood framing crown & back of head (keeps face & ears 100% clear!)
  const hood = new THREE.Group();
  hood.position.set(0, 0.21, -0.032);

  const hoodShell = new THREE.Mesh(
    new THREE.SphereGeometry(0.212, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.68),
    toon(0x3f32ad, { side: THREE.DoubleSide }),
  );
  hoodShell.scale.set(1.08, 1.04, 1.08);
  hoodShell.rotation.x = -0.38;
  // Gold-trimmed hood opening arch framing hair
  const hoodBrim = torus(0.198, 0.015, gold, Math.PI * 1.18);
  hoodBrim.rotation.z = -Math.PI * 0.09;
  hoodBrim.rotation.x = -0.22;
  hoodBrim.position.set(0, 0.025, 0.108);
  // Pointed ranger hood tail in back
  const hoodPoint = cone(0.095, 0.22, cloakViolet, 12);
  hoodPoint.position.set(0, 0.08, -0.225);
  hoodPoint.rotation.x = -1.18;
  hood.add(hoodShell, hoodBrim, hoodPoint);
  head.add(hood);

  return m;
}

/**
 * Factory for the 4 playable Sugoro Quest chibi heroes (~1.0 unit tall, feet at y=0, facing +Z).
 */
export function createHero(cls: HeroClass): Model {
  let m: HeroModel;
  switch (cls) {
    case 'fighter':
      m = buildFighter();
      break;
    case 'elf':
      m = buildElf();
      break;
    case 'dwarf':
      m = buildDwarf();
      break;
    case 'halfelf':
      m = buildHalfElf();
      break;
  }
  addOutlines(m.root, 0.016, 0.019);
  shadowAll(m.root);
  m.play('idle');
  return m;
}
