import * as THREE from 'three';
import {
  toon,
  toonUnique,
  toonGradient,
  addOutlines,
  shadowAll,
  mesh,
  box,
  sphere,
  cyl,
  cone,
  torus,
  lathe,
  extrude,
  joint,
} from './common';
import type { DecoKind, LandmarkKind, Theme, TileType } from './types';

export const TILE_TOP = 0.18;

export const THEME_STYLE: Record<
  Theme,
  {
    sky: number;
    fog: number;
    fogNear: number;
    fogFar: number;
    ground: number;
    ambient: number;
    sun: number;
    sunIntensity: number;
  }
> = {
  plains: {
    sky: 0x6ec6ff,
    fog: 0xb6e4ff,
    fogNear: 22,
    fogFar: 64,
    ground: 0x5cb84c,
    ambient: 0xdbeeff,
    sun: 0xfff6dc,
    sunIntensity: 2.2,
  },
  forest: {
    sky: 0x2c5a4a,
    fog: 0x487d68,
    fogNear: 16,
    fogFar: 48,
    ground: 0x2f6d3c,
    ambient: 0xa2dec0,
    sun: 0xe2ffb4,
    sunIntensity: 1.9,
  },
  desert: {
    sky: 0xf4aa56,
    fog: 0xfad692,
    fogNear: 20,
    fogFar: 60,
    ground: 0xe4b058,
    ambient: 0xffe4b5,
    sun: 0xfff2c6,
    sunIntensity: 2.5,
  },
  sea: {
    sky: 0x48bcf4,
    fog: 0x9ee2ff,
    fogNear: 22,
    fogFar: 66,
    ground: 0x1e84cc,
    ambient: 0xcaf0ff,
    sun: 0xfffbe2,
    sunIntensity: 2.35,
  },
  snow: {
    sky: 0x7ca6de,
    fog: 0xc8e0fa,
    fogNear: 18,
    fogFar: 54,
    ground: 0xe8f3ff,
    ambient: 0xdcedff,
    sun: 0xf4f9ff,
    sunIntensity: 2.1,
  },
  dark: {
    sky: 0x1e0e2e,
    fog: 0x38184c,
    fogNear: 15,
    fogFar: 46,
    ground: 0x261a32,
    ambient: 0xa076be,
    sun: 0xff9a72,
    sunIntensity: 1.95,
  },
};

// ----------------------------------------------------------------internal theme palettes

interface ThemePalette {
  slabBase: number;
  slabTop: number;
  slabTrim: number;
  slabAccent: number;
  stone: number;
  stoneDark: number;
  wood: number;
  woodDark: number;
  roofA: number;
  roofB: number;
  wall: number;
  foliageA: number;
  foliageB: number;
  crystal: number;
  crystalGlow: number;
  cliffTop: number;
  cliffMid: number;
  cliffDeep: number;
  hillHigh: number;
}

const PAL: Record<Theme, ThemePalette> = {
  plains: {
    slabBase: 0x8b8579,
    slabTop: 0xdcd5c4,
    slabTrim: 0xb9b09c,
    slabAccent: 0x5cc44c,
    stone: 0x9ea4ad,
    stoneDark: 0x6e747e,
    wood: 0x8d5b34,
    woodDark: 0x5d391e,
    roofA: 0xd9483b,
    roofB: 0x3a78d8,
    wall: 0xf4ead4,
    foliageA: 0x49b848,
    foliageB: 0x6ad456,
    crystal: 0x4ae8c0,
    crystalGlow: 0x188870,
    cliffTop: 0x4ca640,
    cliffMid: 0x9c7448,
    cliffDeep: 0x6b4e32,
    hillHigh: 0x7be05c,
  },
  forest: {
    slabBase: 0x4a3626,
    slabTop: 0x7b9272,
    slabTrim: 0x5a7054,
    slabAccent: 0x4ec454,
    stone: 0x6e7f72,
    stoneDark: 0x46544a,
    wood: 0x6b4428,
    woodDark: 0x422816,
    roofA: 0x2f8f5b,
    roofB: 0xc84a58,
    wall: 0xd6ccb0,
    foliageA: 0x247a42,
    foliageB: 0x3da658,
    crystal: 0x5effa8,
    crystalGlow: 0x188a52,
    cliffTop: 0x296638,
    cliffMid: 0x58422c,
    cliffDeep: 0x38281a,
    hillHigh: 0x449852,
  },
  desert: {
    slabBase: 0xbe823a,
    slabTop: 0xf0c678,
    slabTrim: 0xd99e4c,
    slabAccent: 0x2878c4,
    stone: 0xdca862,
    stoneDark: 0xa47034,
    wood: 0x9b6838,
    woodDark: 0x694220,
    roofA: 0xe8a838,
    roofB: 0x2a82c4,
    wall: 0xf5dcb0,
    foliageA: 0x58a844,
    foliageB: 0x78c454,
    crystal: 0xffba38,
    crystalGlow: 0x9a5808,
    cliffTop: 0xd89e48,
    cliffMid: 0xb86e34,
    cliffDeep: 0x7e4620,
    hillHigh: 0xf8d584,
  },
  sea: {
    slabBase: 0x684222,
    slabTop: 0x9e6c3e,
    slabTrim: 0x84562e,
    slabAccent: 0xdcc28a,
    stone: 0x8ea4b4,
    stoneDark: 0x5c7284,
    wood: 0x98663a,
    woodDark: 0x623e20,
    roofA: 0x2e8ee0,
    roofB: 0xe85248,
    wall: 0xf4f6fa,
    foliageA: 0x38b858,
    foliageB: 0x62d86a,
    crystal: 0x3ce4ff,
    crystalGlow: 0x107a98,
    cliffTop: 0xebd08c,
    cliffMid: 0x8a7e6e,
    cliffDeep: 0x4c5868,
    hillHigh: 0x58c458,
  },
  snow: {
    slabBase: 0x5a8cc8,
    slabTop: 0xc2ecff,
    slabTrim: 0x8ac4f2,
    slabAccent: 0xf6fbff,
    stone: 0x9eb4cc,
    stoneDark: 0x687e98,
    wood: 0x765038,
    woodDark: 0x4a3020,
    roofA: 0x4878b8,
    roofB: 0xc84858,
    wall: 0xeef4fc,
    foliageA: 0x2c6e62,
    foliageB: 0x3e8c7c,
    crystal: 0x9cf0ff,
    crystalGlow: 0x2a8eb8,
    cliffTop: 0xdceeff,
    cliffMid: 0x6c88ac,
    cliffDeep: 0x445a78,
    hillHigh: 0xffffff,
  },
  dark: {
    slabBase: 0x20162b,
    slabTop: 0x3a2a4c,
    slabTrim: 0xc6923a,
    slabAccent: 0xd82848,
    stone: 0x423254,
    stoneDark: 0x241932,
    wood: 0x3e2838,
    woodDark: 0x241422,
    roofA: 0x8c1e3c,
    roofB: 0x4e2872,
    wall: 0x4c3a60,
    foliageA: 0x4c2e54,
    foliageB: 0x72386c,
    crystal: 0xf02868,
    crystalGlow: 0x8e1040,
    cliffTop: 0x322040,
    cliffMid: 0x22152e,
    cliffDeep: 0x140b1c,
    hillHigh: 0x4e3264,
  },
};

function markGlow<T extends THREE.Object3D>(obj: T): T {
  obj.traverse((o) => {
    o.userData.noOutline = true;
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = false;
      o.receiveShadow = false;
    }
  });
  return obj;
}

function markNoOutline<T extends THREE.Object3D>(obj: T): T {
  obj.traverse((o) => {
    o.userData.noOutline = true;
  });
  return obj;
}

function makeSeededRand(seed: number): () => number {
  let s = seed | 0 || 1234567;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) % 100000) / 100000;
  };
}

function addFlameCluster(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  scale = 1,
  outerColor = 0xff5a18,
  innerColor = 0xffe44a,
): THREE.Group {
  const g = joint(parent, x, y, z);
  const outer = cone(0.08 * scale, 0.22 * scale, toon(outerColor, { emissive: outerColor, emissiveIntensity: 0.7 }), 8);
  outer.position.y = 0.1 * scale;
  g.add(outer);
  const inner = cone(0.048 * scale, 0.15 * scale, toon(innerColor, { emissive: innerColor, emissiveIntensity: 0.85 }), 7);
  inner.position.set(0, 0.08 * scale, 0.01 * scale);
  g.add(inner);
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3 + 0.4;
    const tongue = cone(0.036 * scale, 0.12 * scale, toon(outerColor, { emissive: outerColor, emissiveIntensity: 0.65 }), 6);
    tongue.position.set(Math.cos(a) * 0.04 * scale, 0.06 * scale, Math.sin(a) * 0.04 * scale);
    tongue.rotation.z = -Math.cos(a) * 0.28;
    tongue.rotation.x = Math.sin(a) * 0.28;
    g.add(tongue);
  }
  return markGlow(g);
}

// ============================================================================
// 3. BOARD TILES
// ============================================================================

function buildTileSlab(group: THREE.Group, theme: Theme) {
  const p = PAL[theme];

  if (theme === 'sea') {
    // Wooden pier frame + 5 top deck planks + 4 corner pilings with rope wraps
    const frame = box(0.88, 0.11, 0.88, toon(p.slabBase), 0.025);
    frame.position.y = 0.085;
    group.add(frame);

    const beamL = box(0.91, 0.05, 0.08, toon(p.woodDark), 0.01);
    beamL.position.set(0, 0.11, -0.37);
    group.add(beamL);
    const beamR = beamL.clone();
    beamR.position.z = 0.37;
    group.add(beamR);

    for (let i = 0; i < 5; i++) {
      const z = -0.344 + i * 0.172;
      const col = i % 2 === 0 ? p.slabTop : p.slabTrim;
      const plank = box(0.88, 0.048, 0.156, toon(col), 0.012);
      plank.position.set(0, TILE_TOP - 0.024, z);
      group.add(plank);

      for (const sx of [-0.37, 0.37]) {
        const nail = cyl(0.012, 0.012, 0.01, toon(0x3a3e48), 6);
        nail.position.set(sx, TILE_TOP + 0.002, z);
        nail.userData.noOutline = true;
        group.add(nail);
      }
    }

    for (const sx of [-0.4, 0.4]) {
      for (const sz of [-0.4, 0.4]) {
        const post = cyl(0.055, 0.05, 0.49, toon(p.woodDark), 10);
        post.position.set(sx, -0.035, sz);
        group.add(post);

        const cap = cyl(0.058, 0.058, 0.022, toon(p.slabTop), 10);
        cap.position.set(sx, 0.215, sz);
        group.add(cap);

        const rope = torus(0.056, 0.014, toon(p.slabAccent));
        rope.rotation.x = Math.PI / 2;
        rope.position.set(sx, 0.165, sz);
        rope.userData.noOutline = true;
        group.add(rope);
      }
    }
    return;
  }

  // Standard chunky 2-tier beveled slab with top strictly at y = TILE_TOP (0.18)
  const lower = box(0.92, 0.10, 0.92, toon(p.slabBase), 0.035);
  lower.position.y = 0.05;
  group.add(lower);

  const upper = box(0.85, 0.10, 0.85, toon(p.slabTop), 0.03);
  upper.position.y = TILE_TOP - 0.05; // top = 0.18
  group.add(upper);

  if (theme === 'plains') {
    // Sculpted corner cobbles + tiny grass tufts
    const corners: [number, number][] = [[-0.36, -0.36], [0.36, -0.36], [-0.36, 0.36], [0.36, 0.36]];
    corners.forEach(([cx, cz], idx) => {
      const cobble = box(0.14, 0.022, 0.14, toon(p.slabTrim), 0.008);
      cobble.position.set(cx, TILE_TOP - 0.007, cz);
      cobble.userData.noOutline = true;
      group.add(cobble);
      if (idx === 0 || idx === 3) {
        const tuft = sphere(0.045, toon(p.slabAccent), 8, 6);
        tuft.scale.set(1.2, 0.65, 1.0);
        tuft.position.set(cx * 1.08, 0.11, cz * 1.08);
        tuft.userData.noOutline = true;
        group.add(tuft);
      }
    });
  } else if (theme === 'forest') {
    // Lush moss cushions along corners + tiny mushroom on one corner
    for (const [cx, cz] of [[-0.38, -0.35], [0.37, 0.36], [-0.35, 0.38]] as [number, number][]) {
      const moss = sphere(0.068, toon(p.slabAccent), 10, 7);
      moss.scale.set(1.3, 0.42, 1.1);
      moss.position.set(cx, TILE_TOP - 0.005, cz);
      moss.userData.noOutline = true;
      group.add(moss);
    }
    const stem = cyl(0.014, 0.018, 0.045, toon(0xf2ead8), 7);
    stem.position.set(0.38, TILE_TOP + 0.02, -0.38);
    stem.userData.noOutline = true;
    group.add(stem);
    const cap = sphere(0.036, toon(0xe84855), 9, 7);
    cap.scale.set(1, 0.6, 1);
    cap.position.set(0.38, TILE_TOP + 0.045, -0.38);
    cap.userData.noOutline = true;
    group.add(cap);
  } else if (theme === 'desert') {
    // Sandstone gold/lapis corner inlays
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const trim = box(0.13, 0.025, 0.13, toon(0xeab63e), 0.006);
        trim.position.set(sx * 0.36, TILE_TOP - 0.008, sz * 0.36);
        trim.userData.noOutline = true;
        group.add(trim);
        const gem = box(0.06, 0.028, 0.06, toon(p.slabAccent), 0.004);
        gem.position.set(sx * 0.36, TILE_TOP - 0.007, sz * 0.36);
        gem.userData.noOutline = true;
        group.add(gem);
      }
    }
  } else if (theme === 'snow') {
    // Fluffy snow drift corners + side icicles
    for (const [cx, cz] of [[-0.35, -0.35], [0.35, -0.36], [0.36, 0.35], [-0.36, 0.34]] as [number, number][]) {
      const drift = sphere(0.072, toon(p.slabAccent), 10, 8);
      drift.scale.set(1.25, 0.38, 1.2);
      drift.position.set(cx, TILE_TOP - 0.004, cz);
      drift.userData.noOutline = true;
      group.add(drift);
    }
    for (let i = -1; i <= 1; i++) {
      const ic = cone(0.024, 0.085, toon(0xaee8ff), 6);
      ic.rotation.x = Math.PI;
      ic.position.set(i * 0.22, 0.075, 0.445);
      ic.userData.noOutline = true;
      group.add(ic);
    }
  } else if (theme === 'dark') {
    // Gold/crimson corner brackets + glowing magma base seam
    const seam = box(0.89, 0.022, 0.89, toon(0xff3824, { emissive: 0xd81e10, emissiveIntensity: 0.65 }));
    seam.position.y = 0.095;
    markGlow(seam);
    group.add(seam);

    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const bracket = box(0.13, 0.12, 0.13, toon(p.slabTrim), 0.012);
        bracket.position.set(sx * 0.39, 0.122, sz * 0.39);
        group.add(bracket);
        const spike = cone(0.03, 0.065, toon(p.slabTrim), 6);
        spike.position.set(sx * 0.4, TILE_TOP + 0.03, sz * 0.4);
        spike.userData.noOutline = true;
        group.add(spike);
      }
    }
  }
}

function addCenterDisc(group: THREE.Group, color: number, rimColor?: number, radius = 0.30, emissive?: number) {
  if (rimColor !== undefined) {
    const rim = cyl(radius + 0.035, radius + 0.04, 0.012, toon(rimColor), 20);
    rim.position.y = TILE_TOP - 0.003;
    rim.userData.noOutline = true;
    group.add(rim);
  }
  const disc = cyl(
    radius,
    radius,
    0.014,
    toon(color, emissive !== undefined ? { emissive, emissiveIntensity: 0.45 } : {}),
    20,
  );
  disc.position.y = TILE_TOP - 0.001;
  disc.userData.noOutline = true;
  group.add(disc);
}

