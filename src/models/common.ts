/**
 * Shared modelling toolkit + animation contract for every procedural 3D model in the game.
 *
 * STYLE GUIDE (all model authors must follow):
 *  - Cel-shaded look: use `toon(color)` materials (MeshToonMaterial + 4-step gradient) and call
 *    `addOutlines(root)` once at the end of construction for the black ink outline (inverted hull).
 *  - Saturated, FC/16-bit inspired palettes; chunky, readable silhouettes; lots of small detail
 *    pieces (belts, buckles, rivets, eyes w/ highlights, teeth, claws, gems, trims...).
 *  - Units: 1 unit ≈ 1 board tile. A humanoid hero stands ~1.0 tall. Regular monsters 0.8–1.6 tall,
 *    bosses 2.0–3.5 tall. Feet / bottom on y = 0. Model faces +Z (toward camera by default).
 *  - Every mesh: castShadow = true (use `shadowAll(root)`).
 *  - No textures loaded from disk. Canvas textures generated at runtime are fine.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export { RoundedBoxGeometry };

export type AnimName = 'idle' | 'walk' | 'attack' | 'cast' | 'hurt' | 'victory' | 'die';

/**
 * Procedural animation handle. `root` is placed in the scene by the game; the model must only animate
 * its own children (never move `root` itself – the game owns root position/rotation/scale).
 */
export class Model {
  root = new THREE.Group();
  anim: AnimName = 'idle';
  /** seconds since current anim started */
  animTime = 0;
  /** seconds since creation */
  time = 0;
  /** height of the model's head/top, used for UI anchors (damage numbers etc.) */
  height = 1;
  private onceDone?: () => void;
  /** duration of one-shot anims (attack/cast/hurt/die). `walk`, `idle`, `victory` loop. */
  durations: Record<AnimName, number> = {
    idle: 0, walk: 0, attack: 0.6, cast: 0.9, hurt: 0.45, victory: 0, die: 1.0,
  };

  /** Play an animation. One-shot anims return to idle afterwards (except 'die' which holds). */
  play(name: AnimName, onDone?: () => void) {
    this.anim = name;
    this.animTime = 0;
    this.onceDone = onDone;
    this.reset();
  }

  update(dt: number) {
    this.time += dt;
    this.animTime += dt;
    const d = this.durations[this.anim];
    let p = d > 0 ? Math.min(1, this.animTime / d) : 0;
    this.pose(this.anim, p, this.animTime, this.time);
    if (d > 0 && this.animTime >= d) {
      const cb = this.onceDone;
      this.onceDone = undefined;
      if (this.anim !== 'die') this.play('idle');
      cb?.();
    }
  }

  /** Override: restore neutral pose of joints. */
  protected reset() {}
  /**
   * Override: pose joints for animation `name`.
   * @param p normalized progress 0..1 for one-shot anims (0 for loops)
   * @param at seconds into this anim
   * @param t global seconds (use for breathing / bobbing)
   */
  protected pose(_name: AnimName, _p: number, _at: number, _t: number) {}
}

// ---------------------------------------------------------------- materials

let _grad: THREE.DataTexture | null = null;
export function toonGradient(): THREE.DataTexture {
  if (_grad) return _grad;
  const data = new Uint8Array([70, 70, 70, 255, 140, 140, 140, 255, 210, 210, 210, 255, 255, 255, 255, 255]);
  _grad = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  _grad.minFilter = THREE.NearestFilter;
  _grad.magFilter = THREE.NearestFilter;
  _grad.generateMipmaps = false;
  _grad.needsUpdate = true;
  return _grad;
}

const _matCache = new Map<string, THREE.MeshToonMaterial>();
/** Cached cel material. opts.emissive for glowing bits (eyes, gems, magic). */
export function toon(color: THREE.ColorRepresentation, opts: { emissive?: THREE.ColorRepresentation; emissiveIntensity?: number; transparent?: boolean; opacity?: number; side?: THREE.Side; flat?: boolean } = {}) {
  const key = JSON.stringify([new THREE.Color(color).getHex(), opts.emissive !== undefined ? new THREE.Color(opts.emissive).getHex() : null, opts.emissiveIntensity, opts.transparent, opts.opacity, opts.side, opts.flat]);
  let m = _matCache.get(key);
  if (!m) {
    m = new THREE.MeshToonMaterial({
      color,
      gradientMap: toonGradient(),
      emissive: opts.emissive ?? 0x000000,
      emissiveIntensity: opts.emissiveIntensity ?? 1,
      transparent: opts.transparent ?? false,
      opacity: opts.opacity ?? 1,
      side: opts.side ?? THREE.FrontSide,
    });
    if (opts.flat) (m as unknown as { flatShading: boolean }).flatShading = true;
    _matCache.set(key, m);
  }
  return m;
}

