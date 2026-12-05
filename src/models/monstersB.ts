/**
 * Monsters B — stages 4 (sea), 5 (snow) and 6 (dark castle), incl. bosses Kraken, Ice Dragon
 * and the final boss, the Dark Lord.
 *
 *   createMonsterB(id) -> Model | null
 *   MONSTERS_B: MonsterId[]
 */
import * as THREE from 'three';
import {
  Model, AnimName, toon, addOutlines, shadowAll, box, sphere, cyl, cone, capsule, torus, lathe, extrude, joint, eye, ease, lerp,
} from './common';
import type { MonsterId } from './types';

// ============================================================== small helpers

const PI = Math.PI;
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
/** 0..1 sub-range of p */
const seg = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));
const sin = Math.sin, cos = Math.cos;

/** place o under parent at position/rotation */
function at<T extends THREE.Object3D>(o: T, parent: THREE.Object3D, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): T {
  o.position.set(x, y, z);
  o.rotation.set(rx, ry, rz);
  parent.add(o);
  return o;
}
/** scale helper */
function sc<T extends THREE.Object3D>(o: T, x: number, y = x, z = x): T {
  o.scale.set(x, y, z);
  return o;
}
function noOL<T extends THREE.Object3D>(o: T): T {
  o.traverse((c) => (c.userData.noOutline = true));
  return o;
}
function glowMat(color: THREE.ColorRepresentation, intensity = 1.4, opacity?: number) {
  return toon(color, { emissive: color, emissiveIntensity: intensity, transparent: opacity !== undefined, opacity: opacity ?? 1 });
}
function basic(color: THREE.ColorRepresentation, opacity = 1) {
  return new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });
}
function ico(r: number, mat: THREE.Material, detail = 0) {
  return new THREE.Mesh(new THREE.IcosahedronGeometry(r, detail), mat);
}
function dodeca(r: number, mat: THREE.Material) {
  return new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), mat);
}
function octa(r: number, mat: THREE.Material) {
  return new THREE.Mesh(new THREE.OctahedronGeometry(r, 0), mat);
}
/** tube along a curve of points */
function tube(pts: [number, number, number][], r: number, mat: THREE.Material, segs = 16) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
  return new THREE.Mesh(new THREE.TubeGeometry(c, segs, r, 6, false), mat);
}
/** tapered horn: chain of cones following a curve (single merged lathe-ish via tube with radius taper) */
function horn(pts: [number, number, number][], r0: number, mat: THREE.Material, segs = 14) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
  const g = new THREE.TubeGeometry(curve, segs, 1, 8, false);
  // taper radius along length
  const pos = g.attributes.position as THREE.BufferAttribute;
  const radial = 8 + 1;
  const v = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) {
    const tt = i / segs;
    const center = curve.getPointAt(tt);
    const r = r0 * Math.max(0.04, 1 - tt);
    for (let j = 0; j < radial; j++) {
      const idx = i * radial + j;
      v.fromBufferAttribute(pos, idx).sub(center).multiplyScalar(r).add(center);
      pos.setXYZ(idx, v.x, v.y, v.z);
    }
  }
  g.computeVertexNormals();
  return new THREE.Mesh(g, mat);
}

/** A chain of joints along local +Y, each with a capsule segment. Returns the joints (first is at origin of parent). */
function chain(parent: THREE.Object3D, n: number, len: number, r0: number, r1: number, mat: THREE.Material | ((i: number) => THREE.Material), opts: { lenTaper?: number; shape?: 'capsule' | 'sphere' | 'cone' } = {}): THREE.Group[] {
  const js: THREE.Group[] = [];
  let p = parent;
  let l = len;
  for (let i = 0; i < n; i++) {
    const j = joint(p, 0, i === 0 ? 0 : (js.length ? (js[i - 1].userData.len as number) : 0), 0);
    j.userData.len = l;
    const r = lerp(r0, r1, n > 1 ? i / (n - 1) : 0);
    const m = typeof mat === 'function' ? mat(i) : mat;
    let s: THREE.Mesh;
    if (opts.shape === 'sphere') {
      s = sc(sphere(r, m, 12, 10), 1, (l * 0.62) / r, 1);
    } else if (opts.shape === 'cone' && i === n - 1) {
      s = cone(r, l * 1.2, m, 10);
    } else {
      s = capsule(r, Math.max(0.001, l - r * 0.6), m);
    }
    s.position.y = l / 2;
    j.add(s);
    js.push(j);
    p = j;
    l *= opts.lenTaper ?? 1;
  }
  return js;
}

/** Thin extruded membrane (wings etc.). */
function membrane(pts: [number, number][], mat: THREE.Material, depth = 0.02) {
  return extrude(pts, depth, mat, 0.004);
}

/** Bat-wing outline in XY: arm along +X from origin, scalloped trailing edge below. */
function batWingPts(span: number, height: number, scallops = 3, up = 0.25): [number, number][] {
  const pts: [number, number][] = [[0, 0.06 * height]];
  // leading edge to tip
  pts.push([span * 0.45, height * (0.25 + up)]);
  pts.push([span, height * (0.15 + up)]);
  // trailing scallops back toward body
  const tips: [number, number][] = [];
  for (let i = 0; i <= scallops; i++) {
    const t = i / scallops;
    tips.push([span * (1 - t * 0.92), lerp(height * (0.1 + up), -height * 0.85, Math.sin(t * PI * 0.5)) * (1 - t * 0.35)]);
  }
  for (let i = 0; i < tips.length - 1; i++) {
    const a = tips[i], b = tips[i + 1];
    pts.push(a);
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    pts.push([mx - span * 0.02, my + height * 0.18]);
  }
  pts.push(tips[tips.length - 1]);
  pts.push([0, -height * 0.25]);
  return pts;
}

// ============================================================== base class

interface MatRec { m: THREE.Material; e?: THREE.Color; op: number; tr: boolean }

/**
 * Base class: captures the rest pose of every node at finish() and restores it at the start of each
 * pose(), so per-anim code can be written additively. Also clones materials per instance so hurt
 * flashing / death fading never leaks into other models.
 */
class MonsterB extends Model {
  private rest: { o: THREE.Object3D; p: THREE.Vector3; r: THREE.Euler; s: THREE.Vector3; v: boolean }[] = [];
  private mats: MatRec[] = [];
  private curFlash = -1;
  private curFade = -1;
  private flashColor = new THREE.Color(0xff5040);
  /** meshes whose (cloned) material emissiveIntensity pulses */
  protected pulses: { m: THREE.MeshToonMaterial; base: number; amp: number; speed: number; ph: number }[] = [];
  protected pulseMeshes: { mesh: THREE.Mesh; amp: number; speed: number; ph: number }[] = [];

  constructor(height: number) {
    super();
    this.height = height;
  }

  protected pulse(mesh: THREE.Mesh, amp = 0.5, speed = 3, ph = 0) {
    this.pulseMeshes.push({ mesh, amp, speed, ph });
    return mesh;
  }

  protected finish(outline = 0.018) {
    addOutlines(this.root, outline);
    shadowAll(this.root);
    const map = new Map<THREE.Material, THREE.Material>();
    this.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const mat = m.material as THREE.Material;
      let c = map.get(mat);
      if (!c) {
        c = mat.clone();
        map.set(mat, c);
        const e = (c as THREE.MeshToonMaterial).emissive;
        this.mats.push({ m: c, e: e ? e.clone() : undefined, op: c.opacity, tr: c.transparent });
      }
      m.material = c;
      if (m.userData.noShadow) m.castShadow = false;
    });
    for (const pm of this.pulseMeshes) {
      const mt = pm.mesh.material as THREE.MeshToonMaterial;
      if (!this.pulses.find((x) => x.m === mt)) this.pulses.push({ m: mt, base: mt.emissiveIntensity, amp: pm.amp, speed: pm.speed, ph: pm.ph });
    }
    this.root.traverse((o) => {
      if (o === this.root || o.userData.isOutline) return;
      this.rest.push({ o, p: o.position.clone(), r: o.rotation.clone(), s: o.scale.clone(), v: o.visible });
    });
  }

  protected setFlash(k: number, color?: THREE.ColorRepresentation) {
    if (color !== undefined) this.flashColor.set(color);
    if (k === this.curFlash && color === undefined) return;
    this.curFlash = k;
    for (const r of this.mats) {
      const em = (r.m as THREE.MeshToonMaterial).emissive;
      if (!em || !r.e) continue;
      em.copy(r.e).lerp(this.flashColor, k);
    }
  }

  protected setFade(a: number) {
    if (a === this.curFade) return;
    this.curFade = a;
    for (const r of this.mats) {
      const tr = r.tr || a < 1;
      if (tr !== r.m.transparent) {
        r.m.transparent = tr;
        r.m.needsUpdate = true;
      }
      r.m.opacity = r.op * a;
    }
  }

  protected override reset() {
    this.curFlash = -1;
  }

  protected override pose(name: AnimName, p: number, at: number, t: number) {
    for (const r of this.rest) {
      r.o.position.copy(r.p);
      r.o.rotation.copy(r.r);
      r.o.scale.copy(r.s);
      r.o.visible = r.v;
    }
    let flash = 0;
    let fade = 1;
    if (name === 'hurt') flash = (1 - p) * (Math.sin(at * 45) > 0 ? 0.85 : 0.25);
    if (name === 'die') fade = 1 - seg(p, 0.6, 1);
    this.setFlash(flash);
    this.setFade(fade);
    for (const pl of this.pulses) pl.m.emissiveIntensity = Math.max(0, pl.base + pl.amp * Math.sin(t * pl.speed + pl.ph));
    this.animate(name, p, at, t);
  }

  /** Override in subclasses. Rest pose already restored. */
  protected animate(_name: AnimName, _p: number, _at: number, _t: number) {}
}

/** sway a chain: rotation about x (and optional z) with travelling wave */
function wave(js: THREE.Object3D[], t: number, amp: number, freq: number, phase: number, lag = 0.6, axis: 'x' | 'z' = 'x', bias = 0) {
  for (let i = 0; i < js.length; i++) {
    const k = (i + 1) / js.length;
    js[i].rotation[axis] += bias + amp * k * Math.sin(t * freq + phase - i * lag);
  }
}

// ============================================================== palettes

const INK = 0x1a1020;
const GOLD = 0xf0c040;
const GOLD_D = 0xb8862a;
const BONE = 0xf2ead2;

// ============================================================== STAGE 4 — SEA

class Crab extends MonsterB {
  body: THREE.Group; base: THREE.Group;
  clawL: THREE.Group[]; clawR: THREE.Group[];
  legs: { hip: THREE.Group; knee: THREE.Group; side: number; i: number }[] = [];
  stalks: THREE.Group[] = [];
  bubbles: THREE.Mesh[] = [];
  constructor() {
    super(0.95);
    const red = toon(0xe0442c), redD = toon(0xa82a1e), cream = toon(0xf6d6a8), spot = toon(0xff8a5a), black = toon(INK);
    this.base = joint(this.root);
    const body = (this.body = joint(this.base, 0, 0.42, 0));
    // carapace
    at(sc(sphere(0.42, red, 28, 18), 1.3, 0.62, 1.0), body, 0, 0.04, 0);
    at(sc(sphere(0.4, cream, 24, 14), 1.22, 0.4, 0.94), body, 0, -0.08, 0.02);
    // rim ridge
    at(sc(torus(0.4, 0.045, redD), 1.3, 1.0, 1), body, 0, -0.01, 0, PI / 2);
    // shell plates / bumps
    for (let i = 0; i < 7; i++) {
      const a = (i / 6 - 0.5) * 1.6;
      at(sc(sphere(0.07, spot, 10, 8), 1, 0.6, 1), body, sin(a) * 0.32, 0.24 - Math.abs(a) * 0.03, cos(a) * 0.1 - 0.05);
    }
    at(sc(sphere(0.1, spot, 12, 8), 1.4, 0.5, 1), body, 0, 0.28, -0.12);
    // front-rim spikes
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) / 8 - 0.5) * 2.4;
      const x = sin(a) * 0.52, z = cos(a) * 0.38;
      at(cone(0.04, 0.11, redD, 8), body, x, 0.02, z, PI / 2, 0, -a).rotation.set(PI / 2 - 0.2, 0, -a * 0.9);
    }
    // mouth & mandibles
    at(sc(box(0.22, 0.04, 0.04, black, 0.015), 1), body, 0, -0.08, 0.38);
    for (const s of [-1, 1]) at(sc(sphere(0.045, redD, 10, 8), 1, 1.4, 0.8), body, s * 0.07, -0.12, 0.37);
    // eye stalks
    for (const s of [-1, 1]) {
      const st = joint(body, s * 0.12, 0.16, 0.26);
      at(cyl(0.028, 0.035, 0.22, redD, 8), st, 0, 0.11, 0);
      at(sc(sphere(0.07, red, 12, 10), 1, 1.1, 1), st, 0, 0.24, 0);
      at(eye(0.06), st, 0, 0.25, 0.035);
      this.stalks.push(st);
    }
    // claws
    const mkClaw = (s: number) => {
      const sh = joint(body, s * 0.46, -0.02, 0.16);
      at(cyl(0.06, 0.07, 0.22, red, 10), sh, s * 0.1, 0, 0.02, 0, 0, s * PI / 2);
      const el = joint(sh, s * 0.21, 0, 0.02);
      at(sphere(0.075, redD, 12, 10), el);
      at(cyl(0.065, 0.075, 0.22, red, 10), el, 0, 0.02, 0.1, PI / 2 - 0.3, 0, 0);
      const hand = joint(el, 0, 0.06, 0.22);
      // palm
      at(sc(sphere(0.16, red, 18, 12), 0.95, 0.85, 1.25), hand, 0, 0, 0.08);
      at(sc(sphere(0.07, spot, 10, 8), 1, 0.5, 1), hand, s * 0.07, 0.11, 0.06);
      // fixed finger
      const ff = at(sc(cone(0.085, 0.28, red, 12), 1, 1, 0.7), hand, s * -0.03, -0.04, 0.3, PI / 2 + 0.25, 0, 0);
      ff.rotation.z = 0;
      for (let k = 0; k < 3; k++) at(cone(0.018, 0.04, cream, 6), hand, s * -0.03, 0.0 - k * 0.0, 0.22 + k * 0.06, 0, 0, 0);
      // moving finger (jaw)
      const jaw = joint(hand, s * 0.02, 0.06, 0.12);
      at(sc(cone(0.075, 0.26, redD, 12), 1, 1, 0.7), jaw, 0, 0.04, 0.14, PI / 2 - 0.3, 0, 0);
      for (let k = 0; k < 3; k++) at(cone(0.016, 0.035, cream, 6), jaw, 0, -0.005, 0.08 + k * 0.05, PI, 0, 0);
      return [sh, el, hand, jaw];
    };
    this.clawL = mkClaw(-1);
    this.clawR = mkClaw(1);
    // legs: 3 per side
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const hip = joint(body, s * 0.42, -0.06, 0.06 - i * 0.16);
        hip.rotation.z = s * (PI / 2 + 0.55);
        hip.rotation.y = s * (i - 1) * 0.35;
        at(capsule(0.04, 0.22, red), hip, 0, -0.14, 0);
        const knee = joint(hip, 0, -0.28, 0);
        knee.rotation.z = -s * 2.0;
        at(sphere(0.05, redD, 10, 8), knee);
        at(cone(0.042, 0.48, red, 10), knee, 0, -0.24, 0, PI, 0, 0);
        this.legs.push({ hip, knee, side: s, i });
      }
    }
    // bubbles for cast
    const bub = toon(0xcff4ff, { transparent: true, opacity: 0.55, emissive: 0x6ac8ff, emissiveIntensity: 0.4 });
    for (let i = 0; i < 6; i++) {
      const b = at(sphere(0.06 + (i % 3) * 0.025, bub, 12, 10), body, (i % 2 ? 1 : -1) * 0.06 * i, 0, 0.4);
      b.visible = false;
      this.bubbles.push(b);
    }
    this.finish();
  }
  protected override animate(n: AnimName, p: number, at: number, t: number) {
    const b = this.body;
    const breathe = sin(t * 2.4);
    b.position.y += breathe * 0.012;
    for (const st of this.stalks) st.rotation.x = sin(t * 1.7 + st.position.x * 20) * 0.15;
    for (const c of [this.clawL, this.clawR]) c[3].rotation.x = -0.15 - 0.15 * Math.max(0, sin(t * 3 + c[0].position.x * 10));
    for (const L of this.legs) L.hip.rotation.x = sin(t * 2 + L.i) * 0.04;
    const claws = (fn: (c: THREE.Group[], s: number) => void) => { fn(this.clawL, -1); fn(this.clawR, 1); };
    switch (n) {
      case 'idle':
        claws((c, s) => { c[0].rotation.y = s * sin(t * 2.4) * 0.06; c[1].rotation.x = -0.1 + breathe * 0.05; });
        break;
      case 'walk': {
        this.base.rotation.y = ease.out(clamp01(at / 0.2)) * PI * 0.32;
        const w = at * 11;
        b.position.y += Math.abs(sin(w)) * 0.03;
        b.rotation.z = sin(w) * 0.06;
        for (const L of this.legs) {
          const ph = w + L.i * 2.1 + (L.side > 0 ? PI : 0);
          L.hip.rotation.z += L.side * Math.max(0, sin(ph)) * 0.35;
          L.hip.rotation.y += cos(ph) * 0.25;
        }
        claws((c, s) => { c[0].rotation.z = s * 0.2 + sin(w) * 0.1; c[3].rotation.x = -0.4 * Math.max(0, sin(w * 0.5 + s)); });
        break;
      }
      case 'attack': {
        const up = ease.out(seg(p, 0, 0.35)), hit = ease.in(seg(p, 0.35, 0.55)), back = seg(p, 0.65, 1);
        const k = up * (1 - back);
        b.position.z += hit * (1 - back) * 0.35 - up * 0.05;
        b.rotation.x = -0.2 * up * (1 - hit) + 0.15 * hit * (1 - back);
        claws((c, s) => {
          c[0].rotation.z = s * (0.6 * k) ;
          c[1].rotation.x = -1.0 * up * (1 - hit) + 0.5 * hit * (1 - back);
          c[3].rotation.x = -0.7 * up * (1 - hit);
          c[0].rotation.y = -s * 0.4 * hit * (1 - back);
        });
        break;
      }
      case 'cast': {
        const k = ease.bell(p);
        b.position.y += k * 0.08;
        claws((c, s) => { c[0].rotation.z = s * 0.9 * k; c[1].rotation.x = -0.8 * k; c[3].rotation.x = -0.5 * k * (0.5 + 0.5 * sin(at * 30)); });
        this.bubbles.forEach((bb, i) => {
          const q = seg(p, i * 0.08, 0.5 + i * 0.08);
          bb.visible = q > 0 && q < 1;
          bb.position.set(sin(i * 2.3) * 0.25 * q, 0.1 + q * 0.9, 0.4 + q * 0.3);
          bb.scale.setScalar(0.5 + q);
        });
        break;
      }
      case 'hurt': {
        const k = ease.bell(p);
        b.position.z -= k * 0.15;
        b.rotation.x = -0.3 * k;
        for (const st of this.stalks) st.rotation.x = -0.8 * k;
        claws((c, s) => { c[0].rotation.z = s * 0.5 * k; c[1].rotation.x = -0.6 * k; });
        break;
      }
      case 'victory': {
        const w = at * 7;
        b.position.y += Math.abs(sin(w)) * 0.08;
        claws((c, s) => {
          c[0].rotation.z = s * (0.9 + 0.2 * sin(w + s));
          c[1].rotation.x = -1.1;
          c[3].rotation.x = -0.6 * Math.max(0, sin(w * 2 + s));
        });
        for (const st of this.stalks) st.rotation.z = sin(w + st.position.x * 30) * 0.3;
        break;
      }
      case 'die': {
        const f = ease.inOut(seg(p, 0, 0.6));
        b.rotation.z = f * PI * 0.95;
        b.position.y += ease.bell(seg(p, 0, 0.6)) * 0.3 + f * 0.05;
        for (const L of this.legs) L.knee.rotation.z += sin(at * 25 + L.i) * 0.3 * f;
        for (const st of this.stalks) st.rotation.x = 0.6 * f;
        break;
      }
    }
  }
}