export function createTile(type: TileType, theme: Theme): THREE.Group {
  const group = new THREE.Group();
  const p = PAL[theme];
  buildTileSlab(group, theme);

  const updaters: ((dt: number, t: number) => void)[] = [];

  // Selection highlight ring (initially hidden)
  const hlGroup = new THREE.Group();
  hlGroup.position.y = TILE_TOP + 0.012;
  hlGroup.visible = false;
  const hlMat = toonUnique(0xffee44, {
    emissive: 0xffcc22,
    emissiveIntensity: 0.9,
    transparent: true,
    opacity: 0.92,
  });
  const outerRing = torus(0.39, 0.026, hlMat);
  outerRing.rotation.x = Math.PI / 2;
  hlGroup.add(outerRing);
  const innerRing = torus(0.32, 0.014, hlMat);
  innerRing.rotation.x = Math.PI / 2;
  hlGroup.add(innerRing);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const pip = cone(0.038, 0.075, hlMat, 4);
    pip.rotation.x = Math.PI / 2;
    pip.rotation.z = -a + Math.PI;
    pip.position.set(Math.cos(a) * 0.42, 0.008, Math.sin(a) * 0.42);
    hlGroup.add(pip);
  }
  markGlow(hlGroup);
  group.add(hlGroup);

  let hlActive = false;
  group.userData.setHighlight = (on: boolean, color?: number) => {
    hlActive = on;
    hlGroup.visible = on;
    if (color !== undefined) {
      hlMat.color.setHex(color);
      hlMat.emissive.setHex(color);
    }
    if (on) {
      hlGroup.scale.setScalar(1);
      hlMat.opacity = 0.9;
    }
  };
  updaters.push((_dt, t) => {
    if (!hlActive) return;
    const s = 1 + 0.045 * Math.sin(t * 6.5);
    hlGroup.scale.set(s, 1, s);
    hlGroup.rotation.y = t * 0.6;
    hlMat.opacity = 0.72 + 0.25 * Math.sin(t * 6.5);
  });

  // Default safe no-ops overridden by specific tile types
  group.userData.setGateOpen = (_open: boolean) => {};
  group.userData.setCleared = (_cleared: boolean) => {};

  // ---- Per-TileType relief inlays + 3D corner/arch props ----
  switch (type) {
    case 'start': {
      addCenterDisc(group, 0x2f88e8, 0xf6c844, 0.30, 0x103868);
      // 4-point golden compass star flush on inlay
      for (let i = 0; i < 2; i++) {
        const bar = box(0.38, 0.012, 0.07, toon(0xffe05a), 0.01);
        bar.position.y = TILE_TOP + 0.003;
        bar.rotation.y = (i * Math.PI) / 2;
        bar.userData.noOutline = true;
        group.add(bar);
      }
      const hub = cyl(0.07, 0.07, 0.016, toon(0xffffff), 12);
      hub.position.y = TILE_TOP + 0.005;
      hub.userData.noOutline = true;
      group.add(hub);

      // Twin banner pillars on back corners
      const banners: THREE.Object3D[] = [];
      for (const sx of [-1, 1]) {
        const px = sx * 0.36;
        const pz = -0.32;
        const ped = box(0.13, 0.08, 0.13, toon(p.stoneDark), 0.015);
        ped.position.set(px, TILE_TOP + 0.04, pz);
        group.add(ped);

        const pole = cyl(0.022, 0.026, 0.58, toon(0xd8a838), 8);
        pole.position.set(px, TILE_TOP + 0.35, pz);
        group.add(pole);

        const finial = sphere(0.042, toon(0xffe055), 10, 8);
        finial.position.set(px, TILE_TOP + 0.66, pz);
        group.add(finial);

        const flagPivot = joint(group, px, TILE_TOP + 0.56, pz);
        const flag = extrude(
          [
            [0, 0],
            [sx * 0.22, -0.02],
            [sx * 0.17, -0.09],
            [sx * 0.22, -0.16],
            [0, -0.18],
          ],
          0.02,
          toon(0x2e78e8),
          0.004,
        );
        flagPivot.add(flag);
        const stripe = box(0.12, 0.032, 0.026, toon(0xffd84a));
        stripe.position.set(sx * 0.08, -0.09, 0);
        stripe.userData.noOutline = true;
        flagPivot.add(stripe);
        banners.push(flagPivot);
      }
      updaters.push((_dt, t) => {
        banners.forEach((b, idx) => {
          b.rotation.y = Math.sin(t * 3.4 + idx * 1.4) * 0.22;
        });
      });
      break;
    }

    case 'plain': {
      // Subtle road medallion so special tiles pop
      const ring = cyl(0.24, 0.25, 0.01, toon(p.slabTrim), 16);
      ring.position.y = TILE_TOP - 0.002;
      ring.userData.noOutline = true;
      group.add(ring);
      const inner = cyl(0.18, 0.18, 0.012, toon(p.slabTop), 16);
      inner.position.y = TILE_TOP - 0.001;
      inner.userData.noOutline = true;
      group.add(inner);
      break;
    }

    case 'monster': {
      addCenterDisc(group, 0xd82e38, 0x5c1824, 0.30, 0x48080c);
      // Crossed blades relief on pad
      for (const s of [-1, 1]) {
        const blade = box(0.36, 0.012, 0.048, toon(0xf4e8de), 0.008);
        blade.position.y = TILE_TOP + 0.003;
        blade.rotation.y = s * (Math.PI / 4);
        blade.userData.noOutline = true;
        group.add(blade);
      }
      // Horned mini-skull & danger spikes at back edge
      const skullG = joint(group, 0, TILE_TOP + 0.11, -0.33);
      const cranium = sphere(0.095, toon(0xf2ead8), 12, 10);
      cranium.scale.set(1.05, 0.95, 0.9);
      skullG.add(cranium);
      const jaw = box(0.10, 0.055, 0.08, toon(0xe6dcc6), 0.015);
      jaw.position.set(0, -0.065, 0.02);
      skullG.add(jaw);
      for (const sx of [-1, 1]) {
        const eyeSock = sphere(0.026, toon(0xff2828, { emissive: 0xff1818, emissiveIntensity: 0.8 }), 8, 6);
        eyeSock.position.set(sx * 0.036, -0.005, 0.075);
        markGlow(eyeSock);
        skullG.add(eyeSock);

        const horn = cone(0.03, 0.11, toon(0x52464e), 7);
        horn.position.set(sx * 0.095, 0.055, -0.01);
        horn.rotation.z = -sx * 0.65;
        skullG.add(horn);

        // Corner spikes
        const sp = cone(0.042, 0.13, toon(0x4a3e4c), 6);
        sp.position.set(sx * 0.35, TILE_TOP + 0.065, -0.32);
        sp.rotation.z = -sx * 0.18;
        group.add(sp);
      }
      break;
    }

    case 'treasure': {
      const carpetMat = toonUnique(0xe0961e, { emissive: 0x4a2800, emissiveIntensity: 0.35 });
      const rim = cyl(0.32, 0.33, 0.012, toon(0xffe066), 20);
      rim.position.y = TILE_TOP - 0.003;
      rim.userData.noOutline = true;
      group.add(rim);
      const pad = cyl(0.28, 0.28, 0.014, carpetMat, 20);
      pad.position.y = TILE_TOP - 0.001;
      pad.userData.noOutline = true;
      group.add(pad);

      // Ornate RPG chest positioned toward back so center standing spot stays clear
      const chest = joint(group, 0, TILE_TOP, -0.24);
      const baseBox = box(0.31, 0.13, 0.21, toon(0x8e4b22), 0.018);
      baseBox.position.y = 0.065;
      chest.add(baseBox);

      for (const sx of [-0.11, 0.11]) {
        const strap = box(0.036, 0.136, 0.222, toon(0xf2c238), 0.006);
        strap.position.set(sx, 0.066, 0);
        chest.add(strap);
      }
      const trimBot = box(0.324, 0.03, 0.224, toon(0xdca828), 0.006);
      trimBot.position.y = 0.018;
      chest.add(trimBot);

      // Loot inside chest (revealed/hidden on clear)
      const loot = joint(chest, 0, 0.115, 0);
      for (let i = 0; i < 5; i++) {
        const coin = cyl(0.032, 0.032, 0.018, toon(0xffe048, { emissive: 0x886000, emissiveIntensity: 0.4 }), 10);
        coin.position.set((i - 2) * 0.042, 0.01 + (i % 2) * 0.012, (i % 2 === 0 ? -1 : 1) * 0.025);
        coin.userData.noOutline = true;
        loot.add(coin);
      }
      const ruby = sphere(0.038, toon(0xff2858, { emissive: 0xb01030, emissiveIntensity: 0.6 }), 8, 6);
      ruby.position.set(0, 0.035, 0.01);
      ruby.userData.noOutline = true;
      loot.add(ruby);

      // Hinged barrel lid at back edge of chest (z = -0.105)
      const lidPivot = joint(chest, 0, 0.13, -0.105);
      const lidWood = cyl(0.105, 0.105, 0.31, toon(0x9c5528), 12);
      lidWood.rotation.z = Math.PI / 2;
      lidWood.scale.set(0.75, 1, 1);
      lidWood.position.set(0, 0.01, 0.105);
      lidPivot.add(lidWood);
      for (const sx of [-0.11, 0.11]) {
        const lidStrap = cyl(0.111, 0.111, 0.038, toon(0xf2c238), 12);
        lidStrap.rotation.z = Math.PI / 2;
        lidStrap.scale.set(0.76, 1, 1);
        lidStrap.position.set(sx, 0.01, 0.105);
        lidPivot.add(lidStrap);
      }
      const clasp = box(0.065, 0.07, 0.03, toon(0xffe055), 0.008);
      clasp.position.set(0, -0.005, 0.215);
      lidPivot.add(clasp);

      group.userData.setCleared = (cleared: boolean) => {
        lidPivot.rotation.x = cleared ? -1.15 : 0;
        loot.visible = !cleared;
        carpetMat.color.setHex(cleared ? 0x8e7858 : 0xe0961e);
        carpetMat.emissiveIntensity = cleared ? 0 : 0.35;
      };
      break;
    }

    case 'shop': {
      addCenterDisc(group, 0xe87424, 0xffd84c, 0.29);
      // Coin emblem in center
      const coin = cyl(0.13, 0.13, 0.014, toon(0xffe04e), 16);
      coin.position.y = TILE_TOP + 0.003;
      coin.userData.noOutline = true;
      group.add(coin);
      const slot = box(0.035, 0.016, 0.12, toon(0xb87814));
      slot.position.y = TILE_TOP + 0.005;
      slot.userData.noOutline = true;
      group.add(slot);

      // Market stall awning on back edge + crate & potion on corner
      for (const sx of [-0.34, 0.34]) {
        const post = cyl(0.025, 0.028, 0.58, toon(p.woodDark), 8);
        post.position.set(sx, TILE_TOP + 0.29, -0.34);
        group.add(post);
      }
      const roof = joint(group, 0, TILE_TOP + 0.58, -0.30);
      roof.rotation.x = 0.28;
      for (let i = 0; i < 5; i++) {
        const stripe = box(
          0.15,
          0.038,
          0.26,
          toon(i % 2 === 0 ? 0xe63b38 : 0xfff4dc),
          0.008,
        );
        stripe.position.set((i - 2) * 0.148, 0, 0);
        roof.add(stripe);
      }
      // Mini merchant crate + blue potion at back-right corner
      const crate = box(0.14, 0.12, 0.14, toon(0xa86e38), 0.014);
      crate.position.set(0.32, TILE_TOP + 0.06, -0.22);
      group.add(crate);
      const flask = sphere(0.042, toon(0x38b8ff, { emissive: 0x105898, emissiveIntensity: 0.4 }), 10, 8);
      flask.position.set(0.32, TILE_TOP + 0.155, -0.22);
      group.add(flask);
      const cork = cyl(0.016, 0.016, 0.03, toon(0xd8a868), 7);
      cork.position.set(0.32, TILE_TOP + 0.195, -0.22);
      cork.userData.noOutline = true;
      group.add(cork);
      break;
    }

    case 'inn': {
      addCenterDisc(group, 0x42a858, 0xf8ecd0, 0.29);
      // Cozy heart/pillow cross emblem
      const h1 = box(0.20, 0.014, 0.07, toon(0xfff6e2), 0.01);
      h1.position.y = TILE_TOP + 0.003;
      h1.userData.noOutline = true;
      group.add(h1);
      const h2 = box(0.07, 0.014, 0.20, toon(0xfff6e2), 0.01);
      h2.position.y = TILE_TOP + 0.003;
      h2.userData.noOutline = true;
      group.add(h2);

      // Cute wooden Inn lamppost + hanging crescent-moon signboard at back
      const post = cyl(0.032, 0.038, 0.64, toon(p.woodDark), 8);
      post.position.set(-0.33, TILE_TOP + 0.32, -0.32);
      group.add(post);
      const arm = box(0.36, 0.04, 0.04, toon(p.woodDark), 0.008);
      arm.position.set(-0.18, TILE_TOP + 0.60, -0.32);
      group.add(arm);

      const signPivot = joint(group, -0.14, TILE_TOP + 0.58, -0.32);
      const signBoard = box(0.22, 0.16, 0.032, toon(0x9a6234), 0.012);
      signBoard.position.y = -0.11;
      signPivot.add(signBoard);
      const moon = torus(0.042, 0.015, toon(0xffe258, { emissive: 0x997000, emissiveIntensity: 0.4 }), Math.PI * 1.35);
      moon.position.set(0.01, -0.11, 0.02);
      moon.rotation.z = 0.6;
      moon.userData.noOutline = true;
      signPivot.add(moon);

      // Warm lantern on opposite corner
      const lanternPole = cyl(0.022, 0.026, 0.36, toon(0x3a3642), 8);
      lanternPole.position.set(0.34, TILE_TOP + 0.18, -0.32);
      group.add(lanternPole);
      const bulb = box(0.085, 0.11, 0.085, toon(0xffcf58, { emissive: 0xff9a22, emissiveIntensity: 0.85 }), 0.015);
      bulb.position.set(0.34, TILE_TOP + 0.39, -0.32);
      markGlow(bulb);
      group.add(bulb);
      const lCap = cone(0.072, 0.06, toon(0x3a3642), 4);
      lCap.rotation.y = Math.PI / 4;
      lCap.position.set(0.34, TILE_TOP + 0.47, -0.32);
      group.add(lCap);

      updaters.push((_dt, t) => {
        signPivot.rotation.z = Math.sin(t * 2.2) * 0.08;
      });
      break;
    }

    case 'spring': {
      // Carved stone fountain rim + glowing aqua water pool
      const basinRim = torus(0.32, 0.032, toon(p.stone));
      basinRim.rotation.x = Math.PI / 2;
      basinRim.scale.z = 0.7;
      basinRim.position.y = TILE_TOP + 0.012;
      group.add(basinRim);

      const waterMat = toonUnique(0x3ce2f4, { emissive: 0x1688a8, emissiveIntensity: 0.55 });
      const pool = cyl(0.30, 0.30, 0.014, waterMat, 22);
      pool.position.y = TILE_TOP + 0.002;
      pool.userData.noOutline = true;
      group.add(pool);

      // Fountain spout statue on back rim
      const spoutPed = cyl(0.08, 0.10, 0.22, toon(p.stone), 10);
      spoutPed.position.set(0, TILE_TOP + 0.11, -0.33);
      group.add(spoutPed);
      const bowl = lathe(
        [
          [0.02, 0],
          [0.13, 0.03],
          [0.14, 0.07],
          [0.10, 0.07],
          [0.02, 0.03],
        ],
        toon(0xeef4f8),
        14,
      );
      bowl.position.set(0, TILE_TOP + 0.21, -0.33);
      group.add(bowl);

      const stream = cyl(0.028, 0.042, 0.20, toon(0x7af4ff, { emissive: 0x28b8d8, emissiveIntensity: 0.7 }), 8);
      stream.position.set(0, TILE_TOP + 0.13, -0.24);
      stream.rotation.x = 0.32;
      markGlow(stream);
      group.add(stream);

      // Rising healing droplets
      const drops: THREE.Mesh[] = [];
      for (let i = 0; i < 4; i++) {
        const d = sphere(0.026, toon(0x9affff, { emissive: 0x48e8ff, emissiveIntensity: 0.85 }), 8, 6);
        markGlow(d);
        group.add(d);
        drops.push(d);
      }
      updaters.push((_dt, t) => {
        drops.forEach((d, i) => {
          const ph = (t * 0.9 + i * 0.25) % 1;
          const a = i * 1.6 + t * 1.1;
          d.position.set(Math.cos(a) * 0.16, TILE_TOP + 0.05 + ph * 0.28, Math.sin(a) * 0.16);
          d.scale.setScalar(1 - ph * 0.55);
        });
        waterMat.emissiveIntensity = 0.45 + 0.2 * Math.sin(t * 3.5);
      });
      break;
    }

    case 'trap': {
      addCenterDisc(group, 0x2c2434, 0xd83a68, 0.30);
      // Iron grate slots
      for (let i = -1; i <= 1; i++) {
        const slot = box(0.34, 0.014, 0.035, toon(0x140e1a));
        slot.position.set(0, TILE_TOP + 0.003, i * 0.09);
        slot.userData.noOutline = true;
        group.add(slot);
      }
      // 4 metallic corner spike clusters
      const spikes: THREE.Mesh[] = [];
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const collar = cyl(0.065, 0.075, 0.03, toon(0x4a4254), 8);
          collar.position.set(sx * 0.33, TILE_TOP + 0.012, sz * 0.33);
          group.add(collar);

          const sp = cone(0.042, 0.14, toon(0xd8e0ec), 6);
          sp.position.set(sx * 0.33, TILE_TOP + 0.085, sz * 0.33);
          group.add(sp);
          spikes.push(sp);
        }
      }
      updaters.push((_dt, t) => {
        const pulse = Math.max(0, Math.sin(t * 3.2));
        spikes.forEach((s) => {
          s.position.y = TILE_TOP + 0.065 + pulse * 0.035;
        });
      });
      break;
    }

    case 'warp': {
      addCenterDisc(group, 0x3b1e6e, 0x9e54ff, 0.32, 0x240c48);

      const runeSpin = joint(group, 0, TILE_TOP + 0.008, 0);
      const ringA = torus(0.25, 0.014, toon(0x66f2ff, { emissive: 0x38d8ff, emissiveIntensity: 0.9 }));
      ringA.rotation.x = Math.PI / 2;
      runeSpin.add(ringA);
      // Interlocking hexagram triangles
      for (let k = 0; k < 2; k++) {
        const tri = torus(0.19, 0.012, toon(0xd488ff, { emissive: 0xa848ff, emissiveIntensity: 0.85 }));
        tri.geometry.dispose();
        tri.geometry = new THREE.TorusGeometry(0.19, 0.012, 6, 3);
        tri.rotation.x = Math.PI / 2;
        tri.rotation.z = k * (Math.PI / 3);
        runeSpin.add(tri);
      }
      markGlow(runeSpin);

      // 4 floating arcane crystals at corners
      const crystals: THREE.Mesh[] = [];
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const c = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.055, 0),
            toon(0x6cf4ff, { emissive: 0x2ab8ff, emissiveIntensity: 0.7 }),
          );
          c.scale.set(0.75, 1.45, 0.75);
          c.position.set(sx * 0.34, TILE_TOP + 0.16, sz * 0.34);
          group.add(c);
          crystals.push(c);
        }
      }
      updaters.push((_dt, t) => {
        runeSpin.rotation.y = t * 1.35;
        crystals.forEach((c, idx) => {
          c.position.y = TILE_TOP + 0.16 + Math.sin(t * 3.2 + idx * 1.5) * 0.035;
          c.rotation.y = t * 1.8 + idx;
        });
      });
      break;
    }

    case 'event': {
      addCenterDisc(group, 0x9442e0, 0xffe048, 0.29, 0x381068);
      // 4 corner star studs
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const stud = cyl(0.04, 0.045, 0.025, toon(0xffe048), 6);
          stud.position.set(sx * 0.33, TILE_TOP + 0.01, sz * 0.33);
          stud.userData.noOutline = true;
          group.add(stud);
        }
      }
      // Sculpted 3D "?" standing at back edge
      const qMark = joint(group, 0, TILE_TOP + 0.28, -0.31);
      const qMat = toon(0xffe042, { emissive: 0x7a5200, emissiveIntensity: 0.35 });
      const hook = torus(0.095, 0.036, qMat, Math.PI * 1.45);
      hook.rotation.z = -0.55;
      hook.position.set(0, 0.11, 0);
      qMark.add(hook);
      const stem = box(0.068, 0.10, 0.068, qMat, 0.02);
      stem.position.set(0.01, -0.02, 0);
      qMark.add(stem);
      const dot = sphere(0.044, qMat, 10, 8);
      dot.position.set(0.01, -0.13, 0);
      qMark.add(dot);

      updaters.push((_dt, t) => {
        qMark.position.y = TILE_TOP + 0.28 + Math.sin(t * 3.0) * 0.035;
        qMark.rotation.y = Math.sin(t * 1.8) * 0.22;
      });
      break;
    }

    case 'diceman': {
      addCenterDisc(group, 0x26ba92, 0xffe05a, 0.29);

      // Cute chunky 3D rounded Die perched on back pedestal
      const ped = cyl(0.11, 0.13, 0.05, toon(0xeab838), 12);
      ped.position.set(0, TILE_TOP + 0.025, -0.30);
      group.add(ped);

      const diePivot = joint(group, 0, TILE_TOP + 0.21, -0.30);
      const dieCube = box(0.22, 0.22, 0.22, toon(0xfafaff), 0.038);
      diePivot.add(dieCube);

      // Red "1" pip on front (+Z), black pips on top (+Y: 2 pips) and right (+X: 3 pips)
      const pip1 = cyl(0.038, 0.038, 0.012, toon(0xe62832), 12);
      pip1.rotation.x = Math.PI / 2;
      pip1.position.set(0, 0, 0.108);
      pip1.userData.noOutline = true;
      diePivot.add(pip1);

      for (const s of [-1, 1]) {
        const pTop = cyl(0.022, 0.022, 0.012, toon(0x1e1a28), 10);
        pTop.position.set(s * 0.05, 0.108, s * 0.05);
        pTop.userData.noOutline = true;
        diePivot.add(pTop);
      }
      for (const s of [-1, 0, 1]) {
        const pSide = cyl(0.02, 0.02, 0.012, toon(0x1e1a28), 10);
        pSide.rotation.z = Math.PI / 2;
        pSide.position.set(0.108, s * 0.055, -s * 0.055);
        pSide.userData.noOutline = true;
        diePivot.add(pSide);
      }
      // Cute little golden feet & antenna
      for (const sx of [-0.055, 0.055]) {
        const foot = sphere(0.036, toon(0xe63838), 8, 6);
        foot.scale.set(1, 0.65, 1.35);
        foot.position.set(sx, -0.125, 0.02);
        diePivot.add(foot);
      }

      updaters.push((_dt, t) => {
        diePivot.position.y = TILE_TOP + 0.22 + Math.abs(Math.sin(t * 3.4)) * 0.045;
        diePivot.rotation.z = Math.sin(t * 3.4) * 0.12;
        diePivot.rotation.y = Math.sin(t * 1.7) * 0.25;
      });
      break;
    }

    case 'key': {
      addCenterDisc(group, 0xebb22c, 0xfff4bc, 0.29, 0x5c3c00);

      // Shrine altar at back + twin side colonnettes
      const altar = cyl(0.11, 0.14, 0.16, toon(p.stone), 12);
      altar.position.set(0, TILE_TOP + 0.08, -0.28);
      group.add(altar);
      const altarTop = box(0.24, 0.035, 0.24, toon(0xf6e6b8), 0.008);
      altarTop.position.set(0, TILE_TOP + 0.17, -0.28);
      group.add(altarTop);

      for (const sx of [-0.35, 0.35]) {
        const col = cyl(0.042, 0.05, 0.32, toon(p.stone), 10);
        col.position.set(sx, TILE_TOP + 0.16, -0.31);
        group.add(col);
        const orb = sphere(0.045, toon(p.crystal, { emissive: p.crystalGlow, emissiveIntensity: 0.75 }), 10, 8);
        orb.position.set(sx, TILE_TOP + 0.35, -0.31);
        group.add(orb);
      }

      // Floating ornate golden Stage Key (hidden when cleared)
      const keyHolder = joint(group, 0, TILE_TOP + 0.42, -0.28);
      const goldMat = toon(0xffd83a, { emissive: 0x8a5e00, emissiveIntensity: 0.45 });
      const bow = torus(0.082, 0.026, goldMat);
      bow.position.y = 0.11;
      keyHolder.add(bow);
      const keyGem = sphere(0.042, toon(p.crystal, { emissive: p.crystalGlow, emissiveIntensity: 0.85 }), 10, 8);
      keyGem.position.y = 0.11;
      keyHolder.add(keyGem);
      const shaft = cyl(0.022, 0.022, 0.22, goldMat, 8);
      shaft.position.y = -0.05;
      keyHolder.add(shaft);
      const tooth1 = box(0.065, 0.028, 0.025, goldMat, 0.004);
      tooth1.position.set(0.035, -0.10, 0);
      keyHolder.add(tooth1);
      const tooth2 = box(0.08, 0.032, 0.025, goldMat, 0.004);
      tooth2.position.set(0.042, -0.145, 0);
      keyHolder.add(tooth2);

      const halo = torus(0.15, 0.01, toon(0xfff49a, { emissive: 0xffd040, emissiveIntensity: 0.9 }));
      halo.rotation.x = Math.PI / 2;
      halo.position.y = -0.22;
      markGlow(halo);
      keyHolder.add(halo);

      let isCleared = false;
      group.userData.setCleared = (cleared: boolean) => {
        isCleared = cleared;
        keyHolder.visible = !cleared;
      };
      updaters.push((_dt, t) => {
        if (isCleared) return;
        keyHolder.rotation.y = t * 1.8;
        keyHolder.position.y = TILE_TOP + 0.42 + Math.sin(t * 3.0) * 0.04;
      });
      break;
    }

    case 'gate': {
      addCenterDisc(group, p.stoneDark, p.slabTrim, 0.28);

      // Tall straddling gate arch (inner width ~0.62, inner height ~1.22 above TILE_TOP -> y = 1.40)
      const pillarCol = theme === 'snow' ? 0x8ad4ff : theme === 'forest' ? p.woodDark : p.stone;
      const capCol = theme === 'desert' ? 0xf2c038 : theme === 'dark' ? 0xc82848 : p.slabTrim;

      for (const sx of [-0.38, 0.38]) {
        const base = box(0.16, 0.14, 0.24, toon(p.stoneDark), 0.018);
        base.position.set(sx, TILE_TOP + 0.07, 0);
        group.add(base);

        const col = box(0.13, 1.12, 0.18, toon(pillarCol), 0.02);
        col.position.set(sx, TILE_TOP + 0.66, 0);
        group.add(col);

        const cap = box(0.17, 0.09, 0.22, toon(capCol), 0.015);
        cap.position.set(sx, TILE_TOP + 1.24, 0);
        group.add(cap);
      }

      // Lintel & arched pediment overhead (y = 1.38 .. 1.62)
      const lintel = box(0.96, 0.15, 0.24, toon(pillarCol), 0.022);
      lintel.position.set(0, TILE_TOP + 1.34, 0);
      group.add(lintel);

      const crest = cone(0.22, 0.22, toon(capCol), 4);
      crest.rotation.y = Math.PI / 4;
      crest.scale.set(1.8, 1, 0.75);
      crest.position.set(0, TILE_TOP + 1.52, 0);
      group.add(crest);

      // Theme emblem on lintel front
      const emblemCol =
        theme === 'desert' ? 0x2890ff : theme === 'dark' ? 0xff2868 : theme === 'snow' ? 0xff6a28 : 0xffd844;
      const emblem = sphere(0.068, toon(emblemCol, { emissive: emblemCol, emissiveIntensity: 0.45 }), 12, 10);
      emblem.scale.z = 0.5;
      emblem.position.set(0, TILE_TOP + 1.35, 0.125);
      group.add(emblem);

      // Portcullis / barrier group controlled by setGateOpen(open)
      const barrier = joint(group, 0, TILE_TOP, 0);
      const barColor =
        theme === 'forest'
          ? 0x2e7438
          : theme === 'snow'
          ? 0x9eeaff
          : theme === 'sea'
          ? 0x38d8f0
          : theme === 'desert'
          ? 0xdca034
          : 0x424654;

      for (let i = -2; i <= 2; i++) {
        const bar = cyl(0.022, 0.022, 1.16, toon(barColor), 8);
        bar.position.set(i * 0.12, 0.60, 0);
        barrier.add(bar);
        const tip = cone(0.032, 0.08, toon(barColor), 6);
        tip.rotation.x = Math.PI;
        tip.position.set(i * 0.12, 0.05, 0);
        barrier.add(tip);
      }
      for (const by of [0.34, 0.78, 1.08]) {
        const cross = box(0.64, 0.045, 0.06, toon(barColor), 0.008);
        cross.position.set(0, by, 0);
        barrier.add(cross);
      }

      if (theme === 'dark' || theme === 'sea') {
        const fieldCol = theme === 'dark' ? 0xa838ff : 0x38e8ff;
        const field = box(
          0.62,
          1.14,
          0.025,
          toon(fieldCol, { emissive: fieldCol, emissiveIntensity: 0.65, transparent: true, opacity: 0.35 }),
        );
        field.position.y = 0.60;
        markGlow(field);
        barrier.add(field);
      }

      // Big padlock on center of closed gate
      const lockBody = box(0.14, 0.14, 0.09, toon(0xf0b828), 0.02);
      lockBody.position.set(0, 0.56, 0.035);
      barrier.add(lockBody);
      const shackle = torus(0.048, 0.018, toon(0xd8dde8), Math.PI);
      shackle.position.set(0, 0.63, 0.035);
      barrier.add(shackle);

      group.userData.setGateOpen = (open: boolean) => {
        barrier.visible = !open;
      };
      break;
    }

    case 'boss': {
      addCenterDisc(group, 0x260e1c, 0xd82838, 0.32, 0x580818);
      // Glowing crimson sigil star on floor
      for (let i = 0; i < 3; i++) {
        const runeBar = box(0.50, 0.012, 0.032, toon(0xff3a28, { emissive: 0xd81810, emissiveIntensity: 0.8 }));
        runeBar.position.y = TILE_TOP + 0.004;
        runeBar.rotation.y = (i * Math.PI) / 3;
        markGlow(runeBar);
        group.add(runeBar);
      }

      // Imposing Boss Archway straddling x = ±0.39, z = -0.08 (hero stands cleanly under arch)
      const archStone = theme === 'dark' ? 0x241634 : p.stoneDark;
      for (const sx of [-0.39, 0.39]) {
        const plinth = box(0.18, 0.16, 0.24, toon(0x1e1428), 0.02);
        plinth.position.set(sx, TILE_TOP + 0.08, -0.08);
        group.add(plinth);

        const col = cyl(0.072, 0.088, 1.22, toon(archStone), 10);
        col.position.set(sx, TILE_TOP + 0.72, -0.08);
        group.add(col);

        const hornTop = cone(0.065, 0.28, toon(0xc89a3c), 8);
        hornTop.position.set(sx * 1.08, TILE_TOP + 1.48, -0.08);
        hornTop.rotation.z = -sx * 0.38;
        group.add(hornTop);
      }

      const header = box(0.98, 0.18, 0.26, toon(archStone), 0.025);
      header.position.set(0, TILE_TOP + 1.38, -0.08);
      group.add(header);

      // Boss horned skull crest on arch apex
      const bossSkull = sphere(0.13, toon(0xf0e6d2), 12, 10);
      bossSkull.position.set(0, TILE_TOP + 1.48, 0.05);
      group.add(bossSkull);
      for (const sx of [-1, 1]) {
        const bEye = sphere(0.034, toon(0xff2222, { emissive: 0xff1111, emissiveIntensity: 0.95 }), 8, 6);
        bEye.position.set(sx * 0.048, TILE_TOP + 1.47, 0.16);
        markGlow(bEye);
        group.add(bEye);

        const bHorn = cone(0.045, 0.22, toon(0xd8a83c), 8);
        bHorn.position.set(sx * 0.16, TILE_TOP + 1.56, 0.04);
        bHorn.rotation.z = -sx * 0.75;
        group.add(bHorn);
      }

      // Twin flaming braziers at front corners
      const flames: THREE.Group[] = [];
      for (const sx of [-0.36, 0.36]) {
        const stand = cyl(0.065, 0.08, 0.18, toon(0x2e2636), 8);
        stand.position.set(sx, TILE_TOP + 0.09, 0.29);
        group.add(stand);
        const bowl = cyl(0.095, 0.055, 0.07, toon(0x463a52), 10);
        bowl.position.set(sx, TILE_TOP + 0.20, 0.29);
        group.add(bowl);

        const fCol = theme === 'dark' ? 0xc838ff : theme === 'snow' ? 0x38d8ff : 0xff5a18;
        const fIn = theme === 'dark' ? 0xff9aff : theme === 'snow' ? 0xd8ffff : 0xffe858;
        flames.push(addFlameCluster(group, sx, TILE_TOP + 0.22, 0.29, 0.95, fCol, fIn));
      }
      updaters.push((_dt, t) => {
        flames.forEach((f, idx) => {
          const s = 0.92 + 0.18 * Math.sin(t * 11 + idx * 2.1);
          f.scale.set(1 + 0.08 * Math.cos(t * 9 + idx), s, 1 + 0.08 * Math.sin(t * 8 + idx));
          f.rotation.y = t * 1.5 + idx;
        });
      });
      break;
    }
  }

  addOutlines(group, 0.015, 0.025);
  shadowAll(group, true);
  // Ensure glow/fire/highlight elements never cast shadows
  group.traverse((o) => {
    if (o.userData.noOutline && (o as THREE.Mesh).isMesh && (o as THREE.Mesh).material) {
      const mat = (o as THREE.Mesh).material as THREE.MeshToonMaterial;
      if (mat.emissive && mat.emissive.getHex() !== 0) {
        o.castShadow = false;
      }
    }
  });

  group.userData.update = (dt: number, t: number) => {
    for (const fn of updaters) fn(dt, t);
  };

  return group;
}

