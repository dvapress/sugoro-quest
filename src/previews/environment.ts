import * as THREE from 'three';
import type { PreviewItem } from '../previewSets';
import type { DecoKind, LandmarkKind, Theme, TileType } from '../models/types';
import {
  createBattleArena,
  createDecoration,
  createLandmark,
  createPathConnector,
  createTerrain,
} from '../models/environment';
import { createTile } from '../models/environment';

const ALL_THEMES: Theme[] = ['plains', 'forest', 'desert', 'sea', 'snow', 'dark'];

const TILE_TYPES: TileType[] = [
  'start',
  'plain',
  'monster',
  'treasure',
  'shop',
  'inn',
  'spring',
  'trap',
  'warp',
  'event',
  'diceman',
  'key',
  'gate',
  'boss',
];

const LANDMARK_KINDS: LandmarkKind[] = [
  'castle',
  'town',
  'shrine',
  'tower',
  'bossCastle',
  'dock',
  'windmill',
];

const DECO_KINDS: DecoKind[] = [
  'tree',
  'bush',
  'rock',
  'flower',
  'house',
  'fence',
  'lamp',
  'crystal',
  'ruin',
];

function getQueryTheme(): Theme | null {
  if (typeof location === 'undefined') return null;
  const raw = new URLSearchParams(location.search).get('theme') as Theme | null;
  return raw && ALL_THEMES.includes(raw) ? raw : null;
}

function seededRand(seed: number): () => number {
  let s = seed | 0 || 98765;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) % 100000) / 100000;
  };
}

function wrapUpdatable(name: string, obj: THREE.Object3D, size: number): PreviewItem {
  let t = 0;
  return {
    name,
    object: obj,
    size,
    update: (dt: number) => {
      t += dt;
      obj.userData.update?.(dt, t);
    },
  };
}

function makeMiniBoardDiorama(theme: Theme): PreviewItem {
  const root = new THREE.Group();
  const rand = seededRand(theme.charCodeAt(0) * 131 + 7);

  // Miniature S-curve sugoroku path across [-2..2, -1..1]
  const coords: [number, number, TileType][] = [
    [-2, -1, 'start'],
    [-1, -1, 'plain'],
    [0, -1, 'monster'],
    [1, -1, 'shop'],
    [1, 0, 'spring'],
    [0, 0, 'treasure'],
    [-1, 0, 'key'],
    [-1, 1, 'warp'],
    [0, 1, 'gate'],
    [1, 1, 'boss'],
  ];

  const pathSet = new Set<string>(coords.map(([x, z]) => `${x},${z}`));
  const terrain = createTerrain(theme, -2, 2, -1, 1, rand, pathSet);
  root.add(terrain);

  const updatables: THREE.Object3D[] = [terrain];

  for (let i = 0; i < coords.length; i++) {
    const [x, z, tp] = coords[i];
    const tile = createTile(tp, theme);
    tile.position.set(x, 0, z);
    if (i === 2) tile.userData.setHighlight?.(true);
    root.add(tile);
    updatables.push(tile);

    if (i > 0) {
      const [px, pz] = coords[i - 1];
      const conn = createPathConnector(new THREE.Vector3(px, 0, pz), new THREE.Vector3(x, 0, z), theme);
      root.add(conn);
    }
  }

  // Place two landmarks + a handful of themed decorations beside the path
  const lmA = createLandmark(theme === 'sea' ? 'dock' : 'castle', theme);
  lmA.position.set(-3.4, 0, -2.0);
  root.add(lmA);
  updatables.push(lmA);

  const lmB = createLandmark('bossCastle', theme);
  lmB.position.set(2.8, 0, 1.4);
  root.add(lmB);
  updatables.push(lmB);

  const decoPlacements: [number, number, DecoKind][] = [
    [-3.2, 1.8, 'tree'],
    [3.2, -1.8, 'tree'],
    [-2.5, 0.3, 'rock'],
    [2.6, -0.3, 'crystal'],
    [0.2, -2.5, 'flower'],
    [-0.5, 2.4, 'lamp'],
  ];
  for (const [dx, dz, dk] of decoPlacements) {
    const d = createDecoration(dk, theme, rand);
    d.position.set(dx, 0, dz);
    root.add(d);
  }

  let elapsed = 0;
  return {
    name: `terrain:${theme}`,
    object: root,
    size: 16,
    update: (dt: number) => {
      elapsed += dt;
      for (const u of updatables) u.userData.update?.(dt, elapsed);
    },
  };
}

export const sets: Record<string, () => PreviewItem[]> = {
  tiles: () => {
    const theme = getQueryTheme() ?? 'plains';
    const items: PreviewItem[] = TILE_TYPES.map((tp) =>
      wrapUpdatable(tp, createTile(tp, theme), 1.45),
    );

    // Extra state-verification items: highlighted plain + connector pair (opened gate & looted chest)
    const hlTile = createTile('plain', theme);
    hlTile.userData.setHighlight(true);
    items.push(wrapUpdatable('highlight', hlTile, 1.45));

    const pair = new THREE.Group();
    const tA = createTile('treasure', theme);
    tA.userData.setCleared(true);
    tA.position.set(-0.5, 0, 0);
    const tB = createTile('gate', theme);
    tB.userData.setGateOpen(true);
    tB.position.set(0.5, 0, 0);
    const conn = createPathConnector(new THREE.Vector3(-0.5, 0, 0), new THREE.Vector3(0.5, 0, 0), theme);
    pair.add(tA, tB, conn);
    pair.userData.update = (dt: number, t: number) => {
      tA.userData.update?.(dt, t);
      tB.userData.update?.(dt, t);
    };
    items.push(wrapUpdatable('open+connector', pair, 2.1));

    return items;
  },

  landmarks: () => {
    const theme = getQueryTheme() ?? 'plains';
    return LANDMARK_KINDS.map((kind) =>
      wrapUpdatable(kind, createLandmark(kind, theme), 2.5),
    );
  },

  decorations: () => {
    const theme = getQueryTheme() ?? 'plains';
    const rand = seededRand(12345);
    return DECO_KINDS.map((kind) =>
      wrapUpdatable(kind, createDecoration(kind, theme, rand), 1.5),
    );
  },

  terrain: () => {
    const qTheme = getQueryTheme();
    const themes = qTheme ? [qTheme] : ALL_THEMES;
    return themes.map((th) => makeMiniBoardDiorama(th));
  },

  arena: () => {
    const qTheme = getQueryTheme();
    const themes = qTheme ? [qTheme] : ALL_THEMES;
    return themes.map((th) => wrapUpdatable(`arena:${th}`, createBattleArena(th), qTheme ? 9.8 : 16));
  },
};
