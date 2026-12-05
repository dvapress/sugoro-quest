/**
 * Procedural 3D Models for Stage 1 (Plains), Stage 2 (Forest), and Stage 3 (Desert) Monsters & Bosses.
 */
import * as THREE from 'three';
import {
  Model, type AnimName, toon, addOutlines, shadowAll,
  box, sphere, cyl, cone, capsule, torus, lathe, extrude, joint, eye, ease, lerp,
} from './common';
import type { MonsterId } from './types';

const { sin, cos, abs, PI } = Math;

export const MONSTERS_A: MonsterId[] = [
  'slime', 'bat', 'goblin', 'wolf', 'kingSlime',
  'mushroom', 'killerBee', 'orc', 'snake', 'treant',
  'scorpion', 'mummy', 'sandWorm', 'skeleton', 'sphinx',
];

abstract class BaseMonsterA extends Model {
  protected body!: THREE.Group;
  protected finish(outlineThickness = 0.018) {
    addOutlines(this.root, outlineThickness, 0.024);
    shadowAll(this.root, false);
  }
}

// ============================================================================
// 1. SLIME
// ============================================================================
class SlimeModel extends BaseMonsterA {
  private jelly: THREE.Group;
  private bubbles: THREE.Mesh[] = [];
  constructor() {
    super();
    this.height = 0.85;
    this.body = joint(this.root, 0, 0, 0);
    this.jelly = joint(this.body, 0, 0, 0);

    const slimeMat = toon(0x32d86a);
    const coreMat = toon(0x1da84f, { emissive: 0x166d33, emissiveIntensity: 0.35 });
    const drop = lathe([
      [0.00, 0.00], [0.34, 0.01], [0.44, 0.12], [0.43, 0.28],
      [0.34, 0.48], [0.19, 0.66], [0.07, 0.79], [0.00, 0.85],
    ], slimeMat, 24);
    this.jelly.add(drop);

    // Top droplet curl
    const tip = sphere(0.065, slimeMat, 12, 10);
    tip.position.set(0.03, 0.84, 0);
    this.jelly.add(tip);

    // Inner core + bubbles
    const core = sphere(0.16, coreMat, 14, 10);
    core.position.set(0, 0.28, -0.04);
    core.userData.noOutline = true;
    this.jelly.add(core);

    const bubMat = toon(0x9effbe);
    for (let i = 0; i < 4; i++) {
      const b = sphere(0.035 + (i % 2) * 0.015, bubMat, 10, 8);
      b.userData.noOutline = true;
      this.bubbles.push(b);
      this.jelly.add(b);
    }

    // Gloss highlight
    const gloss = sphere(0.08, toon(0xd8ffe6), 10, 8);
    gloss.scale.set(0.7, 1.3, 0.35);
    gloss.position.set(-0.18, 0.5, 0.31);
    gloss.rotation.z = 0.35;
    gloss.userData.noOutline = true;
    this.jelly.add(gloss);

    // Big cute eyes + smile
    for (const sx of [-1, 1]) {
      const e = eye(0.088, 0x161224);
      e.position.set(sx * 0.13, 0.34, 0.37);
      e.rotation.y = sx * 0.18;
      this.jelly.add(e);
    }
    const smile = torus(0.085, 0.018, toon(0x164026), PI * 0.85);
    smile.position.set(0, 0.23, 0.40);
    smile.rotation.z = PI * 1.08;
    smile.userData.noOutline = true;
    this.jelly.add(smile);

    this.finish(0.017);
  }
  protected reset() {
    this.body.position.set(0, 0, 0);
    this.body.rotation.set(0, 0, 0);
    this.jelly.scale.set(1, 1, 1);
  }
  protected pose(n: AnimName, p: number, at: number, t: number) {
    this.reset();
    const sq = sin(t * 4.2) * 0.06;
    this.jelly.scale.set(1 + sq, 1 - sq * 1.2, 1 + sq);
    this.bubbles.forEach((b, i) => {
      const a = t * 1.5 + i * 1.6;
      b.position.set(cos(a) * 0.16, 0.2 + ((t * 0.25 + i * 0.25) % 0.32), sin(a) * 0.12);
    });
    if (n === 'walk') {
      const hop = abs(sin(at * 9));
      this.body.position.y = hop * 0.32;
      this.jelly.scale.set(1.12 - hop * 0.22, 0.85 + hop * 0.28, 1.12 - hop * 0.22);
    } else if (n === 'attack') {
      const b1 = ease.bell(p);
      this.body.position.set(0, b1 * 0.45, b1 * 0.55);
      this.body.rotation.x = b1 * 0.35;
      this.jelly.scale.set(1 - b1 * 0.15, 1 + b1 * 0.25, 1 + b1 * 0.15);
    } else if (n === 'cast') {
      const b1 = ease.bell(p);
      this.body.rotation.y = at * 8;
      this.jelly.scale.set(1 + b1 * 0.2, 1 + b1 * 0.2, 1 + b1 * 0.2);
    } else if (n === 'hurt') {
      const k = ease.bell(p);
      this.body.position.z = -0.22 * k;
      this.jelly.scale.set(1 + 0.35 * k, 1 - 0.38 * k, 1 + 0.35 * k);
    } else if (n === 'victory') {
      const hop = abs(sin(at * 7));
      this.body.position.y = hop * 0.38;
    } else if (n === 'die') {
      const f = ease.out(p);
      this.jelly.scale.set(1 + 0.65 * f, Math.max(0.12, 1 - 0.85 * f), 1 + 0.65 * f);
    }
  }
}

// ============================================================================
// 2. VAMPIRE BAT
// ============================================================================
class BatModel extends BaseMonsterA {
  private wingL: THREE.Group;
  private wingR: THREE.Group;
  private head: THREE.Group;
  constructor() {
    super();
    this.height = 1.05;
    this.body = joint(this.root, 0, 0.68, 0);

    const fur = toon(0x5b3488);
    const belly = toon(0x8858ba);
    const wingMat = toon(0x3a1d5c, { side: THREE.DoubleSide });
    const boneMat = toon(0x7c4cb0);

    const torso = sphere(0.24, fur, 16, 14);
    torso.scale.set(0.95, 1.15, 0.88);
    this.body.add(torso);
    const chest = sphere(0.16, belly, 12, 10);
    chest.position.set(0, -0.02, 0.13);
    chest.scale.z = 0.6;
    this.body.add(chest);

    this.head = joint(this.body, 0, 0.24, 0.08);
    const sk = sphere(0.2, fur, 16, 12);
    this.head.add(sk);

    // Big ears
    for (const sx of [-1, 1]) {
      const ear = cone(0.095, 0.28, fur, 8);
      ear.position.set(sx * 0.14, 0.22, -0.02);
      ear.rotation.z = -sx * 0.28;
      this.head.add(ear);
      const inner = cone(0.055, 0.18, toon(0xd6689c), 8);
      inner.position.set(sx * 0.14, 0.2, 0.02);
      inner.rotation.z = -sx * 0.28;
      inner.userData.noOutline = true;
      this.head.add(inner);

      const e = eye(0.062, 0xd81b44, 0xffee66);
      e.position.set(sx * 0.085, 0.03, 0.17);
      this.head.add(e);

      const fang = cone(0.022, 0.075, toon(0xffffff), 6);
      fang.position.set(sx * 0.055, -0.09, 0.18);
      fang.rotation.x = PI;
      this.head.add(fang);
    }

    const mouth = box(0.16, 0.06, 0.05, toon(0x22081c), 0.02);
    mouth.position.set(0, -0.06, 0.17);
    this.head.add(mouth);

    // Scalloped bat wings
    const makeWing = (sx: number) => {
      const piv = joint(this.body, sx * 0.18, 0.08, 0);
      const shapePts: [number, number][] = [
        [0, 0.06], [sx * 0.35, 0.22], [sx * 0.72, 0.14],
        [sx * 0.62, -0.14], [sx * 0.42, -0.06], [sx * 0.25, -0.18], [0, -0.1],
      ];
      const web = extrude(shapePts, 0.022, wingMat, 0.005);
      piv.add(web);
      const spar = capsule(0.022, 0.66, boneMat);
      spar.rotation.z = -sx * 1.35;
      spar.position.set(sx * 0.34, 0.14, 0.015);
      piv.add(spar);
      const claw = cone(0.028, 0.08, toon(0xf2e8cf), 6);
      claw.position.set(sx * 0.35, 0.26, 0.02);
      piv.add(claw);
      return piv;
    };
    this.wingL = makeWing(-1);
    this.wingR = makeWing(1);

    // Little feet
    for (const sx of [-1, 1]) {
      const f = capsule(0.028, 0.1, toon(0x30184a));
      f.position.set(sx * 0.08, -0.28, 0.04);
      f.rotation.x = 0.35;
      this.body.add(f);
    }

    this.finish(0.016);
  }
  protected reset() {
    this.body.position.set(0, 0.68, 0);
    this.body.rotation.set(0, 0, 0);
    this.wingL.rotation.set(0, 0, 0);
    this.wingR.rotation.set(0, 0, 0);
  }
  protected pose(n: AnimName, p: number, at: number, t: number) {
    this.reset();
    const flap = sin(t * 13) * 0.58;
    this.body.position.y = 0.68 + sin(t * 6.5) * 0.08;
    this.wingL.rotation.y = flap;
    this.wingR.rotation.y = -flap;
    this.wingL.rotation.z = flap * 0.35;
    this.wingR.rotation.z = -flap * 0.35;

    if (n === 'attack') {
      const k = ease.bell(p);
      this.body.position.z = k * 0.65;
      this.body.position.y = 0.68 - k * 0.18;
      this.body.rotation.x = k * 0.45;
    } else if (n === 'hurt') {
      const k = ease.bell(p);
      this.body.position.z = -0.25 * k;
      this.body.rotation.z = 0.35 * k;
    } else if (n === 'die') {
      const f = ease.inOut(p);
      this.body.position.y = lerp(0.68, 0.16, f);
      this.body.rotation.x = -1.2 * f;
      this.wingL.rotation.set(0, 0.4 * f, 0.5 * f);
      this.wingR.rotation.set(0, -0.4 * f, -0.5 * f);
    }
  }
}