// ============================================================================
// 4. PATH CONNECTORS
// ============================================================================

export function createPathConnector(from: THREE.Vector3, to: THREE.Vector3, theme: Theme): THREE.Object3D {
  const g = new THREE.Group();
  const p = PAL[theme];

  const mid = new THREE.Vector3().addVectors(from, to).multiplyScalar(0.5);
  g.position.copy(mid);
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const dist = Math.max(0.2, Math.hypot(dx, dz));
  g.rotation.y = Math.atan2(dx, dz);

  // Exposed bridge span between tile slabs (tucks neatly into bevels at y ~ 0.14..0.172)
  const span = Math.max(0.28, dist - 0.66);

  if (theme === 'sea') {
    // Rope-bridge planks on twin timber stringers + side rope rails
    for (const sx of [-0.15, 0.15]) {
      const beam = box(0.05, 0.045, span + 0.12, toon(p.woodDark), 0.008);
      beam.position.set(sx, 0.132, 0);
      g.add(beam);
    }
    const count = Math.max(2, Math.round(span / 0.13));
    for (let i = 0; i < count; i++) {
      const z = count === 1 ? 0 : -span * 0.42 + (i / (count - 1)) * span * 0.84;
      const plank = box(0.42, 0.036, Math.min(0.11, (span / count) * 0.82), toon(i % 2 === 0 ? p.slabTop : p.slabTrim), 0.008);
      plank.position.set(0, 0.156, z);
      g.add(plank);
    }
    for (const sx of [-0.21, 0.21]) {
      const rope = cyl(0.014, 0.014, span + 0.08, toon(p.slabAccent), 6);
      rope.rotation.x = Math.PI / 2;
      rope.position.set(sx, 0.22, 0);
      g.add(rope);
      for (const sz of [-span * 0.36, span * 0.36]) {
        const stanchion = cyl(0.016, 0.018, 0.10, toon(p.woodDark), 6);
        stanchion.position.set(sx, 0.18, sz);
        g.add(stanchion);
      }
    }
  } else if (theme === 'forest') {
    // Mossy split-log corduroy planks
    const count = Math.max(2, Math.round(span / 0.14));
    for (let i = 0; i < count; i++) {
      const z = count === 1 ? 0 : -span * 0.4 + (i / (count - 1)) * span * 0.8;
      const log = cyl(0.055, 0.055, 0.40, toon(i % 2 === 0 ? p.wood : p.woodDark), 8);
      log.rotation.z = Math.PI / 2;
      log.scale.set(0.65, 1, 1);
      log.position.set(0, 0.145, z);
      g.add(log);
    }
    const moss = sphere(0.055, toon(p.slabAccent), 8, 6);
    moss.scale.set(1.2, 0.45, 1);
    moss.position.set(0.18, 0.165, 0);
    moss.userData.noOutline = true;
    g.add(moss);
  } else if (theme === 'dark') {
    // Obsidian causeway with glowing magma seam & side iron curbs
    const slab = box(0.38, 0.11, span + 0.10, toon(p.slabTop), 0.015);
    slab.position.y = 0.115;
    g.add(slab);
    const vein = box(0.06, 0.015, span + 0.06, toon(0xff3824, { emissive: 0xd81810, emissiveIntensity: 0.75 }));
    vein.position.y = 0.171;
    markGlow(vein);
    g.add(vein);
    for (const sx of [-0.19, 0.19]) {
      const curb = box(0.05, 0.05, span + 0.08, toon(p.slabTrim), 0.008);
      curb.position.set(sx, 0.165, 0);
      g.add(curb);
    }
  } else {
    // Stepping stones / sandstone pavers / snow-dusted stones
    const count = Math.max(2, Math.round(span / 0.16));
    for (let i = 0; i < count; i++) {
      const z = count === 1 ? 0 : -span * 0.38 + (i / (count - 1)) * span * 0.76;
      const ox = (i % 2 === 0 ? -1 : 1) * 0.025;
      const stone =
        theme === 'desert'
          ? box(0.36, 0.07, Math.min(0.14, (span / count) * 0.85), toon(p.slabTop), 0.015)
          : cyl(0.14, 0.16, 0.075, toon(p.slabTop), 8);
      stone.position.set(ox, 0.135, z);
      if (theme !== 'desert') stone.scale.set(1.2, 1, 0.75);
      g.add(stone);

      if (theme === 'snow') {
        const cap = sphere(0.09, toon(0xf6fbff), 8, 6);
        cap.scale.set(1.2, 0.25, 0.75);
        cap.position.set(ox, 0.172, z);
        cap.userData.noOutline = true;
        g.add(cap);
      }
    }
  }

  addOutlines(g, 0.014, 0.025);
  shadowAll(g, true);
  return g;
}