class Merman extends MonsterB {
  hip: THREE.Group; torso: THREE.Group; head: THREE.Group; jaw: THREE.Group;
  armL: THREE.Group; armR: THREE.Group; foreL: THREE.Group; foreR: THREE.Group;
  legL: THREE.Group; legR: THREE.Group; tail: THREE.Group[]; crest: THREE.Group; trident: THREE.Group;
  fx: THREE.Mesh;
  constructor() {
    super(1.35);
    const sc1 = toon(0x2f9f8e), sc2 = toon(0x217a74), belly = toon(0xd8f2c8), fin = toon(0xf7a43c), finD = toon(0xd86a2a);
    const shell = toon(0x8a5ac8), shellL = toon(0xc49aea), gold = toon(GOLD), goldD = toon(GOLD_D), wood = toon(0x6a4428), mouth = toon(0x5a1a2a), white = toon(0xffffff);
    const hip = (this.hip = joint(this.root, 0, 0.42, 0));
    // pelvis / loincloth
    at(sc(sphere(0.2, sc1, 18, 12), 1.1, 0.8, 0.9), hip, 0, 0, 0);
    at(cyl(0.21, 0.22, 0.08, toon(0x6a3a8a), 18), hip, 0, 0.04, 0);
    at(sc(box(0.1, 0.08, 0.04, gold, 0.015), 1), hip, 0, 0.04, 0.2);
    at(sc(sphere(0.025, toon(0xff4060, { emissive: 0xff2040, emissiveIntensity: 0.4 }), 8, 6), 1), hip, 0, 0.04, 0.225);
    at(extrude([[-0.11, 0], [0.11, 0], [0.08, -0.2], [0.0, -0.24], [-0.08, -0.2]], 0.02, toon(0x6a3a8a)), hip, 0, 0.0, 0.17, -0.15, 0, 0);
    // legs
    const mkLeg = (s: number) => {
      const lg = joint(hip, s * 0.1, -0.06, 0);
      at(capsule(0.075, 0.12, sc1), lg, 0, -0.1, 0);
      const knee = joint(lg, 0, -0.2, 0);
      at(capsule(0.065, 0.08, sc2), knee, 0, -0.06, 0);
      // webbed foot
      at(sc(sphere(0.08, sc2, 12, 8), 1, 0.45, 1.5), knee, 0, -0.13, 0.05);
      for (let k = -1; k <= 1; k++) at(cone(0.022, 0.08, fin, 6), knee, k * 0.04, -0.14, 0.16, PI / 2, 0, 0);
      // calf fin
      at(extrude([[0, 0], [0.0, 0.12], [-0.1, -0.02]], 0.015, fin), lg, s * 0.06, -0.18, -0.04, 0, s * PI / 2, 0);
      return lg;
    };
    this.legL = mkLeg(-1); this.legR = mkLeg(1);
    // tail fin
    this.tail = chain(hip, 2, 0.12, 0.05, 0.035, sc2);
    this.tail[0].rotation.x = -2.0;
    this.tail[0].position.set(0, -0.02, -0.14);
    at(extrude([[0, 0], [0.16, 0.18], [0.05, 0.12], [0, 0.2], [-0.05, 0.12], [-0.16, 0.18]], 0.02, fin), this.tail[1], 0, 0.1, 0);
    // torso
    const torso = (this.torso = joint(hip, 0, 0.1, 0));
    at(lathe([[0.001, 0], [0.18, 0.02], [0.21, 0.12], [0.24, 0.24], [0.22, 0.3], [0.001, 0.33]], sc1, 20), torso, 0, 0, 0);
    at(sc(sphere(0.16, belly, 16, 12), 1, 1.2, 0.6), torso, 0, 0.15, 0.1);
    for (let k = 0; k < 3; k++) at(sc(torus(0.11 - k * 0.012, 0.012, toon(0xb8dcb0)), 1, 1, 0.5), torso, 0, 0.08 + k * 0.06, 0.15, PI / 2 - 0.35, 0, 0);
    // shell harness
    at(tube([[-0.2, 0.3, 0.05], [-0.05, 0.18, 0.21], [0.12, 0.05, 0.19], [0.22, 0.02, 0.0]], 0.018, toon(0x5a3a28), 12), torso);
    at(sc(sphere(0.07, shell, 12, 8), 1, 1, 0.5), torso, -0.02, 0.15, 0.2);
    // back dorsal fin
    at(extrude([[0, 0], [0.0, 0.3], [-0.2, 0.18], [-0.24, 0.02]], 0.025, fin), torso, 0, 0.12, -0.16, 0, PI / 2, 0);
    // shoulder shell pads
    for (const s of [-1, 1]) {
      const pad = at(lathe([[0.001, 0.09], [0.06, 0.08], [0.1, 0.04], [0.12, 0]], shell, 12), torso, s * 0.22, 0.27, 0, 0, 0, -s * 0.5);
      for (let k = 0; k < 5; k++) at(sc(box(0.008, 0.06, 0.008, shellL), 1), pad, sin(k * 1.256) * 0.07, 0.065, cos(k * 1.256) * 0.07, cos(k * 1.256) * 0.6, 0, -sin(k * 1.256) * 0.6);
    }
    // head
    const head = (this.head = joint(torso, 0, 0.32, 0.02));
    at(sc(sphere(0.25, sc1, 24, 18), 1.05, 0.95, 1.15), head, 0, 0.17, 0.02);
    at(sc(sphere(0.21, belly, 20, 14), 1.0, 0.6, 0.9), head, 0, 0.07, 0.07);
    // scale rows on top
    for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) {
      const a = (k / 3 - 0.5) * 1.6;
      at(sc(sphere(0.04, sc2, 8, 6), 1, 0.5, 1), head, sin(a) * 0.16, 0.38 - r * 0.02, -0.02 - r * 0.1 + cos(a) * 0.03, -0.4, 0, 0);
    }
    // big fish eyes (side-ish)
    for (const s of [-1, 1]) {
      const e = at(eye(0.085, 0x101010, 0xfff6c0), head, s * 0.15, 0.25, 0.2, 0, s * 0.45, 0);
      at(torus(0.085, 0.015, sc2), e, 0, 0, 0.01);
      // gill fins
      const g = at(extrude([[0, 0], [0.18, 0.12], [0.12, 0.04], [0.2, -0.02], [0.12, -0.06], [0.16, -0.14], [0, -0.06]], 0.018, fin), head, s * 0.24, 0.13, -0.02, 0, s > 0 ? -0.4 : PI + 0.4, 0);
      g.scale.setScalar(0.9);
    }
    // crest
    const crest = (this.crest = joint(head, 0, 0.4, 0));
    at(extrude([[0, 0], [0.04, 0.2], [0.0, 0.14], [-0.06, 0.24], [-0.1, 0.12], [-0.18, 0.2], [-0.2, 0.06], [-0.3, 0.1], [-0.3, -0.02]], 0.022, fin), crest, 0, -0.02, 0.06, 0, PI / 2, 0);
    for (let k = 0; k < 4; k++) at(cyl(0.008, 0.008, 0.2, finD, 5), crest, 0, 0.06, 0.05 - k * 0.08, -0.3 + k * 0.05, 0, 0);
    // mouth + jaw with teeth
    at(sc(sphere(0.12, mouth, 14, 10), 1.3, 0.5, 0.6), head, 0, 0.07, 0.22);
    const jaw = (this.jaw = joint(head, 0, 0.06, 0.08));
    at(sc(sphere(0.17, sc1, 16, 10, ), 1.1, 0.4, 0.95), jaw, 0, -0.02, 0.06);
    for (let k = -2; k <= 2; k++) {
      at(cone(0.018, 0.045, white, 6), head, k * 0.04, 0.09, 0.27 - Math.abs(k) * 0.012, PI, 0, 0);
      at(cone(0.016, 0.04, white, 6), jaw, k * 0.045, 0.02, 0.2 - Math.abs(k) * 0.015);
    }
    at(sc(sphere(0.015, mouth, 6, 4), 1), head, 0.05, 0.19, 0.3);
    at(sc(sphere(0.015, mouth, 6, 4), 1), head, -0.05, 0.19, 0.3);
    // arms
    const mkArm = (s: number) => {
      const a = joint(torso, s * 0.26, 0.24, 0);
      at(sphere(0.07, sc1, 12, 10), a);
      at(capsule(0.06, 0.12, sc1), a, 0, -0.1, 0);
      at(extrude([[0, 0], [0.0, 0.14], [-0.1, -0.02]], 0.015, fin), a, s * 0.05, -0.08, -0.02, 0, s * PI / 2, 0);
      const f = joint(a, 0, -0.2, 0);
      at(capsule(0.055, 0.1, sc2), f, 0, -0.07, 0);
      at(cyl(0.065, 0.065, 0.06, gold, 12), f, 0, -0.08, 0);
      at(sc(sphere(0.07, sc1, 12, 10), 1, 0.9, 1), f, 0, -0.18, 0.01);
      for (let k = -1; k <= 1; k++) at(cone(0.015, 0.05, white, 5), f, k * 0.03, -0.23, 0.04, PI + 0.4, 0, 0);
      return [a, f];
    };
    [this.armL, this.foreL] = mkArm(-1);
    [this.armR, this.foreR] = mkArm(1);
    this.armR.rotation.set(-0.2, 0, 0.2);
    this.foreR.rotation.x = -1.1;
    this.armL.rotation.set(0.1, 0, -0.25);
    this.foreL.rotation.x = -0.5;
    // trident in right hand
    const tri = (this.trident = joint(this.foreR, 0, -0.18, 0.02));
    tri.rotation.x = 1.1 + 0.2;
    at(cyl(0.022, 0.022, 1.25, wood, 8), tri, 0, 0.2, 0);
    for (let k = 0; k < 4; k++) at(cyl(0.028, 0.028, 0.025, goldD, 10), tri, 0, -0.2 + k * 0.25, 0);
    const th = joint(tri, 0, 0.82, 0);
    at(sc(sphere(0.05, gold, 12, 8), 1, 1.2, 1), th, 0, 0, 0);
    at(sc(box(0.3, 0.04, 0.04, gold, 0.015), 1), th, 0, 0.06, 0);
    at(cyl(0.018, 0.022, 0.22, gold, 8), th, 0, 0.18, 0);
    at(cone(0.04, 0.12, gold, 8), th, 0, 0.34, 0);
    for (const s of [-1, 1]) {
      at(cyl(0.016, 0.02, 0.16, gold, 8), th, s * 0.14, 0.13, 0);
      at(cone(0.035, 0.1, gold, 8), th, s * 0.14, 0.25, 0);
      at(cone(0.02, 0.05, gold, 6), th, s * 0.125, 0.22, 0, 0, 0, s * 0.9);
    }
    at(sphere(0.035, toon(0x40e0ff, { emissive: 0x20c0ff, emissiveIntensity: 0.8 }), 10, 8), th, 0, 0.06, 0.035);
    // shell shield on left arm
    const sh = joint(this.foreL, -0.06, -0.08, 0.04);
    sh.rotation.set(0, -PI / 2 + 0.5, 0);
    const shieldG = joint(sh, 0, 0, 0);
    at(lathe([[0.001, 0.06], [0.08, 0.05], [0.15, 0.02], [0.17, 0]], shell, 9), shieldG, 0, 0, 0, PI / 2, 0, 0);
    for (let k = 0; k < 9; k++) at(sc(box(0.012, 0.15, 0.012, shellL), 1), shieldG, sin(k * 0.698) * 0.08, cos(k * 0.698) * 0.08, 0.035, 0, 0, -k * 0.698).rotation.set(0.35 * cos(k * 0.698), -0.35 * sin(k * 0.698), -k * 0.698, 'ZXY');
    at(sphere(0.03, toon(0xffd0f0), 8, 6), shieldG, 0, 0, 0.065);
    // water fx for cast
    this.fx = at(torus(0.3, 0.03, glowMat(0x50d0ff, 1.2, 0.7)), this.root, 0, 0.6, 0, PI / 2, 0, 0);
    this.fx.visible = false;
    this.finish();
  }
  protected override animate(n: AnimName, p: number, at: number, t: number) {
    const br = sin(t * 2.2);
    this.torso.rotation.x += br * 0.02;
    this.head.rotation.x += -br * 0.02;
    this.crest.rotation.z = sin(t * 3) * 0.06;
    this.jaw.rotation.x = 0.05 + Math.max(0, sin(t * 1.3)) * 0.08;
    wave(this.tail, t, 0.2, 3, 0, 0.6, 'z');
    switch (n) {
      case 'idle':
        this.hip.position.y += br * 0.008;
        this.armR.rotation.x += br * 0.04;
        break;
      case 'walk': {
        const w = at * 9;
        this.hip.position.y += Math.abs(sin(w)) * 0.035;
        this.legL.rotation.x = sin(w) * 0.6;
        this.legR.rotation.x = -sin(w) * 0.6;
        this.torso.rotation.y = sin(w) * 0.1;
        this.armL.rotation.x += -sin(w) * 0.4;
        this.armR.rotation.x += sin(w) * 0.12;
        break;
      }
      case 'attack': {
        const wind = ease.out(seg(p, 0, 0.35)), thrust = ease.in(seg(p, 0.35, 0.5)), rec = ease.inOut(seg(p, 0.65, 1));
        const k = 1 - rec;
        this.hip.position.z += (0.35 * thrust - 0.08 * wind * (1 - thrust)) * k;
        this.torso.rotation.y = (0.5 * wind - 0.8 * thrust) * k;
        this.torso.rotation.x += 0.25 * thrust * k;
        this.armR.rotation.x += (-0.6 * wind + 0.2 * thrust) * k - 0.9 * thrust * k;
        this.foreR.rotation.x += (0.4 * wind + 0.9 * thrust) * k;
        this.trident.rotation.x += 0.2 * thrust * k;
        this.legL.rotation.x = -0.6 * thrust * k;
        this.legR.rotation.x = 0.4 * thrust * k;
        this.jaw.rotation.x = 0.4 * thrust * k;
        break;
      }
      case 'cast': {
        const k = ease.bell(p);
        this.armR.rotation.x -= 1.6 * k;
        this.armR.rotation.z += 0.2 * k;
        this.foreR.rotation.x += 0.9 * k;
        this.armL.rotation.z -= 0.8 * k;
        this.head.rotation.x -= 0.3 * k;
        this.jaw.rotation.x = 0.4 * k;
        this.fx.visible = p > 0.1 && p < 0.95;
        this.fx.position.y = 0.2 + p * 1.2;
        this.fx.scale.setScalar(0.6 + p * 1.4);
        this.fx.rotation.z = at * 6;
        break;
      }
      case 'hurt': {
        const k = ease.bell(p);
        this.hip.position.z -= 0.12 * k;
        this.torso.rotation.x -= 0.35 * k;
        this.head.rotation.x -= 0.3 * k;
        this.armL.rotation.z -= 0.5 * k;
        this.jaw.rotation.x = 0.4 * k;
        break;
      }
      case 'victory': {
        const w = at * 6;
        this.hip.position.y += Math.abs(sin(w)) * 0.1;
        this.armR.rotation.x = -2.4 + sin(w) * 0.2;
        this.armR.rotation.z = 0.1;
        this.foreR.rotation.x = -0.2;
        this.trident.rotation.x = 1.6;
        this.armL.rotation.z = -1.2 - sin(w) * 0.2;
        this.jaw.rotation.x = 0.3;
        this.crest.rotation.z = sin(w * 2) * 0.2;
        break;
      }
      case 'die': {
        const f = ease.in(seg(p, 0, 0.55));
        this.hip.position.y = lerp(0.42, 0.2, f);
        this.hip.rotation.x = -f * 1.35;
        this.legL.rotation.x = 1.3 * f;
        this.legR.rotation.x = 1.3 * f;
        this.head.rotation.x = -0.4 * f;
        this.armL.rotation.z -= 1.0 * f;
        this.armR.rotation.z += 1.0 * f;
        this.trident.rotation.z = 0.6 * f;
        break;
      }
    }
  }
}

class Jellyfish extends MonsterB {
  body: THREE.Group; bell: THREE.Group; core: THREE.Mesh;
  tentacles: THREE.Group[][] = []; arms: THREE.Group[][] = [];
  sparks: THREE.Mesh[] = [];
  eyes: THREE.Group[] = [];
  constructor() {
    super(1.35);
    const bellMat = toon(0xd890ff, { emissive: 0xa050e0, emissiveIntensity: 0.55, transparent: true, opacity: 0.62 });
    const bellIn = toon(0xffb0f0, { emissive: 0xff70d0, emissiveIntensity: 0.6, transparent: true, opacity: 0.5, side: THREE.BackSide });
    const coreMat = toon(0xffe0ff, { emissive: 0xff90e8, emissiveIntensity: 1.0 });
    const spotMat = toon(0xfff0a0, { emissive: 0xffe060, emissiveIntensity: 1.3 });
    const rimMat = toon(0xf080e8, { emissive: 0xd040c0, emissiveIntensity: 0.7 });
    const tenMat = toon(0xe8a0ff, { emissive: 0xb060ff, emissiveIntensity: 0.8, transparent: true, opacity: 0.8 });
    const armMat = toon(0xff9ce0, { emissive: 0xff60c0, emissiveIntensity: 0.7, transparent: true, opacity: 0.85 });
    const body = (this.body = joint(this.root, 0, 0.78, 0));
    const bell = (this.bell = joint(body));
    const prof: [number, number][] = [[0.001, 0.5], [0.12, 0.49], [0.26, 0.43], [0.37, 0.32], [0.44, 0.18], [0.47, 0.05], [0.48, 0.0], [0.45, -0.02], [0.4, 0.02]];
    at(lathe(prof, bellMat, 32), bell);
    at(lathe(prof.map(([x, y]) => [x * 0.93, y * 0.93] as [number, number]), bellIn, 32), bell);
    // inner glowing core (stomach) with cute face
    this.core = at(sc(sphere(0.23, coreMat, 20, 16), 1, 0.85, 1), bell, 0, 0.2, 0);
    noOL(this.core);
    // cute face on core front
    for (const s of [-1, 1]) {
      const e = at(eye(0.055, 0x401060), bell, s * 0.09, 0.24, 0.2);
      this.eyes.push(e);
      at(sc(sphere(0.03, toon(0xff70b0, { emissive: 0xff4090, emissiveIntensity: 0.4 }), 8, 6), 1.3, 0.7, 0.5), bell, s * 0.15, 0.16, 0.2);
    }
    at(torus(0.03, 0.01, toon(0x601040), PI), bell, 0, 0.17, 0.225, 0, 0, PI);
    // four-leaf gonads glow pattern on top
    for (let k = 0; k < 4; k++) {
      const a = k * PI / 2 + PI / 4;
      at(sc(torus(0.08, 0.018, spotMat), 1, 1, 0.4), bell, cos(a) * 0.14, 0.43, sin(a) * 0.14, -PI / 2 + 0.5 * sin(a), 0, -0.5 * cos(a));
    }
    // spots on bell
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * PI * 2;
      const r = 0.42, y = 0.2 + (k % 2) * 0.1;
      const rr = Math.sqrt(Math.max(0, 1 - (y / 0.5) ** 2)) * 0.46;
      noOL(at(sc(sphere(0.025, spotMat, 8, 6), 1), bell, cos(a) * rr, y, sin(a) * rr));
      void r;
    }
    // frilly rim: scallops
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * PI * 2;
      at(sc(sphere(0.06, rimMat, 10, 8), 1.2, 0.6, 0.7), bell, cos(a) * 0.45, -0.01, sin(a) * 0.45, 0, -a, 0);
    }
    // tentacles: long thin
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * PI * 2 + PI / 8;
      const g = joint(body, cos(a) * 0.36, -0.02, sin(a) * 0.36);
      g.rotation.set(PI, 0, 0);
      g.rotation.y = 0;
      const js = chain(g, 7, 0.1, 0.022, 0.01, tenMat);
      js[0].rotation.set(sin(a) * -0.15, 0, cos(a) * 0.15);
      this.tentacles.push(js);
    }
    // oral arms: frilly, wider
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * PI * 2;
      const g = joint(body, cos(a) * 0.1, 0.0, sin(a) * 0.1);
      g.rotation.set(PI, -a, 0);
      const js = chain(g, 5, 0.11, 0.06, 0.03, armMat, { shape: 'sphere' });
      js.forEach((j, i) => { (j.children[0] as THREE.Mesh).scale.x *= 1.6; j.children[0].rotation.y = i * 0.8; });
      this.arms.push(js);
    }
    // sparkle particles
    for (let k = 0; k < 6; k++) {
      const s = noOL(at(octa(0.03, spotMat), this.root, 0, 0, 0));
      this.sparks.push(s);
    }
    this.finish();
  }
  protected override animate(n: AnimName, p: number, at: number, t: number) {
    // swim pulse
    let pulseSpeed = 2.6;
    if (n === 'walk') pulseSpeed = 5;
    const pl = sin(t * pulseSpeed);
    const pulse = 1 + pl * 0.06;
    this.bell.scale.set(pulse, 1 / pulse, pulse);
    this.body.position.y += sin(t * pulseSpeed - 1.2) * 0.06;
    this.tentacles.forEach((js, i) => {
      wave(js, t, 0.35, 2.4, i * 0.8, 0.7, 'x');
      wave(js, t, 0.25, 1.9, i * 1.3, 0.6, 'z', pl * 0.03 * (i % 2 ? 1 : -1));
    });
    this.arms.forEach((js, i) => wave(js, t, 0.3, 2, i * 1.6, 0.8, 'z'));
    this.sparks.forEach((s, i) => {
      const a = t * 0.8 + i * (PI / 3);
      const h = ((t * 0.25 + i / 6) % 1);
      s.position.set(cos(a) * 0.6, 0.2 + h * 1.3, sin(a) * 0.6);
      s.scale.setScalar(sin(h * PI));
      s.rotation.y = t * 3;
    });
    switch (n) {
      case 'walk': {
        this.body.rotation.x = 0.2;
        this.tentacles.forEach((js) => (js[0].rotation.x -= 0.4));
        break;
      }
      case 'attack': {
        const wind = ease.out(seg(p, 0, 0.3)), strike = ease.in(seg(p, 0.3, 0.5)), rec = seg(p, 0.6, 1);
        const k = 1 - rec;
        this.body.position.y += 0.15 * wind * k;
        this.body.position.z += 0.4 * strike * k;
        this.body.rotation.x = (-0.3 * wind + 0.6 * strike) * k;
        this.tentacles.forEach((js) => js.forEach((j, i) => (j.rotation.x += (0.4 * wind - (i === 0 ? 1.0 : 0.15) * strike) * k)));
        this.core.scale.multiplyScalar(1 + 0.2 * strike * k);
        break;
      }
      case 'cast': {
        const k = ease.bell(p);
        this.body.position.y += 0.2 * k;
        this.bell.rotation.y = at * 4 * k;
        this.tentacles.forEach((js) => js.forEach((j) => (j.rotation.z += 0.2 * k * sin(at * 20))));
        this.core.scale.multiplyScalar(1 + 0.35 * k * (0.5 + 0.5 * sin(at * 30)));
        this.sparks.forEach((s) => s.scale.multiplyScalar(1 + 2 * k));
        break;
      }
      case 'hurt': {
        const k = ease.bell(p);
        this.body.position.z -= 0.2 * k;
        this.bell.scale.set(1 + 0.25 * k, 1 - 0.3 * k, 1 + 0.25 * k);
        this.eyes.forEach((e) => (e.scale.y = 1 - 0.8 * k));
        break;
      }
      case 'victory': {
        const w = at * 4;
        this.body.position.y += 0.15 * Math.abs(sin(w));
        this.body.rotation.y = at * 2;
        this.tentacles.forEach((js, i) => (js[0].rotation.x -= 0.5 + 0.2 * sin(w + i)));
        break;
      }
      case 'die': {
        const f = ease.inOut(seg(p, 0, 0.8));
        this.body.position.y = lerp(this.body.position.y, 0.25, f);
        this.bell.scale.set(1 + 0.3 * f, 1 - 0.55 * f, 1 + 0.3 * f);
        this.body.rotation.z = 0.4 * f;
        this.tentacles.forEach((js) => js.forEach((j) => (j.rotation.x *= 1 - f)));
        this.eyes.forEach((e) => (e.scale.y = 1 - 0.85 * f));
        break;
      }
    }
  }
}


class GhostPirate extends MonsterB {
  body: THREE.Group; torso: THREE.Group; head: THREE.Group; jaw: THREE.Group;
  armL: THREE.Group; foreL: THREE.Group; armR: THREE.Group; foreR: THREE.Group;
  cutlass: THREE.Group; tail: THREE.Group[]; coatTails: THREE.Group[] = [];
  wisps: THREE.Mesh[] = []; mistRing: THREE.Mesh;
  constructor() {
    super(1.58);
    const ecto = toon(0x64f0e8, { emissive: 0x1ea8b8, emissiveIntensity: 0.55 });
    const ectoL = toon(0xb8fff8, { emissive: 0x48d8e0, emissiveIntensity: 0.65 });
    const ectoTail = toon(0x50e4dc, { emissive: 0x1898b0, emissiveIntensity: 0.7, transparent: true, opacity: 0.78 });
    const coat = toon(0x183246), coatD = toon(0x102232), sash = toon(0x8e2248);
    const hatMat = toon(0x14202e), gold = toon(GOLD), goldD = toon(GOLD_D);
    const bone = toon(BONE), black = toon(INK), hookMat = toon(0xd8eef8);
    const bladeMat = glowMat(0x78fff8, 1.15);

    // Eerie ground mist ring hovering just above y=0
    this.mistRing = noOL(at(sc(torus(0.36, 0.045, toon(0x48e8e0, { emissive: 0x20b8c8, emissiveIntensity: 0.9, transparent: true, opacity: 0.45 })), 1, 1, 0.5), this.root, 0, 0.05, 0, PI / 2, 0, 0));

    const body = (this.body = joint(this.root, 0, 0.74, 0));
    // Wispy ectoplasm tail curling backward above y=0
    const tailRoot = joint(body, 0, -0.04, -0.02);
    tailRoot.rotation.x = PI - 0.28;
    this.tail = chain(tailRoot, 5, 0.14, 0.17, 0.025, (i) => (i < 2 ? ecto : ectoTail), { lenTaper: 0.92, shape: 'cone' });
    this.tail[1].rotation.x = -0.25;
    this.tail[2].rotation.x = -0.35;
    this.tail[3].rotation.x = -0.3;

    // Waist sash & buckle
    at(cyl(0.18, 0.19, 0.11, sash, 16), body, 0, 0.02, 0);
    at(box(0.09, 0.08, 0.04, gold, 0.012), body, 0, 0.02, 0.18);
    at(box(0.05, 0.045, 0.045, black, 0.008), body, 0, 0.02, 0.185);
    // Sash hanging ribbon
    at(extrude([[-0.05, 0], [0.05, 0], [0.07, -0.22], [0.01, -0.18], [-0.04, -0.25]], 0.02, sash), body, -0.14, 0.0, 0.12, 0.05, -0.4, -0.15);

    // Tattered frock coat tails around waist
    for (let i = 0; i < 5; i++) {
      const a = PI + (i / 4 - 0.5) * 2.35;
      const ct = joint(body, sin(a) * 0.17, 0.0, cos(a) * 0.16);
      ct.rotation.y = a + PI;
      ct.rotation.x = 0.22;
      const panel = extrude([[-0.11, 0], [0.11, 0], [0.14, -0.34], [0.05, -0.27], [0, -0.38], [-0.06, -0.28], [-0.13, -0.35]], 0.022, i % 2 ? coat : coatD);
      at(panel, ct, 0, 0, 0);
      at(box(0.22, 0.025, 0.028, goldD), ct, 0, -0.02, 0);
      this.coatTails.push(ct);
    }

    // Torso (captain's coat + spectral ribs/cravat)
    const torso = (this.torso = joint(body, 0, 0.06, 0));
    at(lathe([[0.001, 0], [0.17, 0.02], [0.2, 0.16], [0.23, 0.28], [0.19, 0.33], [0.001, 0.34]], coat, 18), torso);
    // Open lapels & gold buttons
    for (const s of [-1, 1]) {
      at(extrude([[0, 0], [s * 0.09, 0.03], [s * 0.11, 0.28], [0, 0.3]], 0.025, coatD), torso, s * 0.04, 0.02, 0.18, -0.08, s * 0.18, 0);
      for (let b = 0; b < 3; b++) at(sphere(0.018, gold, 8, 6), torso, s * 0.1, 0.09 + b * 0.075, 0.2);
      // Gold epaulettes with fringe
      const ep = joint(torso, s * 0.23, 0.3, 0);
      at(sc(sphere(0.075, gold, 12, 8), 1.25, 0.55, 0.95), ep, s * 0.02, 0, 0);
      for (let f = -2; f <= 2; f++) at(cyl(0.01, 0.008, 0.055, goldD, 6), ep, s * 0.08, -0.03, f * 0.022, 0, 0, -s * 0.25);
    }
    // Spectral glowing chest & ruffled cravat
    this.pulse(at(sc(sphere(0.11, ectoL, 12, 10), 0.9, 1.15, 0.5), torso, 0, 0.19, 0.14), 0.35, 3);
    at(sc(sphere(0.065, ectoL, 10, 8), 1.1, 0.7, 0.7), torso, 0, 0.27, 0.18);

    // Head (spectral skull-captain + beard + tricorn hat)
    const head = (this.head = joint(torso, 0, 0.35, 0.02));
    at(sc(sphere(0.21, ecto, 22, 16), 0.98, 1.02, 1.0), head, 0, 0.17, 0);
    // Cheekbones & brow
    for (const s of [-1, 1]) at(sc(sphere(0.07, ectoL, 10, 8), 1.2, 0.65, 0.8), head, s * 0.12, 0.13, 0.15);
    at(box(0.26, 0.045, 0.07, ecto, 0.018), head, 0, 0.23, 0.16, 0.12, 0, 0);

    // Left eye: glowing eerie yellow-cyan; Right eye: pirate eyepatch!
    const glEye = this.pulse(at(sphere(0.048, glowMat(0xfff070, 1.5), 12, 10), head, -0.08, 0.18, 0.175), 0.6, 4);
    at(sphere(0.022, glowMat(0xffffff, 1.6), 8, 6), glEye, -0.01, 0.01, 0.04);
    // Eyepatch over right eye (+X)
    at(sc(sphere(0.058, black, 12, 10), 1.05, 0.95, 0.45), head, 0.082, 0.18, 0.185);
    at(sc(torus(0.212, 0.012, black), 0.99, 1.02, 1.02), head, 0, 0.19, 0, PI / 2 - 0.28, 0, -0.28);
    // Nose hollow
    at(cone(0.026, 0.05, coatD, 6), head, 0, 0.14, 0.2, -0.2, 0, 0);

    // Hinged jaw, teeth & ghostly beard
    const jaw = (this.jaw = joint(head, 0, 0.08, 0.04));
    at(sc(box(0.16, 0.07, 0.15, ecto, 0.025), 1), jaw, 0, -0.02, 0.08);
    for (let k = -2; k <= 2; k++) {
      at(box(0.024, 0.032, 0.02, k === 1 ? gold : bone, 0.004), head, k * 0.03, 0.08, 0.18);
      at(box(0.022, 0.028, 0.02, bone, 0.004), jaw, k * 0.028, 0.02, 0.14);
    }
    // Curled spectral mustache & twin beard tendrils
    for (const s of [-1, 1]) {
      at(horn([[0, 0, 0], [s * 0.08, -0.01, 0.02], [s * 0.16, 0.03, -0.01]], 0.032, ectoL, 10), head, s * 0.02, 0.1, 0.19);
      at(horn([[0, 0, 0], [s * 0.05, -0.1, 0.02], [s * 0.08, -0.22, -0.02], [s * 0.04, -0.3, 0.03]], 0.045, ectoL, 12), jaw, s * 0.04, -0.04, 0.13);
    }

    // Tricorn Hat with Skull Emblem
    const hat = joint(head, 0, 0.27, -0.01);
    hat.rotation.set(-0.08, 0, 0.05);
    at(cyl(0.17, 0.2, 0.14, hatMat, 16), hat, 0, 0.06, 0);
    at(cyl(0.205, 0.205, 0.03, sash, 16), hat, 0, 0.01, 0);
    // 3 upturned tricorn brims (front-wide cocked hat + two rear-side sweeps)
    const brimFront = extrude([[-0.38, -0.02], [0.38, -0.02], [0.28, 0.19], [0, 0.24], [-0.28, 0.19]], 0.024, hatMat);
    at(brimFront, hat, 0, 0.01, 0.16, -0.28, 0, 0);
    at(extrude([[-0.39, 0.18], [0, 0.25], [0.39, 0.18], [0.37, 0.155], [0, 0.22], [-0.37, 0.155]], 0.028, gold), hat, 0, 0.012, 0.162, -0.28, 0, 0);
    for (const s of [-1, 1]) {
      const sideBrim = extrude([[-0.32, -0.02], [0.32, -0.02], [0.24, 0.16], [0, 0.19], [-0.24, 0.16]], 0.022, hatMat);
      at(sideBrim, hat, s * 0.15, 0.01, -0.1, 0.32, s * 2.08, 0);
      at(box(0.46, 0.024, 0.028, gold), hat, s * 0.15, 0.14, -0.13, 0.32, s * 2.08, 0);
    }
    // Skull & Crossbones emblem on front tricorn flap
    const emb = joint(hat, 0, 0.12, 0.21);
    emb.rotation.x = -0.28;
    at(sc(sphere(0.052, bone, 12, 10), 1, 1.05, 0.65), emb, 0, 0.015, 0);
    at(box(0.048, 0.03, 0.03, bone, 0.006), emb, 0, -0.03, 0.005);
    for (const s of [-1, 1]) {
      at(sphere(0.015, black, 8, 6), emb, s * 0.018, 0.018, 0.03);
      at(capsule(0.01, 0.13, bone), emb, 0, -0.005, -0.01, 0, 0, s * 0.95);
    }
    // Spectral feather plume on hat side
    at(horn([[0, 0, 0], [-0.08, 0.14, -0.06], [-0.16, 0.24, -0.18], [-0.12, 0.18, -0.3]], 0.048, ectoL, 12), hat, -0.18, 0.08, 0.02);

    // Arms: Left = Hook Hand, Right = Glowing Cutlass
    const mkSleeve = (s: number) => {
      const a = joint(torso, s * 0.25, 0.27, 0);
      at(capsule(0.058, 0.13, coat), a, 0, -0.09, 0);
      const f = joint(a, 0, -0.19, 0);
      at(cyl(0.055, 0.075, 0.14, coatD, 12), f, 0, -0.07, 0);
      at(cyl(0.082, 0.076, 0.055, coat, 12), f, 0, -0.13, 0);
      at(torus(0.08, 0.012, gold), f, 0, -0.15, 0, PI / 2, 0, 0);
      return [a, f];
    };
    [this.armL, this.foreL] = mkSleeve(-1);
    [this.armR, this.foreR] = mkSleeve(1);

    // Hook hand on foreL
    at(lathe([[0.001, 0.06], [0.055, 0.05], [0.065, 0]], gold, 12), this.foreL, 0, -0.2, 0, PI, 0, 0);
    at(horn([[0, 0, 0], [0, -0.07, 0.01], [0, -0.13, 0.08], [0, -0.08, 0.15], [0, -0.01, 0.12]], 0.022, hookMat, 14), this.foreL, 0, -0.2, 0);
    this.armL.rotation.set(-0.35, 0, -0.25);
    this.foreL.rotation.x = -0.65;

    // Spectral hand + Glowing Cutlass on foreR
    at(sphere(0.052, ectoL, 10, 8), this.foreR, 0, -0.2, 0.01);
    const cut = (this.cutlass = joint(this.foreR, 0, -0.2, 0.02));
    cut.rotation.x = PI / 2 + 0.25;
    at(cyl(0.02, 0.022, 0.16, coatD, 8), cut, 0, 0, 0);
    at(sphere(0.032, gold, 8, 6), cut, 0, -0.09, 0);
    // Brass basket D-guard
    at(box(0.04, 0.025, 0.14, gold, 0.008), cut, 0, 0.085, 0.01);
    at(torus(0.068, 0.012, gold, PI), cut, 0, 0.0, 0.02, 0, PI / 2, -PI / 2);
    // Curved glowing spectral saber blade
    const blade = extrude([
      [-0.03, 0], [0.035, 0], [0.055, 0.28], [0.075, 0.52], [0.02, 0.68], [-0.035, 0.54], [-0.025, 0.26],
    ], 0.018, bladeMat, 0.004);
    this.pulse(at(blade, cut, 0, 0.09, 0, 0, PI / 2, 0), 0.45, 4.5);

    this.armR.rotation.set(-0.45, -0.15, 0.28);
    this.foreR.rotation.x = -0.75;

    // 3 orbiting ghostly wisps
    const wispMat = glowMat(0x80fff4, 1.4, 0.85);
    for (let i = 0; i < 3; i++) {
      const w = noOL(at(sphere(0.045, wispMat, 10, 8), this.root, 0, 0.6, 0));
      at(cone(0.04, 0.1, wispMat, 8), w, 0, 0.06, 0);
      this.wisps.push(w);
    }
    this.finish();
  }