/** Non-shared material (for things you'll tween, e.g. opacity fades / flashing). */
export function toonUnique(color: THREE.ColorRepresentation, opts: Parameters<typeof toon>[1] = {}) {
  return toon(color, opts).clone();
}

const outlineMat = new THREE.MeshBasicMaterial({ color: 0x14101c, side: THREE.BackSide });

/**
 * Adds inverted-hull ink outlines to every Mesh under root (skips meshes with userData.noOutline,
 * Sprites, transparent meshes, and meshes smaller than minSize). thickness is in world units.
 */
export function addOutlines(root: THREE.Object3D, thickness = 0.018, minSize = 0.02) {
  const meshes: THREE.Mesh[] = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || m.userData.noOutline || m.userData.isOutline) return;
    const mat = m.material as THREE.Material;
    if ((mat as any).transparent) return;
    meshes.push(m);
  });
  for (const m of meshes) {
    m.geometry.computeBoundingSphere();
    const r = m.geometry.boundingSphere!.radius;
    if (r < minSize) continue;
    const o = new THREE.Mesh(m.geometry, outlineMat);
    o.userData.isOutline = true;
    // scale relative to local size; account for parent world scale roughly
    const ws = new THREE.Vector3();
    m.getWorldScale(ws);
    const s = 1 + thickness / Math.max(0.0001, r * ((ws.x + ws.y + ws.z) / 3));
    o.scale.setScalar(s);
    // scale around bounding-sphere centre so off-centre geometry stays aligned
    const c = m.geometry.boundingSphere!.center;
    o.position.copy(c).multiplyScalar(1 - s);
    o.castShadow = false;
    o.receiveShadow = false;
    m.add(o);
  }
}

export function shadowAll(root: THREE.Object3D, receive = false) {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && !m.userData.isOutline) {
      m.castShadow = true;
      m.receiveShadow = receive;
    }
  });
}

// ---------------------------------------------------------------- geometry helpers

export function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
}

export function box(w: number, h: number, d: number, mat: THREE.Material, r = 0) {
  const geo = r > 0 ? new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2, h / 2, d / 2)) : new THREE.BoxGeometry(w, h, d);
  return new THREE.Mesh(geo, mat);
}

export function sphere(r: number, mat: THREE.Material, ws = 20, hs = 14) {
  return new THREE.Mesh(new THREE.SphereGeometry(r, ws, hs), mat);
}

export function cyl(rt: number, rb: number, h: number, mat: THREE.Material, seg = 16) {
  return new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
}

export function cone(r: number, h: number, mat: THREE.Material, seg = 16) {
  return new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), mat);
}

export function capsule(r: number, len: number, mat: THREE.Material) {
  return new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, 14), mat);
}

export function torus(r: number, tube: number, mat: THREE.Material, arc = Math.PI * 2) {
  return new THREE.Mesh(new THREE.TorusGeometry(r, tube, 10, 24, arc), mat);
}

/** Lathe from [radius, y] profile points. */
export function lathe(points: [number, number][], mat: THREE.Material, seg = 24) {
  return new THREE.Mesh(new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), seg), mat);
}

/** Extruded 2D shape (points in XY), depth along Z, centered on Z. */
export function extrude(points: [number, number][], depth: number, mat: THREE.Material, bevel = 0.01) {
  const s = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 });
  g.translate(0, 0, -depth / 2);
  return new THREE.Mesh(g, mat);
}

/** A pivot group positioned at (x,y,z) – use as joint. Children hang from it. */
export function joint(parent: THREE.Object3D, x = 0, y = 0, z = 0): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

/** Cartoon eye: white sclera + pupil + specular highlight. Faces +Z. */
export function eye(r: number, pupilColor: THREE.ColorRepresentation = 0x1a1020, white: THREE.ColorRepresentation = 0xffffff): THREE.Group {
  const g = new THREE.Group();
  const s = sphere(r, toon(white), 16, 12);
  s.scale.z = 0.6;
  g.add(s);
  const p = sphere(r * 0.55, toon(pupilColor), 12, 10);
  p.position.z = r * 0.42;
  p.scale.z = 0.5;
  p.userData.noOutline = true;
  g.add(p);
  const h = sphere(r * 0.18, new THREE.MeshBasicMaterial({ color: 0xffffff }), 8, 6);
  h.position.set(r * 0.2, r * 0.22, r * 0.62);
  h.userData.noOutline = true;
  g.add(h);
  return g;
}

export const ease = {
  outBack: (x: number) => 1 + 2.70158 * Math.pow(x - 1, 3) + 1.70158 * Math.pow(x - 1, 2),
  inOut: (x: number) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2),
  out: (x: number) => 1 - (1 - x) * (1 - x),
  in: (x: number) => x * x,
  /** 0→1→0 bell */
  bell: (x: number) => Math.sin(Math.PI * Math.min(1, Math.max(0, x))),
};
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