// ============================================================================
// 5. THEMED DECORATIONS
// ============================================================================

export function createDecoration(kind: DecoKind, theme: Theme, rand: () => number): THREE.Object3D {
  const g = new THREE.Group();
  const p = PAL[theme];
  const r1 = rand();
  const r2 = rand();
  const r3 = rand();

  switch (kind) {
    case 'tree': {
      if (theme === 'plains') {
        // Fluffy chibi oak tree with flared roots & occasional red apples
        const trunk = cyl(0.09, 0.15, 0.62, toon(p.wood), 9);
        trunk.position.y = 0.31;
        g.add(trunk);
        const puffs: [number, number, number, number, number][] = [
          [0, 0.88, 0, 0.36, p.foliageA],
          [-0.20, 0.76, 0.12, 0.26, p.foliageB],
          [0.21, 0.78, -0.08, 0.27, p.foliageB],
          [0.02, 0.75, -0.20, 0.25, p.foliageA],
          [0, 1.12, 0.03, 0.25, p.foliageB],
        ];
        for (const [px, py, pz, rad, col] of puffs) {
          const s = sphere(rad, toon(col), 14, 10);
          s.position.set(px, py, pz);
          g.add(s);
        }
        if (r1 > 0.35) {
          for (const [ax, ay, az] of [[-0.22, 0.68, 0.28], [0.24, 0.74, 0.14], [0.06, 0.92, 0.32]]) {
            const apple = sphere(0.045, toon(0xe83232), 8, 6);
            apple.position.set(ax, ay, az);
            g.add(apple);
          }
        }
      } else if (theme === 'forest') {
        // Towering ancient pine + glowing bioluminescent toadstool at base
        const trunk = cyl(0.08, 0.14, 0.58, toon(p.woodDark), 8);
        trunk.position.y = 0.29;
        g.add(trunk);
        for (let i = 0; i < 4; i++) {
          const tier = cone(0.46 - i * 0.08, 0.44 - i * 0.03, toon(i % 2 === 0 ? p.foliageA : p.foliageB), 10);
          tier.position.y = 0.62 + i * 0.26;
          g.add(tier);
        }
        const mStem = cyl(0.026, 0.034, 0.14, toon(0xf2ecd8), 8);
        mStem.position.set(0.22, 0.07, 0.16);
        g.add(mStem);
        const mCap = sphere(0.09, toon(0x38f2c8, { emissive: 0x127862, emissiveIntensity: 0.6 }), 10, 8);
        mCap.scale.set(1.1, 0.58, 1.1);
        mCap.position.set(0.22, 0.15, 0.16);
        g.add(mCap);
      } else if (theme === 'desert') {
        if (r1 < 0.52) {
          // Ribbed Saguaro Cactus with magenta crown flower
          const main = cyl(0.11, 0.125, 0.92, toon(0x3ea048), 10);
          main.position.y = 0.46;
          g.add(main);
          const topCap = sphere(0.11, toon(0x3ea048), 10, 8);
          topCap.position.y = 0.92;
          g.add(topCap);
          for (const [sx, hY, armH] of [[-1, 0.42, 0.28], [1, 0.54, 0.24]] as [number, number, number][]) {
            const elbow = cyl(0.075, 0.075, 0.18, toon(0x48b050), 8);
            elbow.rotation.z = Math.PI / 2;
            elbow.position.set(sx * 0.15, hY, 0);
            g.add(elbow);
            const up = cyl(0.072, 0.078, armH, toon(0x48b050), 8);
            up.position.set(sx * 0.24, hY + armH * 0.5, 0);
            g.add(up);
            const aCap = sphere(0.072, toon(0x48b050), 8, 6);
            aCap.position.set(sx * 0.24, hY + armH, 0);
            g.add(aCap);
          }
          const bloom = sphere(0.055, toon(0xff4888), 8, 6);
          bloom.scale.set(1.2, 0.7, 1.2);
          bloom.position.y = 1.03;
          g.add(bloom);
        } else {
          // Oasis Date Palm
          buildPalmTree(g, p.wood, p.foliageA, p.foliageB, 0.18);
        }
      } else if (theme === 'sea') {
        // Tropical leaning coconut palm on sand mound
        const sand = sphere(0.26, toon(0xf2d488), 12, 8);
        sand.scale.set(1.2, 0.3, 1.2);
        sand.position.y = 0.03;
        g.add(sand);
        buildPalmTree(g, p.wood, p.foliageA, p.foliageB, 0.26);
      } else if (theme === 'snow') {
        // Snow-laden alpine spruce
        const trunk = cyl(0.08, 0.13, 0.48, toon(p.woodDark), 8);
        trunk.position.y = 0.24;
        g.add(trunk);
        for (let i = 0; i < 4; i++) {
          const r = 0.44 - i * 0.08;
          const h = 0.40 - i * 0.03;
          const y = 0.54 + i * 0.26;
          const needle = cone(r, h, toon(p.foliageA), 10);
          needle.position.y = y;
          g.add(needle);
          const snow = cone(r * 0.92, h * 0.58, toon(0xf6fbff), 10);
          snow.position.y = y + h * 0.23;
          g.add(snow);
        }
      } else {
        // Dark dead twisted gnarled demon tree
        const trunk = cyl(0.09, 0.18, 0.65, toon(0x322238), 8);
        trunk.position.y = 0.32;
        trunk.rotation.z = 0.12;
        g.add(trunk);
        const branches: [number, number, number, number, number][] = [
          [-0.18, 0.72, 0.05, 0.65, 0.42],
          [0.20, 0.76, -0.06, -0.72, 0.46],
          [0.02, 0.84, 0.16, 0.55, 0.36],
        ];
        branches.forEach(([bx, by, bz, rz, len], idx) => {
          const br = cone(0.055, len, toon(0x3c2844), 6);
          br.position.set(bx, by, bz);
          br.rotation.z = rz;
          br.rotation.x = idx === 2 ? 0.55 : -0.15;
          g.add(br);
          const ember = sphere(0.04, toon(0xff3878, { emissive: 0xc81858, emissiveIntensity: 0.8 }), 8, 6);
          ember.position.set(bx * 1.65, by + 0.16, bz * 1.5);
          g.add(ember);
        });
      }
      break;
    }

    case 'bush': {
      if (theme === 'sea') {
        // Vibrant coral reef cluster
        const base = sphere(0.18, toon(p.stone), 10, 7);
        base.scale.set(1.3, 0.45, 1.2);
        base.position.y = 0.06;
        g.add(base);
        for (let i = 0; i < 4; i++) {
          const a = i * 1.55 + r1;
          const tube = cyl(0.032, 0.048, 0.30, toon(i % 2 === 0 ? 0xff6288 : 0xff9a3c), 8);
          tube.position.set(Math.cos(a) * 0.1, 0.2, Math.sin(a) * 0.1);
          tube.rotation.z = Math.cos(a) * 0.42;
          tube.rotation.x = -Math.sin(a) * 0.42;
          g.add(tube);
        }
        const brain = sphere(0.11, toon(0x38e2d0), 10, 8);
        brain.position.set(0.12, 0.11, 0.1);
        g.add(brain);
      } else if (theme === 'desert') {
        // Plump barrel cactus + golden blossom
        const barrel = sphere(0.20, toon(0x46a84c), 12, 10);
        barrel.scale.set(1, 1.15, 1);
        barrel.position.y = 0.20;
        g.add(barrel);
        const fl = cone(0.08, 0.09, toon(0xffd838), 7);
        fl.rotation.x = Math.PI;
        fl.position.y = 0.43;
        g.add(fl);
      } else {
        // Clustered foliage puffs + berries / snow / thorns
        const puffs: [number, number, number, number][] = [
          [0, 0.2, 0, 0.22],
          [-0.15, 0.15, 0.08, 0.16],
          [0.16, 0.16, -0.05, 0.17],
          [0.03, 0.14, 0.15, 0.14],
        ];
        puffs.forEach(([bx, by, bz, rad], i) => {
          const b = sphere(rad, toon(i % 2 === 0 ? p.foliageA : p.foliageB), 12, 9);
          b.position.set(bx, by, bz);
          g.add(b);
          if (theme === 'snow' && i < 2) {
            const sn = sphere(rad * 0.88, toon(0xf6fbff), 10, 7);
            sn.scale.y = 0.45;
            sn.position.set(bx, by + rad * 0.72, bz);
            g.add(sn);
          }
        });
        const berryCol = theme === 'dark' ? 0xff2878 : theme === 'forest' ? 0x58ffd8 : 0xff3b3b;
        for (let i = 0; i < 3; i++) {
          const berry = sphere(
            0.032,
            toon(berryCol, theme === 'forest' || theme === 'dark' ? { emissive: berryCol, emissiveIntensity: 0.5 } : {}),
            8,
            6,
          );
          berry.position.set((i - 1) * 0.12, 0.26 + (i % 2) * 0.05, 0.16 - i * 0.04);
          g.add(berry);
        }
      }
      break;
    }

    case 'rock': {
      const rockMat = toon(p.stone, { flat: true });
      const darkMat = toon(p.stoneDark, { flat: true });
      const main = new THREE.Mesh(new THREE.DodecahedronGeometry(0.26, 0), rockMat);
      main.scale.set(1.15, 0.85 + r1 * 0.35, 1.0);
      main.position.set(-0.03, 0.19, 0);
      main.rotation.set(r1, r2 * 3, 0.2);
      g.add(main);

      const sub = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16, 0), darkMat);
      sub.scale.set(1.1, 0.75, 1.1);
      sub.position.set(0.20, 0.11, 0.12);
      sub.rotation.y = r3 * 3;
      g.add(sub);

      if (theme === 'snow') {
        const cap = sphere(0.20, toon(0xf6fbff), 10, 8);
        cap.scale.set(1.1, 0.38, 0.95);
        cap.position.set(-0.03, 0.36, 0);
        g.add(cap);
      } else if (theme === 'forest') {
        const moss = sphere(0.19, toon(p.slabAccent), 10, 8);
        moss.scale.set(1.1, 0.35, 0.95);
        moss.position.set(-0.03, 0.35, 0);
        g.add(moss);
      } else if (theme === 'dark') {
        const shard = cone(0.09, 0.36, toon(0xff4820, { emissive: 0xd82008, emissiveIntensity: 0.75 }), 5);
        shard.position.set(0.08, 0.22, -0.08);
        shard.rotation.z = -0.35;
        markGlow(shard);
        g.add(shard);
      } else if (theme === 'sea') {
        // Cute pink starfish clinging to coastal rock
        for (let k = 0; k < 5; k++) {
          const a = (k * Math.PI * 2) / 5;
          const arm = cone(0.025, 0.08, toon(0xff6a88), 5);
          arm.position.set(0.14 + Math.cos(a) * 0.03, 0.20 + Math.sin(a) * 0.03, 0.21);
          arm.rotation.z = a - Math.PI / 2;
          arm.userData.noOutline = true;
          g.add(arm);
        }
      }
      break;
    }

    case 'flower': {
      if (theme === 'sea') {
        // Open scalloped giant clam with glowing pearl
        const bot = sphere(0.16, toon(0xff9eb5), 12, 8);
        bot.scale.set(1.2, 0.38, 1.0);
        bot.position.y = 0.06;
        g.add(bot);
        const top = sphere(0.16, toon(0xffb4c8), 12, 8);
        top.scale.set(1.2, 0.35, 1.0);
        top.position.set(0, 0.16, -0.08);
        top.rotation.x = -0.85;
        g.add(top);
        const pearl = sphere(0.065, toon(0xfffaf0, { emissive: 0x88b8d8, emissiveIntensity: 0.45 }), 12, 10);
        pearl.position.set(0, 0.11, 0.02);
        g.add(pearl);
      } else {
        const count = 3;
        const petalCols =
          theme === 'plains'
            ? [0xff6a9a, 0xffe048, 0x62c4ff]
            : theme === 'forest'
            ? [0x58ffd8, 0xb878ff, 0x7aff88]
            : theme === 'desert'
            ? [0xff6838, 0xffc838, 0xff4288]
            : theme === 'snow'
            ? [0x9eeeff, 0xd8f6ff, 0x7ac8ff]
            : [0xe82868, 0x9e38ff, 0xff5828];
        for (let i = 0; i < count; i++) {
          const a = (i * Math.PI * 2) / count + r1 * 2;
          const fx = Math.cos(a) * 0.13;
          const fz = Math.sin(a) * 0.13;
          const h = 0.20 + (i % 2) * 0.06;
          const stem = cyl(0.016, 0.02, h, toon(theme === 'dark' ? 0x3e2444 : 0x42a848), 6);
          stem.position.set(fx, h / 2, fz);
          g.add(stem);

          const col = petalCols[i % petalCols.length];
          const glow = theme === 'forest' || theme === 'snow' || theme === 'dark';
          const head = joint(g, fx, h + 0.01, fz);
          head.rotation.x = 0.22;
          for (let k = 0; k < 5; k++) {
            const pa = (k * Math.PI * 2) / 5;
            const pet = sphere(0.038, toon(col, glow ? { emissive: col, emissiveIntensity: 0.45 } : {}), 8, 6);
            pet.scale.set(1, 0.5, 1.35);
            pet.position.set(Math.cos(pa) * 0.045, 0, Math.sin(pa) * 0.045);
            pet.rotation.y = -pa;
            pet.userData.noOutline = true;
            head.add(pet);
          }
          const core = sphere(0.032, toon(0xffe458), 8, 6);
          head.add(core);
        }
      }
      break;
    }

    case 'house': {
      buildMiniHouse(g, theme, r1 > 0.5 ? p.roofA : p.roofB);
      break;
    }

    case 'fence': {
      if (theme === 'sea') {
        // Pier bollards + draped rope
        for (const sx of [-0.28, 0.28]) {
          const post = cyl(0.055, 0.065, 0.38, toon(p.woodDark), 10);
          post.position.set(sx, 0.19, 0);
          g.add(post);
          const cap = sphere(0.06, toon(p.slabTop), 8, 6);
          cap.scale.y = 0.55;
          cap.position.set(sx, 0.39, 0);
          g.add(cap);
        }
        const sag = torus(0.29, 0.022, toon(p.slabAccent), Math.PI);
        sag.rotation.z = Math.PI;
        sag.scale.y = 0.35;
        sag.position.set(0, 0.29, 0);
        g.add(sag);
      } else if (theme === 'dark') {
        // Gothic wrought-iron spike fence
        for (const sx of [-0.30, 0.30]) {
          const pil = box(0.11, 0.46, 0.11, toon(p.stoneDark), 0.012);
          pil.position.set(sx, 0.23, 0);
          g.add(pil);
          const finial = sphere(0.055, toon(p.slabTrim), 8, 6);
          finial.position.set(sx, 0.49, 0);
          g.add(finial);
        }
        for (let i = -2; i <= 2; i++) {
          const bar = cyl(0.016, 0.016, 0.40, toon(0x2e2a38), 6);
          bar.position.set(i * 0.095, 0.20, 0);
          g.add(bar);
          const sp = cone(0.026, 0.07, toon(p.slabTrim), 5);
          sp.position.set(i * 0.095, 0.42, 0);
          g.add(sp);
        }
        const rail = box(0.56, 0.032, 0.04, toon(0x2e2a38));
        rail.position.y = 0.32;
        g.add(rail);
      } else if (theme === 'desert') {
        // Low sandstone crenellated wall + clay jar
        const wall = box(0.66, 0.30, 0.13, toon(p.slabTop), 0.018);
        wall.position.y = 0.15;
        g.add(wall);
        for (let i = -1; i <= 1; i++) {
          const merlon = box(0.14, 0.09, 0.14, toon(p.slabTrim), 0.01);
          merlon.position.set(i * 0.22, 0.34, 0);
          g.add(merlon);
        }
      } else {
        // Split-rail timber fence (+ snow cap in snow theme)
        for (const sx of [-0.28, 0.28]) {
          const post = box(0.085, 0.42, 0.085, toon(p.woodDark), 0.012);
          post.position.set(sx, 0.21, 0);
          g.add(post);
        }
        for (const ry of [0.16, 0.31]) {
          const rail = box(0.68, 0.06, 0.045, toon(p.wood), 0.008);
          rail.position.y = ry;
          g.add(rail);
        }
        if (theme === 'snow') {
          const snow = box(0.68, 0.04, 0.065, toon(0xf6fbff), 0.015);
          snow.position.y = 0.35;
          g.add(snow);
        }
      }
      break;
    }

    case 'lamp': {
      if (theme === 'desert' || theme === 'dark') {
        // Standing ornate brazier / skull torch
        const ped = cyl(0.10, 0.15, 0.14, toon(p.stoneDark), 8);
        ped.position.y = 0.07;
        g.add(ped);
        const shaft = cyl(0.045, 0.06, 0.56, toon(theme === 'desert' ? 0xdca032 : 0x362844), 8);
        shaft.position.y = 0.40;
        g.add(shaft);
        const bowl = cyl(0.14, 0.07, 0.11, toon(theme === 'desert' ? 0xf0be42 : p.slabTrim), 10);
        bowl.position.y = 0.72;
        g.add(bowl);
        addFlameCluster(
          g,
          0,
          0.76,
          0,
          1.2,
          theme === 'dark' ? 0xc838ff : 0xff6218,
          theme === 'dark' ? 0xffa8ff : 0xffe858,
        );
      } else {
        // Shepherd's crook streetlamp / fairy lantern
        const base = cyl(0.09, 0.13, 0.12, toon(p.stoneDark), 10);
        base.position.y = 0.06;
        g.add(base);
        const poleMat = toon(theme === 'forest' || theme === 'sea' ? p.woodDark : 0x343846);
        const pole = cyl(0.032, 0.042, 0.82, poleMat, 8);
        pole.position.y = 0.47;
        g.add(pole);
        const arm = box(0.24, 0.04, 0.04, poleMat, 0.008);
        arm.position.set(0.10, 0.87, 0);
        g.add(arm);

        const glowCol = theme === 'forest' ? 0x62ffd8 : 0xffd45a;
        const glowEm = theme === 'forest' ? 0x18b890 : 0xff9820;
        const lantern = cyl(0.065, 0.05, 0.14, toon(glowCol, { emissive: glowEm, emissiveIntensity: 0.85 }), 8);
        lantern.position.set(0.19, 0.76, 0);
        markGlow(lantern);
        g.add(lantern);

        const cap = cone(0.085, 0.08, poleMat, 6);
        cap.position.set(0.19, 0.86, 0);
        g.add(cap);
      }
      break;
    }

    case 'crystal': {
      const rockBase = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), toon(p.stoneDark, { flat: true }));
      rockBase.scale.set(1.25, 0.5, 1.2);
      rockBase.position.y = 0.08;
      g.add(rockBase);

      const cMat = toon(p.crystal, { emissive: p.crystalGlow, emissiveIntensity: 0.65, flat: true });
      const specs: [number, number, number, number, number, number][] = [
        [0, 0.36, 0, 0.11, 0.68, 0.05],
        [-0.13, 0.24, 0.08, 0.08, 0.44, 0.36],
        [0.14, 0.26, -0.04, 0.085, 0.48, -0.34],
        [0.04, 0.20, 0.14, 0.07, 0.34, 0.28],
        [-0.06, 0.19, -0.13, 0.065, 0.32, -0.32],
      ];
      specs.forEach(([cx, cy, cz, rad, h, tilt], idx) => {
        const shard = cyl(0.015, rad, h, cMat, 6);
        shard.position.set(cx, cy, cz);
        shard.rotation.z = tilt;
        shard.rotation.x = (idx % 2 === 0 ? 1 : -1) * 0.16;
        g.add(shard);
      });
      break;
    }

    case 'ruin': {
      const stoneMat = toon(p.stone);
      const plinth = box(0.46, 0.10, 0.46, toon(p.stoneDark), 0.018);
      plinth.position.y = 0.05;
      g.add(plinth);

      // Broken fluted pillar + fallen drum beside it
      const col = cyl(0.10, 0.115, 0.56, stoneMat, 10);
      col.position.set(-0.08, 0.36, -0.05);
      g.add(col);
      const breakTop = new THREE.Mesh(new THREE.DodecahedronGeometry(0.105, 0), stoneMat);
      breakTop.scale.y = 0.55;
      breakTop.position.set(-0.08, 0.64, -0.05);
      g.add(breakTop);

      const fallen = cyl(0.095, 0.095, 0.28, stoneMat, 10);
      fallen.rotation.z = Math.PI / 2 - 0.15;
      fallen.rotation.y = 0.5;
      fallen.position.set(0.18, 0.10, 0.14);
      g.add(fallen);

      if (theme === 'forest' || theme === 'plains') {
        const vine = sphere(0.09, toon(p.slabAccent), 8, 6);
        vine.scale.set(1.2, 0.6, 1.0);
        vine.position.set(-0.04, 0.52, 0.04);
        g.add(vine);
      } else if (theme === 'desert') {
        const band = cyl(0.118, 0.118, 0.06, toon(0xf0bc38), 10);
        band.position.set(-0.08, 0.42, -0.05);
        g.add(band);
      }
      break;
    }
  }

  g.rotation.y = (r2 - 0.5) * 0.6;
  addOutlines(g, 0.015, 0.025);
  shadowAll(g, true);
  return g;
}