  protected override animate(n: AnimName, p: number, at: number, t: number) {
    const hover = sin(t * 2.5);
    this.body.position.y += hover * 0.055;
    this.body.rotation.z += sin(t * 1.4) * 0.04;
    wave(this.tail, t, 0.28, 3.2, 0, 0.65, 'x');
    wave(this.tail, t, 0.2, 2.3, 1.1, 0.6, 'z');
    this.coatTails.forEach((ct, i) => (ct.rotation.x += 0.08 * sin(t * 3 + i)));
    this.mistRing.rotation.z = t * 1.2;
    this.mistRing.scale.setScalar(1 + 0.08 * hover);
    this.wisps.forEach((w, i) => {
      const a = t * 1.9 + i * (PI * 2 / 3);
      w.position.set(cos(a) * 0.52, 0.48 + i * 0.22 + sin(t * 3.5 + i) * 0.08, sin(a) * 0.52);
    });

    switch (n) {
      case 'idle':
        this.armR.rotation.x += hover * 0.06;
        this.armL.rotation.x -= hover * 0.05;
        this.jaw.rotation.x = 0.04 + Math.max(0, sin(t * 1.8)) * 0.06;
        break;
      case 'walk': {
        this.body.rotation.x = 0.22;
        this.head.rotation.x = -0.18;
        this.tail[0].rotation.x -= 0.35;
        this.armR.rotation.x += sin(at * 6) * 0.18;
        this.armL.rotation.x -= sin(at * 6) * 0.18;
        break;
      }
      case 'attack': {
        const wind = ease.out(seg(p, 0, 0.32)), slash = ease.in(seg(p, 0.32, 0.55)), rec = ease.inOut(seg(p, 0.65, 1));
        const k = 1 - rec;
        this.body.position.z += (0.38 * slash - 0.1 * wind * (1 - slash)) * k;
        this.torso.rotation.y = (0.55 * wind - 1.05 * slash) * k;
        this.armR.rotation.x += (-1.15 * wind + 1.45 * slash) * k;
        this.armR.rotation.z += (0.45 * wind - 0.55 * slash) * k;
        this.foreR.rotation.x += (-0.3 * wind + 0.65 * slash) * k;
        this.armL.rotation.x += (-0.5 * wind + 0.3 * slash) * k;
        this.jaw.rotation.x = 0.35 * slash * k;
        break;
      }
      case 'cast': {
        const k = ease.bell(p);
        this.body.position.y += 0.22 * k;
        this.armR.rotation.x = -2.2 * k;
        this.armL.rotation.x = -2.0 * k;
        this.armR.rotation.z = -0.25 * k;
        this.armL.rotation.z = 0.25 * k;
        this.jaw.rotation.x = 0.42 * k;
        this.wisps.forEach((w, i) => {
          const a = at * 8 + i * (PI * 2 / 3);
          const r = 0.52 + 0.45 * k;
          w.position.set(cos(a) * r, 0.7 + sin(at * 10 + i) * 0.2, sin(a) * r);
          w.scale.setScalar(1 + 1.1 * k);
        });
        this.mistRing.scale.setScalar(1 + 1.2 * k);
        break;
      }
      case 'hurt': {
        const k = ease.bell(p);
        this.body.position.z -= 0.2 * k;
        this.torso.rotation.x = -0.38 * k;
        this.head.rotation.x = -0.25 * k;
        this.armL.rotation.z -= 0.6 * k;
        this.armR.rotation.z += 0.6 * k;
        this.jaw.rotation.x = 0.35 * k;
        break;
      }
      case 'victory': {
        const w = at * 6.5;
        this.body.position.y += Math.abs(sin(w)) * 0.12;
        this.armR.rotation.set(-2.45 + sin(w) * 0.15, 0, 0.2);
        this.foreR.rotation.x = -0.2;
        this.armL.rotation.set(-1.2, 0, -0.7 - sin(w) * 0.2);
        this.jaw.rotation.x = 0.2 + Math.abs(sin(w * 1.5)) * 0.22;
        break;
      }
      case 'die': {
        const f = ease.inOut(seg(p, 0, 0.75));
        this.body.position.y = lerp(0.74, 0.14, f);
        this.body.rotation.y = f * PI * 1.5;
        this.torso.scale.setScalar(1 - 0.35 * f);
        this.armR.rotation.z += 0.9 * f;
        this.armL.rotation.z -= 0.9 * f;
        this.wisps.forEach((w) => w.scale.setScalar(1 - f));
        break;
      }
    }
  }
}

class Kraken extends MonsterB {
  vortexA: THREE.Group; vortexB: THREE.Group;
  body: THREE.Group; mantle: THREE.Group;
  beakU: THREE.Group; beakL: THREE.Group;
  tentacles: { root: THREE.Group; js: THREE.Group[]; ang: number; front: boolean }[] = [];
  eyes: THREE.Group[] = [];
  waveFx: THREE.Mesh;
  constructor() {
    super(2.92);
    const crim = toon(0xc82448), crimD = toon(0x8a1434), vio = toon(0x5a1e68), vioL = toon(0x9a3898);
    const spot = glowMat(0xff5cc8, 1.15), sucker = toon(0xf8cad4);
    const seaD = toon(0x165e96), seaL = toon(0x2ea4dc), foam = toon(0xeafcff, { emissive: 0x8ce4ff, emissiveIntensity: 0.25 });
    const beakMat = toon(0x221428), eyeGlow = glowMat(0xffe028, 1.35), black = toon(INK);

    // Foaming water vortex ring at y = 0
    this.vortexA = joint(this.root, 0, 0.03, 0);
    this.vortexB = joint(this.root, 0, 0.06, 0);
    at(cyl(1.32, 1.45, 0.06, seaD, 28), this.vortexA, 0, 0, 0);
    at(torus(1.28, 0.09, seaL), this.vortexA, 0, 0.03, 0, PI / 2, 0, 0);
    at(torus(0.92, 0.08, seaL), this.vortexB, 0, 0.02, 0, PI / 2, 0, 0);
    at(torus(0.58, 0.07, foam), this.vortexB, 0, 0.04, 0, PI / 2, 0, 0);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * PI * 2;
      const r = i % 2 === 0 ? 1.28 : 0.94;
      const g = i % 2 === 0 ? this.vortexA : this.vortexB;
      const splash = horn([[0, 0, 0], [0.06, 0.14, 0.04], [0.14, 0.24, -0.04]], 0.09, foam, 8);
      at(splash, g, cos(a) * r, 0.02, sin(a) * r, 0, -a + 0.5, 0);
    }

    // Central trunk & mantle head
    const body = (this.body = joint(this.root, 0, 0.72, 0));
    at(cyl(0.46, 0.56, 0.68, vio, 22), body, 0, 0.02, 0);
    // Oral collar ridges
    at(torus(0.47, 0.065, crimD), body, 0, 0.32, 0, PI / 2, 0, 0);

    // Chitinous sea-monster beak on front trunk
    this.beakU = joint(body, 0, 0.16, 0.44);
    at(horn([[0, 0.08, 0], [0, 0.02, 0.14], [0, -0.07, 0.18]], 0.11, beakMat, 8), this.beakU);
    this.beakL = joint(body, 0, 0.06, 0.42);
    at(horn([[0, -0.06, 0], [0, -0.02, 0.12], [0, 0.05, 0.15]], 0.09, beakMat, 8), this.beakL);

    // Bulbous Giant Mantle Head (~2.9m total height)
    const mantle = (this.mantle = joint(body, 0, 0.34, -0.02));
    mantle.rotation.x = -0.14;
    const mProf: [number, number][] = [
      [0.44, 0.0], [0.56, 0.22], [0.66, 0.58], [0.68, 0.92], [0.6, 1.28], [0.44, 1.58], [0.24, 1.8], [0.08, 1.92], [0.001, 1.96],
    ];
    at(lathe(mProf, crim, 28), mantle);
    // Shaded dorsal crest strip along front/top
    at(sc(sphere(0.52, crimD, 20, 14), 0.55, 1.45, 0.85), mantle, 0, 0.98, -0.22);

    // Swept lateral arrow-fins near top of mantle
    for (const s of [-1, 1]) {
      const finShape = extrude([
        [0, -0.28], [0.62, -0.08], [0.78, 0.22], [0.35, 0.44], [0, 0.32],
      ], 0.045, crimD, 0.012);
      at(finShape, mantle, s * 0.38, 1.38, -0.08, 0.18, s > 0 ? -0.25 : PI + 0.25, s * 0.12);
      const finInner = extrude([[0.05, -0.16], [0.52, -0.02], [0.6, 0.18], [0.28, 0.3], [0.05, 0.2]], 0.052, vioL, 0.006);
      at(finInner, mantle, s * 0.38, 1.38, -0.08, 0.18, s > 0 ? -0.25 : PI + 0.25, s * 0.12);
    }

    // Bioluminescent mantle spots
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * PI * 2 + 0.25;
      const yy = 0.55 + (i % 3) * 0.34;
      const rr = i % 3 === 0 ? 0.64 : i % 3 === 1 ? 0.58 : 0.44;
      this.pulse(at(sc(sphere(0.055, spot, 10, 8), 1.1, 1.3, 0.45), mantle, sin(a) * rr, yy, cos(a) * rr, 0, a, 0), 0.5, 2.8, i * 0.6);
    }

    // Fierce Yellow Slit Eyes + angry brow horns
    for (const s of [-1, 1]) {
      const eg = joint(mantle, s * 0.39, 0.38, 0.44);
      eg.rotation.set(0.14, s * 0.42, 0);
      at(sc(sphere(0.17, crimD, 14, 12), 1.15, 1.05, 0.75), eg, 0, 0, -0.03);
      this.pulse(at(sc(sphere(0.145, eyeGlow, 16, 12), 1, 1, 0.65), eg, 0, 0, 0.02), 0.35, 3.2);
      // Vertical fierce slit pupil + specular glint
      noOL(at(sc(sphere(0.11, black, 10, 8), 0.24, 0.92, 0.3), eg, 0, 0, 0.095));
      noOL(at(sphere(0.032, basic(0xffffff), 8, 6), eg, s * -0.035, 0.045, 0.12));
      // Heavy scowling brow ridge
      at(horn([[-s * 0.14, -0.02, 0.08], [0, 0.09, 0.1], [s * 0.18, 0.16, 0.02]], 0.065, vio, 10), eg, 0, 0.05, 0);
      this.eyes.push(eg);
    }

    // 8 Articulated Curling Tentacles with Suckers
    // Angles leave a dramatic V-opening in front (+Z = 0 rad) so face & beak shine clearly
    const angles = [-0.52, 0.52, -1.18, 1.18, -1.88, 1.88, -2.62, 2.62];
    angles.forEach((ang, idx) => {
      const isClub = idx === 2 || idx === 3;
      const front = Math.abs(ang) < 1.5;
      const tr = joint(this.root, sin(ang) * 0.48, 0.36, cos(ang) * 0.48);
      tr.rotation.y = ang;
      // Base shoots outward-upward, mid dips toward water, tip curls gracefully up & inward!
      const segLen = isClub ? 0.48 : 0.42;
      const js = chain(tr, 4, segLen, 0.135, isClub ? 0.055 : 0.032, (i) => (i % 2 === 0 ? crim : vioL), { lenTaper: 0.88, shape: isClub ? 'capsule' : 'cone' });
      js[0].rotation.x = 1.18;
      js[1].rotation.x = -0.55;
      js[2].rotation.x = -0.78;
      js[3].rotation.x = -0.68;

      // Pale suckers along the inner/upper side of each tentacle segment
      for (let sIdx = 0; sIdx < 4; sIdx++) {
        const sr = lerp(0.052, 0.024, sIdx / 3);
        const l = js[sIdx].userData.len as number;
        at(cyl(sr, sr * 0.85, 0.028, sucker, 10), js[sIdx], 0, l * 0.48, -lerp(0.11, 0.04, sIdx / 3), -PI / 2, 0, 0);
      }
      // Spade club tip on the two long feeding tentacles
      if (isClub) {
        const club = extrude([[0, 0], [0.13, 0.16], [0.09, 0.36], [0, 0.46], [-0.09, 0.36], [-0.13, 0.16]], 0.04, crim, 0.01);
        at(club, js[3], 0, 0.28, 0);
        at(cyl(0.045, 0.04, 0.03, sucker, 10), js[3], 0, 0.5, -0.03, -PI / 2, 0, 0);
      }
      this.tentacles.push({ root: tr, js, ang, front });
    });

    // Tidal cast shockwave ring
    this.waveFx = noOL(at(torus(0.8, 0.06, glowMat(0x58e4ff, 1.3, 0.75)), this.root, 0, 0.2, 0, PI / 2, 0, 0));
    this.waveFx.visible = false;
    this.finish(0.024);
  }

  protected override animate(n: AnimName, p: number, at: number, t: number) {
    const br = sin(t * 2.1);
    this.vortexA.rotation.y = t * 1.1;
    this.vortexB.rotation.y = -t * 1.7;
    this.body.position.y += br * 0.045;
    this.mantle.scale.set(1 + br * 0.025, 1 - br * 0.02, 1 + br * 0.025);
    this.beakU.rotation.x = -0.05 - Math.max(0, sin(t * 2.6)) * 0.12;
    this.beakL.rotation.x = 0.05 + Math.max(0, sin(t * 2.6)) * 0.12;

    this.tentacles.forEach((ten, i) => {
      wave(ten.js, t, 0.22, 2.3, i * 0.85, 0.65, 'x');
      wave(ten.js, t, 0.16, 1.8, i * 1.2, 0.6, 'z');
    });

    switch (n) {
      case 'walk': {
        this.vortexA.rotation.y = t * 2.8;
        this.vortexB.rotation.y = -t * 3.6;
        this.body.rotation.x = 0.14;
        this.body.position.y += Math.abs(sin(at * 5)) * 0.08;
        this.tentacles.forEach((ten, i) => {
          ten.js[0].rotation.x += sin(at * 5 + i) * 0.22;
        });
        break;
      }
      case 'attack': {
        const rear = ease.out(seg(p, 0, 0.34)), slam = ease.in(seg(p, 0.34, 0.56)), rec = ease.inOut(seg(p, 0.68, 1));
        const k = 1 - rec;
        this.mantle.rotation.x += (-0.28 * rear + 0.42 * slam) * k;
        this.body.position.z += (0.35 * slam - 0.12 * rear * (1 - slam)) * k;
        this.beakU.rotation.x -= 0.35 * rear * k;
        this.beakL.rotation.x += 0.35 * rear * k;
        this.tentacles.forEach((ten) => {
          if (ten.front) {
            ten.js[0].rotation.x += (-0.75 * rear + 0.95 * slam) * k;
            ten.js[1].rotation.x += (-0.3 * rear + 0.85 * slam) * k;
            ten.js[2].rotation.x += (0.2 * rear + 0.7 * slam) * k;
          } else {
            ten.js[0].rotation.x -= 0.3 * rear * k;
          }
        });
        break;
      }
      case 'cast': {
        const k = ease.bell(p);
        this.body.position.y += 0.24 * k;
        this.vortexA.rotation.y = at * 6;
        this.vortexB.rotation.y = -at * 8;
        this.mantle.rotation.y = sin(at * 12) * 0.08 * k;
        this.tentacles.forEach((ten, i) => {
          ten.js[0].rotation.x -= 0.72 * k;
          ten.js[1].rotation.x += 0.35 * k + sin(at * 14 + i) * 0.15 * k;
        });
        this.waveFx.visible = p > 0.12 && p < 0.95;
        this.waveFx.scale.setScalar(0.8 + p * 2.2);
        this.waveFx.position.y = 0.15 + sin(p * PI) * 0.55;
        break;
      }
      case 'hurt': {
        const k = ease.bell(p);
        this.body.position.z -= 0.25 * k;
        this.mantle.rotation.x -= 0.32 * k;
        this.mantle.scale.set(1 + 0.14 * k, 1 - 0.16 * k, 1 + 0.14 * k);
        this.eyes.forEach((e) => (e.scale.y = 1 - 0.65 * k));
        this.tentacles.forEach((ten) => (ten.js[0].rotation.x += 0.3 * k));
        break;
      }
      case 'victory': {
        const w = at * 4.5;
        this.body.position.y += Math.abs(sin(w)) * 0.15;
        this.mantle.rotation.z = sin(w * 0.5) * 0.1;
        this.tentacles.forEach((ten, i) => {
          ten.js[0].rotation.x -= 0.55 + 0.25 * sin(w + i * 0.8);
          ten.js[2].rotation.z += 0.35 * cos(w + i);
        });
        break;
      }
      case 'die': {
        const f = ease.inOut(seg(p, 0, 0.8));
        this.body.position.y = lerp(0.72, -0.55, f);
        this.mantle.rotation.x = -0.14 + 0.55 * f;
        this.mantle.rotation.z = 0.35 * f;
        this.tentacles.forEach((ten) => {
          ten.js[0].rotation.x = lerp(1.18, 1.52, f);
          ten.js[1].rotation.x *= 1 - f;
          ten.js[2].rotation.x *= 1 - f;
          ten.js[3].rotation.x *= 1 - f;
        });
        break;
      }
    }
  }
}

// ============================================================== STAGE 5 — SNOW

class Yeti extends MonsterB {
  hip: THREE.Group; torso: THREE.Group; head: THREE.Group; jaw: THREE.Group;
  armL: THREE.Group; foreL: THREE.Group; armR: THREE.Group; foreR: THREE.Group;
  legL: THREE.Group; legR: THREE.Group;
  fx: THREE.Mesh;
  constructor() {
    super(1.66);
    const fur = toon(0xf2f8ff), furS = toon(0xc4daf0), skin = toon(0x5aa4d8), skinD = toon(0x3874a6);
    const hornMat = toon(0x28486c), ice = glowMat(0x64ecff, 0.95), fang = toon(0xfff8e2), mouth = toon(0x581e36);

    const hip = (this.hip = joint(this.root, 0, 0.52, 0));
    at(sc(sphere(0.28, fur, 18, 12), 1.2, 0.82, 1.0), hip);

    // Sturdy yeti legs with shaggy ankle cuffs & icy-blue clawed toes
    const mkLeg = (s: number) => {
      const lg = joint(hip, s * 0.2, -0.06, 0);
      at(capsule(0.12, 0.16, fur), lg, 0, -0.12, 0);
      at(capsule(0.11, 0.14, furS), lg, 0, -0.28, 0);
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * PI * 2;
        at(cone(0.055, 0.12, fur, 6), lg, sin(a) * 0.11, -0.32, cos(a) * 0.11, PI + cos(a) * 0.35, 0, -sin(a) * 0.35);
      }
      at(sc(sphere(0.13, skin, 14, 10), 1.05, 0.52, 1.35), lg, 0, -0.41, 0.05);
      for (let k = -1; k <= 1; k++) {
        at(sc(sphere(0.042, skinD, 8, 6), 0.9, 0.7, 1.2), lg, k * 0.055, -0.43, 0.16);
        at(cone(0.022, 0.065, hornMat, 6), lg, k * 0.055, -0.43, 0.22, PI / 2 + 0.2, 0, 0);
      }
      return lg;
    };
    this.legL = mkLeg(-1);
    this.legR = mkLeg(1);