// ============================================================================
// 3. GOBLIN
// ============================================================================
class GoblinModel extends BaseMonsterA {
  private armL: THREE.Group;
  private armR: THREE.Group;
  private legL: THREE.Group;
  private legR: THREE.Group;
  private head: THREE.Group;
  constructor() {
    super();
    this.height = 1.05;
    this.body = joint(this.root, 0, 0.38, 0);

    const skin = toon(0x52a83c);
    const leather = toon(0x7c4e29);
    const cloth = toon(0x54361d);
    const iron = toon(0x8c97a8);
    const wood = toon(0x9a6434);
    const gold = toon(0xf2c138);

    // Torso & loincloth
    const torso = box(0.36, 0.34, 0.24, skin, 0.08);
    torso.position.y = 0.16;
    this.body.add(torso);
    const belt = box(0.39, 0.09, 0.27, leather, 0.03);
    belt.position.y = 0.03;
    this.body.add(belt);
    const buckle = box(0.09, 0.09, 0.04, gold, 0.01);
    buckle.position.set(0, 0.03, 0.14);
    this.body.add(buckle);
    const flap = box(0.18, 0.18, 0.04, cloth, 0.02);
    flap.position.set(0, -0.07, 0.13);
    this.body.add(flap);

    // Shoulder strap & pauldron
    const strap = box(0.4, 0.06, 0.27, leather, 0.02);
    strap.position.set(0, 0.18, 0);
    strap.rotation.z = 0.45;
    this.body.add(strap);

    // Head
    this.head = joint(this.body, 0, 0.36, 0.02);
    const skull = sphere(0.23, skin, 16, 14);
    skull.scale.set(1.06, 0.94, 0.98);
    skull.position.y = 0.16;
    this.head.add(skull);

    // Pointed goblin ears + gold ring
    for (const sx of [-1, 1]) {
      const ear = cone(0.075, 0.28, skin, 8);
      ear.position.set(sx * 0.28, 0.16, -0.02);
      ear.rotation.z = -sx * 1.25;
      this.head.add(ear);

      const e = eye(0.058, 0x1e1408, 0xffe855);
      e.position.set(sx * 0.095, 0.18, 0.19);
      this.head.add(e);

      const brow = box(0.11, 0.03, 0.04, toon(0x285c1b), 0.01);
      brow.position.set(sx * 0.095, 0.25, 0.2);
      brow.rotation.z = -sx * 0.28;
      this.head.add(brow);
    }
    const ring = torus(0.04, 0.012, gold);
    ring.position.set(-0.34, 0.11, 0);
    this.head.add(ring);

    // Hooked nose & grin
    const nose = cone(0.05, 0.15, toon(0x439130), 8);
    nose.position.set(0, 0.14, 0.26);
    nose.rotation.x = PI * 0.55;
    this.head.add(nose);
    const grin = box(0.17, 0.045, 0.04, toon(0xffffff), 0.01);
    grin.position.set(0, 0.06, 0.2);
    this.head.add(grin);

    // Arms: Right (+X? wait facing +Z, character's right is -X) holds dagger, Left (+X) holds wooden buckler
    this.armR = joint(this.body, -0.24, 0.29, 0);
    const pauldron = sphere(0.095, leather, 10, 8);
    pauldron.position.set(-0.02, 0.02, 0);
    this.armR.add(pauldron);
    const rLimb = capsule(0.055, 0.18, skin);
    rLimb.position.y = -0.11;
    this.armR.add(rLimb);
    // Dagger
    const hilt = box(0.12, 0.035, 0.04, leather, 0.01);
    hilt.position.set(0, -0.22, 0.08);
    this.armR.add(hilt);
    const blade = cone(0.055, 0.32, iron, 4);
    blade.scale.x = 0.35;
    blade.rotation.x = PI * 0.5;
    blade.position.set(0, -0.22, 0.25);
    this.armR.add(blade);

    this.armL = joint(this.body, 0.24, 0.29, 0);
    const lLimb = capsule(0.055, 0.18, skin);
    lLimb.position.y = -0.11;
    this.armL.add(lLimb);
    const shield = cyl(0.21, 0.21, 0.045, wood, 16);
    shield.rotation.z = PI * 0.5;
    shield.position.set(0.08, -0.14, 0.08);
    this.armL.add(shield);
    const boss = sphere(0.065, iron, 10, 8);
    boss.position.set(0.11, -0.14, 0.08);
    this.armL.add(boss);

    // Legs
    const makeLeg = (sx: number) => {
      const g = joint(this.body, sx * 0.1, 0, 0);
      const l = capsule(0.06, 0.18, skin);
      l.position.y = -0.15;
      g.add(l);
      const foot = box(0.12, 0.09, 0.18, leather, 0.03);
      foot.position.set(0, -0.33, 0.03);
      g.add(foot);
      return g;
    };
    this.legL = makeLeg(1);
    this.legR = makeLeg(-1);

    this.finish(0.017);
  }
  protected reset() {
    this.body.position.set(0, 0.38, 0);
    this.body.rotation.set(0, 0, 0);
    this.armL.rotation.set(-0.25, 0, 0);
    this.armR.rotation.set(-0.35, 0, 0);
    this.legL.rotation.set(0, 0, 0);
    this.legR.rotation.set(0, 0, 0);
    this.head.rotation.set(0, 0, 0);
  }
  protected pose(n: AnimName, p: number, at: number, t: number) {
    this.reset();
    this.body.position.y = 0.38 + abs(sin(t * 3.5)) * 0.025;
    this.head.rotation.y = sin(t * 2.1) * 0.1;
    if (n === 'walk') {
      const s = sin(at * 11);
      this.legL.rotation.x = s * 0.6;
      this.legR.rotation.x = -s * 0.6;
      this.armR.rotation.x = -0.35 - s * 0.5;
      this.armL.rotation.x = -0.25 + s * 0.4;
      this.body.position.y = 0.38 + abs(s) * 0.07;
    } else if (n === 'attack') {
      const k = ease.bell(p);
      this.body.position.z = k * 0.42;
      this.body.rotation.y = k * 0.35;
      this.armR.rotation.x = lerp(-0.35, -1.75, k);
    } else if (n === 'hurt') {
      const k = ease.bell(p);
      this.body.position.z = -0.24 * k;
      this.body.rotation.x = -0.35 * k;
    } else if (n === 'victory') {
      this.body.position.y = 0.38 + abs(sin(at * 8)) * 0.2;
      this.armR.rotation.x = -2.4;
    } else if (n === 'die') {
      const f = ease.inOut(p);
      this.body.position.y = lerp(0.38, 0.14, f);
      this.body.rotation.x = -1.45 * f;
    }
  }
}