function buildPalmTree(g: THREE.Group, trunkCol: number, leafA: number, leafB: number, lean: number) {
  const segs = 6;
  let cx = 0;
  let cy = 0.04;
  for (let i = 0; i < segs; i++) {
    const t = i / segs;
    const seg = cyl(0.075 - t * 0.022, 0.095 - t * 0.022, 0.20, toon(i % 2 === 0 ? trunkCol : 0x7c502c), 8);
    const ang = lean * (0.4 + t * 0.9);
    cx += Math.sin(ang) * 0.09;
    cy += Math.cos(ang) * 0.09;
    seg.position.set(cx, cy, 0);
    seg.rotation.z = -ang;
    g.add(seg);
    cx += Math.sin(ang) * 0.08;
    cy += Math.cos(ang) * 0.08;
  }
  const crown = joint(g, cx, cy + 0.02, 0);
  for (let i = 0; i < 3; i++) {
    const coco = sphere(0.045, toon(0x5c381c), 8, 6);
    const a = (i * Math.PI * 2) / 3;
    coco.position.set(Math.cos(a) * 0.06, -0.03, Math.sin(a) * 0.06);
    crown.add(coco);
  }
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6 + 0.25;
    const frond = joint(crown, 0, 0.02, 0);
    frond.rotation.y = a;
    const b1 = box(0.13, 0.028, 0.28, toon(i % 2 === 0 ? leafA : leafB), 0.01);
    b1.position.set(0, 0.02, 0.15);
    b1.rotation.x = 0.28;
    frond.add(b1);
    const b2 = cone(0.075, 0.26, toon(leafB), 5);
    b2.scale.set(1, 1, 0.35);
    b2.rotation.x = Math.PI / 2 + 0.62;
    b2.position.set(0, -0.07, 0.36);
    frond.add(b2);
  }
}

function buildMiniHouse(g: THREE.Group, theme: Theme, roofCol: number, scale = 1) {
  const p = PAL[theme];
  const root = joint(g, 0, 0, 0);
  root.scale.setScalar(scale);

  if (theme === 'desert') {
    // Adobe sandstone cube + golden dome + wooden roof beams
    const body = box(0.62, 0.48, 0.58, toon(p.wall), 0.025);
    body.position.y = 0.24;
    root.add(body);
    const dome = sphere(0.24, toon(roofCol), 14, 10);
    dome.scale.set(1, 0.72, 1);
    dome.position.y = 0.48;
    root.add(dome);
    const finial = cone(0.035, 0.12, toon(0xffd848), 8);
    finial.position.y = 0.68;
    root.add(finial);
    const door = box(0.16, 0.26, 0.04, toon(p.woodDark), 0.01);
    door.position.set(0, 0.13, 0.29);
    root.add(door);
    const win = box(0.11, 0.11, 0.04, toon(0xffd458, { emissive: 0xd88818, emissiveIntensity: 0.7 }), 0.01);
    win.position.set(0.18, 0.30, 0.29);
    markGlow(win);
    root.add(win);
    return;
  }

  if (theme === 'forest') {
    // Enchanted spotted mushroom cottage
    const stemWall = cyl(0.24, 0.28, 0.46, toon(0xf4ecd4), 14);
    stemWall.position.y = 0.23;
    root.add(stemWall);
    const cap = sphere(0.42, toon(roofCol), 16, 12);
    cap.scale.set(1, 0.62, 1);
    cap.position.y = 0.50;
    root.add(cap);
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5 + 0.3;
      const spot = sphere(0.065, toon(0xfff8e8), 8, 6);
      spot.scale.y = 0.45;
      spot.position.set(Math.cos(a) * 0.24, 0.64, Math.sin(a) * 0.24);
      spot.userData.noOutline = true;
      root.add(spot);
    }
    const door = cyl(0.09, 0.09, 0.06, toon(p.wood), 12);
    door.rotation.x = Math.PI / 2;
    door.position.set(0, 0.14, 0.25);
    root.add(door);
    const win = cyl(0.06, 0.06, 0.05, toon(0x9affd8, { emissive: 0x38d898, emissiveIntensity: 0.75 }), 10);
    win.rotation.x = Math.PI / 2;
    win.position.set(0.16, 0.28, 0.21);
    markGlow(win);
    root.add(win);
    return;
  }

  // Half-timbered / chalet / stilt / gothic pitched-roof house
  const baseY = theme === 'sea' ? 0.14 : 0;
  if (theme === 'sea') {
    for (const sx of [-0.24, 0.24]) {
      for (const sz of [-0.22, 0.22]) {
        const stilt = cyl(0.032, 0.035, 0.22, toon(p.woodDark), 8);
        stilt.position.set(sx, 0.08, sz);
        root.add(stilt);
      }
    }
    const deck = box(0.68, 0.05, 0.68, toon(p.slabTop), 0.01);
    deck.position.y = 0.14;
    root.add(deck);
  } else {
    const plinth = box(0.64, 0.08, 0.58, toon(p.stoneDark), 0.015);
    plinth.position.y = 0.04;
    root.add(plinth);
  }

  const walls = box(0.58, 0.44, 0.52, toon(p.wall), 0.018);
  walls.position.y = baseY + 0.26;
  root.add(walls);

  // Pitched roof prism via extrude
  const roof = extrude(
    [
      [-0.36, 0],
      [0, 0.32],
      [0.36, 0],
    ],
    0.62,
    toon(roofCol),
    0.015,
  );
  roof.position.y = baseY + 0.47;
  root.add(roof);

  if (theme === 'snow') {
    const snowRoof = extrude(
      [
        [-0.37, 0.03],
        [0, 0.35],
        [0.37, 0.03],
        [0.28, 0.03],
        [0, 0.27],
        [-0.28, 0.03],
      ],
      0.64,
      toon(0xf8fcff),
      0.01,
    );
    snowRoof.position.y = baseY + 0.48;
    root.add(snowRoof);
  }

  const chimney = box(0.11, 0.26, 0.11, toon(p.stoneDark), 0.01);
  chimney.position.set(0.18, baseY + 0.66, -0.12);
  root.add(chimney);

  const door = box(0.15, 0.25, 0.04, toon(p.woodDark), 0.01);
  door.position.set(-0.08, baseY + 0.165, 0.265);
  root.add(door);

  const winCol = theme === 'dark' ? 0xff3858 : 0xffd862;
  const win = box(0.13, 0.13, 0.04, toon(winCol, { emissive: winCol, emissiveIntensity: 0.7 }), 0.01);
  win.position.set(0.15, baseY + 0.28, 0.265);
  markGlow(win);
  root.add(win);
}

// ============================================================================
// 6. DIORAMA LANDMARKS
// ============================================================================