    // Muscular broad barrel torso
    const torso = (this.torso = joint(hip, 0, 0.1, 0));
    torso.rotation.x = 0.12;
    at(lathe([[0.001, 0], [0.27, 0.04], [0.34, 0.18], [0.42, 0.36], [0.38, 0.5], [0.001, 0.54]], fur, 22), torso);
    // Exposed icy-blue muscular pectorals & abs
    for (const s of [-1, 1]) {
      at(sc(sphere(0.16, skin, 14, 10), 1.15, 0.85, 0.55), torso, s * 0.13, 0.34, 0.29);
      at(sc(sphere(0.09, skinD, 10, 8), 1.1, 0.55, 0.45), torso, s * 0.08, 0.19, 0.29);
    }
    // Shaggy white fur mane & shoulder tufts
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * PI * 2;
      at(cone(0.09, 0.22, i % 2 ? fur : furS, 7), torso, sin(a) * 0.34, 0.44, cos(a) * 0.28, PI + cos(a) * 0.55, 0, -sin(a) * 0.55);
    }
    // Glowing frost crystal clusters on shoulders & upper back
    for (const s of [-1, 1]) {
      const cg = joint(torso, s * 0.36, 0.48, -0.02);
      this.pulse(at(sc(octa(0.11, ice), 0.55, 1.75, 0.55), cg, 0, 0.12, 0, -0.15, 0, -s * 0.48), 0.45, 3.2);
      this.pulse(at(sc(octa(0.08, ice), 0.5, 1.55, 0.5), cg, -s * 0.06, 0.1, -0.08, -0.38, 0, -s * 0.22), 0.45, 3.2, 1);
      at(sc(octa(0.065, ice), 0.5, 1.4, 0.5), cg, s * 0.07, 0.05, 0.06, 0.25, 0, -s * 0.72);
    }

    // Fierce icy-blue Yeti head + curved horns + protruding fangs
    const head = (this.head = joint(torso, 0, 0.48, 0.12));
    head.rotation.x = -0.12;
    at(sc(sphere(0.24, fur, 20, 14), 1.1, 1.0, 1.05), head, 0, 0.16, -0.03);
    at(sc(sphere(0.19, skin, 18, 14), 1.08, 0.9, 0.85), head, 0, 0.15, 0.08);
    // Heavy scowling brow & flat nose
    at(box(0.28, 0.065, 0.1, skinD, 0.025), head, 0, 0.23, 0.19, 0.18, 0, 0);
    at(sc(sphere(0.05, skinD, 10, 8), 1.3, 0.75, 0.8), head, 0, 0.16, 0.23);
    for (const s of [-1, 1]) {
      const e = at(eye(0.048, 0x241008, 0xffe868), head, s * 0.085, 0.19, 0.2, 0, s * 0.15, -s * 0.15);
      void e;
      // Mutton-chop fur tufts
      at(cone(0.075, 0.18, fur, 7), head, s * 0.21, 0.08, 0.04, PI + 0.1, 0, -s * 0.45);
      // Curved icy ram/bull horns
      at(horn([[0, 0, 0], [s * 0.16, 0.08, -0.04], [s * 0.27, 0.22, 0.04], [s * 0.22, 0.34, 0.16]], 0.065, hornMat, 12), head, s * 0.16, 0.27, 0.0);
    }
    // Wide snarling jaw & big upturned lower fangs
    at(sc(sphere(0.13, mouth, 12, 8), 1.25, 0.55, 0.5), head, 0, 0.08, 0.19);
    const jaw = (this.jaw = joint(head, 0, 0.07, 0.06));
    at(box(0.24, 0.09, 0.18, skin, 0.035), jaw, 0, -0.02, 0.1);
    at(cone(0.09, 0.16, fur, 7), jaw, 0, -0.1, 0.12, PI - 0.2, 0, 0);
    for (const s of [-1, 1]) {
      at(horn([[0, 0, 0], [s * 0.01, 0.07, 0.02], [0, 0.12, 0.0]], 0.028, fang, 8), jaw, s * 0.085, 0.02, 0.17);
      at(cone(0.018, 0.045, fang, 6), head, s * 0.04, 0.1, 0.22, PI, 0, 0);
    }

    // Huge gorilla-proportioned arms & oversized fists
    const mkArm = (s: number) => {
      const a = joint(torso, s * 0.42, 0.4, 0.02);
      at(sphere(0.14, fur, 14, 10), a);
      at(capsule(0.12, 0.2, fur), a, 0, -0.16, 0);
      const f = joint(a, 0, -0.32, 0);
      at(capsule(0.135, 0.22, furS), f, 0, -0.15, 0.02);
      for (let k = 0; k < 3; k++) at(cone(0.055, 0.14, fur, 6), f, s * 0.09, -0.08 - k * 0.07, -0.06, PI - 0.4, 0, -s * 0.4);
      // Elbow ice spur
      at(sc(octa(0.06, ice), 0.5, 1.5, 0.5), f, s * 0.06, 0.02, -0.11, -0.8, 0, -s * 0.3);
      // Huge icy-blue fist
      const fist = joint(f, 0, -0.34, 0.04);
      at(box(0.21, 0.18, 0.2, skin, 0.05), fist);
      for (let k = -1; k <= 1; k++) {
        at(box(0.058, 0.11, 0.08, skinD, 0.02), fist, k * 0.065, -0.04, 0.1);
        at(sc(octa(0.032, ice), 0.7, 1.2, 0.7), fist, k * 0.065, 0.06, 0.09, 0.6, 0, 0);
      }
      at(box(0.065, 0.08, 0.11, skinD, 0.025), fist, -s * 0.11, -0.01, 0.05, 0, -s * 0.35, 0);
      return [a, f];
    };
    [this.armL, this.foreL] = mkArm(-1);
    [this.armR, this.foreR] = mkArm(1);
    this.armL.rotation.set(-0.18, 0, -0.18);
    this.foreL.rotation.x = -0.55;
    this.armR.rotation.set(-0.18, 0, 0.18);
    this.foreR.rotation.x = -0.55;

    this.fx = noOL(at(torus(0.5, 0.045, ice), this.root, 0, 0.08, 0, PI / 2, 0, 0));
    this.fx.visible = false;
    this.finish(0.02);
  }

  protected override animate(n: AnimName, p: number, at: number, t: number) {
    const br = sin(t * 2.4);
    this.torso.rotation.x += br * 0.035;
    this.hip.position.y += br * 0.012;
    this.jaw.rotation.x = 0.06 + Math.max(0, sin(t * 1.9)) * 0.09;
    this.armL.rotation.x += br * 0.04;
    this.armR.rotation.x += br * 0.04;

    switch (n) {
      case 'walk': {
        const w = at * 7.5;
        this.hip.position.y += Math.abs(sin(w)) * 0.055;
        this.hip.rotation.z = sin(w) * 0.08;
        this.torso.rotation.y = sin(w) * 0.16;
        this.legL.rotation.x = sin(w) * 0.55;
        this.legR.rotation.x = -sin(w) * 0.55;
        this.armL.rotation.x += -sin(w) * 0.55;
        this.armR.rotation.x += sin(w) * 0.55;
        break;
      }
      case 'attack': {
        const lift = ease.out(seg(p, 0, 0.38)), smash = ease.in(seg(p, 0.38, 0.58)), rec = ease.inOut(seg(p, 0.7, 1));
        const k = 1 - rec;
        this.hip.position.y += (0.12 * lift - 0.16 * smash) * k;
        this.hip.position.z += 0.25 * smash * k;
        this.torso.rotation.x += (-0.35 * lift + 0.72 * smash) * k;
        this.armL.rotation.x += (-2.25 * lift + 2.45 * smash) * k;
        this.armR.rotation.x += (-2.25 * lift + 2.45 * smash) * k;
        this.armL.rotation.z += 0.25 * smash * k;
        this.armR.rotation.z -= 0.25 * smash * k;
        this.jaw.rotation.x = 0.48 * lift * (1 - smash * 0.5) * k;
        break;
      }
      case 'cast': {
        const k = ease.bell(p);
        this.torso.rotation.x -= 0.28 * k;
        this.head.rotation.x -= 0.3 * k;
        this.jaw.rotation.x = 0.52 * k;
        this.armL.rotation.set(-1.3 * k, 0, -0.75 * k);
        this.armR.rotation.set(-1.3 * k, 0, 0.75 * k);
        this.fx.visible = p > 0.1 && p < 0.95;
        this.fx.scale.setScalar(0.6 + p * 1.8);
        this.fx.position.y = 0.08 + sin(p * PI) * 0.35;
        this.fx.rotation.z = at * 7;
        break;
      }
      case 'hurt': {
        const k = ease.bell(p);
        this.hip.position.z -= 0.18 * k;
        this.torso.rotation.x -= 0.35 * k;
        this.armL.rotation.set(-1.2 * k, 0.4 * k, 0.2 * k);
        this.jaw.rotation.x = 0.4 * k;
        break;
      }
      case 'victory': {
        // Classic Yeti chest-beating roar!
        const w = at * 11;
        this.hip.position.y += Math.abs(sin(w * 0.5)) * 0.06;
        this.torso.rotation.x = -0.12;
        this.head.rotation.x = -0.28;
        this.jaw.rotation.x = 0.45;
        this.armL.rotation.set(-1.15, 0.4 + sin(w) * 0.35, 0.25);
        this.foreL.rotation.x = -1.25;
        this.armR.rotation.set(-1.15, -0.4 + sin(w) * 0.35, -0.25);
        this.foreR.rotation.x = -1.25;
        break;
      }
      case 'die': {
        const f = ease.in(seg(p, 0, 0.6));
        this.hip.position.y = lerp(0.52, 0.24, f);
        this.hip.rotation.x = -1.42 * f;
        this.armL.rotation.z = -1.1 * f;
        this.armR.rotation.z = 1.1 * f;
        this.legL.rotation.x = 0.35 * f;
        this.legR.rotation.x = 0.35 * f;
        break;
      }
    }
  }
}

class IceWisp extends MonsterB {
  body: THREE.Group; coreGrp: THREE.Group; crown: THREE.Group;
  ringA: THREE.Group; ringB: THREE.Group;
  shardsA: THREE.Mesh[] = []; shardsB: THREE.Mesh[] = [];
  wings: THREE.Group[] = []; tailSpire: THREE.Mesh[] = [];
  glyph: THREE.Group;
  constructor() {
    super(1.38);
    const coreMat = glowMat(0xa8ffff, 1.55);
    const shellMat = toon(0x52ccff, { emissive: 0x1aa8e8, emissiveIntensity: 0.55 });
    const deepIce = toon(0x2674c8, { emissive: 0x104898, emissiveIntensity: 0.45 });
    const paleIce = toon(0xdffbff, { emissive: 0x70e8ff, emissiveIntensity: 0.65 });
    const eyeDark = toon(0x0d224c);

    // Ground 6-pointed frost glyph hovering at y=0.02
    this.glyph = noOL(joint(this.root, 0, 0.025, 0));
    for (let i = 0; i < 3; i++) {
      at(sc(octa(0.36, glowMat(0x64ecff, 1.1, 0.55)), 1.0, 0.04, 0.14), this.glyph, 0, 0, 0, 0, (i * PI) / 3, 0);
    }

    const body = (this.body = joint(this.root, 0, 0.76, 0));
    const coreGrp = (this.coreGrp = joint(body));

    // Glowing cyan faceted diamond core + framing glacier ribs
    this.pulse(at(sc(octa(0.24, shellMat), 0.92, 1.35, 0.88), coreGrp), 0.45, 3.4);
    noOL(this.pulse(at(ico(0.14, coreMat, 0), coreGrp, 0, 0, 0.02), 0.6, 4.5));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * PI * 2 + PI / 4;
      at(sc(octa(0.11, deepIce), 0.35, 1.65, 0.35), coreGrp, sin(a) * 0.17, 0, cos(a) * 0.16, 0, a, 0);
    }

    // Expressive elemental eyes on front facet
    for (const s of [-1, 1]) {
      const eg = joint(coreGrp, s * 0.075, 0.04, 0.185);
      eg.rotation.set(-0.1, s * 0.22, -s * 0.18);
      at(sc(octa(0.052, eyeDark), 0.85, 1.15, 0.35), eg);
      noOL(at(sphere(0.018, basic(0xffffff), 8, 6), eg, -s * 0.01, 0.018, 0.022));
      at(sc(octa(0.026, paleIce), 1.3, 0.45, 0.3), eg, 0, 0.065, 0.005, 0, 0, -s * 0.25);
    }

    // Icicle Crown hovering above core
    const crown = (this.crown = joint(body, 0, 0.34, 0));
    at(torus(0.16, 0.018, paleIce), crown, 0, 0, 0, PI / 2, 0, 0);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * PI * 2;
      const tall = i % 2 === 0 ? 0.22 : 0.13;
      at(cone(0.032, tall, i % 2 === 0 ? paleIce : shellMat, 5), crown, sin(a) * 0.16, tall * 0.48, cos(a) * 0.16, cos(a) * 0.16, 0, -sin(a) * 0.16);
    }

    // Flanking floating crystal wing-blades
    for (const s of [-1, 1]) {
      const wg = joint(body, s * 0.28, 0.05, -0.04);
      at(sc(octa(0.16, shellMat), 0.42, 1.65, 0.28), wg, s * 0.08, 0.06, 0, 0, 0, -s * 0.42);
      at(sc(octa(0.11, paleIce), 0.38, 1.45, 0.25), wg, s * 0.17, -0.06, -0.02, 0, 0, -s * 0.72);
      this.wings.push(wg);
    }

    // Cascading lower crystal spire toward y=0.14
    for (let i = 0; i < 3; i++) {
      const sp = at(cone(0.085 - i * 0.022, 0.16 - i * 0.025, i === 0 ? deepIce : shellMat, 5), body, 0, -0.34 - i * 0.15, 0, PI, i * 0.6, 0);
      this.tailSpire.push(sp);
    }

    // Rotating Diamond Frost Shard Rings
    this.ringA = joint(body);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * PI * 2;
      const sh = this.pulse(at(sc(octa(0.075, i % 2 ? paleIce : shellMat), 0.5, 1.55, 0.45), this.ringA, cos(a) * 0.48, sin(i * 2) * 0.04, sin(a) * 0.48, 0.2, -a, 0.15), 0.4, 3.8, i);
      this.shardsA.push(sh);
    }
    this.ringB = joint(body);
    this.ringB.rotation.z = 0.52;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * PI * 2 + 0.4;
      const sh = at(sc(octa(0.055, coreMat), 0.45, 1.4, 0.45), this.ringB, cos(a) * 0.38, 0, sin(a) * 0.38);
      this.shardsB.push(sh);
    }
    this.finish();
  }

  protected override animate(n: AnimName, p: number, at: number, t: number) {
    const fl = sin(t * 2.8);
    this.body.position.y += fl * 0.06;
    this.ringA.rotation.y = t * 1.6;
    this.ringB.rotation.y = -t * 2.4;
    this.crown.rotation.y = -t * 0.9;
    this.crown.position.y += sin(t * 2.8 - 0.6) * 0.025;
    this.glyph.rotation.y = t * 0.8;
    this.wings.forEach((w, i) => (w.rotation.z = (i ? -1 : 1) * sin(t * 3.2) * 0.12));
    this.tailSpire.forEach((sp, i) => (sp.position.y += sin(t * 2.8 - (i + 1) * 0.7) * 0.025));

    switch (n) {
      case 'walk': {
        this.body.rotation.x = 0.25;
        this.ringA.rotation.y = t * 3.4;
        this.ringB.rotation.y = -t * 4.5;
        break;
      }
      case 'attack': {
        const aim = ease.out(seg(p, 0, 0.3)), shoot = ease.in(seg(p, 0.3, 0.52)), rec = ease.inOut(seg(p, 0.65, 1));
        const k = 1 - rec;
        this.body.position.z += (0.35 * shoot - 0.12 * aim * (1 - shoot)) * k;
        this.coreGrp.rotation.x = 0.45 * shoot * k;
        this.ringA.rotation.x = 1.3 * aim * k;
        this.ringA.rotation.y = at * 12;
        this.shardsA.forEach((sh) => (sh.position.y += 0.45 * shoot * k));
        break;
      }
      case 'cast': {
        const k = ease.bell(p);
        this.body.position.y += 0.22 * k;
        this.crown.position.y += 0.12 * k;
        this.ringA.rotation.y = at * 9;
        this.ringB.rotation.x = at * 7;
        this.ringA.scale.setScalar(1 + 0.45 * k);
        this.glyph.scale.setScalar(1 + 1.1 * k);
        break;
      }
      case 'hurt': {
        const k = ease.bell(p);
        this.body.position.z -= 0.22 * k;
        this.coreGrp.rotation.z = 0.4 * k;
        this.ringA.scale.setScalar(1 + 0.35 * k);
        break;
      }
      case 'victory': {
        const w = at * 5;
        this.body.position.y += Math.abs(sin(w)) * 0.16;
        this.coreGrp.rotation.y = at * 3.5;
        this.ringA.rotation.z = sin(w) * 0.4;
        break;
      }
      case 'die': {
        const f = ease.in(seg(p, 0, 0.7));
        this.body.position.y = lerp(0.76, 0.12, f);
        this.coreGrp.scale.setScalar(1 - 0.65 * f);
        this.crown.position.y = lerp(0.34, -0.02, f);
        this.crown.rotation.z = 0.6 * f;
        this.ringA.scale.set(1 + 0.5 * f, 1 - 0.8 * f, 1 + 0.5 * f);
        break;
      }
    }
  }
}

class EvilEye extends MonsterB {
  body: THREE.Group; irisGrp: THREE.Group; lidU: THREE.Group; lidD: THREE.Group;
  wingL: THREE.Group; wingR: THREE.Group;
  stalks: THREE.Group[][] = []; tentacles: THREE.Group[][] = [];
  beamFx: THREE.Mesh;
  constructor() {
    super(1.42);
    const sclera = toon(0xfbf2e8), vein = toon(0xd82438), hide = toon(0x6c224a), hideD = toon(0x461230);
    const wingMem = toon(0x922c5c), irisO = glowMat(0xf8b018, 0.9), irisI = glowMat(0xe63c18, 1.15);
    const black = toon(INK), bone = toon(BONE);

    const body = (this.body = joint(this.root, 0, 0.82, 0));
    // Giant eyeball sphere
    at(sphere(0.37, sclera, 26, 20), body);
    // Fleshy dark-plum rear carapace & spiky brow crest
    at(lathe([[0.001, 0.385], [0.18, 0.34], [0.32, 0.2], [0.382, 0.0], [0.36, -0.14]], hide, 22), body, 0, 0, 0, -PI / 2 - 0.15, 0, 0);
    for (let i = -2; i <= 2; i++) {
      at(cone(0.032, 0.11 - Math.abs(i) * 0.012, bone, 6), body, i * 0.09, 0.35 - Math.abs(i) * 0.03, 0.04, 0.35, 0, -i * 0.22);
    }

    // Bloodshot crimson veins crawling forward across the sclera
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * PI * 2 + 0.35;
      const pts: [number, number, number][] = [
        [cos(a) * 0.34, sin(a) * 0.34, -0.14],
        [cos(a + 0.16) * 0.365, sin(a + 0.16) * 0.365, 0.05],
        [cos(a - 0.1) * 0.31, sin(a - 0.1) * 0.31, 0.21],
        [cos(a + 0.08) * 0.23, sin(a + 0.08) * 0.23, 0.3],
      ];
      noOL(at(tube(pts, 0.011, vein, 10), body));
    }

    // Giant Slit Pupil & Fiery Iris
    const irisGrp = (this.irisGrp = joint(body, 0, 0, 0.31));
    this.pulse(at(sc(sphere(0.2, irisO, 20, 14), 1, 1, 0.38), irisGrp), 0.35, 3);
    at(sc(sphere(0.145, irisI, 16, 12), 1, 1, 0.42), irisGrp, 0, 0, 0.025);
    noOL(at(sc(sphere(0.13, black, 12, 10), 0.22, 0.96, 0.32), irisGrp, 0, 0, 0.058));
    noOL(at(sphere(0.036, basic(0xffffff), 8, 6), irisGrp, 0.055, 0.065, 0.082));
    noOL(at(sphere(0.018, basic(0xffffff), 6, 5), irisGrp, -0.045, -0.05, 0.082));

    // Articulated upper & lower eyelids for glaring/blinking
    this.lidU = joint(body);
    this.lidU.rotation.x = -0.32;
    at(lathe([[0.001, 0.39], [0.22, 0.33], [0.36, 0.16], [0.39, 0.02]], hide, 22), this.lidU, 0, 0, 0, 0.55, 0, 0);
    this.lidD = joint(body);
    this.lidD.rotation.x = 0.42;
    at(lathe([[0.001, 0.388], [0.22, 0.33], [0.35, 0.16], [0.388, 0.03]], hideD, 22), this.lidD, 0, 0, 0, PI - 0.52, 0, 0);

    // Small Demonic Bat Wings on sides
    const mkWing = (s: number) => {
      const wg = joint(body, s * 0.34, 0.08, -0.04);
      const mem = membrane(batWingPts(0.56, 0.36, 3, 0.28), wingMem, 0.018);
      at(mem, wg, 0, 0, 0, 0, s > 0 ? 0 : PI, 0);
      at(horn([[0, 0.02, 0], [s * 0.26, 0.18, 0.01], [s * 0.55, 0.14, 0]], 0.028, hideD, 10), wg);
      at(cone(0.022, 0.07, bone, 6), wg, s * 0.26, 0.21, 0.01, 0, 0, -s * 0.3);
      return wg;
    };
    this.wingL = mkWing(-1);
    this.wingR = mkWing(1);

    // 4 Upper/Side Writhing Eyestalks (each with a mini eyeball facing +Z!)
    const stalkCoords: [number, number, number, number][] = [
      [-0.22, 0.26, -0.04, 0.55], [0.22, 0.26, -0.04, -0.55],
      [-0.31, 0.16, -0.1, 0.95], [0.31, 0.16, -0.1, -0.95],
    ];
    for (const [sx, sy, sz, rz] of stalkCoords) {
      const sr = joint(body, sx, sy, sz);
      sr.rotation.set(0.18, 0, rz);
      const js = chain(sr, 3, 0.12, 0.036, 0.024, hide);
      js[1].rotation.x = 0.35;
      js[2].rotation.x = 0.45;
      const tipEye = at(eye(0.052, 0xb81828, 0xfff4d8), js[2], 0, 0.14, 0.01, -0.95, 0, -rz * 0.7);
      void tipEye;
      this.stalks.push(js);
    }

    // 4 Lower Writhing Tentacles
    for (let i = 0; i < 4; i++) {
      const a = ((i / 3) - 0.5) * 1.8;
      const tr = joint(body, sin(a) * 0.22, -0.3, cos(a) * -0.08);
      tr.rotation.set(PI - 0.2, 0, -sin(a) * 0.25);
      const js = chain(tr, 4, 0.115, 0.042, 0.014, i % 2 ? hide : hideD, { shape: 'cone' });
      this.tentacles.push(js);
    }

    // Hypnotic gaze ring for cast
    this.beamFx = noOL(at(torus(0.22, 0.025, glowMat(0xff3868, 1.5, 0.8)), body, 0, 0, 0.52));
    this.beamFx.visible = false;
    this.finish();
  }

  protected override animate(n: AnimName, p: number, at: number, t: number) {
    const flap = sin(t * 7.5);
    this.body.position.y += sin(t * 7.5 - 1.1) * 0.045;
    this.wingL.rotation.y = flap * 0.48;
    this.wingR.rotation.y = -flap * 0.48;
    this.wingL.rotation.z = -flap * 0.28;
    this.wingR.rotation.z = flap * 0.28;
    this.irisGrp.position.x = sin(t * 1.7) * 0.028;
    this.irisGrp.position.y = cos(t * 2.3) * 0.02;
    this.stalks.forEach((js, i) => {
      wave(js, t, 0.26, 2.8, i * 1.3, 0.65, 'z');
      wave(js, t, 0.18, 2.2, i * 0.9, 0.6, 'x');
    });
    this.tentacles.forEach((js, i) => {
      wave(js, t, 0.3, 3.1, i * 1.1, 0.7, 'x');
      wave(js, t, 0.22, 2.4, i * 1.6, 0.6, 'z');
    });

    switch (n) {
      case 'walk': {
        this.body.rotation.x = 0.2;
        this.tentacles.forEach((js) => (js[0].rotation.x -= 0.35));
        break;
      }
      case 'attack': {
        const pull = ease.out(seg(p, 0, 0.3)), lunge = ease.in(seg(p, 0.3, 0.52)), rec = ease.inOut(seg(p, 0.65, 1));
        const k = 1 - rec;
        this.body.position.z += (0.44 * lunge - 0.14 * pull * (1 - lunge)) * k;
        this.lidU.rotation.x += (0.2 * pull - 0.35 * lunge) * k;
        this.tentacles.forEach((js) => (js[0].rotation.x += 1.15 * lunge * k));
        this.stalks.forEach((js) => (js[1].rotation.x += 0.45 * lunge * k));
        break;
      }
      case 'cast': {
        const k = ease.bell(p);
        this.body.position.y += 0.16 * k;
        this.lidU.rotation.x -= 0.22 * k;
        this.lidD.rotation.x += 0.22 * k;
        this.irisGrp.scale.setScalar(1 + 0.22 * k);
        this.beamFx.visible = p > 0.1 && p < 0.92;
        this.beamFx.position.z = 0.45 + p * 0.85;
        this.beamFx.scale.setScalar(0.6 + p * 1.9);
        break;
      }
      case 'hurt': {
        const k = ease.bell(p);
        this.body.position.z -= 0.24 * k;
        this.lidU.rotation.x += 0.55 * k;
        this.lidD.rotation.x -= 0.55 * k;
        break;
      }
      case 'victory': {
        const w = at * 6;
        this.body.position.y += Math.abs(sin(w)) * 0.14;
        this.body.rotation.z = sin(w * 0.5) * 0.18;
        this.stalks.forEach((js, i) => (js[0].rotation.z += sin(w + i) * 0.35));
        break;
      }
      case 'die': {
        const f = ease.inOut(seg(p, 0, 0.72));
        this.body.position.y = lerp(0.82, 0.38, f);
        this.body.rotation.z = 0.85 * f;
        this.body.rotation.x = 0.35 * f;
        this.lidU.rotation.x = -0.32 + 0.62 * f;
        this.lidD.rotation.x = 0.42 - 0.62 * f;
        this.wingL.rotation.z = -0.8 * f;
        this.wingR.rotation.z = 0.8 * f;
        break;
      }
    }
  }
}