// ============================================================================
// 4. WOLF
// ============================================================================
class WolfModel extends BaseMonsterA {
  private legs: THREE.Group[] = [];
  private head: THREE.Group;
  private tail: THREE.Group;
  constructor() {
    super();
    this.height = 0.98;
    this.body = joint(this.root, 0, 0.46, 0);

    const fur = toon(0x6d7687);
    const lightFur = toon(0xb8c2d4);
    const darkFur = toon(0x3f4654);

    const chest = sphere(0.24, fur, 16, 12);
    chest.scale.set(0.92, 0.96, 1.25);
    chest.position.set(0, 0.04, 0.16);
    this.body.add(chest);

    const haunch = sphere(0.2, fur, 14, 12);
    haunch.scale.set(0.88, 0.92, 1.25);
    haunch.position.set(0, 0.02, -0.22);
    this.body.add(haunch);

    // Mane ruff
    for (let i = 0; i < 5; i++) {
      const tuft = cone(0.09, 0.22, i % 2 ? lightFur : darkFur, 6);
      const a = (i - 2) * 0.42;
      tuft.position.set(sin(a) * 0.18, 0.2, 0.22 - abs(i - 2) * 0.04);
      tuft.rotation.x = -0.5;
      tuft.rotation.z = -a * 0.6;
      this.body.add(tuft);
    }

    this.head = joint(this.body, 0, 0.2, 0.34);
    const cranium = sphere(0.18, fur, 14, 12);
    this.head.add(cranium);
    const snout = box(0.15, 0.12, 0.24, lightFur, 0.04);
    snout.position.set(0, -0.04, 0.18);
    this.head.add(snout);
    const nose = sphere(0.04, toon(0x181820), 8, 8);
    nose.position.set(0, 0.01, 0.30);
    this.head.add(nose);

    for (const sx of [-1, 1]) {
      const ear = cone(0.065, 0.17, darkFur, 6);
      ear.position.set(sx * 0.11, 0.19, -0.02);
      ear.rotation.z = -sx * 0.2;
      this.head.add(ear);

      const e = eye(0.045, 0x1a1208, 0xffbf2e);
      e.position.set(sx * 0.09, 0.05, 0.14);
      this.head.add(e);

      const fang = cone(0.018, 0.06, toon(0xffffff), 5);
      fang.rotation.x = PI;
      fang.position.set(sx * 0.05, -0.1, 0.24);
      this.head.add(fang);
    }

    // 4 legs
    const coords: [number, number][] = [[-0.13, 0.22], [0.13, 0.22], [-0.12, -0.24], [0.12, -0.24]];
    for (const [lx, lz] of coords) {
      const lg = joint(this.body, lx, -0.06, lz);
      const limb = capsule(0.052, 0.24, fur);
      limb.position.y = -0.16;
      lg.add(limb);
      const paw = box(0.11, 0.07, 0.14, lightFur, 0.03);
      paw.position.set(0, -0.36, 0.02);
      lg.add(paw);
      this.legs.push(lg);
    }

    this.tail = joint(this.body, 0, 0.08, -0.4);
    const tailMesh = cone(0.09, 0.38, lightFur, 8);
    tailMesh.rotation.x = -PI * 0.68;
    tailMesh.position.set(0, -0.06, -0.16);
    this.tail.add(tailMesh);

    this.finish(0.016);
  }
  protected reset() {
    this.body.position.set(0, 0.46, 0);
    this.body.rotation.set(0, 0, 0);
    this.head.rotation.set(0, 0, 0);
    this.tail.rotation.set(0, 0, 0);
    this.legs.forEach((l) => l.rotation.set(0, 0, 0));
  }
  protected pose(n: AnimName, p: number, at: number, t: number) {
    this.reset();
    this.body.position.y = 0.46 + sin(t * 4) * 0.02;
    this.tail.rotation.y = sin(t * 5) * 0.25;
    if (n === 'walk') {
      const w = sin(at * 12);
      this.legs[0].rotation.x = w * 0.55;
      this.legs[3].rotation.x = w * 0.55;
      this.legs[1].rotation.x = -w * 0.55;
      this.legs[2].rotation.x = -w * 0.55;
      this.body.position.y = 0.46 + abs(w) * 0.06;
    } else if (n === 'attack') {
      const k = ease.bell(p);
      this.body.position.set(0, 0.46 + k * 0.35, k * 0.65);
      this.body.rotation.x = -0.25 * k;
      this.legs[0].rotation.x = -0.7 * k;
      this.legs[1].rotation.x = -0.7 * k;
      this.head.rotation.x = 0.3 * k;
    } else if (n === 'hurt') {
      const k = ease.bell(p);
      this.body.position.z = -0.25 * k;
      this.head.rotation.x = -0.35 * k;
    } else if (n === 'die') {
      const f = ease.inOut(p);
      this.body.position.y = lerp(0.46, 0.16, f);
      this.body.rotation.z = 1.45 * f;
    }
  }
}

// ============================================================================
// 5. KING SLIME (STAGE 1 BOSS)
// ============================================================================
class KingSlimeModel extends BaseMonsterA {
  private jelly: THREE.Group;
  private crown: THREE.Group;
  constructor() {
    super();
    this.height = 2.25;
    this.body = joint(this.root, 0, 0, 0);
    this.jelly = joint(this.body, 0, 0, 0);

    const royalBlue = toon(0x2884f4);
    const cheekMat = toon(0xff7d9c);
    const stacheMat = toon(0xfffaf0);
    const gold = toon(0xffcb38);
    const velvet = toon(0xd92648);

    const blob = lathe([
      [0.00, 0.00], [0.85, 0.02], [1.06, 0.24], [1.05, 0.58],
      [0.88, 0.98], [0.58, 1.34], [0.24, 1.56], [0.00, 1.64],
    ], royalBlue, 28);
    this.jelly.add(blob);

    // Eyes, cheeks, royal mustache & jolly mouth
    for (const sx of [-1, 1]) {
      const e = eye(0.16, 0x151528);
      e.position.set(sx * 0.29, 0.86, 0.88);
      e.rotation.y = sx * 0.2;
      this.jelly.add(e);

      const cheek = sphere(0.13, cheekMat, 12, 10);
      cheek.scale.z = 0.45;
      cheek.position.set(sx * 0.52, 0.66, 0.82);
      this.jelly.add(cheek);

      const stache = capsule(0.085, 0.34, stacheMat);
      stache.rotation.z = PI * 0.5 + sx * 0.28;
      stache.position.set(sx * 0.24, 0.62, 0.96);
      this.jelly.add(stache);
    }
    const mouth = sphere(0.2, velvet, 14, 10);
    mouth.scale.set(1.2, 0.75, 0.4);
    mouth.position.set(0, 0.46, 0.93);
    this.jelly.add(mouth);

    // Crown on top
    this.crown = joint(this.jelly, 0, 1.54, 0);
    const band = cyl(0.42, 0.36, 0.22, gold, 20);
    band.position.y = 0.11;
    this.crown.add(band);
    const cushion = sphere(0.36, velvet, 16, 12);
    cushion.position.y = 0.2;
    this.crown.add(cushion);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * PI * 2;
      const prong = cone(0.1, 0.26, gold, 5);
      prong.position.set(cos(a) * 0.38, 0.32, sin(a) * 0.38);
      this.crown.add(prong);
      const gem = sphere(0.055, toon(i % 2 ? 0xff2b55 : 0x2bff99, { emissive: i % 2 ? 0x660018 : 0x005522 }), 8, 8);
      gem.position.set(cos(a) * 0.40, 0.11, sin(a) * 0.40);
      this.crown.add(gem);
    }
    const crossOrb = sphere(0.09, gold, 10, 10);
    crossOrb.position.y = 0.58;
    this.crown.add(crossOrb);

    this.finish(0.022);
  }
  protected reset() {
    this.body.position.set(0, 0, 0);
    this.jelly.scale.set(1, 1, 1);
    this.crown.position.set(0, 1.54, 0);
    this.crown.rotation.set(0, 0, 0);
  }
  protected pose(n: AnimName, p: number, at: number, t: number) {
    this.reset();
    const w = sin(t * 3.1) * 0.05;
    this.jelly.scale.set(1 + w, 1 - w * 1.15, 1 + w);
    this.crown.rotation.z = sin(t * 2.2) * 0.05;
    if (n === 'attack' || n === 'cast') {
      const jump = sin(p * PI);
      this.body.position.y = jump * 0.95;
      this.body.position.z = jump * 0.65;
      this.jelly.scale.set(1 - jump * 0.12, 1 + jump * 0.2, 1 - jump * 0.12);
      this.crown.position.y = 1.54 + jump * 0.18;
    } else if (n === 'hurt') {
      const k = ease.bell(p);
      this.jelly.scale.set(1 + 0.28 * k, 1 - 0.3 * k, 1 + 0.28 * k);
      this.crown.rotation.z = 0.35 * k;
    } else if (n === 'die') {
      const f = ease.out(p);
      this.jelly.scale.set(1 + 0.6 * f, Math.max(0.15, 1 - 0.82 * f), 1 + 0.6 * f);
      this.crown.position.y = lerp(1.54, 0.25, f);
      this.crown.rotation.z = 0.8 * f;
    }
  }
}