export function createLandmark(kind: LandmarkKind, theme: Theme): THREE.Object3D {
  const g = new THREE.Group();
  const p = PAL[theme];
  const updaters: ((dt: number, t: number) => void)[] = [];

  switch (kind) {
    case 'castle': {
      // Royal / Themed Overworld Castle (~1.55 x 1.55 base, ~2.35 tall)
      const base = box(1.56, 0.16, 1.56, toon(p.stoneDark), 0.03);
      base.position.y = 0.08;
      g.add(base);

      const wallCol = theme === 'plains' ? 0xebe6da : theme === 'desert' ? p.wall : theme === 'snow' ? 0xd8ecff : p.stone;
      const keepWall = box(1.12, 0.78, 1.08, toon(wallCol), 0.02);
      keepWall.position.y = 0.54;
      g.add(keepWall);

      // 4 corner round turrets + conical roofs + waving flags
      const flags: THREE.Object3D[] = [];
      for (const sx of [-0.54, 0.54]) {
        for (const sz of [-0.52, 0.52]) {
          const tur = cyl(0.20, 0.22, 1.12, toon(wallCol), 14);
          tur.position.set(sx, 0.72, sz);
          g.add(tur);

          const coneRoof =
            theme === 'desert'
              ? sphere(0.22, toon(p.roofA), 14, 10)
              : cone(0.26, 0.44, toon(p.roofB), 14);
          coneRoof.position.set(sx, theme === 'desert' ? 1.32 : 1.48, sz);
          g.add(coneRoof);

          const pole = cyl(0.016, 0.018, 0.34, toon(0xe6b838), 6);
          pole.position.set(sx, 1.76, sz);
          g.add(pole);

          const fl = joint(g, sx, 1.88, sz);
          const cloth = box(0.20, 0.10, 0.02, toon(p.roofA));
          cloth.position.x = 0.10;
          fl.add(cloth);
          flags.push(fl);
        }
      }

      // Tall central keep spire
      const keep = box(0.62, 0.92, 0.62, toon(wallCol), 0.02);
      keep.position.set(0, 1.32, -0.06);
      g.add(keep);

      const mainRoof = cone(0.50, 0.64, toon(p.roofB), 4);
      mainRoof.rotation.y = Math.PI / 4;
      mainRoof.position.set(0, 2.08, -0.06);
      g.add(mainRoof);

      const finial = sphere(0.065, toon(0xffe048), 10, 8);
      finial.position.set(0, 2.43, -0.06);
      g.add(finial);

      // Arched front gatehouse + drawbridge
      const gateHouse = box(0.48, 0.56, 0.26, toon(p.stone), 0.018);
      gateHouse.position.set(0, 0.44, 0.58);
      g.add(gateHouse);
      const archDoor = cyl(0.14, 0.14, 0.08, toon(p.woodDark), 12);
      archDoor.rotation.x = Math.PI / 2;
      archDoor.position.set(0, 0.28, 0.69);
      g.add(archDoor);
      const doorRect = box(0.28, 0.22, 0.08, toon(p.woodDark));
      doorRect.position.set(0, 0.19, 0.69);
      g.add(doorRect);

      updaters.push((_dt, t) => {
        flags.forEach((f, idx) => {
          f.rotation.y = Math.sin(t * 3.2 + idx) * 0.28;
        });
      });
      break;
    }

    case 'town': {
      // Cozy Miniature Town Plaza (~1.65 x 1.55 base) with 3 houses + central fountain/well + trees
      const plaza = cyl(0.84, 0.88, 0.12, toon(p.slabTop), 16);
      plaza.position.y = 0.06;
      g.add(plaza);
      const curb = torus(0.84, 0.04, toon(p.stoneDark));
      curb.rotation.x = Math.PI / 2;
      curb.position.y = 0.11;
      g.add(curb);

      const hA = joint(g, -0.38, 0.12, -0.26);
      hA.rotation.y = 0.28;
      buildMiniHouse(hA, theme, p.roofA, 0.72);

      const hB = joint(g, 0.38, 0.12, -0.22);
      hB.rotation.y = -0.32;
      buildMiniHouse(hB, theme, p.roofB, 0.66);

      const hC = joint(g, -0.28, 0.12, 0.34);
      hC.rotation.y = 0.85;
      buildMiniHouse(hC, theme, p.roofA, 0.56);

      // Central town well
      const wellWall = cyl(0.14, 0.15, 0.16, toon(p.stone), 12);
      wellWall.position.set(0.08, 0.20, 0.18);
      g.add(wellWall);
      const wellWater = cyl(0.11, 0.11, 0.02, toon(0x38c8ff, { emissive: 0x106898, emissiveIntensity: 0.4 }), 10);
      wellWater.position.set(0.08, 0.27, 0.18);
      wellWater.userData.noOutline = true;
      g.add(wellWater);
      for (const sx of [-0.12, 0.12]) {
        const wp = cyl(0.018, 0.018, 0.26, toon(p.woodDark), 6);
        wp.position.set(0.08 + sx, 0.38, 0.18);
        g.add(wp);
      }
      const wRoof = cone(0.20, 0.16, toon(p.roofB), 4);
      wRoof.rotation.y = Math.PI / 4;
      wRoof.position.set(0.08, 0.56, 0.18);
      g.add(wRoof);

      // Tiny plaza tree
      const miniTree = createDecoration('bush', theme, makeSeededRand(42));
      miniTree.scale.setScalar(0.75);
      miniTree.position.set(0.46, 0.12, 0.30);
      g.add(miniTree);
      break;
    }

    case 'shrine': {
      // Sacred Stepped Sanctum + 4 Columns + Dome + Floating Sacred Orb
      for (let i = 0; i < 3; i++) {
        const r = 0.66 - i * 0.10;
        const step = cyl(r, r + 0.04, 0.10, toon(i % 2 === 0 ? p.stone : p.slabTop), 8);
        step.position.y = 0.05 + i * 0.10;
        g.add(step);
      }

      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        const cx = Math.cos(a) * 0.34;
        const cz = Math.sin(a) * 0.34;
        const col = cyl(0.055, 0.065, 0.78, toon(theme === 'desert' ? 0xf2ca68 : 0xf0eee8), 10);
        col.position.set(cx, 0.69, cz);
        g.add(col);
      }

      const ringTop = cyl(0.46, 0.48, 0.10, toon(p.stone), 8);
      ringTop.position.y = 1.12;
      g.add(ringTop);

      const dome = sphere(0.38, toon(theme === 'desert' ? 0xf2be38 : p.roofB), 16, 12);
      dome.scale.y = 0.72;
      dome.position.y = 1.16;
      g.add(dome);

      const spire = cone(0.055, 0.28, toon(0xffe055), 8);
      spire.position.y = 1.54;
      g.add(spire);

      // Sacred floating crystal/orb inside shrine
      const orb = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.13, 0),
        toon(p.crystal, { emissive: p.crystalGlow, emissiveIntensity: 0.85 }),
      );
      orb.position.y = 0.66;
      g.add(orb);

      const halo = torus(0.20, 0.015, toon(0xfff49a, { emissive: 0xffc838, emissiveIntensity: 0.9 }));
      halo.position.y = 0.66;
      markGlow(halo);
      g.add(halo);

      updaters.push((_dt, t) => {
        orb.rotation.y = t * 1.6;
        orb.position.y = 0.66 + Math.sin(t * 2.8) * 0.05;
        halo.rotation.x = Math.PI / 2 + Math.sin(t * 2.0) * 0.35;
        halo.rotation.y = t * 1.2;
      });
      break;
    }

    case 'tower': {
      const rockBase = cyl(0.56, 0.64, 0.20, toon(p.stoneDark), 10);
      rockBase.position.y = 0.10;
      g.add(rockBase);

      if (theme === 'sea') {
        // Classic Red-and-White Striped Lighthouse with Rotating Golden Beacon!
        for (let i = 0; i < 5; i++) {
          const rBot = 0.38 - i * 0.035;
          const rTop = 0.38 - (i + 1) * 0.035;
          const band = cyl(rTop, rBot, 0.34, toon(i % 2 === 0 ? 0xf8f9fc : 0xe63b38), 16);
          band.position.y = 0.37 + i * 0.34;
          g.add(band);
        }
        const gallery = cyl(0.30, 0.26, 0.08, toon(0x323846), 16);
        gallery.position.y = 1.94;
        g.add(gallery);

        const glass = cyl(0.19, 0.19, 0.28, toon(0xfff49a, { emissive: 0xffc830, emissiveIntensity: 0.9 }), 12);
        glass.position.y = 2.12;
        markGlow(glass);
        g.add(glass);

        const cap = cone(0.26, 0.28, toon(0xe63b38), 14);
        cap.position.y = 2.40;
        g.add(cap);

        const beacon = joint(g, 0, 2.12, 0);
        const beam = cone(
          0.22,
          0.95,
          toon(0xfff6a8, { emissive: 0xffd848, emissiveIntensity: 0.8, transparent: true, opacity: 0.32 }),
          12,
        );
        beam.rotation.x = -Math.PI / 2;
        beam.position.z = 0.52;
        markGlow(beam);
        beacon.add(beam);

        updaters.push((_dt, t) => {
          beacon.rotation.y = t * 1.4;
        });
      } else if (theme === 'desert') {
        // Grand Carved Sandstone & Gold Obelisk
        const ped = box(0.76, 0.26, 0.76, toon(p.slabTrim), 0.02);
        ped.position.y = 0.28;
        g.add(ped);
        const shaft = cyl(0.18, 0.28, 1.65, toon(p.slabTop), 4);
        shaft.rotation.y = Math.PI / 4;
        shaft.position.y = 1.22;
        g.add(shaft);
        const pyramidion = cone(0.255, 0.42, toon(0xffd438, { emissive: 0x8a5800, emissiveIntensity: 0.45 }), 4);
        pyramidion.rotation.y = Math.PI / 4;
        pyramidion.position.y = 2.25;
        g.add(pyramidion);
      } else {
        // Wizard / Watchtower Spire with Floating Crown Gem
        const shaft = cyl(0.32, 0.42, 1.52, toon(p.stone), 12);
        shaft.position.y = 0.94;
        g.add(shaft);

        const deck = cyl(0.42, 0.36, 0.16, toon(p.woodDark), 12);
        deck.position.y = 1.76;
        g.add(deck);

        const spire = cone(0.46, 0.72, toon(p.roofB), 12);
        spire.position.y = 2.20;
        g.add(spire);

        for (let i = 0; i < 3; i++) {
          const win = box(0.09, 0.16, 0.05, toon(0xffd85a, { emissive: 0xd88818, emissiveIntensity: 0.75 }), 0.01);
          win.position.set(0, 0.65 + i * 0.42, 0.38 - i * 0.03);
          markGlow(win);
          g.add(win);
        }

        const gem = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.10, 0),
          toon(p.crystal, { emissive: p.crystalGlow, emissiveIntensity: 0.85 }),
        );
        gem.position.y = 2.70;
        g.add(gem);
        updaters.push((_dt, t) => {
          gem.rotation.y = t * 1.8;
          gem.position.y = 2.70 + Math.sin(t * 3.0) * 0.04;
        });
      }
      break;
    }

    case 'bossCastle': {
      buildBossCastle(g, theme, updaters);
      break;
    }

    case 'dock': {
      // Water/harbor pad + wooden pier on pilings + crates + bobbing Chibi Sailboat!
      const waterCol = theme === 'dark' ? 0xff4818 : theme === 'desert' ? 0x38b8c8 : 0x2498e8;
      const waterEm = theme === 'dark' ? 0xc82008 : 0x0e4878;
      const waterPad = cyl(0.82, 0.85, 0.06, toon(waterCol, { emissive: waterEm, emissiveIntensity: 0.45 }), 20);
      waterPad.position.y = 0.03;
      waterPad.userData.noOutline = true;
      g.add(waterPad);

      // Timber pier on left half
      const pier = box(0.68, 0.07, 1.16, toon(p.wood), 0.015);
      pier.position.set(-0.34, 0.20, 0);
      g.add(pier);
      for (const sx of [-0.60, -0.10]) {
        for (const sz of [-0.48, 0, 0.48]) {
          const post = cyl(0.045, 0.045, 0.32, toon(p.woodDark), 8);
          post.position.set(sx, 0.14, sz);
          g.add(post);
        }
      }
      const crate = box(0.20, 0.18, 0.20, toon(0xb87c3e), 0.015);
      crate.position.set(-0.46, 0.32, -0.34);
      g.add(crate);
      const barrel = cyl(0.09, 0.09, 0.22, toon(0x8c5228), 10);
      barrel.position.set(-0.24, 0.34, -0.38);
      g.add(barrel);

      // Moored Chibi Sailboat on right half
      const boat = joint(g, 0.30, 0.14, 0.06);
      const hull = box(0.42, 0.20, 0.86, toon(0x8e4c26), 0.06);
      hull.position.y = 0.04;
      boat.add(hull);
      const prow = cone(0.21, 0.28, toon(0x8e4c26), 4);
      prow.rotation.x = Math.PI / 2;
      prow.rotation.z = Math.PI / 4;
      prow.scale.y = 0.68;
      prow.position.set(0, 0.06, 0.50);
      boat.add(prow);
      const gunwale = box(0.45, 0.045, 0.84, toon(0xf4ead4), 0.01);
      gunwale.position.y = 0.14;
      boat.add(gunwale);

      const mast = cyl(0.032, 0.04, 1.08, toon(p.woodDark), 8);
      mast.position.set(0, 0.64, 0.02);
      boat.add(mast);

      // Billowed main sail
      const sail = cyl(0.32, 0.32, 0.58, toon(0xfffaf0), 12);
      sail.geometry.dispose();
      sail.geometry = new THREE.CylinderGeometry(0.30, 0.30, 0.58, 12, 1, true, -0.85, 1.7);
      sail.material = toon(0xfff8ec, { side: THREE.DoubleSide });
      sail.rotation.z = Math.PI / 2;
      sail.rotation.y = Math.PI / 2;
      sail.position.set(0, 0.72, -0.14);
      sail.userData.noOutline = true;
      boat.add(sail);

      const pennant = cone(0.05, 0.22, toon(p.roofA), 4);
      pennant.rotation.z = -Math.PI / 2;
      pennant.position.set(0.11, 1.16, 0.02);
      boat.add(pennant);

      updaters.push((_dt, t) => {
        boat.position.y = 0.14 + Math.sin(t * 2.4) * 0.035;
        boat.rotation.z = Math.sin(t * 1.9) * 0.08;
        boat.rotation.x = Math.cos(t * 2.2) * 0.05;
      });
      break;
    }

    case 'windmill': {
      // Tapered Stone & Timber Windmill with 4 Rotating Lattice Sails!
      const plinth = cyl(0.54, 0.60, 0.24, toon(p.stoneDark), 12);
      plinth.position.y = 0.12;
      g.add(plinth);

      const tower = cyl(0.30, 0.44, 1.24, toon(p.wall), 10);
      tower.position.y = 0.84;
      g.add(tower);

      const balcony = cyl(0.46, 0.46, 0.06, toon(p.woodDark), 12);
      balcony.position.y = 0.72;
      g.add(balcony);

      const cap = cone(0.38, 0.48, toon(p.roofA), 10);
      cap.position.y = 1.68;
      g.add(cap);

      const door = box(0.18, 0.30, 0.06, toon(p.woodDark), 0.01);
      door.position.set(0, 0.36, 0.42);
      g.add(door);

      // Grain sacks beside door
      for (let i = 0; i < 2; i++) {
        const sack = sphere(0.095, toon(0xdcc28c), 8, 7);
        sack.scale.set(1, 1.2, 0.85);
        sack.position.set(0.26 + i * 0.12, 0.30, 0.38 - i * 0.06);
        g.add(sack);
      }

      // Rotating 4-blade sail hub on front (+Z)
      const rotor = joint(g, 0, 1.42, 0.36);
      const hub = cyl(0.08, 0.09, 0.18, toon(p.woodDark), 10);
      hub.rotation.x = Math.PI / 2;
      rotor.add(hub);

      for (let i = 0; i < 4; i++) {
        const arm = joint(rotor, 0, 0, 0.06);
        arm.rotation.z = (i * Math.PI) / 2 + 0.3;
        const spar = box(0.05, 0.82, 0.04, toon(p.woodDark), 0.006);
        spar.position.y = 0.42;
        arm.add(spar);

        const cloth = box(0.20, 0.62, 0.018, toon(0xfff6e2), 0.004);
        cloth.position.set(0.11, 0.48, 0.01);
        cloth.rotation.y = 0.18;
        arm.add(cloth);
      }

      updaters.push((_dt, t) => {
        rotor.rotation.z = -t * 1.15;
      });
      break;
    }
  }

  addOutlines(g, 0.016, 0.03);
  shadowAll(g, true);
  g.traverse((o) => {
    if (o.userData.noOutline && (o as THREE.Mesh).isMesh) {
      const m = (o as THREE.Mesh).material as THREE.MeshToonMaterial;
      if (m.emissive && m.emissive.getHex() !== 0) o.castShadow = false;
    }
  });

  if (updaters.length > 0) {
    g.userData.update = (dt: number, t: number) => {
      for (const fn of updaters) fn(dt, t);
    };
  }
  return g;
}

function buildBossCastle(g: THREE.Group, theme: Theme, updaters: ((dt: number, t: number) => void)[]) {
  const p = PAL[theme];

  if (theme === 'desert') {
    // Grand Golden Stepped Pyramid + Floating Radiant Capstone + Obelisks
    const base = box(1.62, 0.16, 1.62, toon(p.slabBase), 0.02);
    base.position.y = 0.08;
    g.add(base);

    for (let i = 0; i < 5; i++) {
      const w = 1.44 - i * 0.25;
      const tier = box(w, 0.28, w, toon(i % 2 === 0 ? p.slabTop : p.slabTrim), 0.015);
      tier.position.y = 0.28 + i * 0.26;
      g.add(tier);
    }

    const cap = cone(0.28, 0.44, toon(0xffe048, { emissive: 0x9a6200, emissiveIntensity: 0.6 }), 4);
    cap.rotation.y = Math.PI / 4;
    cap.position.y = 1.88;
    g.add(cap);

    // Temple portal + sphinx paws at front
    const portal = box(0.46, 0.48, 0.26, toon(0xe6b038), 0.015);
    portal.position.set(0, 0.36, 0.68);
    g.add(portal);
    const darkDoor = box(0.24, 0.32, 0.10, toon(0x1c1224));
    darkDoor.position.set(0, 0.28, 0.78);
    g.add(darkDoor);

    updaters.push((_dt, t) => {
      cap.position.y = 1.90 + Math.sin(t * 2.6) * 0.07;
      cap.rotation.y = Math.PI / 4 + t * 0.9;
    });
    return;
  }

  if (theme === 'forest') {
    // Colossal Cursed Hollow Treant Keep
    const mound = cyl(0.76, 0.86, 0.22, toon(p.woodDark), 12);
    mound.position.y = 0.11;
    g.add(mound);

    const trunk = cyl(0.46, 0.66, 1.58, toon(0x462e1e), 12);
    trunk.position.y = 0.92;
    g.add(trunk);

    // Glowing cursed hollow mouth & evil eyes
    const maw = sphere(0.24, toon(0x220c2c), 10, 8);
    maw.scale.set(1, 1.2, 0.5);
    maw.position.set(0, 0.48, 0.54);
    g.add(maw);
    for (const sx of [-0.18, 0.18]) {
      const eyeGlow = sphere(0.07, toon(0xb848ff, { emissive: 0x9220e8, emissiveIntensity: 0.9 }), 8, 6);
      eyeGlow.position.set(sx, 0.98, 0.50);
      markGlow(eyeGlow);
      g.add(eyeGlow);
    }

    // Gnarled crown canopy + pulsing purple miasma heart
    for (const [cx, cy, cz, rad] of [
      [0, 1.92, 0, 0.52],
      [-0.38, 1.72, 0.12, 0.36],
      [0.38, 1.74, -0.10, 0.38],
      [0, 1.78, -0.34, 0.36],
    ]) {
      const leaf = sphere(rad, toon(0x28583c), 12, 10);
      leaf.position.set(cx, cy, cz);
      g.add(leaf);
    }
    const core = sphere(0.14, toon(0xd858ff, { emissive: 0xa020e8, emissiveIntensity: 0.9 }), 10, 8);
    core.position.set(0, 2.52, 0);
    markGlow(core);
    g.add(core);

    updaters.push((_dt, t) => {
      core.scale.setScalar(1 + 0.14 * Math.sin(t * 3.5));
    });
    return;
  }

  // Dark / Snow / Sea / Plains Menacing Citadel (~1.6 x 1.6 base, ~2.6 tall)
  const citadelCol =
    theme === 'snow' ? 0x6eaee0 : theme === 'sea' ? 0x385268 : theme === 'plains' ? 0x5c6070 : 0x261838;
  const spireCol =
    theme === 'snow' ? 0xaeeeff : theme === 'sea' ? 0x2ec4b8 : theme === 'plains' ? 0x3898e8 : 0x8e1838;
  const beaconCol =
    theme === 'snow' ? 0x68f0ff : theme === 'sea' ? 0x38ffd8 : theme === 'plains' ? 0x58e8ff : 0xff2858;

  const plinth = cyl(0.82, 0.88, 0.20, toon(0x1e1628), 8);
  plinth.position.y = 0.10;
  g.add(plinth);

  const hall = box(1.06, 1.05, 1.02, toon(citadelCol), 0.025);
  hall.position.y = 0.70;
  g.add(hall);

  for (const sx of [-0.52, 0.52]) {
    for (const sz of [-0.48, 0.48]) {
      const tur = cyl(0.18, 0.21, 1.38, toon(citadelCol), 10);
      tur.position.set(sx, 0.84, sz);
      g.add(tur);
      const sp = cone(0.23, 0.56, toon(spireCol), 8);
      sp.position.set(sx, 1.80, sz);
      g.add(sp);
    }
  }

  // Twin central demon/dragon horn spires framing a pulsing beacon orb
  for (const sx of [-0.24, 0.24]) {
    const horn = cone(0.16, 1.05, toon(spireCol), 8);
    horn.position.set(sx, 1.72, -0.06);
    horn.rotation.z = -sx * 0.22;
    g.add(horn);
  }

  const beacon = sphere(0.16, toon(beaconCol, { emissive: beaconCol, emissiveIntensity: 0.9 }), 14, 10);
  beacon.position.set(0, 2.18, -0.06);
  markGlow(beacon);
  g.add(beacon);

  const beaconRing = torus(0.26, 0.022, toon(beaconCol, { emissive: beaconCol, emissiveIntensity: 0.85 }));
  beaconRing.position.set(0, 2.18, -0.06);
  markGlow(beaconRing);
  g.add(beaconRing);

  // Glowing stained-glass / maw portal on front
  const maw = box(0.32, 0.46, 0.08, toon(beaconCol, { emissive: beaconCol, emissiveIntensity: 0.7 }), 0.02);
  maw.position.set(0, 0.44, 0.50);
  markGlow(maw);
  g.add(maw);

  updaters.push((_dt, t) => {
    beacon.scale.setScalar(1 + 0.14 * Math.sin(t * 4.0));
    beaconRing.rotation.y = t * 1.8;
    beaconRing.rotation.x = Math.sin(t * 1.4) * 0.6;
  });
}