class Golem extends MonsterB {
  hip: THREE.Group; torso: THREE.Group; head: THREE.Group;
  armL: THREE.Group; foreL: THREE.Group; armR: THREE.Group; foreR: THREE.Group;
  legL: THREE.Group; legR: THREE.Group;
  runeCore: THREE.Group; fx: THREE.Mesh;
  constructor() {
    super(1.88);
    const stone = toon(0x5c6a7c, { flat: true }), stoneD = toon(0x3e4958, { flat: true }), stoneL = toon(0x7c8c9f, { flat: true });
    const snow = toon(0xeaf8ff), rune = glowMat(0x40f2ff, 1.35);

    const hip = (this.hip = joint(this.root, 0, 0.68, 0));
    // Keystone pelvis + glowing rune waist core
    at(box(0.46, 0.22, 0.34, stoneD, 0.04), hip, 0, -0.02, 0);
    this.pulse(at(cyl(0.18, 0.18, 0.1, rune, 12), hip, 0, 0.12, 0), 0.45, 3);

    // Heavy bevelled pillar legs resting squarely on y=0
    const mkLeg = (s: number) => {
      const lg = joint(hip, s * 0.23, -0.08, 0);
      at(box(0.22, 0.24, 0.24, stone, 0.035), lg, 0, -0.14, 0);
      this.pulse(at(cyl(0.085, 0.085, 0.06, rune, 10), lg, 0, -0.28, 0), 0.4, 3, s);
      at(box(0.28, 0.34, 0.32, stoneD, 0.04), lg, 0, -0.43, 0.02);
      at(box(0.31, 0.12, 0.38, stoneL, 0.03), lg, 0, -0.54, 0.04);
      // Glowing rune line on shin
      this.pulse(at(box(0.04, 0.18, 0.02, rune), lg, 0, -0.41, 0.18), 0.4, 3);
      return lg;
    };
    this.legL = mkLeg(-1);
    this.legR = mkLeg(1);

    // Colossal Boulder Torso with Chest Rune Core
    const torso = (this.torso = joint(hip, 0, 0.17, 0));
    at(box(0.76, 0.56, 0.48, stone, 0.06), torso, 0, 0.3, 0);
    at(sc(dodeca(0.32, stoneL), 1.35, 0.85, 0.9), torso, 0, 0.38, -0.06);
    // Snow/frost caps on upper chest & shoulders
    at(sc(box(0.68, 0.08, 0.42, snow, 0.035), 1), torso, 0, 0.58, -0.02);

    // Chest Rune Core + etched rune lines
    const rc = (this.runeCore = joint(torso, 0, 0.33, 0.25));
    at(cyl(0.16, 0.18, 0.05, stoneD, 8), rc, 0, 0, -0.01, PI / 2, 0, PI / 8);
    this.pulse(at(sc(octa(0.11, rune), 1, 1, 0.45), rc, 0, 0, 0.02), 0.65, 3.8);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * PI * 2 + PI / 4;
      this.pulse(at(box(0.12, 0.028, 0.02, rune), rc, cos(a) * 0.17, sin(a) * 0.17, 0, 0, 0, a), 0.45, 3.8);
    }

    // Ancient Monolith Head nestled between shoulders
    const head = (this.head = joint(torso, 0, 0.58, 0.06));
    at(box(0.34, 0.34, 0.32, stoneD, 0.045), head, 0, 0.16, 0);
    at(box(0.36, 0.08, 0.34, stoneL, 0.025), head, 0, 0.31, 0);
    at(box(0.3, 0.05, 0.28, snow, 0.02), head, 0, 0.35, -0.01);
    // Glowing cyan T-visor & twin eye cores
    this.pulse(at(box(0.24, 0.042, 0.025, rune), head, 0, 0.2, 0.16), 0.55, 4);
    this.pulse(at(box(0.04, 0.12, 0.025, rune), head, 0, 0.14, 0.16), 0.55, 4);
    for (const s of [-1, 1]) noOL(at(sphere(0.026, basic(0xffffff), 8, 6), head, s * 0.065, 0.2, 0.175));

    // Massive Boulder Arms & Crushing Stone Fists
    const mkArm = (s: number) => {
      const a = joint(torso, s * 0.5, 0.48, 0);
      this.pulse(at(sphere(0.09, rune, 10, 8), a), 0.45, 3.2);
      // Huge boulder pauldron
      at(box(0.32, 0.28, 0.34, stoneL, 0.05), a, s * 0.06, 0.06, 0, 0, 0, -s * 0.18);
      at(box(0.26, 0.06, 0.28, snow, 0.025), a, s * 0.06, 0.2, 0, 0, 0, -s * 0.18);
      if (s < 0) {
        this.pulse(at(sc(octa(0.095, rune), 0.5, 1.7, 0.5), a, -0.14, 0.26, -0.02, -0.1, 0, 0.42), 0.45, 3.2);
        at(sc(octa(0.065, rune), 0.5, 1.5, 0.5), a, -0.05, 0.24, -0.08, -0.3, 0, 0.2);
      }
      at(box(0.2, 0.24, 0.22, stone, 0.035), a, s * 0.05, -0.18, 0);
      const f = joint(a, s * 0.06, -0.34, 0);
      this.pulse(at(sphere(0.08, rune, 10, 8), f), 0.45, 3.2, 1);
      // Colossal bevelled stone gauntlet/fist
      at(box(0.32, 0.42, 0.34, stoneD, 0.055), f, 0, -0.24, 0.04);
      at(box(0.34, 0.14, 0.36, stoneL, 0.035), f, 0, -0.09, 0.04);
      this.pulse(at(box(0.05, 0.22, 0.025, rune), f, s * 0.16, -0.24, 0.04, 0, PI / 2, 0), 0.5, 3.6);
      // Heavy stone fingers & thumb
      for (let k = -1; k <= 1; k++) at(box(0.088, 0.15, 0.12, stone, 0.025), f, k * 0.095, -0.45, 0.1);
      at(box(0.095, 0.14, 0.14, stoneL, 0.025), f, -s * 0.16, -0.34, 0.14, 0, -s * 0.3, 0);
      return [a, f];
    };
    [this.armL, this.foreL] = mkArm(-1);
    [this.armR, this.foreR] = mkArm(1);
    this.armL.rotation.set(-0.14, 0, -0.1);
    this.foreL.rotation.x = -0.38;
    this.armR.rotation.set(-0.14, 0, 0.1);
    this.foreR.rotation.x = -0.38;

    this.fx = noOL(at(torus(0.62, 0.038, rune), this.root, 0, 0.05, 0, PI / 2, 0, 0));
    this.fx.visible = false;
    this.finish(0.022);
  }

  protected override animate(n: AnimName, p: number, at: number, t: number) {
    const hover = sin(t * 1.8);
    this.torso.position.y += hover * 0.025;
    this.armL.position.y += sin(t * 1.8 - 0.5) * 0.02;
    this.armR.position.y += sin(t * 1.8 - 0.5) * 0.02;

    switch (n) {
      case 'walk': {
        const w = at * 5.2;
        this.hip.position.y += Math.abs(sin(w)) * 0.045;
        this.hip.rotation.z = sin(w) * 0.09;
        this.torso.rotation.y = sin(w) * 0.14;
        this.legL.rotation.x = sin(w) * 0.45;
        this.legR.rotation.x = -sin(w) * 0.45;
        this.armL.rotation.x += -sin(w) * 0.4;
        this.armR.rotation.x += sin(w) * 0.4;
        break;
      }
      case 'attack': {
        const wind = ease.out(seg(p, 0, 0.4)), slam = ease.in(seg(p, 0.4, 0.6)), rec = ease.inOut(seg(p, 0.72, 1));
        const k = 1 - rec;
        this.hip.position.z += 0.28 * slam * k;
        this.torso.rotation.y = (0.65 * wind - 1.05 * slam) * k;
        this.torso.rotation.x = (-0.2 * wind + 0.48 * slam) * k;
        this.armR.rotation.x += (-1.95 * wind + 2.15 * slam) * k;
        this.armR.rotation.z += 0.35 * wind * (1 - slam) * k;
        this.foreR.rotation.x += 0.35 * slam * k;
        break;
      }
      case 'cast': {
        const k = ease.bell(p);
        this.torso.position.y += 0.14 * k;
        this.armL.rotation.z = -0.95 * k;
        this.armR.rotation.z = 0.95 * k;
        this.runeCore.rotation.z = at * 6;
        this.fx.visible = p > 0.08 && p < 0.95;
        this.fx.scale.setScalar(0.75 + p * 1.4);
        this.fx.position.y = 0.06 + p * 1.1;
        this.fx.rotation.z = -at * 5;
        break;
      }
      case 'hurt': {
        const k = ease.bell(p);
        this.hip.position.z -= 0.14 * k;
        this.torso.rotation.x = -0.25 * k;
        this.head.rotation.x = -0.2 * k;
        break;
      }
      case 'victory': {
        const w = at * 3.8;
        this.torso.position.y += Math.abs(sin(w)) * 0.08;
        this.armL.rotation.set(-2.2, 0, -0.25 - sin(w) * 0.12);
        this.armR.rotation.set(-2.2, 0, 0.25 + sin(w) * 0.12);
        break;
      }
      case 'die': {
        const f = ease.in(seg(p, 0, 0.65));
        this.hip.position.y = lerp(0.68, 0.24, f);
        this.torso.position.y = lerp(0.17, -0.08, f);
        this.torso.rotation.x = 0.55 * f;
        this.head.position.y = lerp(0.58, 0.25, f);
        this.armL.position.y -= 0.35 * f;
        this.armR.position.y -= 0.35 * f;
        this.armL.rotation.z = -0.7 * f;
        this.armR.rotation.z = 0.7 * f;
        break;
      }
    }
  }
}

class IceDragon extends MonsterB {
  hip: THREE.Group; torso: THREE.Group; neck1: THREE.Group; neck2: THREE.Group;
  head: THREE.Group; jaw: THREE.Group;
  armL: THREE.Group; foreL: THREE.Group; armR: THREE.Group; foreR: THREE.Group;
  legL: THREE.Group; legR: THREE.Group;
  wingL: THREE.Group[]; wingR: THREE.Group[];
  tail: THREE.Group[];
  breathFx: THREE.Group;
  constructor() {
    super(3.02);
    const scaleM = toon(0x3686d6), scaleD = toon(0x1f5296), plate = toon(0xdaf2ff), plateS = toon(0xa8d4f4);
    const cryst = glowMat(0x7af4ff, 0.9), wingMem = toon(0x7ee0ff, { emissive: 0x2090d0, emissiveIntensity: 0.3 });
    const fang = toon(0xffffff), mouth = toon(0x28588c), eyeMat = glowMat(0xfff078, 1.35), black = toon(INK);

    const hip = (this.hip = joint(this.root, 0, 0.9, -0.08));
    at(sc(sphere(0.38, scaleM, 20, 14), 1.05, 0.95, 1.15), hip);

    // Powerful digitigrade dragon hind legs planted on y=0
    const mkHindLeg = (s: number) => {
      const lg = joint(hip, s * 0.32, -0.06, 0.04);
      at(sc(capsule(0.17, 0.28, scaleM), 1, 1, 1.15), lg, 0, -0.2, 0.06, 0.35, 0, 0);
      at(capsule(0.12, 0.28, scaleD), lg, 0, -0.5, -0.04, -0.32, 0, 0);
      // Clawed dragon foot at y=0
      const ft = joint(lg, 0, -0.76, 0.04);
      at(sc(sphere(0.15, scaleD, 14, 10), 1.05, 0.48, 1.4), ft, 0, -0.02, 0.08);
      for (let k = -1; k <= 1; k++) {
        at(horn([[0, 0, 0], [0, -0.01, 0.12], [0, -0.04, 0.22]], 0.038, cryst, 8), ft, k * 0.075, -0.03, 0.16, 0, k * 0.18, 0);
      }
      at(cone(0.03, 0.11, cryst, 6), ft, 0, 0.02, -0.1, -PI / 2 - 0.3, 0, 0);
      return lg;
    };
    this.legL = mkHindLeg(-1);
    this.legR = mkHindLeg(1);

    // Long crystalline-spiked tail sweeping behind
    const tailBase = joint(hip, 0, -0.06, -0.28);
    tailBase.rotation.x = -1.28;
    this.tail = chain(tailBase, 6, 0.34, 0.24, 0.055, (i) => (i % 2 === 0 ? scaleM : scaleD), { lenTaper: 0.9 });
    this.tail[1].rotation.x = 0.22;
    this.tail[2].rotation.x = 0.28;
    this.tail[3].rotation.x = 0.22;
    this.tail[4].rotation.x = 0.15;
    for (let i = 0; i < 5; i++) {
      at(sc(octa(0.085 - i * 0.01, cryst), 0.45, 1.5, 0.7), this.tail[i], 0, 0.16, -0.12 + i * 0.015, -0.9, 0, 0);
    }
    // Diamond frost-halberd tail fluke
    const fluke = extrude([[0, 0], [0.22, 0.18], [0.12, 0.42], [0, 0.58], [-0.12, 0.42], [-0.22, 0.18]], 0.035, cryst, 0.01);
    this.pulse(at(fluke, this.tail[5], 0, 0.16, 0, 0, PI / 2, 0), 0.4, 3);

    // Majestic upright armoured torso
    const torso = (this.torso = joint(hip, 0, 0.16, 0.04));
    torso.rotation.x = 0.12;
    at(lathe([[0.001, 0], [0.34, 0.06], [0.44, 0.34], [0.46, 0.65], [0.36, 0.92], [0.24, 1.05], [0.001, 1.08]], scaleM, 24), torso);
    // Overlapping armoured ice chest/belly plates
    for (let i = 0; i < 6; i++) {
      const w = lerp(0.28, 0.22, i / 5);
      const scute = extrude([[-w, 0.06], [0, -0.05], [w, 0.06], [w * 0.88, 0.18], [0, 0.12], [-w * 0.88, 0.18]], 0.04, i % 2 ? plate : plateS, 0.01);
      at(scute, torso, 0, 0.1 + i * 0.15, 0.36 - Math.abs(i - 2.5) * 0.025, -0.12 + i * 0.04, 0, 0);
    }
    // Crystalline dorsal spikes up the spine
    for (let i = 0; i < 5; i++) {
      this.pulse(at(sc(octa(0.11, cryst), 0.42, 1.75, 0.65), torso, 0, 0.2 + i * 0.19, -0.38 + i * 0.025, -1.05, 0, 0), 0.4, 3.2, i * 0.5);
    }

    // Dragon forelimbs with crystalline claws
    const mkArm = (s: number) => {
      const a = joint(torso, s * 0.39, 0.78, 0.08);
      at(sphere(0.13, scaleD, 12, 10), a);
      at(capsule(0.1, 0.24, scaleM), a, 0, -0.18, 0);
      const f = joint(a, 0, -0.34, 0);
      at(capsule(0.085, 0.22, scaleD), f, 0, -0.14, 0.04);
      for (let k = -1; k <= 1; k++) {
        at(horn([[0, 0, 0], [0, -0.09, 0.06], [0, -0.16, 0.02]], 0.028, cryst, 8), f, k * 0.045, -0.28, 0.07, 0, k * 0.2, 0);
      }
      return [a, f];
    };
    [this.armL, this.foreL] = mkArm(-1);
    [this.armR, this.foreR] = mkArm(1);
    this.armL.rotation.set(-0.45, 0, -0.25);
    this.foreL.rotation.x = -0.85;
    this.armR.rotation.set(-0.45, 0, 0.25);
    this.foreR.rotation.x = -0.85;

    // Articulated Bat-like Ice Wings (~3.3m span!)
    const mkWing = (s: number) => {
      const sh = joint(torso, s * 0.26, 0.84, -0.22);
      sh.rotation.set(0.12, -s * 0.22, s * 0.34);
      at(horn([[0, 0, 0], [s * 0.48, 0.36, -0.04]], 0.075, scaleD, 8), sh);
      const wr = joint(sh, s * 0.46, 0.34, -0.04);
      // Crystalline wing-thumb claw
      this.pulse(at(cone(0.048, 0.22, cryst, 6), wr, 0, 0.12, 0.04, 0.25, 0, -s * 0.25), 0.4, 3);
      // Scalloped dragon wing membrane + radiating crystal spars
      const mem = membrane(batWingPts(1.28, 0.96, 3, 0.32), wingMem, 0.024);
      at(mem, wr, 0, -0.18, 0, 0, s > 0 ? 0 : PI, 0);
      const tips: [number, number][] = [[1.28, 0.28], [0.96, -0.28], [0.58, -0.62], [0.18, -0.72]];
      for (const [tx, ty] of tips) {
        at(horn([[0, 0, 0], [s * tx * 0.55, ty * 0.5, 0.015], [s * tx, ty, 0]], 0.036, scaleD, 8), wr);
      }
      return [sh, wr];
    };
    this.wingL = mkWing(-1);
    this.wingR = mkWing(1);

    // S-Curved Armoured Neck & Sculpted Frost Dragon Head (~3.0m peak!)
    const neck1 = (this.neck1 = joint(torso, 0, 0.96, 0.04));
    neck1.rotation.x = -0.22;
    at(cyl(0.2, 0.25, 0.36, scaleM, 16), neck1, 0, 0.16, 0);
    at(box(0.24, 0.32, 0.08, plate, 0.025), neck1, 0, 0.16, 0.19);
    at(sc(octa(0.085, cryst), 0.4, 1.6, 0.6), neck1, 0, 0.18, -0.24, -0.95, 0, 0);

    const neck2 = (this.neck2 = joint(neck1, 0, 0.32, 0));
    neck2.rotation.x = 0.28;
    at(cyl(0.17, 0.2, 0.32, scaleM, 16), neck2, 0, 0.14, 0);
    at(box(0.2, 0.28, 0.07, plateS, 0.02), neck2, 0, 0.14, 0.16);
    at(sc(octa(0.075, cryst), 0.4, 1.5, 0.6), neck2, 0, 0.15, -0.2, -0.95, 0, 0);

    const head = (this.head = joint(neck2, 0, 0.28, 0.04));
    head.rotation.x = -0.12;
    // Cranium & sculpted dragon snout
    at(sc(sphere(0.23, scaleM, 18, 14), 1.0, 0.88, 1.15), head, 0, 0.12, 0.02);
    at(box(0.24, 0.16, 0.36, scaleM, 0.05), head, 0, 0.09, 0.26);
    at(box(0.18, 0.05, 0.32, plate, 0.02), head, 0, 0.17, 0.25);
    // Nasal crystal horn
    this.pulse(at(cone(0.042, 0.18, cryst, 6), head, 0, 0.24, 0.4, -0.25, 0, 0), 0.45, 3.5);
    // Fierce slit eyes, cheek crystal frills, and sweeping crystalline crown horns
    for (const s of [-1, 1]) {
      const eg = joint(head, s * 0.16, 0.16, 0.14);
      eg.rotation.y = s * 0.45;
      this.pulse(at(sc(sphere(0.062, eyeMat, 12, 10), 1.1, 0.85, 0.55), eg), 0.35, 3.5);
      noOL(at(sc(sphere(0.048, black, 8, 6), 0.24, 0.9, 0.35), eg, 0, 0, 0.032));
      // Brow ridge & sweeping main crystal horn (reaching y ≈ 3.0!)
      at(box(0.08, 0.045, 0.18, scaleD, 0.015), head, s * 0.15, 0.22, 0.14, 0.12, s * 0.25, -s * 0.2);
      this.pulse(at(horn([
        [0, 0, 0], [s * 0.14, 0.16, -0.14], [s * 0.26, 0.36, -0.32], [s * 0.22, 0.56, -0.44],
      ], 0.072, cryst, 12), head, s * 0.13, 0.22, -0.02), 0.45, 3.2);
      // Secondary cheek crystal horns
      at(cone(0.038, 0.2, cryst, 5), head, s * 0.21, 0.08, -0.06, -1.1, 0, -s * 0.55);
      at(cone(0.03, 0.15, plate, 5), head, s * 0.2, 0.02, -0.02, -0.9, 0, -s * 0.7);
    }

    // Upper teeth
    for (let k = -2; k <= 2; k++) {
      if (k === 0) continue;
      at(cone(0.02, 0.065, fang, 6), head, k * 0.045, 0.0, 0.38 - Math.abs(k) * 0.05, PI, 0, 0);
    }

    // Hinged Lower Jaw + Frost Breath FX
    const jaw = (this.jaw = joint(head, 0, 0.03, 0.06));
    at(box(0.2, 0.09, 0.34, scaleD, 0.035), jaw, 0, -0.04, 0.18);
    at(box(0.16, 0.035, 0.28, plateS, 0.015), jaw, 0, -0.085, 0.18);
    at(sc(sphere(0.08, mouth, 10, 8), 0.9, 0.35, 1.5), jaw, 0, 0.01, 0.18);
    for (let k = -2; k <= 2; k++) {
      if (k === 0) continue;
      at(cone(0.018, 0.055, fang, 6), jaw, k * 0.04, 0.03, 0.3 - Math.abs(k) * 0.045);
    }
    at(cone(0.032, 0.12, cryst, 5), jaw, 0, -0.1, 0.32, PI - 0.5, 0, 0);

    // Frost breath cone + shards inside throat (visible during cast/attack)
    const bfx = (this.breathFx = noOL(joint(head, 0, 0.03, 0.42)));
    at(cone(0.32, 1.35, toon(0x98ffff, { emissive: 0x38d8ff, emissiveIntensity: 1.2, transparent: true, opacity: 0.58 }), 14), bfx, 0, -0.18, 0.65, -PI / 2 + 0.28, 0, 0);
    for (let i = 0; i < 6; i++) {
      at(sc(octa(0.07, glowMat(0xd8ffff, 1.5)), 0.5, 1.6, 0.5), bfx, sin(i * 1.1) * 0.18, -0.1 - i * 0.04, 0.3 + i * 0.18, 1.2, i, 0);
    }
    bfx.visible = false;
    this.finish(0.024);
  }

  protected override animate(n: AnimName, p: number, at: number, t: number) {
    const fl = sin(t * 2.6);
    this.hip.position.y += fl * 0.03;
    this.torso.rotation.x += fl * 0.025;
    this.neck1.rotation.x += -fl * 0.03;
    this.head.rotation.x += fl * 0.03;
    this.jaw.rotation.x = 0.08 + Math.max(0, sin(t * 2.1)) * 0.08;
    for (const [w, s] of [[this.wingL, -1], [this.wingR, 1]] as [THREE.Group[], number][]) {
      w[0].rotation.y += -s * fl * 0.22;
      w[0].rotation.z += s * fl * 0.14;
      w[1].rotation.z += s * sin(t * 2.6 - 0.6) * 0.16;
    }
    wave(this.tail, t, 0.18, 2.2, 0, 0.55, 'z');

    switch (n) {
      case 'walk': {
        const w = at * 5.6;
        this.hip.position.y += Math.abs(sin(w)) * 0.06;
        this.hip.rotation.z = sin(w) * 0.06;
        this.legL.rotation.x = sin(w) * 0.42;
        this.legR.rotation.x = -sin(w) * 0.42;
        this.neck1.rotation.x += sin(w * 2) * 0.06;
        break;
      }
      case 'attack': {
        const rear = ease.out(seg(p, 0, 0.34)), strike = ease.in(seg(p, 0.34, 0.56)), rec = ease.inOut(seg(p, 0.68, 1));
        const k = 1 - rec;
        this.hip.position.z += (0.38 * strike - 0.12 * rear * (1 - strike)) * k;
        this.torso.rotation.x += (-0.24 * rear + 0.42 * strike) * k;
        this.neck1.rotation.x += (-0.25 * rear + 0.45 * strike) * k;
        this.neck2.rotation.x += 0.28 * strike * k;
        this.jaw.rotation.x = (0.55 * rear + 0.15 * strike) * k;
        this.armL.rotation.x += (-0.8 * rear + 1.1 * strike) * k;
        this.armR.rotation.x += (-0.8 * rear + 1.1 * strike) * k;
        this.wingL[0].rotation.y += 0.45 * rear * k;
        this.wingR[0].rotation.y -= 0.45 * rear * k;
        break;
      }
      case 'cast': {
        // Majestic Frost Breath!
        const wind = ease.out(seg(p, 0, 0.25)), hold = 1 - ease.inOut(seg(p, 0.8, 1));
        const k = wind * hold;
        this.torso.rotation.x += 0.18 * k;
        this.neck1.rotation.x += 0.24 * k;
        this.head.rotation.x += 0.15 * k;
        this.jaw.rotation.x = 0.65 * k;
        this.wingL[0].rotation.y += 0.55 * k;
        this.wingR[0].rotation.y -= 0.55 * k;
        this.breathFx.visible = p > 0.2 && p < 0.92;
        const bp = seg(p, 0.2, 0.85);
        this.breathFx.scale.set(0.5 + bp * 0.9, 0.5 + bp * 0.9, 0.4 + bp * 1.1);
        this.breathFx.rotation.z = at * 10;
        break;
      }
      case 'hurt': {
        const k = ease.bell(p);
        this.hip.position.z -= 0.22 * k;
        this.torso.rotation.x -= 0.28 * k;
        this.neck1.rotation.x -= 0.32 * k;
        this.jaw.rotation.x = 0.45 * k;
        this.wingL[0].rotation.y -= 0.45 * k;
        this.wingR[0].rotation.y += 0.45 * k;
        break;
      }
      case 'victory': {
        const w = at * 4.2;
        this.torso.rotation.x = -0.12;
        this.neck1.rotation.x = -0.45;
        this.head.rotation.x = -0.35;
        this.jaw.rotation.x = 0.58;
        this.wingL[0].rotation.set(0.1, 0.55 + sin(w) * 0.18, -0.55);
        this.wingR[0].rotation.set(0.1, -0.55 - sin(w) * 0.18, 0.55);
        break;
      }
      case 'die': {
        const f = ease.inOut(seg(p, 0, 0.72));
        this.hip.position.y = lerp(0.9, 0.32, f);
        this.hip.rotation.z = 1.25 * f;
        this.neck1.rotation.z = 0.45 * f;
        this.wingL[0].rotation.z = -1.1 * f;
        this.wingR[0].rotation.z = 0.4 * f;
        break;
      }
    }
  }
}