// ============================================================================
// 6. MUSHROOM
// ============================================================================
class MushroomModel extends BaseMonsterA {
  private cap: THREE.Group;
  private footL: THREE.Group;
  private footR: THREE.Group;
  constructor() {
    super();
    this.height = 1.12;
    this.body = joint(this.root, 0, 0.14, 0);

    const stemMat = toon(0xf5ead2);
    const capMat = toon(0xd92b3a);
    const spotMat = toon(0xfffdf6);
    const gillMat = toon(0xd8c39e);

    const stem = lathe([
      [0.0, 0.0], [0.22, 0.02], [0.27, 0.18], [0.24, 0.38], [0.19, 0.56], [0.0, 0.58],
    ], stemMat, 20);
    this.body.add(stem);

    for (const sx of [-1, 1]) {
      const e = eye(0.058, 0x1c1224);
      e.position.set(sx * 0.095, 0.34, 0.23);
      this.body.add(e);
      const brow = box(0.11, 0.032, 0.04, toon(0x4a241c), 0.01);
      brow.position.set(sx * 0.095, 0.41, 0.24);
      brow.rotation.z = -sx * 0.35;
      this.body.add(brow);
      const arm = capsule(0.048, 0.1, stemMat);
      arm.position.set(sx * 0.28, 0.26, 0.04);
      arm.rotation.z = sx * 0.6;
      this.body.add(arm);
    }

    this.cap = joint(this.body, 0, 0.52, 0);
    const dome = lathe([
      [0.0, -0.04], [0.46, -0.02], [0.52, 0.08], [0.44, 0.24], [0.25, 0.4], [0.0, 0.46],
    ], capMat, 24);
    this.cap.add(dome);
    const gills = cyl(0.42, 0.22, 0.05, gillMat, 18);
    gills.position.y = -0.02;
    this.cap.add(gills);

    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * PI * 2;
      const r = i % 2 ? 0.34 : 0.22;
      const y = i % 2 ? 0.16 : 0.3;
      const sp = sphere(0.075, spotMat, 10, 8);
      sp.scale.y = 0.55;
      sp.position.set(cos(a) * r, y, sin(a) * r);
      this.cap.add(sp);
    }

    const makeFoot = (sx: number) => {
      const fg = joint(this.body, sx * 0.12, 0, 0);
      const f = box(0.14, 0.12, 0.2, toon(0xd9c6a3), 0.05);
      f.position.set(0, -0.06, 0.04);
      fg.add(f);
      return fg;
    };
    this.footL = makeFoot(1);
    this.footR = makeFoot(-1);

    this.finish(0.017);
  }
  protected reset() {
    this.body.position.set(0, 0.14, 0);
    this.body.rotation.set(0, 0, 0);
    this.cap.rotation.set(0, 0, 0);
    this.cap.scale.set(1, 1, 1);
  }
  protected pose(n: AnimName, p: number, at: number, t: number) {
    this.reset();
    this.cap.rotation.z = sin(t * 3.2) * 0.06;
    this.body.position.y = 0.14 + abs(sin(t * 3.2)) * 0.03;
    if (n === 'walk') {
      const s = sin(at * 10);
      this.footL.rotation.x = s * 0.5;
      this.footR.rotation.x = -s * 0.5;
      this.body.position.y = 0.14 + abs(s) * 0.1;
    } else if (n === 'attack' || n === 'cast') {
      const k = ease.bell(p);
      this.body.position.z = k * 0.42;
      this.body.rotation.x = k * 0.45;
      this.cap.scale.set(1 + 0.18 * k, 1 - 0.12 * k, 1 + 0.18 * k);
    } else if (n === 'hurt') {
      const k = ease.bell(p);
      this.body.position.z = -0.22 * k;
      this.cap.rotation.x = -0.35 * k;
    } else if (n === 'die') {
      const f = ease.inOut(p);
      this.body.rotation.z = 1.45 * f;
      this.body.position.y = lerp(0.14, 0.22, f);
    }
  }
}

// ============================================================================
// 7. KILLER BEE
// ============================================================================
class KillerBeeModel extends BaseMonsterA {
  private wings: THREE.Mesh[] = [];
  private abd: THREE.Group;
  constructor() {
    super();
    this.height = 1.25;
    this.body = joint(this.root, 0, 0.78, 0);

    const yellow = toon(0xf6c31c);
    const black = toon(0x201c28);
    const wingMat = toon(0xd8f6ff, { transparent: true, opacity: 0.68, side: THREE.DoubleSide });

    const thorax = sphere(0.2, yellow, 14, 12);
    this.body.add(thorax);

    const head = sphere(0.16, black, 14, 12);
    head.position.set(0, 0.08, 0.24);
    this.body.add(head);

    for (const sx of [-1, 1]) {
      const ce = sphere(0.08, toon(0xd91c38, { emissive: 0x450510 }), 12, 10);
      ce.scale.set(0.7, 1.1, 0.9);
      ce.position.set(sx * 0.11, 0.1, 0.31);
      this.body.add(ce);

      const ant = capsule(0.015, 0.18, black);
      ant.position.set(sx * 0.07, 0.25, 0.32);
      ant.rotation.set(0.5, 0, -sx * 0.35);
      this.body.add(ant);

      for (let w = 0; w < 2; w++) {
        const wg = sphere(w === 0 ? 0.26 : 0.18, wingMat, 12, 8);
        wg.scale.set(1.35, 0.08, 0.55);
        wg.position.set(sx * 0.26, 0.18 - w * 0.05, -w * 0.1);
        wg.userData.noOutline = true;
        this.wings.push(wg);
        this.body.add(wg);
      }
    }

    this.abd = joint(this.body, 0, -0.1, -0.18);
    const abMesh = sphere(0.24, yellow, 16, 14);
    abMesh.scale.set(0.92, 1.28, 0.95);
    abMesh.position.set(0, -0.16, -0.06);
    this.abd.add(abMesh);
    for (let s = 0; s < 3; s++) {
      const band = torus(0.20 - abs(s - 1) * 0.03, 0.032, black);
      band.rotation.x = PI * 0.5;
      band.position.set(0, -0.06 - s * 0.1, -0.06);
      this.abd.add(band);
    }
    const stinger = cone(0.06, 0.26, toon(0xcfd8e8), 8);
    stinger.rotation.x = PI * 0.85;
    stinger.position.set(0, -0.46, -0.02);
    this.abd.add(stinger);

    this.finish(0.016);
  }
  protected reset() {
    this.body.position.set(0, 0.78, 0);
    this.body.rotation.set(0.15, 0, 0);
    this.abd.rotation.set(0.25, 0, 0);
  }
  protected pose(n: AnimName, p: number, at: number, t: number) {
    this.reset();
    this.body.position.y = 0.78 + sin(t * 8) * 0.07;
    this.wings.forEach((w, i) => {
      const sx = i < 2 ? -1 : 1;
      w.rotation.z = sx * sin(t * 38 + i) * 0.45;
    });
    if (n === 'attack') {
      const k = ease.bell(p);
      this.body.position.z = k * 0.65;
      this.abd.rotation.x = lerp(0.25, 1.45, k);
    } else if (n === 'hurt') {
      const k = ease.bell(p);
      this.body.position.z = -0.25 * k;
      this.body.rotation.z = 0.4 * k;
    } else if (n === 'die') {
      const f = ease.inOut(p);
      this.body.position.y = lerp(0.78, 0.2, f);
      this.body.rotation.z = 1.5 * f;
    }
  }
}