// ============================================================================
// 7. DIORAMA TERRAIN
// ============================================================================

export function createTerrain(
  theme: Theme,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  rand: () => number,
  pathCells?: Set<string>,
): THREE.Group {
  const group = new THREE.Group();
  const p = PAL[theme];
  const updaters: ((dt: number, t: number) => void)[] = [];

  const x0 = minX - 5;
  const x1 = maxX + 5;
  const z0 = minZ - 5;
  const z1 = maxZ + 5;
  const width = Math.max(8, x1 - x0);
  const depth = Math.max(8, z1 - z0);
  const cx = (x0 + x1) * 0.5;
  const cz = (z0 + z1) * 0.5;

  // Parse path coordinates for fast distance lookup
  const pathList: [number, number][] = [];
  if (pathCells) {
    for (const key of pathCells) {
      const parts = key.split(',');
      if (parts.length === 2) {
        const px = Number(parts[0]);
        const pz = Number(parts[1]);
        if (!Number.isNaN(px) && !Number.isNaN(pz)) pathList.push([px, pz]);
      }
    }
  }

  const phaseA = rand() * Math.PI * 2;
  const phaseB = rand() * Math.PI * 2;

  function minPathDist(wx: number, wz: number): number {
    if (pathList.length === 0) {
      // Fallback: treat interior [minX..maxX, minZ..maxZ] as flat playfield
      const dx = wx < minX ? minX - wx : wx > maxX ? wx - maxX : 0;
      const dz = wz < minZ ? minZ - wz : wz > maxZ ? wz - maxZ : 0;
      return Math.hypot(dx, dz);
    }
    let bestSq = Infinity;
    for (let i = 0; i < pathList.length; i++) {
      const dx = wx - pathList[i][0];
      const dz = wz - pathList[i][1];
      const d2 = dx * dx + dz * dz;
      if (d2 < bestSq) bestSq = d2;
    }
    return Math.sqrt(bestSq);
  }

  function edgeMask(wx: number, wz: number): number {
    const ex = Math.min(wx - x0, x1 - wx);
    const ez = Math.min(wz - z0, z1 - wz);
    const e = Math.min(ex, ez);
    return Math.max(0, Math.min(1, e / 1.4));
  }

  function sampleHeight(wx: number, wz: number): number {
    const pd = minPathDist(wx, wz);
    const em = edgeMask(wx, wz);

    if (theme === 'sea') {
      // Flat y = 0 shoal under pathCells; outside path: mix of tropical sandy islets and -0.28 ocean basin!
      if (pd <= 0.72) return 0;
      const islandWave =
        Math.sin(wx * 0.42 + phaseA) * Math.cos(wz * 0.42 + phaseB) +
        0.45 * Math.sin(wx * 0.85 - wz * 0.65 + phaseA);
      const tBlend = Math.min(1, (pd - 0.72) / 1.1);
      const raw = islandWave > 0.28 ? (islandWave - 0.28) * 0.62 * em : -0.28;
      return raw * tBlend;
    }

    // Land themes: strictly y = 0 under pathCells + 1.35u clearance for adjacent tiles/landmarks,
    // rising smoothly into themed perimeter hills/dunes/snowdrifts/volcanic ridges!
    if (pd <= 1.25) return 0;
    const ramp = Math.min(1, (pd - 1.25) / 2.2) * em;
    const wave =
      0.55 +
      0.32 * Math.sin(wx * 0.45 + phaseA) * Math.cos(wz * 0.42 + phaseB) +
      0.20 * Math.sin(wx * 0.92 - wz * 0.78 + phaseB);
    const maxH = theme === 'snow' ? 1.15 : theme === 'desert' ? 0.92 : theme === 'dark' ? 1.05 : 0.78;
    return Math.max(0, ramp * wave * maxH);
  }

  // Build vertex-colored top terrain mesh (~0.5 unit grid resolution)
  const segX = Math.min(96, Math.max(28, Math.round(width * 2)));
  const segZ = Math.min(96, Math.max(28, Math.round(depth * 2)));
  const topGeo = new THREE.PlaneGeometry(width, depth, segX, segZ);
  topGeo.rotateX(-Math.PI / 2);
  topGeo.translate(cx, 0, cz);

  const pos = topGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const cBase = new THREE.Color(THEME_STYLE[theme].ground);
  const cHigh = new THREE.Color(p.hillHigh);
  const cPath = new THREE.Color(
    theme === 'plains'
      ? 0x70c656
      : theme === 'forest'
      ? 0x387c46
      : theme === 'desert'
      ? 0xebc068
      : theme === 'sea'
      ? 0xf2d892
      : theme === 'snow'
      ? 0xd8ecff
      : 0x322244,
  );
  const cSeabed = new THREE.Color(0x165e9c);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const wx = pos.getX(i);
    const wz = pos.getZ(i);
    const h = sampleHeight(wx, wz);
    pos.setY(i, h);

    if (theme === 'sea') {
      if (h < -0.08) tmp.copy(cSeabed);
      else if (h < 0.14) tmp.copy(cPath);
      else tmp.copy(cBase).lerp(cHigh, Math.min(1, (h - 0.14) / 0.4));
    } else {
      const pd = minPathDist(wx, wz);
      if (pd < 1.1) {
        tmp.copy(cPath).lerp(cBase, Math.max(0, (pd - 0.4) / 0.7));
      } else {
        tmp.copy(cBase).lerp(cHigh, Math.min(1, h / 0.85));
      }
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  topGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  topGeo.computeVertexNormals();

  const topMat = new THREE.MeshToonMaterial({
    vertexColors: true,
    gradientMap: toonGradient(),
  });
  const topMesh = new THREE.Mesh(topGeo, topMat);
  topMesh.receiveShadow = true;
  topMesh.castShadow = false;
  topMesh.userData.noOutline = true;
  group.add(topMesh);

  // ---- Stepped Cliff / Tabletop Diorama Skirt Underneath ----
  const crust = box(width + 0.35, 0.28, depth + 0.35, toon(p.cliffTop), 0.08);
  crust.position.set(cx, -0.14, cz);
  crust.receiveShadow = true;
  group.add(crust);

  const midCliff = box(width - 0.25, 0.78, depth - 0.25, toon(p.cliffMid, { flat: true }), 0.12);
  midCliff.position.set(cx, -0.64, cz);
  midCliff.castShadow = true;
  midCliff.receiveShadow = true;
  group.add(midCliff);

  const deepCliff = cyl(
    Math.hypot(width, depth) * 0.44,
    Math.hypot(width, depth) * 0.32,
    1.15,
    toon(p.cliffDeep, { flat: true }),
    12,
  );
  deepCliff.scale.set(width / Math.hypot(width, depth) * 1.38, 1, depth / Math.hypot(width, depth) * 1.38);
  deepCliff.position.set(cx, -1.55, cz);
  group.add(deepCliff);

  // Decorative faceted cliff buttress boulders around diorama perimeter
  const cliffRockMat = toon(p.cliffMid, { flat: true });
  for (let i = 0; i < 12; i++) {
    const side = i % 4;
    const frac = ((Math.floor(i / 4) + 0.5) / 3 - 0.5) * 0.78;
    const bx = side < 2 ? cx + frac * width : side === 2 ? x0 + 0.1 : x1 - 0.1;
    const bz = side >= 2 ? cz + frac * depth : side === 0 ? z1 - 0.1 : z0 + 0.1;
    const crag = new THREE.Mesh(new THREE.DodecahedronGeometry(0.65, 0), cliffRockMat);
    crag.scale.set(1.1, 1.45, 0.9);
    crag.position.set(bx, -0.68, bz);
    crag.rotation.set(i * 0.5, i * 1.1, 0.2);
    group.add(crag);
  }

  // ---- Theme-specific Terrain Animated Features ----
  if (theme === 'sea') {
    const waterMat = toonUnique(0x229ef0, {
      emissive: 0x0c4c88,
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.84,
    });
    const waterGeo = new THREE.PlaneGeometry(width - 0.1, depth - 0.1, 24, 24);
    waterGeo.rotateX(-Math.PI / 2);
    const waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.position.set(cx, -0.045, cz);
    waterMesh.receiveShadow = true;
    waterMesh.userData.noOutline = true;
    group.add(waterMesh);

    // Shoreline white foam rings around path shoals & island clusters
    const foamMat = toonUnique(0xffffff, {
      emissive: 0xb8eeff,
      emissiveIntensity: 0.55,
      transparent: true,
      opacity: 0.82,
    });
    const foamRings: THREE.Mesh[] = [];
    const stride = Math.max(1, Math.ceil(pathList.length / 18));
    for (let i = 0; i < pathList.length; i += stride) {
      const [px, pz] = pathList[i];
      const ring = torus(0.62, 0.032, foamMat);
      ring.rotation.x = Math.PI / 2;
      ring.scale.z = 0.25;
      ring.position.set(px, -0.035, pz);
      markGlow(ring);
      group.add(ring);
      foamRings.push(ring);
    }

    const baseWaterPos = (waterGeo.attributes.position as THREE.BufferAttribute).array.slice() as Float32Array;
    updaters.push((_dt, t) => {
      const attr = waterGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < attr.count; i++) {
        const vx = baseWaterPos[i * 3];
        const vz = baseWaterPos[i * 3 + 2];
        attr.setY(i, Math.sin(vx * 0.9 + t * 2.2) * 0.022 + Math.cos(vz * 0.85 + t * 1.8) * 0.018);
      }
      attr.needsUpdate = true;
      foamRings.forEach((r, idx) => {
        const s = 1 + 0.08 * Math.sin(t * 2.5 + idx);
        r.scale.set(s, s, 0.25);
      });
      foamMat.opacity = 0.68 + 0.2 * Math.sin(t * 2.5);
    });
  } else if (theme === 'dark') {
    // Glowing molten lava cracks/rivers outside path + twin lava falls on front cliff!
    const lavaMat = toonUnique(0xff4a18, { emissive: 0xe62408, emissiveIntensity: 0.95 });
    for (let i = 0; i < 6; i++) {
      const sideX = i % 2 === 0 ? x0 + 2.2 + (i * 0.7) % 1.5 : x1 - 2.2 - (i * 0.6) % 1.5;
      const rz = z0 + ((i + 0.5) / 6) * depth;
      if (minPathDist(sideX, rz) > 1.5) {
        const river = box(2.4, 0.035, 0.26, lavaMat, 0.01);
        river.position.set(sideX, sampleHeight(sideX, rz) + 0.015, rz);
        river.rotation.y = (i - 2.5) * 0.35;
        markGlow(river);
        group.add(river);
      }
    }
    // Cliffside lava waterfalls on front edge (+Z)
    for (const ox of [-width * 0.24, width * 0.26]) {
      const fall = box(0.42, 1.35, 0.14, lavaMat, 0.03);
      fall.position.set(cx + ox, -0.62, z1 + 0.14);
      markGlow(fall);
      group.add(fall);
    }
    updaters.push((_dt, t) => {
      lavaMat.emissiveIntensity = 0.75 + 0.3 * Math.sin(t * 3.8);
    });
  } else if (theme === 'snow') {
    // Giant icicles hanging off cliff edge
    for (let i = 0; i < 14; i++) {
      const ix = x0 + 1 + ((i + 0.4) / 14) * (width - 2);
      const ic = cone(0.11, 0.55 + (i % 3) * 0.18, toon(0xb4ecff), 6);
      ic.rotation.x = Math.PI;
      ic.position.set(ix, -0.45, i % 2 === 0 ? z1 + 0.08 : z0 - 0.08);
      group.add(ic);
    }
  }

  addOutlines(group, 0.022, 0.08);
  if (updaters.length > 0) {
    group.userData.update = (dt: number, t: number) => {
      for (const fn of updaters) fn(dt, t);
    };
  }
  return group;
}

// ============================================================================
// 8. 3D BATTLE ARENAS
// ============================================================================