// ============================================================== STAGE 6 — DARK CASTLE

class DarkKnight extends MonsterB {
  hip: THREE.Group; torso: THREE.Group; head: THREE.Group; cape: THREE.Group;
  armL: THREE.Group; foreL: THREE.Group; armR: THREE.Group; foreR: THREE.Group;
  legL: THREE.Group; legR: THREE.Group;
  sword: THREE.Group; shield: THREE.Group; fx: THREE.Mesh;
  constructor() {
    super(1.68);
    const blk = toon(0x1d1f2b), steel = toon(0x32374a), gold = toon(0xc89838), goldB = toon(GOLD);
    const crim = toon(0xb81830), crimD = toon(0x740e20), glow = glowMat(0xff2038, 1.45), hornMat = toon(0x282434);

    const hip = (this.hip = joint(this.root, 0, 0.62, 0));
    at(cyl(0.19, 0.21, 0.14, blk, 16), hip);
    at(cyl(0.215, 0.215, 0.045, gold, 16), hip, 0, 0.04, 0);
    at(box(0.09, 0.08, 0.04, goldB, 0.01), hip, 0, 0.04, 0.2);
    // Front crimson war-strip & armored side tassets
    at(extrude([[-0.08, 0], [0.08, 0], [0.1, -0.3], [0, -0.36], [-0.1, -0.3]], 0.02, crim), hip, 0, 0.02, 0.19, -0.08, 0, 0);
    for (const s of [-1, 1]) {
      at(box(0.12, 0.2, 0.22, blk, 0.02), hip, s * 0.21, -0.08, 0, 0, 0, -s * 0.22);
      at(box(0.125, 0.03, 0.225, gold, 0.008), hip, s * 0.23, -0.17, 0, 0, 0, -s * 0.22);
    }

    // Armoured greaves & sabatons
    const mkLeg = (s: number) => {
      const lg = joint(hip, s * 0.13, -0.06, 0);
      at(capsule(0.085, 0.18, steel), lg, 0, -0.14, 0);
      // Spiked knee poleyn
      at(sc(sphere(0.08, blk, 10, 8), 1, 1.1, 0.8), lg, 0, -0.26, 0.05);
      at(cone(0.028, 0.08, gold, 6), lg, 0, -0.25, 0.12, PI / 2 - 0.2, 0, 0);
      at(cyl(0.082, 0.095, 0.24, blk, 12), lg, 0, -0.4, 0);
      at(box(0.14, 0.09, 0.24, blk, 0.025), lg, 0, -0.52, 0.05);
      at(box(0.145, 0.025, 0.245, gold, 0.008), lg, 0, -0.55, 0.05);
      return lg;
    };
    this.legL = mkLeg(-1);
    this.legR = mkLeg(1);

    // Dread Cuirass + Flowing Tattered Cape
    const torso = (this.torso = joint(hip, 0, 0.08, 0));
    at(lathe([[0.001, 0], [0.19, 0.03], [0.24, 0.2], [0.27, 0.34], [0.21, 0.42], [0.001, 0.44]], blk, 18), torso);
    // Raised steel & gold breastplate ridges + glowing chest rune
    at(extrude([[-0.18, 0.12], [0, 0.02], [0.18, 0.12], [0.21, 0.34], [0, 0.28], [-0.21, 0.34]], 0.05, steel, 0.012), torso, 0, 0.03, 0.2, -0.08, 0, 0);
    this.pulse(at(sc(octa(0.055, glow), 0.7, 1.3, 0.5), torso, 0, 0.25, 0.24), 0.5, 3.8);
    at(torus(0.19, 0.024, gold), torso, 0, 0.39, 0.01, PI / 2 + 0.1, 0, 0);

    // Tattered Black & Crimson Cape
    const cape = (this.cape = joint(torso, 0, 0.38, -0.15));
    cape.rotation.x = 0.14;
    const capePts: [number, number][] = [
      [-0.26, 0], [0.26, 0], [0.42, -0.82], [0.26, -0.72], [0.16, -0.88], [0, -0.74], [-0.16, -0.88], [-0.26, -0.72], [-0.42, -0.82],
    ];
    at(extrude(capePts, 0.022, blk, 0.006), cape, 0, 0, -0.01);
    at(extrude(capePts.map(([x, y]) => [x * 0.94, y * 0.96] as [number, number]), 0.016, crimD, 0.004), cape, 0, 0, 0.012);

    // Horned Dread Helm with Glowing Crimson Visor & Red Plume
    const head = (this.head = joint(torso, 0, 0.42, 0.01));
    at(cyl(0.165, 0.185, 0.28, blk, 16), head, 0, 0.15, 0);
    at(sc(sphere(0.17, blk, 16, 12), 1, 0.65, 1.05), head, 0, 0.28, 0);
    // Angled steel faceplate & gold brow
    at(extrude([[-0.15, -0.12], [0, -0.17], [0.15, -0.12], [0.16, 0.04], [0, 0.0], [-0.16, 0.04]], 0.04, steel, 0.01), head, 0, 0.16, 0.16);
    at(box(0.31, 0.032, 0.06, gold, 0.01), head, 0, 0.22, 0.15, 0.12, 0, 0);
    // Glowing crimson V-visor + bright eye points
    this.pulse(at(box(0.22, 0.036, 0.03, glow), head, 0, 0.19, 0.172), 0.6, 4.2);
    for (const s of [-1, 1]) {
      noOL(at(sphere(0.018, basic(0xffd0d8), 6, 5), head, s * 0.055, 0.19, 0.192));
      // Sweeping dark-iron horns
      at(horn([[0, 0, 0], [s * 0.15, 0.08, -0.03], [s * 0.24, 0.25, 0.03], [s * 0.18, 0.38, 0.1]], 0.048, hornMat, 12), head, s * 0.15, 0.24, 0);
      at(torus(0.05, 0.014, gold), head, s * 0.15, 0.24, 0, 0, PI / 2, 0);
    }
    // Flowing red crest plume
    at(extrude([[0, 0], [0.06, 0.16], [-0.08, 0.22], [-0.28, 0.14], [-0.38, -0.06], [-0.22, -0.02]], 0.045, crim, 0.012), head, 0, 0.32, 0.04, 0, PI / 2, 0);

    // Spiked Pauldrons & Armoured Arms
    const mkArm = (s: number) => {
      const a = joint(torso, s * 0.29, 0.34, 0);
      // Spiked dread pauldron
      at(sc(sphere(0.13, blk, 14, 10), 1.15, 0.85, 1.05), a, s * 0.03, 0.03, 0);
      at(torus(0.12, 0.018, gold), a, s * 0.03, -0.02, 0, PI / 2, 0, -s * 0.25);
      at(cone(0.035, 0.13, hornMat, 6), a, s * 0.11, 0.11, 0, 0, 0, -s * 0.65);
      at(cone(0.028, 0.09, gold, 6), a, s * 0.04, 0.13, -0.04, -0.2, 0, -s * 0.25);
      at(capsule(0.068, 0.14, steel), a, 0, -0.12, 0);
      const f = joint(a, 0, -0.23, 0);
      at(cyl(0.072, 0.062, 0.18, blk, 12), f, 0, -0.09, 0);
      at(box(0.09, 0.09, 0.1, steel, 0.02), f, 0, -0.2, 0.01);
      return [a, f];
    };
    [this.armL, this.foreL] = mkArm(-1);
    [this.armR, this.foreR] = mkArm(1);

    // Dark Runed Greatsword in Right Hand
    const sw = (this.sword = joint(this.foreR, 0, -0.2, 0.02));
    sw.rotation.x = PI / 2 + 0.25;
    at(cyl(0.022, 0.024, 0.22, crimD, 8), sw, 0, -0.02, 0);
    at(sc(octa(0.042, goldB), 1, 1.2, 0.8), sw, 0, -0.15, 0);
    // Bat-wing/horned crossguard + crimson gem
    at(extrude([[-0.2, 0.05], [-0.08, -0.02], [0, -0.03], [0.08, -0.02], [0.2, 0.05], [0.12, 0.03], [0, 0.04], [-0.12, 0.03]], 0.04, gold, 0.008), sw, 0, 0.1, 0);
    this.pulse(at(sphere(0.032, glow, 8, 6), sw, 0, 0.1, 0.03), 0.5, 4);
    // Broad obsidian blade + glowing crimson runes
    const gsBlade = extrude([
      [-0.065, 0], [0.065, 0], [0.075, 0.12], [0.058, 0.86], [0, 1.04], [-0.058, 0.86], [-0.075, 0.12],
    ], 0.024, blk, 0.006);
    at(gsBlade, sw, 0, 0.11, 0);
    for (let r = 0; r < 4; r++) {
      this.pulse(at(sc(octa(0.026, glow), 0.7, 1.5, 0.6), sw, 0, 0.26 + r * 0.17, 0), 0.55, 4.2, r * 0.6);
    }

    // Gothic Tower Shield on Left Forearm
    const sh = (this.shield = joint(this.foreL, -0.08, -0.1, 0.06));
    sh.rotation.set(0, -0.55, 0);
    const shPts: [number, number][] = [
      [-0.22, 0.34], [0, 0.39], [0.22, 0.34], [0.24, -0.08], [0.14, -0.34], [0, -0.44], [-0.14, -0.34], [-0.24, -0.08],
    ];
    at(extrude(shPts, 0.038, blk, 0.012), sh);
    at(extrude(shPts.map(([x, y]) => [x * 0.84, y * 0.86] as [number, number]), 0.046, steel, 0.006), sh, 0, 0, 0.005);
    // Raised gold & crimson cross/demon emblem
    at(box(0.055, 0.48, 0.025, gold, 0.008), sh, 0, -0.01, 0.032);
    at(box(0.26, 0.055, 0.025, gold, 0.008), sh, 0, 0.08, 0.032);
    this.pulse(at(sc(octa(0.06, glow), 0.8, 1.2, 0.5), sh, 0, 0.08, 0.045), 0.5, 3.8);

    this.armL.rotation.set(-0.35, 0.25, -0.18);
    this.foreL.rotation.x = -0.65;
    this.armR.rotation.set(-0.3, -0.18, 0.22);
    this.foreR.rotation.x = -0.75;

    this.fx = noOL(at(torus(0.52, 0.04, glow), this.root, 0, 0.05, 0, PI / 2, 0, 0));
    this.fx.visible = false;
    this.finish(0.02);
  }

  protected override animate(n: AnimName, p: number, at: number, t: number) {
    const br = sin(t * 2.2);
    this.torso.rotation.x += br * 0.02;
    this.cape.rotation.x += (0.04 + br * 0.03);
    this.armR.rotation.x += br * 0.035;

    switch (n) {
      case 'walk': {
        const w = at * 7.2;
        this.hip.position.y += Math.abs(sin(w)) * 0.04;
        this.legL.rotation.x = sin(w) * 0.52;
        this.legR.rotation.x = -sin(w) * 0.52;
        this.torso.rotation.y = sin(w) * 0.12;
        this.armL.rotation.x += -sin(w) * 0.25;
        this.armR.rotation.x += sin(w) * 0.28;
        this.cape.rotation.x += 0.25 + Math.abs(sin(w)) * 0.1;
        break;
      }
      case 'attack': {
        const wind = ease.out(seg(p, 0, 0.34)), cleave = ease.in(seg(p, 0.34, 0.56)), rec = ease.inOut(seg(p, 0.68, 1));
        const k = 1 - rec;
        this.hip.position.z += (0.36 * cleave - 0.1 * wind * (1 - cleave)) * k;
        this.torso.rotation.y = (0.62 * wind - 1.15 * cleave) * k;
        this.torso.rotation.x += (-0.18 * wind + 0.34 * cleave) * k;
        this.armR.rotation.x += (-1.65 * wind + 1.95 * cleave) * k;
        this.armR.rotation.z += (0.4 * wind - 0.55 * cleave) * k;
        this.foreR.rotation.x += (-0.25 * wind + 0.72 * cleave) * k;
        this.armL.rotation.y += -0.5 * wind * (1 - cleave * 0.5) * k;
        this.cape.rotation.x += 0.4 * cleave * k;
        break;
      }
      case 'cast': {
        const k = ease.bell(p);
        this.armR.rotation.set(-1.85 * k, -0.45 * k, -0.25 * k);
        this.foreR.rotation.x = -0.35;
        this.sword.rotation.x = PI / 2 - 0.35 * k;
        this.head.rotation.x = -0.22 * k;
        this.cape.rotation.x += 0.35 * k;
        this.fx.visible = p > 0.08 && p < 0.95;
        this.fx.scale.setScalar(0.65 + p * 1.6);
        this.fx.position.y = 0.06 + sin(p * PI) * 0.55;
        break;
      }
      case 'hurt': {
        const k = ease.bell(p);
        this.hip.position.z -= 0.16 * k;
        this.torso.rotation.x -= 0.25 * k;
        // Raises tower shield across chest!
        this.armL.rotation.set(-0.75 * k - 0.2, 0.85 * k, 0.15 * k);
        break;
      }
      case 'victory': {
        const w = at * 5;
        this.armR.rotation.set(-2.55, 0, 0.12);
        this.foreR.rotation.x = -0.15;
        this.sword.rotation.x = PI / 2;
        this.armL.rotation.set(-0.4, 0.35, -0.35);
        this.cape.rotation.x = 0.3 + sin(w) * 0.12;
        break;
      }
      case 'die': {
        const kneel = ease.out(seg(p, 0, 0.38)), fall = ease.in(seg(p, 0.38, 0.78));
        this.hip.position.y = lerp(0.62, 0.36, kneel) - 0.16 * fall;
        this.legL.rotation.x = -0.8 * kneel * (1 - fall);
        this.legR.rotation.x = 0.6 * kneel * (1 - fall);
        this.hip.rotation.x = 1.38 * fall;
        this.armL.rotation.z -= 0.85 * fall;
        this.armR.rotation.z += 0.85 * fall;
        break;
      }
    }
  }
}

class Gargoyle extends MonsterB {
  hip: THREE.Group; torso: THREE.Group; head: THREE.Group; jaw: THREE.Group;
  armL: THREE.Group; foreL: THREE.Group; armR: THREE.Group; foreR: THREE.Group;
  legL: THREE.Group; legR: THREE.Group;
  wingL: THREE.Group[]; wingR: THREE.Group[];
  tail: THREE.Group[];
  constructor() {
    super(1.52);
    const st = toon(0x6e6b7a), stD = toon(0x464352), stL = toon(0x908da0);
    const eyeGlow = glowMat(0xff4e18, 1.45), fang = toon(BONE);

    const hip = (this.hip = joint(this.root, 0, 0.56, 0));
    at(sc(sphere(0.22, st, 16, 12), 1.1, 0.85, 0.95), hip);

    // Digitigrade taloned stone legs
    const mkLeg = (s: number) => {
      const lg = joint(hip, s * 0.18, -0.04, 0);
      at(capsule(0.095, 0.16, st), lg, 0, -0.12, 0.04, 0.38, 0, 0);
      at(capsule(0.075, 0.18, stD), lg, 0, -0.32, -0.02, -0.3, 0, 0);
      at(sc(sphere(0.1, stD, 12, 8), 1.0, 0.45, 1.35), lg, 0, -0.47, 0.06);
      for (let k = -1; k <= 1; k++) {
        at(horn([[0, 0, 0], [0, -0.02, 0.09], [0, -0.05, 0.15]], 0.026, stD, 6), lg, k * 0.048, -0.47, 0.12, 0, k * 0.22, 0);
      }
      return lg;
    };
    this.legL = mkLeg(-1);
    this.legR = mkLeg(1);

    // Spade-tipped stone demon tail
    const tb = joint(hip, 0, -0.02, -0.16);
    tb.rotation.x = -1.25;
    this.tail = chain(tb, 4, 0.18, 0.065, 0.028, stD);
    this.tail[1].rotation.x = 0.35;
    this.tail[2].rotation.x = 0.45;
    this.tail[3].rotation.x = 0.35;
    at(extrude([[0, 0], [0.09, 0.08], [0, 0.22], [-0.09, 0.08]], 0.022, stD, 0.006), this.tail[3], 0, 0.14, 0);

    // Muscular chiseled stone torso (predatory forward lean)
    const torso = (this.torso = joint(hip, 0, 0.08, 0));
    torso.rotation.x = 0.22;
    at(lathe([[0.001, 0], [0.19, 0.03], [0.25, 0.18], [0.32, 0.34], [0.27, 0.44], [0.001, 0.46]], st, 20), torso);
    for (const s of [-1, 1]) {
      at(sc(sphere(0.13, stL, 12, 10), 1.15, 0.82, 0.55), torso, s * 0.11, 0.31, 0.2);
      for (let r = 0; r < 2; r++) at(sc(box(0.085, 0.055, 0.05, stL, 0.018), 1), torso, s * 0.055, 0.12 + r * 0.07, 0.21);
    }

    // Articulated Stone Bat Wings
    const mkWing = (s: number) => {
      const sh = joint(torso, s * 0.2, 0.36, -0.14);
      sh.rotation.set(0.08, -s * 0.25, s * 0.38);
      at(horn([[0, 0, 0], [s * 0.34, 0.26, -0.02]], 0.052, stD, 8), sh);
      const wr = joint(sh, s * 0.32, 0.25, -0.02);
      at(cone(0.03, 0.12, stD, 6), wr, 0, 0.08, 0.02, 0.2, 0, -s * 0.25);
      const mem = membrane(batWingPts(0.84, 0.66, 3, 0.28), st, 0.022);
      at(mem, wr, 0, -0.1, 0, 0, s > 0 ? 0 : PI, 0);
      for (const [tx, ty] of [[0.84, 0.18], [0.62, -0.22], [0.34, -0.45]] as [number, number][]) {
        at(horn([[0, 0, 0], [s * tx, ty, 0]], 0.026, stD, 6), wr);
      }
      return [sh, wr];
    };
    this.wingL = mkWing(-1);
    this.wingR = mkWing(1);

    // Muscular stone arms & clawed hands
    const mkArm = (s: number) => {
      const a = joint(torso, s * 0.31, 0.36, 0.02);
      at(sphere(0.1, stL, 12, 10), a);
      at(capsule(0.082, 0.16, st), a, 0, -0.13, 0);
      const f = joint(a, 0, -0.26, 0);
      at(capsule(0.078, 0.16, stD), f, 0, -0.11, 0.02);
      at(sc(sphere(0.08, st, 10, 8), 1.0, 0.85, 1.05), f, 0, -0.24, 0.04);
      for (let k = -1; k <= 1; k++) {
        at(horn([[0, 0, 0], [0, -0.08, 0.05], [0, -0.13, 0.01]], 0.022, stD, 6), f, k * 0.036, -0.28, 0.07);
      }
      return [a, f];
    };
    [this.armL, this.foreL] = mkArm(-1);
    [this.armR, this.foreR] = mkArm(1);
    this.armL.rotation.set(-0.38, 0, -0.24);
    this.foreL.rotation.x = -0.68;
    this.armR.rotation.set(-0.38, 0, 0.24);
    this.foreR.rotation.x = -0.68;

    // Grotesque Horned Gargoyle Head
    const head = (this.head = joint(torso, 0, 0.42, 0.1));
    head.rotation.x = -0.2;
    at(sc(sphere(0.2, st, 18, 14), 1.08, 0.95, 1.08), head, 0, 0.14, 0);
    at(box(0.24, 0.055, 0.12, stL, 0.02), head, 0, 0.21, 0.15, 0.2, 0, 0);
    at(box(0.14, 0.09, 0.12, st, 0.03), head, 0, 0.12, 0.18);
    for (const s of [-1, 1]) {
      this.pulse(at(sc(sphere(0.045, eyeGlow, 10, 8), 1.15, 0.8, 0.55), head, s * 0.08, 0.17, 0.18, 0, s * 0.2, -s * 0.18), 0.55, 4);
      // Pointed stone bat ears + swept demon horns
      at(extrude([[0, 0], [s * 0.16, 0.12], [s * 0.06, -0.05]], 0.02, stL, 0.005), head, s * 0.17, 0.16, 0, 0, -s * 0.35, 0);
      at(horn([[0, 0, 0], [s * 0.12, 0.14, -0.08], [s * 0.2, 0.3, -0.2], [s * 0.14, 0.42, -0.26]], 0.052, stD, 10), head, s * 0.12, 0.24, -0.02);
    }
    const jaw = (this.jaw = joint(head, 0, 0.06, 0.05));
    at(box(0.17, 0.075, 0.16, stD, 0.025), jaw, 0, -0.02, 0.09);
    for (const s of [-1, 1]) {
      at(cone(0.02, 0.055, fang, 6), jaw, s * 0.055, 0.025, 0.15);
      at(cone(0.018, 0.05, fang, 6), head, s * 0.04, 0.08, 0.2, PI, 0, 0);
    }
    this.finish();
  }

  protected override animate(n: AnimName, p: number, at: number, t: number) {
    const fl = sin(t * 3.4);
    this.hip.position.y += fl * 0.02;
    this.torso.rotation.x += fl * 0.03;
    this.jaw.rotation.x = 0.06 + Math.max(0, sin(t * 2.2)) * 0.08;
    for (const [w, s] of [[this.wingL, -1], [this.wingR, 1]] as [THREE.Group[], number][]) {
      w[0].rotation.y += -s * fl * 0.22;
      w[1].rotation.z += s * sin(t * 3.4 - 0.6) * 0.15;
    }
    wave(this.tail, t, 0.24, 3, 0, 0.6, 'z');

    switch (n) {
      case 'walk': {
        const w = at * 8.5;
        this.hip.position.y += 0.14 + sin(w) * 0.06;
        this.torso.rotation.x += 0.14;
        this.legL.rotation.x = 0.35 + sin(w * 0.5) * 0.25;
        this.legR.rotation.x = 0.35 - sin(w * 0.5) * 0.25;
        this.wingL[0].rotation.y = sin(w) * 0.55;
        this.wingR[0].rotation.y = -sin(w) * 0.55;
        break;
      }
      case 'attack': {
        const leap = ease.out(seg(p, 0, 0.36)), rake = ease.in(seg(p, 0.36, 0.58)), rec = ease.inOut(seg(p, 0.7, 1));
        const k = 1 - rec;
        this.hip.position.y += (0.36 * leap - 0.22 * rake) * k;
        this.hip.position.z += 0.38 * rake * k;
        this.torso.rotation.x += (-0.28 * leap + 0.52 * rake) * k;
        this.armL.rotation.x += (-1.5 * leap + 1.85 * rake) * k;
        this.armR.rotation.x += (-1.5 * leap + 1.85 * rake) * k;
        this.wingL[0].rotation.y += 0.55 * leap * k;
        this.wingR[0].rotation.y -= 0.55 * leap * k;
        this.jaw.rotation.x = 0.48 * leap * k;
        break;
      }
      case 'cast': {
        // Stone-fortress guard then sonic roar burst!
        const guard = ease.out(seg(p, 0, 0.4)), burst = ease.out(seg(p, 0.4, 0.7)), rec = seg(p, 0.78, 1);
        const g = guard * (1 - burst), b = burst * (1 - rec);
        this.armL.rotation.set(-0.9 * g - 0.5 * b, 0.8 * g - 0.5 * b, -0.7 * b);
        this.armR.rotation.set(-0.9 * g - 0.5 * b, -0.8 * g + 0.5 * b, 0.7 * b);
        this.wingL[0].rotation.y += -0.7 * g + 0.65 * b;
        this.wingR[0].rotation.y += 0.7 * g - 0.65 * b;
        this.jaw.rotation.x = 0.55 * b;
        this.head.rotation.x -= 0.3 * b;
        break;
      }
      case 'hurt': {
        const k = ease.bell(p);
        this.hip.position.z -= 0.2 * k;
        this.torso.rotation.x -= 0.3 * k;
        this.wingL[0].rotation.y -= 0.55 * k;
        this.wingR[0].rotation.y += 0.55 * k;
        break;
      }
      case 'victory': {
        const w = at * 7;
        this.hip.position.y += 0.22 + sin(w) * 0.08;
        this.wingL[0].rotation.y = sin(w) * 0.6;
        this.wingR[0].rotation.y = -sin(w) * 0.6;
        this.armL.rotation.set(-1.8, 0, -0.5);
        this.armR.rotation.set(-1.8, 0, 0.5);
        this.jaw.rotation.x = 0.42;
        break;
      }
      case 'die': {
        const f = ease.in(seg(p, 0, 0.65));
        this.hip.position.y = lerp(0.56, 0.22, f);
        this.hip.rotation.x = 1.25 * f;
        this.wingL[0].rotation.z = -0.95 * f;
        this.wingR[0].rotation.z = 0.95 * f;
        break;
      }
    }
  }
}