// ============================================================================
// 8. ORC
// ============================================================================
class OrcModel extends BaseMonsterA {
  private armR: THREE.Group;
  private armL: THREE.Group;
  private legL: THREE.Group;
  private legR: THREE.Group;
  constructor() {
    super();
    this.height = 1.45;
    this.body = joint(this.root, 0, 0.5, 0);

    const skin = toon(0x638c3e);
    const leather = toon(0x6e4222);
    const iron = toon(0x7c8696);
    const wood = toon(0x885328);
    const bone = toon(0xf7efd8);

    const torso = box(0.56, 0.52, 0.36, skin, 0.12);
    torso.position.y = 0.26;
    this.body.add(torso);
    const armor = box(0.59, 0.24, 0.39, leather, 0.05);
    armor.position.y = 0.08;
    this.body.add(armor);
    for (const sx of [-1, 1]) {
      const strap = box(0.1, 0.54, 0.39, leather, 0.02);
      strap.position.set(sx * 0.16, 0.26, 0);
      this.body.add(strap);
    }

    // Head with pig snout & tusks
    const head = joint(this.body, 0, 0.56, 0.03);
    const skull = sphere(0.25, skin, 16, 14);
    skull.position.y = 0.16;
    head.add(skull);
    const helm = lathe([[0, 0.18], [0.25, 0.16], [0.26, 0.04], [0, 0.04]], iron, 16);
    helm.position.y = 0.16;
    head.add(helm);
    const snout = cyl(0.1, 0.11, 0.1, toon(0x4e732f), 12);
    snout.rotation.x = PI * 0.5;
    snout.position.set(0, 0.12, 0.24);
    head.add(snout);

    for (const sx of [-1, 1]) {
      const e = eye(0.052, 0x220808, 0xffd24c);
      e.position.set(sx * 0.1, 0.2, 0.21);
      head.add(e);
      const tusk = cone(0.035, 0.13, bone, 6);
      tusk.position.set(sx * 0.11, 0.09, 0.23);
      tusk.rotation.x = 0.35;
      head.add(tusk);
      const ear = cone(0.06, 0.16, skin, 6);
      ear.position.set(sx * 0.25, 0.18, 0);
      ear.rotation.z = -sx * 1.1;
      head.add(ear);
    }

    // Right arm with studded war club
    this.armR = joint(this.body, -0.36, 0.44, 0);
    const pauldronR = sphere(0.14, iron, 12, 10);
    this.armR.add(pauldronR);
    const rArm = capsule(0.085, 0.26, skin);
    rArm.position.y = -0.18;
    this.armR.add(rArm);
    const club = cyl(0.13, 0.055, 0.72, wood, 12);
    club.rotation.x = PI * 0.5;
    club.position.set(0, -0.32, 0.28);
    this.armR.add(club);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * PI * 2;
      const spike = cone(0.04, 0.1, iron, 5);
      spike.position.set(cos(a) * 0.14, -0.32 + sin(a) * 0.14, 0.48);
      spike.rotation.z = -PI * 0.5 + a;
      this.armR.add(spike);
    }

    this.armL = joint(this.body, 0.36, 0.44, 0);
    const lArm = capsule(0.085, 0.26, skin);
    lArm.position.y = -0.18;
    this.armL.add(lArm);
    const bracer = cyl(0.098, 0.095, 0.14, leather, 12);
    bracer.position.y = -0.24;
    this.armL.add(bracer);

    const makeLeg = (sx: number) => {
      const g = joint(this.body, sx * 0.15, 0, 0);
      const l = capsule(0.09, 0.22, skin);
      l.position.y = -0.18;
      g.add(l);
      const boot = box(0.18, 0.14, 0.24, leather, 0.04);
      boot.position.set(0, -0.43, 0.04);
      g.add(boot);
      return g;
    };
    this.legL = makeLeg(1);
    this.legR = makeLeg(-1);

    this.finish(0.018);
  }
  protected reset() {
    this.body.position.set(0, 0.5, 0);
    this.body.rotation.set(0, 0, 0);
    this.armR.rotation.set(-0.45, 0, 0);
    this.armL.rotation.set(-0.2, 0, 0);
    this.legL.rotation.set(0, 0, 0);
    this.legR.rotation.set(0, 0, 0);
  }
  protected pose(n: AnimName, p: number, at: number, t: number) {
    this.reset();
    this.body.position.y = 0.5 + sin(t * 3) * 0.025;
    if (n === 'walk') {
      const s = sin(at * 9);
      this.legL.rotation.x = s * 0.5;
      this.legR.rotation.x = -s * 0.5;
      this.armR.rotation.x = -0.45 - s * 0.35;
      this.body.position.y = 0.5 + abs(s) * 0.07;
    } else if (n === 'attack') {
      const wind = p < 0.35 ? p / 0.35 : 1 - (p - 0.35) / 0.65;
      this.armR.rotation.x = p < 0.35 ? lerp(-0.45, -2.3, p / 0.35) : lerp(-2.3, 0.35, Math.min(1, (p - 0.35) / 0.25));
      this.body.position.z = ease.bell(p) * 0.45;
      this.body.rotation.x = wind * 0.2;
    } else if (n === 'hurt') {
      const k = ease.bell(p);
      this.body.position.z = -0.25 * k;
      this.body.rotation.x = -0.3 * k;
    } else if (n === 'die') {
      const f = ease.inOut(p);
      this.body.position.y = lerp(0.5, 0.2, f);
      this.body.rotation.x = -1.45 * f;
    }
  }
}

// ============================================================================
// 9. SNAKE / KING COBRA
// ============================================================================
class SnakeModel extends BaseMonsterA {
  private neck: THREE.Group;
  private tongue: THREE.Mesh;
  constructor() {
    super();
    this.height = 1.22;
    this.body = joint(this.root, 0, 0, 0);

    const scaleMat = toon(0x289958);
    const bellyMat = toon(0xe8cf68);
    const markMat = toon(0x16442a);

    // Coiled base rings
    const r1 = torus(0.36, 0.11, scaleMat);
    r1.rotation.x = PI * 0.5;
    r1.position.y = 0.11;
    this.body.add(r1);
    const r2 = torus(0.24, 0.095, scaleMat);
    r2.rotation.x = PI * 0.5;
    r2.position.y = 0.25;
    this.body.add(r2);

    this.neck = joint(this.body, 0, 0.32, 0);
    const stalk = cyl(0.085, 0.105, 0.62, scaleMat, 14);
    stalk.position.y = 0.3;
    this.neck.add(stalk);

    // Flared cobra hood
    const hood = sphere(0.28, scaleMat, 16, 12);
    hood.scale.set(1.15, 1.35, 0.32);
    hood.position.set(0, 0.62, -0.02);
    this.neck.add(hood);
    const hoodFront = sphere(0.21, bellyMat, 14, 10);
    hoodFront.scale.set(1.0, 1.2, 0.28);
    hoodFront.position.set(0, 0.61, 0.04);
    this.neck.add(hoodFront);

    // Head
    const head = sphere(0.15, scaleMat, 14, 12);
    head.scale.set(1.05, 0.82, 1.25);
    head.position.set(0, 0.78, 0.1);
    this.neck.add(head);

    for (const sx of [-1, 1]) {
      const e = eye(0.042, 0x161208, 0xffe438);
      e.position.set(sx * 0.09, 0.81, 0.2);
      this.neck.add(e);
      const mark = torus(0.055, 0.014, markMat);
      mark.position.set(sx * 0.11, 0.62, 0.1);
      this.neck.add(mark);
    }

    this.tongue = box(0.03, 0.012, 0.16, toon(0xff2c4c), 0.004);
    this.tongue.position.set(0, 0.74, 0.26);
    this.neck.add(this.tongue);

    this.finish(0.016);
  }
  protected reset() {
    this.body.position.set(0, 0, 0);
    this.neck.rotation.set(0, 0, 0);
  }
  protected pose(n: AnimName, p: number, at: number, t: number) {
    this.reset();
    this.neck.rotation.z = sin(t * 3.6) * 0.14;
    this.neck.rotation.x = cos(t * 2.4) * 0.06;
    this.tongue.scale.z = 0.4 + abs(sin(t * 11)) * 0.8;
    if (n === 'attack') {
      const k = ease.bell(p);
      this.neck.rotation.x = k * 0.75;
      this.body.position.z = k * 0.4;
    } else if (n === 'hurt') {
      const k = ease.bell(p);
      this.neck.rotation.x = -0.45 * k;
    } else if (n === 'die') {
      const f = ease.inOut(p);
      this.neck.rotation.z = 1.45 * f;
      this.neck.scale.y = lerp(1, 0.45, f);
    }
  }
}

// ============================================================================
// 10. ELDER TREANT (STAGE 2 BOSS)
// ============================================================================
class TreantModel extends BaseMonsterA {
  private armL: THREE.Group;
  private armR: THREE.Group;
  private canopy: THREE.Group;
  constructor() {
    super();
    this.height = 2.95;
    this.body = joint(this.root, 0, 0, 0);

    const bark = toon(0x634127);
    const darkBark = toon(0x3a2313);
    const leaf1 = toon(0x2d9c46);
    const leaf2 = toon(0x4bc258);
    const glow = toon(0xffb82e, { emissive: 0xd96800, emissiveIntensity: 0.75 });

    // Trunk
    const trunk = lathe([
      [0.0, 0.0], [0.76, 0.02], [0.62, 0.35], [0.52, 0.95], [0.58, 1.55], [0.46, 1.95], [0.0, 2.02],
    ], bark, 14);
    this.body.add(trunk);

    // Roots
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * PI * 2 + 0.3;
      const rt = cone(0.18, 0.65, bark, 7);
      rt.rotation.z = -PI * 0.38;
      const g = new THREE.Group();
      g.rotation.y = a;
      rt.position.set(0.68, 0.16, 0);
      g.add(rt);
      this.body.add(g);
    }