export function createBattleArena(theme: Theme): THREE.Group {
  const group = new THREE.Group();
  const p = PAL[theme];
  const updaters: ((dt: number, t: number) => void)[] = [];

  // ---- Extended Horizon Ground / Ocean / Lava Plane ----
  const groundY = theme === 'sea' ? -0.32 : theme === 'dark' ? -0.42 : -0.12;
  const horizonMat =
    theme === 'sea'
      ? toonUnique(0x1b88dc, { emissive: 0x0a3c74, emissiveIntensity: 0.45 })
      : theme === 'dark'
      ? toonUnique(0xff4214, { emissive: 0xd81c06, emissiveIntensity: 0.85 })
      : toon(THEME_STYLE[theme].ground);
  const horizon = new THREE.Mesh(new THREE.PlaneGeometry(42, 34, 24, 20), horizonMat);
  horizon.rotation.x = -Math.PI / 2;
  horizon.position.set(0, groundY, -4);
  horizon.receiveShadow = true;
  horizon.userData.noOutline = true;
  group.add(horizon);

  // ---- Central Combat Stage Floor at y = 0 (Hero at -2.1, Monster at +2.1) ----
  if (theme === 'sea') {
    // Wide Ship / Harbor Pier Deck Stage
    const hullBase = box(8.8, 0.42, 5.4, toon(p.woodDark), 0.08);
    hullBase.position.set(0, -0.22, -0.2);
    group.add(hullBase);

    const plankCount = 11;
    for (let i = 0; i < plankCount; i++) {
      const z = -2.4 + i * 0.44;
      const plank = box(8.5, 0.08, 0.41, toon(i % 2 === 0 ? p.slabTop : p.slabTrim), 0.012);
      plank.position.set(0, -0.04, z); // top strictly at y = 0!
      plank.receiveShadow = true;
      plank.userData.noOutline = true;
      group.add(plank);
    }
    // Dueling compass circles under (-2.1, 0, 0) and (+2.1, 0, 0)
    for (const sx of [-2.1, 2.1]) {
      const ring = torus(0.85, 0.02, toon(0xdcc28a));
      ring.rotation.x = Math.PI / 2;
      ring.scale.z = 0.25;
      ring.position.set(sx, 0.004, 0);
      ring.userData.noOutline = true;
      group.add(ring);
    }
  } else {
    // Octagonal / Circular Stepped Arena Dais with top strictly at y = 0
    const segs = theme === 'snow' || theme === 'dark' || theme === 'desert' ? 8 : 32;
    const subDais = cyl(4.65, 4.95, 0.46, toon(p.slabBase), segs);
    subDais.scale.set(1.12, 1, 0.78);
    subDais.position.set(0, -0.24, -0.15);
    subDais.receiveShadow = true;
    group.add(subDais);

    const mainFloor = cyl(4.35, 4.48, 0.14, toon(p.slabTop), segs);
    mainFloor.scale.set(1.12, 1, 0.78);
    mainFloor.position.set(0, -0.07, -0.15); // top at y = 0.0!
    mainFloor.receiveShadow = true;
    mainFloor.userData.noOutline = true;
    group.add(mainFloor);

    // Center & duelist floor inlays flush at y = 0.003
    const ringCol = theme === 'dark' ? 0xd82848 : theme === 'desert' ? 0xeab234 : p.slabTrim;
    const outerInlay = torus(3.6, 0.038, toon(ringCol));
    outerInlay.rotation.x = Math.PI / 2;
    outerInlay.scale.set(1.12, 0.78, 0.22);
    outerInlay.position.set(0, 0.002, -0.15);
    outerInlay.userData.noOutline = true;
    group.add(outerInlay);

    for (const sx of [-2.1, 2.1]) {
      const duelRing = torus(0.92, 0.026, toon(ringCol));
      duelRing.rotation.x = Math.PI / 2;
      duelRing.scale.z = 0.25;
      duelRing.position.set(sx, 0.003, 0);
      duelRing.userData.noOutline = true;
      group.add(duelRing);
    }
  }

  // ---- Rich Theme-Specific 3D Backdrop Scenery (-Z and Sides) ----
  const rand = makeSeededRand(theme.charCodeAt(0) * 977 + 13);

  if (theme === 'plains') {
    // Low stone back curb + oak trees & flowers + rolling hills + Windmill + Royal Castle
    for (let i = -3; i <= 3; i++) {
      if (Math.abs(i) === 0) continue;
      const pil = box(0.24, 0.42, 0.24, toon(p.stone), 0.02);
      pil.position.set(i * 1.25, 0.20, -3.45);
      group.add(pil);
    }
    for (const [tx, tz, sc] of [
      [-4.9, -2.4, 1.35],
      [4.9, -2.5, 1.3],
      [-3.6, -4.4, 1.5],
      [3.8, -4.6, 1.45],
    ]) {
      const tree = createDecoration('tree', 'plains', rand);
      tree.scale.setScalar(sc);
      tree.position.set(tx, -0.05, tz);
      group.add(tree);
    }
    for (const [fx, fz] of [[-3.4, -2.9], [3.3, -2.9], [-4.4, -1.2], [4.5, -1.0]]) {
      const fl = createDecoration('flower', 'plains', rand);
      fl.scale.setScalar(1.25);
      fl.position.set(fx, 0, fz);
      group.add(fl);
    }

    // Rolling background hills
    for (const [hx, hy, hz, rx, ry, rz, col] of [
      [-5.2, -0.4, -8.2, 4.4, 2.2, 3.0, 0x54ba48],
      [0.4, -0.5, -9.6, 5.2, 2.6, 3.4, 0x4aa842],
      [5.8, -0.4, -8.5, 4.5, 2.4, 3.0, 0x5ec850],
    ] as [number, number, number, number, number, number, number][]) {
      const hill = sphere(1, toon(col), 18, 12);
      hill.scale.set(rx, ry, rz);
      hill.position.set(hx, hy, hz);
      hill.userData.noOutline = true;
      group.add(hill);
    }

    const mill = createLandmark('windmill', 'plains');
    mill.scale.setScalar(0.95);
    mill.position.set(-5.0, 1.35, -7.8);
    mill.rotation.y = 0.35;
    group.add(mill);
    if (mill.userData.update) updaters.push(mill.userData.update);

    const castle = createLandmark('castle', 'plains');
    castle.scale.setScalar(1.25);
    castle.position.set(1.6, 1.55, -9.4);
    group.add(castle);
    if (castle.userData.update) updaters.push(castle.userData.update);
  } else if (theme === 'forest') {
    // Cathedral of giant mossy trees + glowing giant mushrooms + elven ruin arch
    for (const [tx, tz, rB, h] of [
      [-5.2, -2.8, 0.55, 5.2],
      [-3.2, -5.2, 0.62, 5.8],
      [0, -6.2, 0.68, 6.2],
      [3.3, -5.0, 0.60, 5.6],
      [5.3, -2.8, 0.55, 5.2],
    ]) {
      const gt = cyl(rB * 0.65, rB, h, toon(p.woodDark), 10);
      gt.position.set(tx, h * 0.45, tz);
      group.add(gt);
      const canopy = sphere(rB * 2.6, toon(p.foliageA), 14, 10);
      canopy.scale.y = 0.72;
      canopy.position.set(tx, h * 0.92, tz + 0.4);
      group.add(canopy);
    }

    // Giant bioluminescent mushrooms along back rim
    const shroomSpecs: [number, number, number, number][] = [
      [-4.0, -3.2, 1.15, 0x38f4d0],
      [-1.8, -3.7, 0.85, 0xc858ff],
      [1.9, -3.7, 0.95, 0x38f4d0],
      [4.1, -3.1, 1.2, 0xff5898],
    ];
    for (const [mx, mz, sc, col] of shroomSpecs) {
      const st = cyl(0.09 * sc, 0.14 * sc, 0.65 * sc, toon(0xf2ecd8), 10);
      st.position.set(mx, 0.30 * sc, mz);
      group.add(st);
      const cp = sphere(0.42 * sc, toon(col, { emissive: col, emissiveIntensity: 0.45 }), 14, 10);
      cp.scale.set(1.1, 0.52, 1.1);
      cp.position.set(mx, 0.66 * sc, mz);
      group.add(cp);
    }

    const shrine = createLandmark('shrine', 'forest');
    shrine.scale.setScalar(1.1);
    shrine.position.set(0, -0.05, -5.0);
    group.add(shrine);
    if (shrine.userData.update) updaters.push(shrine.userData.update);
  } else if (theme === 'desert') {
    // Sandstone colonnade + flaming brass braziers + oasis palms + Golden Pyramids & Dunes
    for (let i = -2; i <= 2; i++) {
      const a = i * 0.36;
      const px = Math.sin(a) * 5.0;
      const pz = -Math.cos(a) * 3.8 - 0.3;
      const h = i === 1 ? 1.15 : 2.25; // one dramatically broken ruin column
      const col = cyl(0.20, 0.24, h, toon(p.slabTop), 12);
      col.position.set(px, h * 0.5 - 0.05, pz);
      group.add(col);
      const band = cyl(0.25, 0.25, 0.10, toon(0xf0bc38), 12);
      band.position.set(px, 0.35, pz);
      group.add(band);
      if (i !== 1) {
        const cap = box(0.56, 0.16, 0.56, toon(0xeab238), 0.02);
        cap.position.set(px, h, pz);
        group.add(cap);
      }
    }

    for (const sx of [-3.6, 3.6]) {
      const lamp = createDecoration('lamp', 'desert', rand);
      lamp.scale.setScalar(1.3);
      lamp.position.set(sx, 0, -3.1);
      group.add(lamp);
    }

    const palmL = createDecoration('tree', 'sea', rand);
    palmL.scale.setScalar(1.35);
    palmL.position.set(-5.3, -0.05, -3.4);
    group.add(palmL);

    // Sweeping sand dunes + Grand Pyramids
    for (const [dx, dz, rx, ry] of [[-5.5, -8.5, 5.2, 1.8], [5.2, -8.8, 5.4, 2.0]]) {
      const dune = sphere(1, toon(0xeab85c), 16, 10);
      dune.scale.set(rx, ry, 3.2);
      dune.position.set(dx, -0.4, dz);
      dune.userData.noOutline = true;
      group.add(dune);
    }
    for (const [px, pz, sc] of [[-2.4, -9.2, 2.2], [2.8, -8.4, 2.8]]) {
      const pyr = cone(sc, sc * 1.25, toon(0xe6ac48, { flat: true }), 4);
      pyr.rotation.y = Math.PI / 4;
      pyr.position.set(px, sc * 0.58 - 0.1, pz);
      group.add(pyr);
      const goldTip = cone(sc * 0.22, sc * 0.28, toon(0xffe048, { emissive: 0x9a6200, emissiveIntensity: 0.55 }), 4);
      goldTip.rotation.y = Math.PI / 4;
      goldTip.position.set(px, sc * 1.08 - 0.1, pz);
      group.add(goldTip);
    }
  } else if (theme === 'sea') {
    // Ship / Pier back railing + barrels + animated ocean waves + coral islet + Lighthouse!
    for (let i = -4; i <= 4; i++) {
      const post = cyl(0.065, 0.075, 0.72, toon(p.woodDark), 8);
      post.position.set(i * 1.02, 0.36, -2.72);
      group.add(post);
    }
    const topRail = box(8.5, 0.07, 0.10, toon(p.wood), 0.012);
    topRail.position.set(0, 0.72, -2.72);
    group.add(topRail);

    for (const [bx, bz] of [[-3.8, -2.2], [3.9, -2.1]]) {
      const barrel = cyl(0.18, 0.18, 0.44, toon(0x8c5228), 12);
      barrel.position.set(bx, 0.22, bz);
      group.add(barrel);
    }

    // Tropical palm islet on left + Lighthouse cliff on right
    const isletL = cyl(1.8, 2.2, 0.55, toon(0xf2d488), 14);
    isletL.position.set(-5.6, -0.22, -5.8);
    group.add(isletL);
    const palm = createDecoration('tree', 'sea', rand);
    palm.scale.setScalar(1.45);
    palm.position.set(-5.5, 0.04, -5.7);
    group.add(palm);

    const cliffR = new THREE.Mesh(new THREE.DodecahedronGeometry(1.8, 0), toon(p.stoneDark, { flat: true }));
    cliffR.scale.set(1.2, 0.9, 1.1);
    cliffR.position.set(5.0, 0.15, -7.4);
    group.add(cliffR);
    const lighthouse = createLandmark('tower', 'sea');
    lighthouse.scale.setScalar(1.05);
    lighthouse.position.set(5.0, 1.35, -7.4);
    group.add(lighthouse);
    if (lighthouse.userData.update) updaters.push(lighthouse.userData.update);

    // Animated ocean waves on horizon plane
    const hGeo = horizon.geometry as THREE.PlaneGeometry;
    const baseWave = (hGeo.attributes.position as THREE.BufferAttribute).array.slice() as Float32Array;
    updaters.push((_dt, t) => {
      const attr = hGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < attr.count; i++) {
        const vx = baseWave[i * 3];
        const vy = baseWave[i * 3 + 1];
        attr.setZ(i, Math.sin(vx * 0.6 + t * 2.2) * 0.08 + Math.cos(vy * 0.7 + t * 1.7) * 0.06);
      }
      attr.needsUpdate = true;
    });
  } else if (theme === 'snow') {
    // Ice crystal pillars + snow pines + jagged Alpine Peaks + shimmering Aurora Borealis!
    for (let i = -2; i <= 2; i++) {
      const a = i * 0.38;
      const ix = Math.sin(a) * 4.9;
      const iz = -Math.cos(a) * 3.7 - 0.3;
      const crys = createDecoration('crystal', 'snow', rand);
      crys.scale.setScalar(1.85);
      crys.position.set(ix, -0.05, iz);
      group.add(crys);
    }
    for (const [tx, tz, sc] of [[-5.2, -2.5, 1.4], [5.2, -2.5, 1.4], [-3.8, -5.2, 1.55], [3.9, -5.2, 1.5]]) {
      const pine = createDecoration('tree', 'snow', rand);
      pine.scale.setScalar(sc);
      pine.position.set(tx, -0.05, tz);
      group.add(pine);
    }

    // Jagged snow-capped Alpine peaks across -Z
    for (const [mx, mz, r, h] of [
      [-6.5, -9.2, 2.8, 5.0],
      [-2.2, -9.8, 3.2, 5.8],
      [2.4, -9.5, 3.0, 5.4],
      [6.6, -9.0, 2.7, 4.8],
    ]) {
      const mt = cone(r, h, toon(0x6888b4, { flat: true }), 6);
      mt.position.set(mx, h * 0.45 - 0.2, mz);
      group.add(mt);
      const snowCap = cone(r * 0.56, h * 0.56, toon(0xf6fbff, { flat: true }), 6);
      snowCap.position.set(mx, h * 0.67 - 0.18, mz);
      group.add(snowCap);
    }

    // Shimmering Aurora Borealis ribbons in the sky!
    const auroraRibbons: THREE.Mesh[] = [];
    for (let k = 0; k < 2; k++) {
      const rGeo = new THREE.PlaneGeometry(16, 1.7, 28, 2);
      const rCol = k === 0 ? 0x52ffd2 : 0xa878ff;
      const rMat = new THREE.MeshBasicMaterial({
        color: rCol,
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
      });
      const rib = new THREE.Mesh(rGeo, rMat);
      rib.position.set(k * 1.2 - 0.6, 4.3 + k * 0.7, -10.5 - k * 0.6);
      markGlow(rib);
      group.add(rib);
      auroraRibbons.push(rib);
    }
    updaters.push((_dt, t) => {
      auroraRibbons.forEach((rib, k) => {
        const attr = (rib.geometry as THREE.PlaneGeometry).attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < attr.count; i++) {
          const x = attr.getX(i);
          attr.setZ(i, Math.sin(x * 0.45 + t * 1.4 + k * 2) * 0.65);
        }
        attr.needsUpdate = true;
      });
    });
  } else {
    // DARK: Demon Lord's Obsidian Throne Room — gothic horned pillars, braziers, Demon Throne & Lava Falls!
    for (let i = -2; i <= 2; i++) {
      if (i === 0) continue;
      const a = i * 0.36;
      const px = Math.sin(a) * 5.0;
      const pz = -Math.cos(a) * 3.8 - 0.3;
      const pil = cyl(0.24, 0.30, 3.6, toon(0x28183c), 8);
      pil.position.set(px, 1.75, pz);
      group.add(pil);
      const horn = cone(0.22, 0.65, toon(p.slabTrim), 6);
      horn.position.set(px, 3.82, pz);
      group.add(horn);
    }

    // Center Demon Throne / Gothic Stained-Glass Archway at z = -4.8
    const throneDais = box(2.4, 0.36, 1.4, toon(0x221432), 0.03);
    throneDais.position.set(0, 0.16, -4.4);
    group.add(throneDais);
    const throneBack = extrude(
      [
        [-0.75, 0],
        [-0.90, 2.2],
        [-0.38, 2.9],
        [0, 2.4],
        [0.38, 2.9],
        [0.90, 2.2],
        [0.75, 0],
      ],
      0.24,
      toon(0x321c48),
      0.03,
    );
    throneBack.position.set(0, 0.32, -4.7);
    group.add(throneBack);
    const roseGem = sphere(0.32, toon(0xff2458, { emissive: 0xd81040, emissiveIntensity: 0.9 }), 12, 10);
    roseGem.scale.z = 0.4;
    roseGem.position.set(0, 1.85, -4.55);
    markGlow(roseGem);
    group.add(roseGem);

    // Flaming gothic braziers
    const arenaFlames: THREE.Group[] = [];
    for (const [bx, bz] of [[-3.8, -2.9], [3.8, -2.9], [-1.5, -3.9], [1.5, -3.9]]) {
      const stand = cyl(0.14, 0.22, 0.72, toon(0x2a1c38), 8);
      stand.position.set(bx, 0.36, bz);
      group.add(stand);
      const bowl = cyl(0.26, 0.14, 0.16, toon(p.slabTrim), 10);
      bowl.position.set(bx, 0.76, bz);
      group.add(bowl);
      arenaFlames.push(addFlameCluster(group, bx, 0.82, bz, 1.55, 0xff4818, 0xffe458));
    }

    // Volcanic cliffs + glowing Lava Waterfalls at back sides
    const lavaFallMat = toonUnique(0xff5218, { emissive: 0xe62808, emissiveIntensity: 0.95 });
    for (const sx of [-5.2, 5.2]) {
      const cliff = cyl(1.2, 1.8, 4.8, toon(0x1c1028, { flat: true }), 8);
      cliff.position.set(sx, 1.9, -7.8);
      group.add(cliff);
      const fall = box(0.68, 4.6, 0.22, lavaFallMat, 0.04);
      fall.position.set(sx * 0.92, 1.8, -6.8);
      markGlow(fall);
      group.add(fall);
    }

    updaters.push((_dt, t) => {
      arenaFlames.forEach((f, idx) => {
        f.scale.y = 0.9 + 0.22 * Math.sin(t * 10 + idx * 1.9);
        f.rotation.y = t * 1.4 + idx;
      });
      lavaFallMat.emissiveIntensity = 0.78 + 0.28 * Math.sin(t * 4.2);
      (horizonMat as THREE.MeshToonMaterial).emissiveIntensity = 0.72 + 0.22 * Math.sin(t * 3.0);
    });
  }

  // ---- Ambient Drifting Particles (Pollen / Fireflies / Sand / Spray / Snow / Embers) ----
  const particleCol =
    theme === 'plains'
      ? 0xfff8b8
      : theme === 'forest'
      ? 0x9eff78
      : theme === 'desert'
      ? 0xffe098
      : theme === 'sea'
      ? 0xb8f8ff
      : theme === 'snow'
      ? 0xffffff
      : 0xff5a24;
  const pMat = new THREE.MeshBasicMaterial({ color: particleCol, transparent: true, opacity: 0.85 });
  const pGeo = new THREE.SphereGeometry(0.042, 6, 5);
  const particles: { m: THREE.Mesh; bx: number; by: number; bz: number; sp: number; ph: number }[] = [];
  for (let i = 0; i < 26; i++) {
    const m = new THREE.Mesh(pGeo, pMat);
    const bx = (rand() - 0.5) * 10.5;
    const by = 0.35 + rand() * 3.4;
    const bz = -6.5 + rand() * 8.2;
    m.position.set(bx, by, bz);
    markGlow(m);
    group.add(m);
    particles.push({ m, bx, by, bz, sp: 0.4 + rand() * 0.7, ph: rand() * Math.PI * 2 });
  }
  updaters.push((_dt, t) => {
    for (const pt of particles) {
      if (theme === 'snow') {
        const y = 3.8 - ((t * pt.sp * 0.9 + pt.ph) % 3.7);
        pt.m.position.set(pt.bx + Math.sin(t * pt.sp + pt.ph) * 0.35, y, pt.bz);
      } else if (theme === 'dark') {
        const y = 0.1 + ((t * pt.sp * 1.1 + pt.ph) % 3.8);
        pt.m.position.set(pt.bx + Math.sin(t * 1.8 + pt.ph) * 0.28, y, pt.bz);
      } else {
        pt.m.position.set(
          pt.bx + Math.sin(t * pt.sp + pt.ph) * 0.45,
          pt.by + Math.cos(t * pt.sp * 1.3 + pt.ph) * 0.28,
          pt.bz + Math.sin(t * 0.5 + pt.ph) * 0.2,
        );
      }
    }
  });

  addOutlines(group, 0.02, 0.05);
  // Preserve shadows cleanly: floor & horizon receive shadows without self-casting acne
  group.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || m.userData.isOutline) return;
    if (m === horizon || m.position.y === -0.07 || m.position.y === -0.04) {
      m.castShadow = false;
      m.receiveShadow = true;
    } else if (!m.userData.noOutline) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
  });

  group.userData.update = (dt: number, t: number) => {
    for (const fn of updaters) fn(dt, t);
  };

  return group;
}