class Lich extends MonsterB {
  body: THREE.Group; torso: THREE.Group; head: THREE.Group; jaw: THREE.Group;
  armL: THREE.Group; foreL: THREE.Group; armR: THREE.Group; foreR: THREE.Group;
  staff: THREE.Group; staffOrb: THREE.Mesh; staffRing: THREE.Mesh;
  tatters: THREE.Group[] = []; handOrb: THREE.Mesh; fx: THREE.Mesh;
  constructor() {
    super(1.76);
    const robe = toon(0x3a185c), robeD = toon(0x200b38), trim = toon(0x7c2ea8);
    const gold = toon(GOLD), goldD = toon(GOLD_D), bone = toon(BONE), boneS = toon(0xc2b292);
    const black = toon(0x140a1e), vioGlow = glowMat(0xd44cff, 1.5), orbCore = toon(0x1a062c, { emissive: 0x6a14a8, emissiveIntensity: 0.8 });

    const body = (this.body = joint(this.root, 0, 0.66, 0));
    // Hovering bell-shaped necromancer lower robe
    at(lathe([[0.32, -0.54], [0.28, -0.32], [0.22, -0.1], [0.18, 0.04], [0.001, 0.06]], robeD, 22), body);
    // Tattered outer purple & gold robe panels
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * PI * 2 + 0.5;
      const tg = joint(body, sin(a) * 0.18, 0.02, cos(a) * 0.18);
      tg.rotation.y = a;
      tg.rotation.x = 0.18;
      at(extrude([[-0.11, 0], [0.11, 0], [0.15, -0.5], [0.04, -0.42], [0, -0.56], [-0.05, -0.43], [-0.14, -0.5]], 0.02, i % 2 ? robe : trim), tg);
      this.tatters.push(tg);
    }
    // Ornate gold-trimmed front stole with glowing arcane sigils
    const stole = joint(body, 0, 0.02, 0.19);
    at(extrude([[-0.09, 0], [0.09, 0], [0.11, -0.48], [0, -0.55], [-0.11, -0.48]], 0.022, robe, 0.006), stole);
    at(box(0.19, 0.025, 0.026, gold), stole, 0, -0.47, 0);
    this.pulse(at(sc(octa(0.042, vioGlow), 0.8, 1.3, 0.4), stole, 0, -0.26, 0.018), 0.55, 3.6);
    this.tatters.push(stole);

    // Belt + golden skull buckle + soul phylactery
    at(cyl(0.19, 0.195, 0.06, goldD, 16), body, 0, 0.04, 0);
    at(sc(sphere(0.045, gold, 10, 8), 0.95, 1.05, 0.7), body, 0, 0.04, 0.19);
    this.pulse(at(sc(octa(0.05, vioGlow), 0.65, 1.4, 0.65), body, -0.16, -0.08, 0.14), 0.6, 4.2);

    // Skeletal Torso, High Gothic Collar & Ornate Pauldrons
    const torso = (this.torso = joint(body, 0, 0.07, 0));
    at(lathe([[0.001, 0], [0.17, 0.04], [0.22, 0.22], [0.25, 0.36], [0.18, 0.42], [0.001, 0.44]], robe, 18), torso);
    // Exposed bone ribcage on chest
    at(cyl(0.032, 0.032, 0.26, boneS, 8), torso, 0, 0.2, 0.16);
    for (let r = 0; r < 3; r++) {
      at(torus(0.11 + r * 0.015, 0.016, bone, PI), torso, 0, 0.12 + r * 0.07, 0.11, PI / 2 - 0.15, 0, 0);
    }
    // Tall flared gold-edged archmage collar behind skull
    const collar = extrude([
      [-0.28, 0], [-0.36, 0.28], [-0.18, 0.22], [0, 0.34], [0.18, 0.22], [0.36, 0.28], [0.28, 0],
    ], 0.025, robeD, 0.008);
    at(collar, torso, 0, 0.35, -0.1, -0.25, 0, 0);
    at(torus(0.21, 0.022, gold), torso, 0, 0.38, -0.01, PI / 2 + 0.1, 0, 0);

    // Skeletal Lich Skull + Spiked Necromancer Crown + Glowing Violet Eye Sockets
    const head = (this.head = joint(torso, 0, 0.42, 0.02));
    at(sc(sphere(0.19, bone, 20, 16), 0.96, 1.04, 1.02), head, 0, 0.17, 0);
    for (const s of [-1, 1]) {
      at(sc(sphere(0.065, bone, 10, 8), 1.15, 0.65, 0.8), head, s * 0.11, 0.12, 0.14);
      // Deep dark eye sockets + blazing violet orbs
      at(sc(sphere(0.055, black, 12, 10), 1.05, 0.92, 0.55), head, s * 0.072, 0.18, 0.165);
      noOL(this.pulse(at(sphere(0.026, vioGlow, 8, 6), head, s * 0.072, 0.18, 0.188), 0.7, 4.8, s));
    }
    at(cone(0.024, 0.05, black, 5), head, 0, 0.13, 0.19, -0.2, 0, 0);

    const jaw = (this.jaw = joint(head, 0, 0.07, 0.03));
    at(box(0.13, 0.06, 0.14, boneS, 0.02), jaw, 0, -0.02, 0.08);
    for (let k = -2; k <= 2; k++) {
      at(box(0.02, 0.028, 0.018, bone, 0.004), head, k * 0.026, 0.075, 0.17);
      at(box(0.018, 0.024, 0.018, bone, 0.004), jaw, k * 0.024, 0.018, 0.14);
    }

    // Spiked Gold & Obsidian Crown
    const cr = joint(head, 0, 0.28, 0);
    at(cyl(0.185, 0.175, 0.075, gold, 16), cr, 0, 0.02, 0);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * PI * 2;
      const h = i === 0 ? 0.24 : i % 2 === 0 ? 0.17 : 0.11;
      at(cone(0.032, h, i % 2 === 0 ? gold : robeD, 5), cr, sin(a) * 0.175, 0.05 + h * 0.45, cos(a) * 0.175, cos(a) * 0.14, 0, -sin(a) * 0.14);
    }
    this.pulse(at(sc(octa(0.042, vioGlow), 0.75, 1.25, 0.5), cr, 0, 0.05, 0.185), 0.6, 4);

    // Wide Wizard Sleeves & Bony Hands
    const mkArm = (s: number) => {
      const a = joint(torso, s * 0.25, 0.34, 0);
      at(sc(sphere(0.11, robe, 12, 10), 1.2, 0.8, 1.0), a, s * 0.02, 0.02, 0);
      at(torus(0.1, 0.016, gold), a, s * 0.02, -0.02, 0, PI / 2, 0, -s * 0.25);
      at(capsule(0.05, 0.14, robeD), a, 0, -0.11, 0);
      const f = joint(a, 0, -0.21, 0);
      at(cyl(0.055, 0.11, 0.18, robe, 12), f, 0, -0.09, 0);
      at(torus(0.108, 0.014, gold), f, 0, -0.18, 0, PI / 2, 0, 0);
      // Bony hand + 3 skeletal fingers
      at(sc(sphere(0.042, bone, 8, 6), 1.0, 0.8, 1.1), f, 0, -0.2, 0.01);
      for (let k = -1; k <= 1; k++) at(capsule(0.009, 0.045, boneS), f, k * 0.018, -0.24, 0.03, 0.35, 0, 0);
      return [a, f];
    };
    [this.armL, this.foreL] = mkArm(-1);
    [this.armR, this.foreR] = mkArm(1);

    // Conjured soul-orb in left skeletal hand
    this.handOrb = noOL(this.pulse(at(octa(0.065, vioGlow), this.foreL, 0, -0.27, 0.07), 0.65, 5));
    this.armL.rotation.set(-0.55, 0.2, -0.22);
    this.foreL.rotation.x = -0.75;

    // Skull-Topped Archmage Staff with Floating Dark Orb in Right Hand
    const stf = (this.staff = joint(this.foreR, 0, -0.21, 0.02));
    stf.rotation.x = PI / 2 - 0.15;
    at(cyl(0.022, 0.018, 1.48, robeD, 10), stf, 0, 0.28, 0);
    for (let k = 0; k < 3; k++) at(torus(0.028, 0.009, gold), stf, 0, -0.1 + k * 0.38, 0, PI / 2, 0, 0);
    at(cone(0.028, 0.1, gold, 6), stf, 0, -0.5, 0, PI, 0, 0);
    // Skull & horned crescent prongs at staff top
    const top = joint(stf, 0, 1.04, 0);
    at(sc(sphere(0.075, bone, 12, 10), 0.95, 1.05, 1.0), top, 0, 0, 0.01);
    for (const s of [-1, 1]) {
      at(sphere(0.022, vioGlow, 8, 6), top, s * 0.028, 0.01, 0.075);
      at(horn([[0, 0, 0], [s * 0.12, 0.08, 0], [s * 0.14, 0.22, 0], [s * 0.07, 0.32, 0]], 0.028, gold, 10), top, s * 0.04, 0.02, 0);
    }
    // Floating Dark Orb + rotating violet rune ring
    this.staffOrb = at(sphere(0.078, orbCore, 14, 12), top, 0, 0.19, 0);
    this.staffRing = noOL(this.pulse(at(torus(0.115, 0.014, vioGlow), top, 0, 0.19, 0, 0.6, 0, 0), 0.6, 5));

    this.armR.rotation.set(-0.35, -0.1, 0.2);
    this.foreR.rotation.x = -0.85;

    // Necromantic ground mist/rune ring
    this.fx = noOL(at(torus(0.46, 0.036, glowMat(0xb838ff, 1.2, 0.65)), this.root, 0, 0.04, 0, PI / 2, 0, 0));
    this.finish();
  }

  protected override animate(n: AnimName, p: number, at: number, t: number) {
    const fl = sin(t * 2.4);
    this.body.position.y += fl * 0.06;
    this.tatters.forEach((tt, i) => (tt.rotation.x += 0.07 * sin(t * 3 + i)));
    this.staffRing.rotation.y = t * 3.5;
    this.staffRing.rotation.x = 0.6 + sin(t * 2) * 0.4;
    this.staffOrb.position.y = 0.19 + sin(t * 4) * 0.02;
    this.handOrb.rotation.y = -t * 4;
    this.fx.rotation.z = t * 1.4;
    this.fx.scale.setScalar(1 + 0.08 * fl);
    this.jaw.rotation.x = 0.05 + Math.max(0, sin(t * 2.8)) * 0.07;

    switch (n) {
      case 'walk': {
        this.body.rotation.x = 0.2;
        this.head.rotation.x = -0.18;
        this.tatters.forEach((tt) => (tt.rotation.x += 0.22));
        break;
      }
      case 'attack': {
        const wind = ease.out(seg(p, 0, 0.3)), thrust = ease.in(seg(p, 0.3, 0.54)), rec = ease.inOut(seg(p, 0.68, 1));
        const k = 1 - rec;
        this.body.position.z += 0.28 * thrust * k;
        this.torso.rotation.y = (0.45 * wind - 0.85 * thrust) * k;
        this.armR.rotation.x += (-0.95 * wind + 1.25 * thrust) * k;
        this.armL.rotation.x += (-0.4 * wind - 0.5 * thrust) * k;
        this.handOrb.scale.setScalar(1 + 0.9 * thrust * k);
        this.jaw.rotation.x = 0.38 * thrust * k;
        break;
      }
      case 'cast': {
        const k = ease.bell(p);
        this.body.position.y += 0.26 * k;
        this.armR.rotation.set(-1.95 * k, 0, 0.35 * k);
        this.armL.rotation.set(-1.85 * k, 0, -0.45 * k);
        this.head.rotation.x = -0.28 * k;
        this.jaw.rotation.x = 0.48 * k;
        this.staffOrb.scale.setScalar(1 + 0.65 * k);
        this.fx.scale.setScalar(1 + 1.45 * k);
        this.fx.position.y = 0.05 + sin(p * PI) * 0.65;
        break;
      }
      case 'hurt': {
        const k = ease.bell(p);
        this.body.position.z -= 0.22 * k;
        this.torso.rotation.x = -0.35 * k;
        this.jaw.rotation.x = 0.42 * k;
        break;
      }
      case 'victory': {
        // Cackling arch-lich!
        const w = at * 12;
        this.body.position.y += 0.16 + sin(at * 4) * 0.06;
        this.jaw.rotation.x = 0.15 + Math.abs(sin(w)) * 0.3;
        this.head.rotation.x = -0.2;
        this.armR.rotation.set(-2.2, 0, 0.25);
        this.armL.rotation.set(-1.9, 0, -0.45);
        break;
      }
      case 'die': {
        const f = ease.inOut(seg(p, 0, 0.75));
        this.body.position.y = lerp(0.66, 0.12, f);
        this.torso.scale.set(1 + 0.15 * f, 1 - 0.55 * f, 1 + 0.15 * f);
        this.head.rotation.z = 0.55 * f;
        this.armR.rotation.z = 1.1 * f;
        this.armL.rotation.z = -1.1 * f;
        break;
      }
    }
  }
}

class HellHound extends MonsterB {
  body: THREE.Group; neck: THREE.Group; head: THREE.Group; jaw: THREE.Group;
  legs: { hip: THREE.Group; shin: THREE.Group; front: boolean; side: number }[] = [];
  tail: THREE.Group[]; flames: THREE.Object3D[] = []; fireFx: THREE.Group;
  constructor() {
    super(1.26);
    const obs = toon(0x1f1b28), obsL = toon(0x362f44), magma = glowMat(0xff3820, 1.3);
    const fireR = glowMat(0xe62420, 1.1), fireO = glowMat(0xff7e18, 1.35), fireY = glowMat(0xffe038, 1.55);
    const iron = toon(0x3c3848), gold = toon(GOLD), fang = toon(BONE);

    const body = (this.body = joint(this.root, 0, 0.62, 0));
    // Muscular lupine barrel chest (+Z) & lean haunches (-Z)
    at(sc(sphere(0.28, obs, 20, 14), 0.96, 1.02, 1.25), body, 0, 0.04, 0.16);
    at(sc(sphere(0.23, obs, 18, 14), 0.9, 0.95, 1.25), body, 0, 0.02, -0.2);
    // Glowing magma rib cracks on chest/flanks
    for (const s of [-1, 1]) {
      for (let r = 0; r < 3; r++) {
        this.pulse(at(box(0.02, 0.14, 0.025, magma), body, s * 0.255, 0.04, 0.22 - r * 0.11, 0.25, 0, -s * 0.2), 0.5, 4, r);
      }
    }

    // 4 Articulated Quadruped Legs planted on y = 0
    for (const [front, z0] of [[true, 0.26], [false, -0.28]] as [boolean, number][]) {
      for (const s of [-1, 1]) {
        const hip = joint(body, s * 0.19, -0.04, z0);
        at(capsule(0.085, 0.18, obsL), hip, 0, -0.14, 0, front ? -0.12 : 0.28, 0, 0);
        const shin = joint(hip, 0, -0.28, front ? -0.02 : 0.05);
        at(capsule(0.062, 0.2, obs), shin, 0, -0.14, front ? 0.02 : -0.04, front ? 0.12 : -0.24, 0, 0);
        // Ankle flame tuft
        const ft = at(horn([[0, 0, 0], [0, 0.08, -0.09], [0, 0.16, -0.14]], 0.042, fireO, 8), shin, 0, -0.18, -0.04);
        this.flames.push(ft);
        // Obsidian paw + 3 fiery claws on y = 0
        const pawZ = front ? 0.06 : 0.0;
        at(sc(sphere(0.082, obsL, 12, 8), 0.95, 0.48, 1.3), shin, 0, -0.27, pawZ);
        for (let k = -1; k <= 1; k++) {
          at(cone(0.018, 0.055, fireY, 6), shin, k * 0.032, -0.28, pawZ + 0.11, PI / 2 + 0.15, 0, 0);
        }
        this.legs.push({ hip, shin, front, side: s });
      }
    }

    // Neck, Spiked Hell-Collar & Jagged Flame Mane
    const neck = (this.neck = joint(body, 0, 0.14, 0.34));
    neck.rotation.x = 0.42;
    at(cyl(0.16, 0.21, 0.28, obs, 16), neck, 0, 0.1, 0);
    // Spiked collar
    const col = joint(neck, 0, 0.08, 0);
    at(torus(0.185, 0.028, iron), col, 0, 0, 0, PI / 2, 0, 0);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * PI * 2;
      at(cone(0.026, 0.08, gold, 6), col, sin(a) * 0.2, 0, cos(a) * 0.2, cos(a) * PI / 2, 0, -sin(a) * PI / 2);
    }

    // Jagged multi-layered Flame Mane along neck & back!
    for (let i = 0; i < 7; i++) {
      const tPos = i / 6;
      const z = lerp(0.32, -0.34, tPos);
      const y = lerp(0.32, 0.18, tPos);
      const scaleH = lerp(1.25, 0.72, tPos);
      const fMain = this.pulse(at(horn([[0, 0, 0], [0, 0.16 * scaleH, -0.1], [0, 0.3 * scaleH, -0.24]], 0.095 * scaleH, i % 2 ? fireR : fireO, 8), body, 0, y, z), 0.45, 6, i);
      this.flames.push(fMain);
      for (const s of [-1, 1]) {
        const fSide = at(horn([[0, 0, 0], [s * 0.08, 0.12 * scaleH, -0.08], [s * 0.13, 0.22 * scaleH, -0.18]], 0.065 * scaleH, i % 2 ? fireO : fireY, 8), body, s * 0.08, y - 0.04, z);
        this.flames.push(fSide);
      }
    }

    // Ferocious Demon Hound Head
    const head = (this.head = joint(neck, 0, 0.22, 0.04));
    head.rotation.x = -0.38;
    at(sc(sphere(0.19, obs, 18, 14), 0.98, 0.92, 1.12), head, 0, 0.08, 0.02);
    // Angular wolf snout & black nose
    at(box(0.17, 0.12, 0.26, obsL, 0.04), head, 0, 0.05, 0.2);
    at(sc(sphere(0.038, toon(0x0c0810), 8, 6), 1.2, 0.85, 0.9), head, 0, 0.1, 0.33);
    for (const s of [-1, 1]) {
      // Glowing molten-red eyes + flame brows
      this.pulse(at(sc(sphere(0.044, magma, 10, 8), 1.15, 0.75, 0.6), head, s * 0.11, 0.12, 0.15, 0, s * 0.35, -s * 0.22), 0.6, 5);
      noOL(at(sphere(0.018, fireY, 6, 5), head, s * 0.115, 0.12, 0.18));
      // Pointed ears & swept obsidian demon horns
      at(cone(0.048, 0.16, obsL, 6), head, s * 0.13, 0.24, -0.04, -0.35, 0, -s * 0.35);
      at(horn([[0, 0, 0], [s * 0.09, 0.1, -0.12], [s * 0.14, 0.22, -0.26]], 0.042, iron, 8), head, s * 0.1, 0.2, -0.04);
    }

    // Snarling Fanged Jaws + Molten Throat
    const jaw = (this.jaw = joint(head, 0, 0.0, 0.08));
    at(box(0.14, 0.065, 0.23, obs, 0.025), jaw, 0, -0.025, 0.12);
    this.pulse(at(sc(sphere(0.065, fireO, 8, 6), 0.9, 0.35, 1.4), jaw, 0, 0.01, 0.12), 0.5, 5);
    for (let k = -2; k <= 2; k++) {
      if (k === 0) continue;
      const h = Math.abs(k) === 2 ? 0.055 : 0.036;
      at(cone(0.016, h, fang, 6), head, k * 0.034, -0.01, 0.29 - Math.abs(k) * 0.035, PI, 0, 0);
      at(cone(0.015, h * 0.9, fang, 6), jaw, k * 0.03, 0.02, 0.22 - Math.abs(k) * 0.035);
    }

    // Fiery Tail
    const tb = joint(body, 0, 0.08, -0.4);
    tb.rotation.x = -1.05;
    this.tail = chain(tb, 3, 0.16, 0.045, 0.025, obs);
    this.tail[1].rotation.x = 0.35;
    this.tail[2].rotation.x = 0.35;
    const tFlame = this.pulse(at(horn([[0, 0, 0], [0, 0.18, 0.04], [0, 0.34, -0.04]], 0.09, fireO, 8), this.tail[2], 0, 0.12, 0), 0.5, 6);
    at(horn([[0, 0, 0], [0, 0.22, 0.02]], 0.055, fireY, 6), tFlame, 0, 0.04, 0);
    this.flames.push(tFlame);

    // Hellfire breath cone FX
    this.fireFx = noOL(joint(head, 0, 0.01, 0.34));
    at(cone(0.22, 0.9, toon(0xff6818, { emissive: 0xff3808, emissiveIntensity: 1.3, transparent: true, opacity: 0.65 }), 12), this.fireFx, 0, -0.08, 0.45, -PI / 2 + 0.15, 0, 0);
    at(cone(0.13, 0.65, fireY, 10), this.fireFx, 0, -0.05, 0.32, -PI / 2 + 0.15, 0, 0);
    this.fireFx.visible = false;
    this.finish();
  }

  protected override animate(n: AnimName, p: number, at: number, t: number) {
    const pant = sin(t * 5.2);
    this.body.position.y += pant * 0.012;
    this.jaw.rotation.x = 0.14 + pant * 0.06;
    this.flames.forEach((f, i) => {
      f.scale.y = 1 + 0.16 * sin(t * 14 + i * 1.7);
      f.rotation.z = sin(t * 11 + i) * 0.08;
    });
    wave(this.tail, t, 0.26, 3.8, 0, 0.6, 'z');

    switch (n) {
      case 'walk': {
        const w = at * 10;
        this.body.position.y += Math.abs(sin(w)) * 0.06;
        this.body.rotation.x = sin(w) * 0.08;
        for (const L of this.legs) {
          const ph = w + (L.front ? 0 : PI) + (L.side > 0 ? 0.55 : 0);
          L.hip.rotation.x += sin(ph) * 0.58;
          L.shin.rotation.x += Math.max(0, -cos(ph)) * 0.45;
        }
        break;
      }
      case 'attack': {
        const crouch = ease.out(seg(p, 0, 0.28)), pounce = ease.in(seg(p, 0.28, 0.54)), rec = ease.inOut(seg(p, 0.68, 1));
        const k = 1 - rec;
        this.body.position.y += (-0.1 * crouch * (1 - pounce) + 0.24 * pounce) * k;
        this.body.position.z += (-0.12 * crouch * (1 - pounce) + 0.48 * pounce) * k;
        this.body.rotation.x = (0.18 * crouch * (1 - pounce) - 0.26 * pounce) * k;
        this.jaw.rotation.x = (0.25 * crouch + 0.48 * pounce) * k;
        for (const L of this.legs) {
          if (L.front) L.hip.rotation.x += (0.35 * crouch - 1.15 * pounce) * k;
          else L.hip.rotation.x += (-0.3 * crouch + 0.65 * pounce) * k;
        }
        break;
      }
      case 'cast': {
        const k = ease.bell(p);
        this.neck.rotation.x += -0.22 * k;
        this.head.rotation.x += 0.22 * k;
        this.jaw.rotation.x = 0.6 * k;
        this.flames.forEach((f) => f.scale.multiplyScalar(1 + 0.35 * k));
        this.fireFx.visible = p > 0.16 && p < 0.9;
        this.fireFx.scale.setScalar(0.5 + seg(p, 0.16, 0.8) * 1.1);
        this.fireFx.rotation.z = at * 12;
        break;
      }
      case 'hurt': {
        const k = ease.bell(p);
        this.body.position.z -= 0.2 * k;
        this.body.rotation.x = -0.22 * k;
        this.head.rotation.x -= 0.25 * k;
        break;
      }
      case 'victory': {
        const w = at * 7;
        this.body.position.y += Math.abs(sin(w)) * 0.14;
        this.body.rotation.x = -0.28;
        this.neck.rotation.x -= 0.25;
        this.jaw.rotation.x = 0.45 + sin(w * 2) * 0.12;
        for (const L of this.legs) if (L.front) L.hip.rotation.x -= 0.55;
        break;
      }
      case 'die': {
        const f = ease.inOut(seg(p, 0, 0.68));
        this.body.position.y = lerp(0.62, 0.24, f);
        this.body.rotation.z = 1.42 * f;
        this.flames.forEach((fl) => fl.scale.setScalar(1 - 0.85 * f));
        break;
      }
    }
  }
}