    // Glowing eyes & jagged hollow maw
    for (const sx of [-1, 1]) {
      const eyeGlow = cone(0.11, 0.22, glow, 4);
      eyeGlow.rotation.z = sx * PI * 0.45;
      eyeGlow.position.set(sx * 0.22, 1.34, 0.52);
      this.body.add(eyeGlow);
    }
    const maw = box(0.42, 0.22, 0.18, darkBark, 0.04);
    maw.position.set(0, 0.96, 0.48);
    this.body.add(maw);

    // Branch arms
    const makeBranchArm = (sx: number) => {
      const g = joint(this.body, sx * 0.54, 1.52, 0);
      const upper = cyl(0.12, 0.16, 0.72, bark, 9);
      upper.position.set(sx * 0.22, -0.24, 0.12);
      upper.rotation.z = sx * 0.55;
      g.add(upper);
      const fore = cyl(0.14, 0.09, 0.65, bark, 9);
      fore.position.set(sx * 0.42, -0.68, 0.28);
      fore.rotation.x = 0.45;
      g.add(fore);
      for (let c = -1; c <= 1; c++) {
        const claw = cone(0.055, 0.22, darkBark, 5);
        claw.rotation.x = PI * 0.75;
        claw.position.set(sx * 0.42 + c * 0.09, -0.96, 0.42);
        g.add(claw);
      }
      return g;
    };
    this.armL = makeBranchArm(1);
    this.armR = makeBranchArm(-1);

    // Leaf canopy clusters
    this.canopy = joint(this.body, 0, 2.05, 0);
    const blobs: [number, number, number, number][] = [
      [0, 0.35, 0, 0.68], [-0.55, 0.15, 0.1, 0.52], [0.55, 0.18, 0.08, 0.52],
      [0, 0.18, -0.45, 0.5], [-0.32, 0.48, 0.24, 0.44], [0.34, 0.45, -0.2, 0.46],
    ];
    blobs.forEach(([x, y, z, r], i) => {
      const lf = sphere(r, i % 2 ? leaf1 : leaf2, 14, 12);
      lf.position.set(x, y, z);
      this.canopy.add(lf);
    });

    this.finish(0.022);
  }
  protected reset() {
    this.body.position.set(0, 0, 0);
    this.body.rotation.set(0, 0, 0);
    this.armL.rotation.set(0, 0, 0);
    this.armR.rotation.set(0, 0, 0);
  }
  protected pose(n: AnimName, p: number, at: number, t: number) {
    this.reset();
    this.canopy.rotation.z = sin(t * 1.8) * 0.035;
    this.armL.rotation.x = sin(t * 2.1) * 0.08;
    this.armR.rotation.x = -sin(t * 2.1) * 0.08;
    if (n === 'attack') {
      const k = ease.bell(p);
      this.armL.rotation.x = -1.25 * k;
      this.armR.rotation.x = -1.25 * k;
      this.body.rotation.x = 0.22 * k;
      this.body.position.z = 0.45 * k;
    } else if (n === 'cast') {
      const k = ease.bell(p);
      this.armL.rotation.z = 0.6 * k;
      this.armR.rotation.z = -0.6 * k;
    } else if (n === 'hurt') {
      const k = ease.bell(p);
      this.body.rotation.x = -0.18 * k;
    } else if (n === 'die') {
      const f = ease.inOut(p);
      this.body.rotation.x = -1.25 * f;
      this.body.position.y = -0.3 * f;
    }
  }
}

// ============================================================================
// 11. GIANT SCORPION
// ============================================================================
class ScorpionModel extends BaseMonsterA {
  private tailSegs: THREE.Group[] = [];
  private clawL: THREE.Group;
  private clawR: THREE.Group;
  constructor() {
    super();
    this.height = 1.25;
    this.body = joint(this.root, 0, 0.24, 0);

    const shell = toon(0xc43622);
    const darkShell = toon(0x7c1c12);
    const stingerMat = toon(0x9eff38, { emissive: 0x3b7800, emissiveIntensity: 0.4 });

    const carapace = sphere(0.32, shell, 16, 12);
    carapace.scale.set(1.05, 0.58, 1.45);
    this.body.add(carapace);

    for (const sx of [-1, 1]) {
      const e = eye(0.04, 0x111111, 0xffe44d);
      e.position.set(sx * 0.12, 0.08, 0.4);
      this.body.add(e);

      // 4 legs per side
      for (let l = 0; l < 4; l++) {
        const leg = capsule(0.032, 0.24, darkShell);
        leg.position.set(sx * 0.38, -0.08, 0.22 - l * 0.16);
        leg.rotation.z = sx * 0.85;
        this.body.add(leg);
      }
    }

    const makeClaw = (sx: number) => {
      const g = joint(this.body, sx * 0.26, 0.02, 0.34);
      const arm = capsule(0.05, 0.22, shell);
      arm.rotation.x = PI * 0.5;
      arm.rotation.z = -sx * 0.35;
      arm.position.set(sx * 0.1, 0, 0.14);
      g.add(arm);
      const pincer = sphere(0.13, shell, 12, 10);
      pincer.scale.set(0.85, 0.65, 1.35);
      pincer.position.set(sx * 0.16, 0, 0.34);
      g.add(pincer);
      const tip = cone(0.05, 0.18, darkShell, 6);
      tip.rotation.x = PI * 0.5;
      tip.position.set(sx * 0.12, 0, 0.5);
      g.add(tip);
      return g;
    };
    this.clawL = makeClaw(1);
    this.clawR = makeClaw(-1);

    // Curved 5-segment tail arching overhead toward +Z
    let cur = joint(this.body, 0, 0.1, -0.42);
    for (let i = 0; i < 5; i++) {
      const seg = joint(cur, 0, i === 0 ? 0 : 0.22, 0);
      const sMesh = sphere(0.11 - i * 0.012, i % 2 ? shell : darkShell, 10, 8);
      sMesh.scale.y = 1.35;
      sMesh.position.y = 0.11;
      seg.add(sMesh);
      if (i === 4) {
        const sting = cone(0.065, 0.24, stingerMat, 8);
        sting.position.set(0, 0.28, 0.06);
        sting.rotation.x = 0.6;
        seg.add(sting);
      }
      this.tailSegs.push(seg);
      cur = seg;
    }

    this.finish(0.016);
  }
  protected reset() {
    this.body.position.set(0, 0.24, 0);
    this.clawL.rotation.set(0, 0, 0);
    this.clawR.rotation.set(0, 0, 0);
    const angles = [0.2, 0.45, 0.55, 0.55, 0.45];
    this.tailSegs.forEach((s, i) => s.rotation.set(angles[i], 0, 0));
  }
  protected pose(n: AnimName, p: number, at: number, t: number) {
    this.reset();
    this.tailSegs.forEach((s, i) => { s.rotation.x += sin(t * 3 + i * 0.4) * 0.04; });
    this.clawL.rotation.y = sin(t * 4) * 0.12;
    this.clawR.rotation.y = -sin(t * 4) * 0.12;
    if (n === 'attack') {
      const k = ease.bell(p);
      this.body.position.z = k * 0.45;
      this.tailSegs.forEach((s) => { s.rotation.x += 0.22 * k; });
      this.clawL.rotation.y = -0.45 * k;
      this.clawR.rotation.y = 0.45 * k;
    } else if (n === 'hurt') {
      const k = ease.bell(p);
      this.body.position.z = -0.22 * k;
    } else if (n === 'die') {
      const f = ease.inOut(p);
      this.body.position.y = lerp(0.24, 0.1, f);
      this.tailSegs.forEach((s) => { s.rotation.x *= (1 - f * 0.8); });
    }
  }
}

// ============================================================================
// 12. MUMMY
// ============================================================================
class MummyModel extends BaseMonsterA {
  private armL: THREE.Group;
  private armR: THREE.Group;
  private legL: THREE.Group;
  private legR: THREE.Group;
  private strips: THREE.Mesh[] = [];
  constructor() {
    super();
    this.height = 1.38;
    this.body = joint(this.root, 0, 0.52, 0);

    const wrap1 = toon(0xe6dcc0);
    const wrap2 = toon(0xcabaa0);
    const shadowFace = toon(0x1b1524);
    const eyeGlow = toon(0x52f2ff, { emissive: 0x168ea8, emissiveIntensity: 0.9 });

    const torso = box(0.4, 0.48, 0.26, wrap1, 0.08);
    torso.position.y = 0.22;
    this.body.add(torso);
    for (let i = 0; i < 4; i++) {
      const band = box(0.43, 0.06, 0.29, wrap2, 0.02);
      band.position.y = 0.06 + i * 0.11;
      band.rotation.z = (i % 2 ? 1 : -1) * 0.14;
      this.body.add(band);
    }

    const head = sphere(0.22, wrap1, 16, 14);
    head.position.set(0, 0.64, 0.02);
    this.body.add(head);
    const slit = box(0.28, 0.09, 0.08, shadowFace, 0.02);
    slit.position.set(0, 0.65, 0.18);
    this.body.add(slit);
    for (const sx of [-1, 1]) {
      const eg = sphere(0.036, eyeGlow, 8, 8);
      eg.position.set(sx * 0.075, 0.65, 0.22);
      eg.userData.noOutline = true;
      this.body.add(eg);
    }

    const makeArm = (sx: number) => {
      const g = joint(this.body, sx * 0.26, 0.4, 0);
      const a = capsule(0.068, 0.34, wrap1);
      a.position.y = -0.2;
      g.add(a);
      const strip = box(0.05, 0.26, 0.015, wrap2);
      strip.position.set(0, -0.32, -0.04);
      this.strips.push(strip);
      g.add(strip);
      return g;
    };
    this.armL = makeArm(1);
    this.armR = makeArm(-1);

    const makeLeg = (sx: number) => {
      const g = joint(this.body, sx * 0.12, 0, 0);
      const l = capsule(0.075, 0.32, wrap2);
      l.position.y = -0.24;
      g.add(l);
      return g;
    };
    this.legL = makeLeg(1);
    this.legR = makeLeg(-1);

    this.finish(0.017);
  }
  protected reset() {
    this.body.position.set(0, 0.52, 0);
    this.body.rotation.set(0.08, 0, 0);
    this.armL.rotation.set(-1.35, 0, 0);
    this.armR.rotation.set(-1.45, 0, 0);
    this.legL.rotation.set(0, 0, 0);
    this.legR.rotation.set(0, 0, 0);
  }
  protected pose(n: AnimName, p: number, at: number, t: number) {
    this.reset();
    this.body.rotation.z = sin(t * 2.2) * 0.08;
    this.strips.forEach((s, i) => { s.rotation.x = 1.2 + sin(t * 4 + i) * 0.25; });
    if (n === 'walk') {
      const w = sin(at * 6);
      this.legL.rotation.x = w * 0.45;
      this.legR.rotation.x = -w * 0.45;
    } else if (n === 'attack' || n === 'cast') {
      const k = ease.bell(p);
      this.body.position.z = k * 0.48;
      this.armL.rotation.x = -1.35 - 0.5 * k;
      this.armR.rotation.x = -1.45 - 0.5 * k;
    } else if (n === 'hurt') {
      const k = ease.bell(p);
      this.body.position.z = -0.24 * k;
      this.body.rotation.x = -0.3 * k;
    } else if (n === 'die') {
      const f = ease.inOut(p);
      this.body.position.y = lerp(0.52, 0.14, f);
      this.body.rotation.x = 1.45 * f;
    }
  }
}

// ============================================================================
// 13. SAND WORM
// ============================================================================
class SandWormModel extends BaseMonsterA {
  private worm: THREE.Group;
  constructor() {
    super();
    this.height = 1.5;
    this.body = joint(this.root, 0, 0, 0);

    const sand = toon(0xdcb468);
    const skin = toon(0xc9824c);
    const ringMat = toon(0x9e5c32);
    const mawMat = toon(0x521622);
    const toothMat = toon(0xfff8e2);

    // Churning sand mound at y=0
    const mound = lathe([[0, 0], [0.68, 0.02], [0.56, 0.18], [0.36, 0.22], [0, 0.12]], sand, 20);
    this.body.add(mound);

    this.worm = joint(this.body, 0, 0.1, 0);
    for (let i = 0; i < 6; i++) {
      const r = 0.30 - i * 0.018;
      const seg = torus(r, 0.085, i % 2 ? skin : ringMat);
      seg.rotation.x = PI * 0.5 - i * 0.12;
      seg.position.set(0, 0.12 + i * 0.19, i * 0.05);
      this.worm.add(seg);
    }
    const core = cyl(0.22, 0.30, 1.15, skin, 16);
    core.position.set(0, 0.62, 0.1);
    core.rotation.x = 0.22;
    this.worm.add(core);

    const headPos = joint(this.worm, 0, 1.16, 0.26);
    headPos.rotation.x = 0.65;
    const maw = cyl(0.24, 0.18, 0.16, mawMat, 16);
    headPos.add(maw);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * PI * 2;
      const tooth = cone(0.036, 0.13, toothMat, 5);
      tooth.position.set(cos(a) * 0.2, 0.09, sin(a) * 0.2);
      tooth.rotation.z = cos(a) * 0.6;
      tooth.rotation.x = -sin(a) * 0.6;
      headPos.add(tooth);
    }

    this.finish(0.018);
  }
  protected reset() {
    this.worm.position.set(0, 0.1, 0);
    this.worm.rotation.set(0, 0, 0);
  }
  protected pose(n: AnimName, p: number, at: number, t: number) {
    this.reset();
    this.worm.rotation.z = sin(t * 3.1) * 0.1;
    this.worm.position.y = 0.1 + sin(t * 4) * 0.04;
    if (n === 'attack') {
      const k = ease.bell(p);
      this.worm.rotation.x = 0.45 * k;
      this.worm.position.z = 0.35 * k;
    } else if (n === 'hurt') {
      const k = ease.bell(p);
      this.worm.rotation.x = -0.35 * k;
    } else if (n === 'die') {
      const f = ease.inOut(p);
      this.worm.position.y = lerp(0.1, -1.1, f);
    }
  }
}

// ============================================================================
// 14. SKELETON WARRIOR
// ============================================================================
class SkeletonModel extends BaseMonsterA {
  private armR: THREE.Group;
  private armL: THREE.Group;
  private legL: THREE.Group;
  private legR: THREE.Group;
  constructor() {
    super();
    this.height = 1.38;
    this.body = joint(this.root, 0, 0.52, 0);

    const bone = toon(0xf3ecd8);
    const socket = toon(0x16121f);
    const eyeRed = toon(0xff3248, { emissive: 0xa80c20, emissiveIntensity: 0.9 });
    const steel = toon(0xb8c4d8);
    const bronze = toon(0xc48b3c);
    const cloth = toon(0x9e2234);

    const spine = cyl(0.04, 0.045, 0.44, bone, 8);
    spine.position.y = 0.22;
    this.body.add(spine);
    for (let i = 0; i < 3; i++) {
      const rib = torus(0.15 - i * 0.012, 0.024, bone, PI * 1.65);
      rib.rotation.x = PI * 0.5;
      rib.rotation.z = -PI * 0.32;
      rib.position.y = 0.34 - i * 0.09;
      this.body.add(rib);
    }
    const pelvis = box(0.28, 0.09, 0.16, bone, 0.03);
    this.body.add(pelvis);
    const sash = box(0.3, 0.18, 0.18, cloth, 0.02);
    sash.position.y = -0.06;
    this.body.add(sash);

    // Skull
    const skull = sphere(0.2, bone, 16, 14);
    skull.position.set(0, 0.62, 0.02);
    this.body.add(skull);
    const jaw = box(0.16, 0.09, 0.15, bone, 0.03);
    jaw.position.set(0, 0.46, 0.06);
    this.body.add(jaw);
    for (const sx of [-1, 1]) {
      const sk = sphere(0.055, socket, 10, 8);
      sk.position.set(sx * 0.075, 0.62, 0.17);
      this.body.add(sk);
      const pin = sphere(0.024, eyeRed, 8, 6);
      pin.position.set(sx * 0.075, 0.62, 0.21);
      pin.userData.noOutline = true;
      this.body.add(pin);
    }

    // Sword arm
    this.armR = joint(this.body, -0.24, 0.4, 0);
    const rBone = capsule(0.036, 0.32, bone);
    rBone.position.y = -0.18;
    this.armR.add(rBone);
    const guard = box(0.14, 0.04, 0.05, bronze, 0.01);
    guard.position.set(0, -0.36, 0.08);
    this.armR.add(guard);
    const scimitar = extrude([[0, -0.03], [0.46, -0.02], [0.54, 0.06], [0.4, 0.05], [0, 0.03]], 0.025, steel, 0.005);
    scimitar.rotation.y = -PI * 0.5;
    scimitar.position.set(0, -0.36, 0.12);
    this.armR.add(scimitar);

    // Shield arm
    this.armL = joint(this.body, 0.24, 0.4, 0);
    const lBone = capsule(0.036, 0.32, bone);
    lBone.position.y = -0.18;
    this.armL.add(lBone);
    const shield = cyl(0.23, 0.23, 0.04, bronze, 18);
    shield.rotation.z = PI * 0.5;
    shield.position.set(0.08, -0.22, 0.08);
    this.armL.add(shield);

    const makeLeg = (sx: number) => {
      const g = joint(this.body, sx * 0.1, 0, 0);
      const b = capsule(0.038, 0.34, bone);
      b.position.y = -0.24;
      g.add(b);
      const foot = box(0.09, 0.05, 0.16, bone, 0.02);
      foot.position.set(0, -0.49, 0.04);
      g.add(foot);
      return g;
    };
    this.legL = makeLeg(1);
    this.legR = makeLeg(-1);

    this.finish(0.016);
  }
  protected reset() {
    this.body.position.set(0, 0.52, 0);
    this.body.rotation.set(0, 0, 0);
    this.armR.rotation.set(-0.55, 0, 0);
    this.armL.rotation.set(-0.3, 0, 0);
    this.legL.rotation.set(0, 0, 0);
    this.legR.rotation.set(0, 0, 0);
  }
  protected pose(n: AnimName, p: number, at: number, t: number) {
    this.reset();
    this.body.position.y = 0.52 + abs(sin(t * 4)) * 0.02;
    if (n === 'walk') {
      const w = sin(at * 11);
      this.legL.rotation.x = w * 0.55;
      this.legR.rotation.x = -w * 0.55;
    } else if (n === 'attack') {
      const k = ease.bell(p);
      this.body.position.z = k * 0.46;
      this.armR.rotation.x = lerp(-0.55, -2.0, k);
    } else if (n === 'hurt') {
      const k = ease.bell(p);
      this.body.position.z = -0.25 * k;
    } else if (n === 'die') {
      const f = ease.out(p);
      this.body.position.y = lerp(0.52, 0.1, f);
      this.body.rotation.z = 1.5 * f;
    }
  }
}