class DarkLord extends MonsterB {
  hip: THREE.Group; torso: THREE.Group; head: THREE.Group; jaw: THREE.Group;
  cape: THREE.Group; tabard: THREE.Group;
  armL: THREE.Group; foreL: THREE.Group; armR: THREE.Group; foreR: THREE.Group;
  legL: THREE.Group; legR: THREE.Group;
  runeblade: THREE.Group; scepter: THREE.Group;
  orbCore: THREE.Group; orbRingA: THREE.Mesh; orbRingB: THREE.Mesh;
  haloOuter: THREE.Group; haloInner: THREE.Group;
  auraRing: THREE.Group;
  constructor() {
    super(3.35);
    const obs = toon(0x181524), dread = toon(0x28213e), skin = toon(0x604a7c), hair = toon(0xdad2ee);
    const gold = toon(0xf4c444), goldD = toon(0xb48020);
    const crim = toon(0xc41834), crimD = toon(0x7c0e22);
    const glowR = glowMat(0xff2458, 1.5), glowV = glowMat(0xc03cff, 1.45), glowG = glowMat(0xffe064, 1.5);
    const hornM = toon(0x231830), fang = toon(BONE);

    // Subtle Sovereign Dark-Magic Aura Ring on the floor (y = 0.02)
    this.auraRing = noOL(joint(this.root, 0, 0.02, 0));
    at(torus(0.95, 0.032, glowMat(0xb028ff, 1.1, 0.5)), this.auraRing, 0, 0, 0, PI / 2, 0, 0);
    at(torus(0.68, 0.022, glowMat(0xff2458, 1.2, 0.45)), this.auraRing, 0, 0.01, 0, PI / 2, 0, 0);

    // Towering Warlord Pelvis & Tassets (hip at y = 1.18)
    const hip = (this.hip = joint(this.root, 0, 1.18, 0));
    at(cyl(0.32, 0.35, 0.24, obs, 18), hip);
    at(cyl(0.36, 0.36, 0.075, gold, 18), hip, 0, 0.07, 0);
    // Demon-jaw golden belt buckle + blazing ruby
    at(extrude([[-0.12, 0.07], [0, 0.12], [0.12, 0.07], [0.09, -0.09], [0, -0.13], [-0.09, -0.09]], 0.06, gold, 0.012), hip, 0, 0.06, 0.34);
    this.pulse(at(sc(octa(0.065, glowR), 0.8, 1.2, 0.6), hip, 0, 0.06, 0.38), 0.55, 4);

    // Royal Crimson & Gold Front War-Tabard
    const tabard = (this.tabard = joint(hip, 0, 0.02, 0.33));
    at(extrude([[-0.17, 0], [0.17, 0], [0.21, -0.68], [0, -0.82], [-0.21, -0.68]], 0.028, crim, 0.008), tabard, 0, 0, 0, -0.06, 0, 0);
    at(extrude([[-0.11, -0.12], [0.11, -0.12], [0.13, -0.58], [0, -0.68], [-0.13, -0.58]], 0.034, obs, 0.005), tabard, 0, 0, 0.005, -0.06, 0, 0);
    this.pulse(at(sc(octa(0.068, glowG), 0.75, 1.35, 0.4), tabard, 0, -0.38, 0.028, -0.06, 0, 0), 0.45, 3.5);

    // Layered gold-trimmed hip tassets
    for (const s of [-1, 1]) {
      for (let t = 0; t < 2; t++) {
        const ty = -0.1 - t * 0.18;
        at(box(0.18, 0.24, 0.38, t === 0 ? dread : obs, 0.025), hip, s * (0.35 + t * 0.03), ty, 0, 0, 0, -s * 0.24);
        at(box(0.19, 0.035, 0.39, gold, 0.01), hip, s * (0.37 + t * 0.03), ty - 0.1, 0, 0, 0, -s * 0.24);
      }
    }

    // Imposing Armoured Dread Legs & Clawed Sabatons on y = 0
    const mkLeg = (s: number) => {
      const lg = joint(hip, s * 0.24, -0.08, 0);
      at(capsule(0.15, 0.36, dread), lg, 0, -0.26, 0);
      // Horned golden knee poleyn
      at(sc(sphere(0.14, obs, 12, 10), 1.0, 1.15, 0.85), lg, 0, -0.5, 0.08);
      at(extrude([[-0.11, -0.06], [0, 0.14], [0.11, -0.06], [0, -0.1]], 0.04, gold, 0.008), lg, 0, -0.48, 0.18, -0.15, 0, 0);
      at(cyl(0.14, 0.165, 0.48, obs, 14), lg, 0, -0.78, 0);
      at(box(0.045, 0.42, 0.03, gold, 0.008), lg, 0, -0.78, 0.15);
      // Clawed Sabaton planted cleanly at y = 0 (hip 1.18 - 0.08 - 1.03 - 0.07 = 0.0!)
      at(box(0.24, 0.14, 0.4, obs, 0.035), lg, 0, -1.03, 0.08);
      at(box(0.25, 0.035, 0.41, gold, 0.01), lg, 0, -1.08, 0.08);
      at(cone(0.055, 0.14, gold, 6), lg, 0, -1.04, 0.31, PI / 2 - 0.15, 0, 0);
      return lg;
    };
    this.legL = mkLeg(-1);
    this.legR = mkLeg(1);

    // Sovereign Dread Cuirass (torso)
    const torso = (this.torso = joint(hip, 0, 0.14, 0));
    at(lathe([
      [0.001, 0], [0.33, 0.05], [0.42, 0.34], [0.5, 0.65], [0.39, 0.82], [0.001, 0.86],
    ], obs, 22), torso);
    // Sculpted gold & indigo breastplate + blazing Abyssal Heart Gem
    at(extrude([
      [-0.32, 0.18], [0, 0.02], [0.32, 0.18], [0.4, 0.64], [0, 0.52], [-0.4, 0.64],
    ], 0.08, dread, 0.018), torso, 0, 0.05, 0.36, -0.08, 0, 0);
    for (const s of [-1, 1]) {
      for (let r = 0; r < 3; r++) {
        at(box(0.22, 0.032, 0.04, gold, 0.008), torso, s * 0.18, 0.24 + r * 0.11, 0.41 - r * 0.01, 0, s * 0.28, -s * 0.22);
      }
    }
    at(cyl(0.11, 0.12, 0.05, gold, 8), torso, 0, 0.48, 0.41, PI / 2, 0, PI / 8);
    this.pulse(at(sc(octa(0.085, glowR), 0.85, 1.25, 0.55), torso, 0, 0.48, 0.44), 0.65, 3.8);

    // High Flared Gothic Gorget Collar
    const gorget = extrude([
      [-0.42, 0], [-0.52, 0.38], [-0.26, 0.28], [0, 0.44], [0.26, 0.28], [0.52, 0.38], [0.42, 0],
    ], 0.04, obs, 0.01);
    at(gorget, torso, 0, 0.72, -0.16, -0.24, 0, 0);
    at(torus(0.32, 0.035, gold), torso, 0, 0.78, 0.02, PI / 2 + 0.08, 0, 0);
    // Heavy gold sovereign chain + medallions across chest
    for (const s of [-1, 1]) at(cyl(0.085, 0.095, 0.04, gold, 12), torso, s * 0.32, 0.68, 0.33, PI / 2 - 0.2, s * 0.25, 0);
    at(tube([[-0.3, 0.67, 0.35], [-0.14, 0.56, 0.43], [0, 0.53, 0.45], [0.14, 0.56, 0.43], [0.3, 0.67, 0.35]], 0.02, gold, 14), torso);

    // Flowing Crimson-Lined Sovereign Cape
    const cape = (this.cape = joint(torso, 0, 0.74, -0.26));
    cape.rotation.x = 0.12;
    const capeShape: [number, number][] = [
      [-0.48, 0], [0.48, 0], [0.84, -1.78], [0.54, -1.62], [0.28, -1.86], [0, -1.68], [-0.28, -1.86], [-0.54, -1.62], [-0.84, -1.78],
    ];
    at(extrude(capeShape, 0.032, obs, 0.01), cape, 0, 0, -0.015);
    at(extrude(capeShape.map(([x, y]) => [x * 0.94, y * 0.96] as [number, number]), 0.022, crim, 0.006), cape, 0, 0, 0.018);

    // Floating Rotating Rune Halo & Obsidian Shards Behind Him!
    const haloOuter = (this.haloOuter = joint(torso, 0, 1.06, -0.38));
    this.pulse(at(torus(0.84, 0.032, gold), haloOuter), 0.3, 2.5);
    this.pulse(at(torus(0.74, 0.02, glowR), haloOuter), 0.6, 3.8);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * PI * 2;
      const shG = joint(haloOuter, cos(a) * 0.96, sin(a) * 0.96, 0);
      shG.rotation.z = a - PI / 2;
      at(sc(octa(0.11, obs), 0.48, 1.85, 0.42), shG, 0, 0.06, 0);
      this.pulse(at(sc(octa(0.065, i % 2 ? glowR : glowV), 0.45, 1.5, 0.5), shG, 0, 0.06, 0.02), 0.55, 4, i * 0.5);
      at(box(0.07, 0.04, 0.05, gold, 0.008), shG, 0, -0.08, 0);
    }
    const haloInner = (this.haloInner = joint(torso, 0, 1.06, -0.35));
    for (let i = 0; i < 2; i++) {
      const sq = noOL(this.pulse(at(torus(0.52, 0.018, glowV), haloInner, 0, 0, 0, 0, 0, (i * PI) / 4), 0.5, 4));
      void sq;
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * PI * 2 + (i * PI) / 4;
        this.pulse(at(sc(octa(0.055, glowG), 0.55, 1.4, 0.4), haloInner, cos(a) * 0.52, sin(a) * 0.52, 0, 0, 0, a - PI / 2), 0.45, 4);
      }
    }

    // Demonic Head, Flowing Locks, Crown & Towering Sweeping Horns (reaching ~3.35m!)
    const head = (this.head = joint(torso, 0, 0.82, 0.03));
    at(sc(sphere(0.28, skin, 22, 16), 0.98, 1.04, 1.02), head, 0, 0.24, 0);
    // Flowing silver-white demon lord hair locks behind neck/shoulders
    for (let i = -2; i <= 2; i++) {
      at(horn([[0, 0, 0], [i * 0.05, -0.22, -0.08], [i * 0.09, -0.48, -0.14]], 0.075, hair, 8), head, i * 0.07, 0.2, -0.18);
    }
    // Blazing crimson-gold eyes + pointed demon ears + snarling jaw
    for (const s of [-1, 1]) {
      const eg = joint(head, s * 0.1, 0.25, 0.24);
      eg.rotation.set(0.08, s * 0.22, -s * 0.16);
      this.pulse(at(sc(sphere(0.052, glowR, 12, 8), 1.25, 0.72, 0.5), eg), 0.65, 4.5);
      noOL(at(sc(sphere(0.026, glowG, 8, 6), 0.5, 0.9, 0.6), eg, 0, 0, 0.025));
      // Pointed demon ears
      at(extrude([[0, 0], [s * 0.18, 0.09], [s * 0.06, -0.05]], 0.022, skin, 0.005), head, s * 0.25, 0.23, 0, 0, -s * 0.3, 0);
    }
    const jaw = (this.jaw = joint(head, 0, 0.13, 0.06));
    at(box(0.22, 0.09, 0.2, skin, 0.035), jaw, 0, -0.02, 0.11);
    for (const s of [-1, 1]) at(cone(0.018, 0.048, fang, 6), jaw, s * 0.065, 0.03, 0.19);

    // Ornate Black-and-Gold Demon Crown + Massive Sweeping Horns
    const crown = joint(head, 0, 0.34, 0);
    at(cyl(0.28, 0.27, 0.12, obs, 18), crown, 0, 0.03, 0);
    at(torus(0.28, 0.026, gold), crown, 0, -0.02, 0, PI / 2, 0, 0);
    // Forehead crest & glowing third-eye jewel
    at(extrude([[-0.16, -0.06], [0, -0.14], [0.16, -0.06], [0.12, 0.18], [0, 0.32], [-0.12, 0.18]], 0.045, gold, 0.01), crown, 0, 0.04, 0.26, -0.1, 0, 0);
    this.pulse(at(sc(octa(0.052, glowV), 0.75, 1.35, 0.55), crown, 0, 0.06, 0.29), 0.65, 4.5);
    for (const s of [-1, 1]) {
      // Towering main demon lord horns!
      at(horn([
        [0, 0, 0], [s * 0.26, 0.12, -0.06], [s * 0.48, 0.38, -0.02], [s * 0.44, 0.72, 0.08], [s * 0.28, 0.98, 0.16],
      ], 0.095, hornM, 16), crown, s * 0.24, 0.06, -0.02);
      // Gold horn-base cuff & secondary brow horn
      at(torus(0.098, 0.024, gold), crown, s * 0.26, 0.07, -0.02, 0.2, PI / 2, 0);
      at(horn([[0, 0, 0], [s * 0.18, 0.08, 0.12], [s * 0.24, 0.22, 0.22]], 0.045, gold, 10), crown, s * 0.2, 0.02, 0.12);
    }

    // Colossal Spiked Pauldrons & Armoured Dread Arms
    const mkArm = (s: number) => {
      const a = joint(torso, s * 0.52, 0.68, 0);
      // Layered sovereign dread pauldron
      at(sc(sphere(0.24, obs, 16, 12), 1.25, 0.9, 1.1), a, s * 0.06, 0.06, 0);
      at(sc(sphere(0.2, dread, 14, 10), 1.25, 0.75, 1.05), a, s * 0.11, -0.04, 0);
      at(torus(0.23, 0.028, gold), a, s * 0.06, 0.0, 0, PI / 2, 0, -s * 0.28);
      this.pulse(at(sc(octa(0.055, glowR), 0.8, 1.2, 0.5), a, s * 0.12, 0.06, 0.21), 0.5, 4);
      // 3 sweeping pauldron spikes
      at(horn([[0, 0, 0], [s * 0.18, 0.16, 0], [s * 0.3, 0.34, -0.04]], 0.055, hornM, 8), a, s * 0.18, 0.14, 0);
      at(cone(0.045, 0.22, gold, 6), a, s * 0.06, 0.24, -0.04, -0.15, 0, -s * 0.35);
      at(cone(0.04, 0.18, hornM, 6), a, s * 0.24, 0.06, -0.06, -0.2, 0, -s * 0.95);

      at(capsule(0.12, 0.28, dread), a, 0, -0.24, 0);
      const f = joint(a, 0, -0.44, 0);
      at(cyl(0.13, 0.11, 0.34, obs, 14), f, 0, -0.18, 0);
      at(torus(0.125, 0.022, gold), f, 0, -0.32, 0, PI / 2, 0, 0);
      at(box(0.15, 0.15, 0.17, obs, 0.03), f, 0, -0.39, 0.02);
      return [a, f];
    };
    [this.armL, this.foreL] = mkArm(-1);
    [this.armR, this.foreR] = mkArm(1);

    // RIGHT HAND: Giant Demonic Runeblade (~2.15m apocalyptic greatsword!)
    const rb = (this.runeblade = joint(this.foreR, 0, -0.4, 0.03));
    rb.rotation.x = PI / 2 + 0.32;
    at(cyl(0.038, 0.042, 0.42, crimD, 10), rb, 0, -0.08, 0);
    at(sc(octa(0.078, gold), 1, 1.3, 0.8), rb, 0, -0.33, 0);
    // Horned Demon-Skull Crossguard
    at(extrude([
      [-0.36, 0.12], [-0.18, -0.04], [0, -0.06], [0.18, -0.04], [0.36, 0.12], [0.22, 0.08], [0, 0.1], [-0.22, 0.08],
    ], 0.075, gold, 0.015), rb, 0, 0.16, 0);
    at(sc(sphere(0.085, obs, 12, 10), 1.1, 1.0, 0.8), rb, 0, 0.16, 0.03);
    for (const s of [-1, 1]) this.pulse(at(sphere(0.026, glowR, 8, 6), rb, s * 0.035, 0.17, 0.095), 0.6, 5);
    // Jagged Demonic Broadblade + Glowing Crimson-Violet Runes
    const bladeShape: [number, number][] = [
      [-0.12, 0], [0.12, 0], [0.16, 0.22], [0.11, 0.34], [0.15, 0.68], [0.1, 0.82], [0.13, 1.24], [0, 1.56],
      [-0.13, 1.24], [-0.1, 0.82], [-0.15, 0.68], [-0.11, 0.34], [-0.16, 0.22],
    ];
    at(extrude(bladeShape, 0.042, obs, 0.01), rb, 0, 0.18, 0);
    this.pulse(at(box(0.055, 1.18, 0.052, glowR, 0.01), rb, 0, 0.82, 0), 0.55, 4.2);
    for (let r = 0; r < 5; r++) {
      this.pulse(at(sc(octa(0.042, glowG), 0.8, 1.4, 0.7), rb, 0, 0.38 + r * 0.22, 0), 0.55, 4.5, r * 0.6);
    }

    // LEFT HAND: Dark Scepter + Levitating Abyssal Magic Orb
    const scpt = (this.scepter = joint(this.foreL, 0, -0.4, 0.03));
    scpt.rotation.x = PI / 2 - 0.22;
    at(cyl(0.032, 0.028, 1.58, obs, 10), scpt, 0, 0.22, 0);
    for (let k = 0; k < 4; k++) at(torus(0.042, 0.012, gold), scpt, 0, -0.25 + k * 0.36, 0, PI / 2, 0, 0);
    at(sc(octa(0.06, goldD), 0.7, 1.5, 0.7), scpt, 0, -0.62, 0);
    // 4 Golden Claw Prongs cradling Levitating Abyssal Orb
    const sTop = joint(scpt, 0, 1.02, 0);
    at(sc(sphere(0.08, gold, 12, 10), 1.1, 0.8, 1.1), sTop);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * PI * 2 + PI / 4;
      at(horn([[0, 0, 0], [cos(a) * 0.16, 0.12, sin(a) * 0.16], [cos(a) * 0.18, 0.28, sin(a) * 0.18], [cos(a) * 0.09, 0.38, sin(a) * 0.09]], 0.03, gold, 10), sTop);
    }
    const orbCore = (this.orbCore = joint(sTop, 0, 0.23, 0));
    at(sphere(0.11, toon(0x12061e, { emissive: 0x6810a8, emissiveIntensity: 0.9 }), 16, 12), orbCore);
    noOL(this.pulse(at(sphere(0.135, toon(0xd838ff, { emissive: 0xb020ff, emissiveIntensity: 1.2, transparent: true, opacity: 0.42 }), 16, 12), orbCore), 0.5, 4.5));
    this.orbRingA = noOL(this.pulse(at(torus(0.17, 0.016, glowG), orbCore), 0.45, 4));
    this.orbRingB = noOL(this.pulse(at(torus(0.195, 0.014, glowR), orbCore, 0, 0, 0, PI / 2, 0, 0), 0.55, 4.5));

    // Commanding Rest Pose: Runeblade held diagonally out at right, Scepter raised forward at left!
    this.armR.rotation.set(-0.22, -0.25, 0.35);
    this.foreR.rotation.x = -0.58;
    this.armL.rotation.set(-0.48, 0.18, -0.26);
    this.foreL.rotation.x = -0.78;

    this.finish(0.026);
  }

  protected override animate(n: AnimName, p: number, at: number, t: number) {
    const br = sin(t * 2.0);
    this.torso.rotation.x += br * 0.022;
    this.cape.rotation.x += 0.05 + br * 0.035;
    this.tabard.rotation.x += br * 0.025;
    this.haloOuter.rotation.z = t * 0.65;
    this.haloInner.rotation.z = -t * 1.15;
    this.orbCore.position.y = 0.23 + sin(t * 3.6) * 0.03;
    this.orbRingA.rotation.y = t * 3.2;
    this.orbRingA.rotation.x = t * 1.8;
    this.orbRingB.rotation.z = -t * 2.8;
    this.auraRing.rotation.y = -t * 0.9;
    this.auraRing.scale.setScalar(1 + 0.05 * br);

    switch (n) {
      case 'idle':
        this.armR.rotation.x += br * 0.04;
        this.armL.rotation.x -= br * 0.035;
        break;
      case 'walk': {
        const w = at * 5.6;
        this.hip.position.y += Math.abs(sin(w)) * 0.06;
        this.legL.rotation.x = sin(w) * 0.45;
        this.legR.rotation.x = -sin(w) * 0.45;
        this.torso.rotation.y = sin(w) * 0.12;
        this.armR.rotation.x += sin(w) * 0.22;
        this.armL.rotation.x += -sin(w) * 0.22;
        this.cape.rotation.x += 0.22 + Math.abs(sin(w)) * 0.08;
        break;
      }
      case 'attack': {
        // Colossal Demonic Runeblade Cleave!
        const wind = ease.out(seg(p, 0, 0.34)), cleave = ease.in(seg(p, 0.34, 0.56)), rec = ease.inOut(seg(p, 0.7, 1));
        const k = 1 - rec;
        this.hip.position.z += (0.48 * cleave - 0.15 * wind * (1 - cleave)) * k;
        this.torso.rotation.y = (0.68 * wind - 1.25 * cleave) * k;
        this.torso.rotation.x += (-0.22 * wind + 0.38 * cleave) * k;
        this.armR.rotation.x += (-1.85 * wind + 2.15 * cleave) * k;
        this.armR.rotation.z += (0.45 * wind - 0.65 * cleave) * k;
        this.foreR.rotation.x += (-0.25 * wind + 0.75 * cleave) * k;
        this.armL.rotation.z -= 0.45 * wind * k;
        this.jaw.rotation.x = 0.35 * cleave * k;
        this.cape.rotation.x += 0.42 * cleave * k;
        this.haloOuter.rotation.z += at * 4 * k;
        break;
      }
      case 'cast': {
        // Sovereign Abyssal Invocation — levitates & unleashes dark halo + orb!
        const k = ease.bell(p);
        this.hip.position.y += 0.34 * k;
        this.legL.rotation.x = 0.22 * k;
        this.legR.rotation.x = 0.12 * k;
        this.armL.rotation.set(-1.95 * k, 0, -0.35 * k);
        this.armR.rotation.set(-1.75 * k, 0, 0.45 * k);
        this.head.rotation.x = -0.25 * k;
        this.jaw.rotation.x = 0.42 * k;
        this.cape.rotation.x += 0.38 * k;
        this.haloOuter.rotation.z = at * 5.5;
        this.haloInner.rotation.z = -at * 7.5;
        this.haloOuter.scale.setScalar(1 + 0.28 * k);
        this.orbCore.scale.setScalar(1 + 0.85 * k);
        this.auraRing.scale.setScalar(1 + 1.35 * k);
        break;
      }
      case 'hurt': {
        const k = ease.bell(p);
        this.hip.position.z -= 0.2 * k;
        this.torso.rotation.x -= 0.22 * k;
        this.armL.rotation.set(-0.95 * k - 0.2, 0.65 * k, 0);
        this.cape.rotation.x += 0.3 * k;
        break;
      }
      case 'victory': {
        const w = at * 4.2;
        this.hip.position.y += 0.26 + sin(w) * 0.08;
        this.legL.rotation.x = 0.2;
        this.legR.rotation.x = 0.08;
        this.armR.rotation.set(-2.25, 0, 0.48 + sin(w) * 0.1);
        this.foreR.rotation.x = -0.2;
        this.armL.rotation.set(-2.15, 0, -0.48 - sin(w) * 0.1);
        this.foreL.rotation.x = -0.25;
        this.jaw.rotation.x = 0.22 + Math.abs(sin(w * 2)) * 0.2;
        this.haloOuter.rotation.z = at * 3;
        break;
      }
      case 'die': {
        const kneel = ease.out(seg(p, 0, 0.42)), fall = ease.in(seg(p, 0.42, 0.82));
        this.hip.position.y = lerp(1.18, 0.68, kneel) - 0.34 * fall;
        this.legL.rotation.x = -0.85 * kneel * (1 - fall);
        this.legR.rotation.x = 0.65 * kneel * (1 - fall);
        this.hip.rotation.x = -1.35 * fall;
        this.head.rotation.x = 0.35 * kneel - 0.65 * fall;
        this.armL.rotation.z -= 0.95 * fall;
        this.armR.rotation.z += 0.95 * fall;
        this.haloOuter.scale.setScalar(1 - 0.85 * (kneel * 0.4 + fall * 0.6));
        this.haloInner.scale.setScalar(1 - 0.9 * (kneel * 0.4 + fall * 0.6));
        break;
      }
    }
  }
}

// ============================================================== exports

export const MONSTERS_B: MonsterId[] = [
  // stage 4 sea
  'crab', 'merman', 'jellyfish', 'ghostPirate', 'kraken',
  // stage 5 snow
  'yeti', 'iceWisp', 'evilEye', 'golem', 'iceDragon',
  // stage 6 dark castle
  'darkKnight', 'gargoyle', 'lich', 'hellHound', 'darkLord',
];

export function createMonsterB(id: MonsterId): Model | null {
  switch (id) {
    case 'crab': return new Crab();
    case 'merman': return new Merman();
    case 'jellyfish': return new Jellyfish();
    case 'ghostPirate': return new GhostPirate();
    case 'kraken': return new Kraken();
    case 'yeti': return new Yeti();
    case 'iceWisp': return new IceWisp();
    case 'evilEye': return new EvilEye();
    case 'golem': return new Golem();
    case 'iceDragon': return new IceDragon();
    case 'darkKnight': return new DarkKnight();
    case 'gargoyle': return new Gargoyle();
    case 'lich': return new Lich();
    case 'hellHound': return new HellHound();
    case 'darkLord': return new DarkLord();
    default: return null;
  }
}