// ============================================================================
// 15. SPHINX (STAGE 3 BOSS)
// ============================================================================
class SphinxModel extends BaseMonsterA {
  private wingL: THREE.Group;
  private wingR: THREE.Group;
  private head: THREE.Group;
  constructor() {
    super();
    this.height = 2.65;
    this.body = joint(this.root, 0, 0, 0);

    const lionGold = toon(0xe2a844);
    const royalGold = toon(0xffcf3c);
    const lapis = toon(0x1f4eb8);
    const wingWhite = toon(0xfaf3df);
    const faceMat = toon(0xd89652);

    // Regal lion body
    const chest = sphere(0.58, lionGold, 18, 14);
    chest.scale.set(0.95, 1.15, 1.25);
    chest.position.set(0, 0.85, 0.25);
    this.body.add(chest);
    const hindquarters = sphere(0.52, lionGold, 16, 14);
    hindquarters.scale.set(0.92, 0.95, 1.35);
    hindquarters.position.set(0, 0.68, -0.48);
    this.body.add(hindquarters);

    // Front legs & paws
    for (const sx of [-1, 1]) {
      const leg = cyl(0.16, 0.14, 0.85, lionGold, 12);
      leg.position.set(sx * 0.34, 0.42, 0.48);
      this.body.add(leg);
      const paw = box(0.28, 0.16, 0.42, lionGold, 0.06);
      paw.position.set(sx * 0.34, 0.08, 0.62);
      this.body.add(paw);

      const backLeg = sphere(0.28, lionGold, 12, 10);
      backLeg.scale.set(0.7, 1.1, 1.1);
      backLeg.position.set(sx * 0.38, 0.35, -0.58);
      this.body.add(backLeg);
    }

    //Wesekh Pharaoh Collar
    const collar = cyl(0.46, 0.64, 0.22, royalGold, 20);
    collar.position.set(0, 1.36, 0.32);
    this.body.add(collar);
    const lapisRing = torus(0.54, 0.045, lapis);
    lapisRing.rotation.x = PI * 0.5;
    lapisRing.position.set(0, 1.35, 0.32);
    this.body.add(lapisRing);

    // Pharaoh Head + Striped Nemes Headdress
    this.head = joint(this.body, 0, 1.72, 0.36);
    const nemesOuter = sphere(0.48, lapis, 18, 14);
    nemesOuter.scale.set(1.22, 1.08, 0.92);
    nemesOuter.position.set(0, 0.1, -0.06);
    this.head.add(nemesOuter);
    for (let s = -2; s <= 2; s++) {
      const stripe = torus(0.46 - abs(s) * 0.03, 0.032, royalGold);
      stripe.position.set(0, 0.1 + s * 0.1, -0.05);
      stripe.rotation.x = PI * 0.5;
      this.head.add(stripe);
    }
    const face = sphere(0.32, faceMat, 16, 14);
    face.position.set(0, 0.06, 0.12);
    this.head.add(face);
    for (const sx of [-1, 1]) {
      const e = eye(0.068, 0x161222, 0xffffff);
      e.position.set(sx * 0.12, 0.1, 0.40);
      this.head.add(e);
      const lappet = box(0.18, 0.46, 0.12, royalGold, 0.03);
      lappet.position.set(sx * 0.36, -0.18, 0.08);
      this.head.add(lappet);
    }
    // Uraeus cobra + false beard
    const cobra = cone(0.07, 0.24, royalGold, 8);
    cobra.position.set(0, 0.42, 0.34);
    cobra.rotation.x = 0.3;
    this.head.add(cobra);
    const beard = cyl(0.055, 0.035, 0.32, royalGold, 8);
    beard.position.set(0, -0.28, 0.32);
    this.head.add(beard);

    // Feathered wings
    const makeWing = (sx: number) => {
      const wg = joint(this.body, sx * 0.46, 1.2, 0.05);
      for (let f = 0; f < 5; f++) {
        const feather = box(0.95 - f * 0.12, 0.16, 0.06, f === 0 ? royalGold : f === 1 ? lapis : wingWhite, 0.03);
        feather.position.set(sx * (0.48 - f * 0.05), 0.32 - f * 0.13, -f * 0.03);
        feather.rotation.z = sx * (0.35 - f * 0.08);
        wg.add(feather);
      }
      return wg;
    };
    this.wingL = makeWing(1);
    this.wingR = makeWing(-1);

    this.finish(0.022);
  }
  protected reset() {
    this.body.position.set(0, 0, 0);
    this.body.rotation.set(0, 0, 0);
    this.head.rotation.set(0, 0, 0);
    this.wingL.rotation.set(0, -0.2, 0);
    this.wingR.rotation.set(0, 0.2, 0);
  }
  protected pose(n: AnimName, p: number, at: number, t: number) {
    this.reset();
    const flap = sin(t * 2.6) * 0.15;
    this.wingL.rotation.y = -0.2 + flap;
    this.wingR.rotation.y = 0.2 - flap;
    this.head.rotation.y = sin(t * 1.4) * 0.08;
    if (n === 'attack' || n === 'cast') {
      const k = ease.bell(p);
      this.body.position.set(0, k * 0.32, k * 0.55);
      this.wingL.rotation.z = 0.45 * k;
      this.wingR.rotation.z = -0.45 * k;
    } else if (n === 'hurt') {
      const k = ease.bell(p);
      this.body.position.z = -0.25 * k;
      this.head.rotation.x = -0.25 * k;
    } else if (n === 'die') {
      const f = ease.inOut(p);
      this.body.position.y = -0.35 * f;
      this.body.rotation.z = 1.2 * f;
    }
  }
}

export function createMonsterA(id: MonsterId): Model | null {
  switch (id) {
    case 'slime': return new SlimeModel();
    case 'bat': return new BatModel();
    case 'goblin': return new GoblinModel();
    case 'wolf': return new WolfModel();
    case 'kingSlime': return new KingSlimeModel();
    case 'mushroom': return new MushroomModel();
    case 'killerBee': return new KillerBeeModel();
    case 'orc': return new OrcModel();
    case 'snake': return new SnakeModel();
    case 'treant': return new TreantModel();
    case 'scorpion': return new ScorpionModel();
    case 'mummy': return new MummyModel();
    case 'sandWorm': return new SandWormModel();
    case 'skeleton': return new SkeletonModel();
    case 'sphinx': return new SphinxModel();
    default: return null;
  }
}
