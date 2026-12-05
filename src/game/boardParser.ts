/**
 * Parses ASCII stage maps from `src/game/data.ts` into a traversable board graph,
 * warp pairs, landmarks, and deterministic environment decorations.
 */
import type { DecoKind, LandmarkKind, Theme, TileType } from '../models/types';
import type { StageDef } from './data';

export interface BoardTileNode {
  id: number;
  x: number;
  z: number;
  type: TileType;
  neighbors: number[];
  warpPartnerId?: number;
}

export interface LandmarkPlacement {
  kind: LandmarkKind;
  x: number;
  z: number;
}

export interface DecoPlacement {
  kind: DecoKind;
  x: number;
  z: number;
  rotY: number;
  scale: number;
}

export interface ParsedBoard {
  tiles: BoardTileNode[];
  startId: number;
  bossId: number;
  gateId: number;
  keyId: number;
  landmarks: LandmarkPlacement[];
  decorations: DecoPlacement[];
  pathCells: Set<string>;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

const TILE_CHAR_MAP: Record<string, TileType> = {
  S: 'start',
  '.': 'plain',
  M: 'monster',
  T: 'treasure',
  $: 'shop',
  I: 'inn',
  H: 'spring',
  X: 'trap',
  W: 'warp',
  '?': 'event',
  D: 'diceman',
  K: 'key',
  G: 'gate',
  B: 'boss',
};

const LANDMARK_CHAR_MAP: Record<string, LandmarkKind> = {
  c: 'castle',
  t: 'town',
  s: 'shrine',
  o: 'tower',
  w: 'windmill',
  d: 'dock',
  b: 'bossCastle',
};

const THEME_DECOS: Record<Theme, DecoKind[]> = {
  plains: ['tree', 'tree', 'bush', 'flower', 'flower', 'rock', 'fence', 'lamp'],
  forest: ['tree', 'tree', 'tree', 'bush', 'bush', 'flower', 'rock', 'lamp'],
  desert: ['rock', 'rock', 'ruin', 'tree', 'crystal', 'bush'],
  sea: ['tree', 'rock', 'bush', 'flower', 'lamp', 'fence'],
  snow: ['tree', 'tree', 'rock', 'crystal', 'crystal', 'lamp'],
  dark: ['crystal', 'crystal', 'ruin', 'rock', 'tree', 'lamp'],
};

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function parseStageBoard(stage: StageDef): ParsedBoard {
  const rows = stage.map;
  const h = rows.length;
  const w = Math.max(...rows.map((r) => r.length));

  const grid = new Map<string, number>();
  const tiles: BoardTileNode[] = [];
  const landmarks: LandmarkPlacement[] = [];
  const pathCells = new Set<string>();
  const occupied = new Set<string>();

  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  const cxOff = Math.floor(w / 2);
  const czOff = Math.floor(h / 2);

  for (let r = 0; r < h; r++) {
    const line = rows[r];
    for (let c = 0; c < line.length; c++) {
      const ch = line[c];
      if (ch === ' ') continue;
      const x = c - cxOff;
      const z = r - czOff;
      const key = `${x},${z}`;

      if (TILE_CHAR_MAP[ch]) {
        const id = tiles.length;
        tiles.push({ id, x, z, type: TILE_CHAR_MAP[ch], neighbors: [] });
        grid.set(key, id);
        pathCells.add(key);
        occupied.add(key);
        minX = Math.min(minX, x); maxX = Math.max(maxX, x);
        minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
      } else if (LANDMARK_CHAR_MAP[ch]) {
        landmarks.push({ kind: LANDMARK_CHAR_MAP[ch], x, z });
        // Reserve 3x3 around landmarks so decorations & terrain keep clean space
        for (let dx = -1; dx <= 1; dx++) {
          for (let dz = -1; dz <= 1; dz++) {
            occupied.add(`${x + dx},${z + dz}`);
            pathCells.add(`${x + dx},${z + dz}`);
          }
        }
        minX = Math.min(minX, x); maxX = Math.max(maxX, x);
        minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
      }
    }
  }

  // Orthogonal adjacency
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (const t of tiles) {
    for (const [dx, dz] of dirs) {
      const nid = grid.get(`${t.x + dx},${t.z + dz}`);
      if (nid !== undefined) t.neighbors.push(nid);
    }
  }

  // Pair warps
  const warps = tiles.filter((t) => t.type === 'warp');
  for (let i = 0; i + 1 < warps.length; i += 2) {
    warps[i].warpPartnerId = warps[i + 1].id;
    warps[i + 1].warpPartnerId = warps[i].id;
  }

  const startId = tiles.find((t) => t.type === 'start')?.id ?? 0;
  const bossId = tiles.find((t) => t.type === 'boss')?.id ?? tiles.length - 1;
  const gateId = tiles.find((t) => t.type === 'gate')?.id ?? -1;
  const keyId = tiles.find((t) => t.type === 'key')?.id ?? -1;

  // Scatter deterministic decorations around the island outside path & landmarks
  const rand = mulberry32(stage.id * 9137 + 42);
  const decorations: DecoPlacement[] = [];
  const palette = THEME_DECOS[stage.theme];
  for (let z = minZ - 3; z <= maxZ + 3; z++) {
    for (let x = minX - 3; x <= maxX + 3; x++) {
      const k = `${x},${z}`;
      if (occupied.has(k)) continue;
      // Check distance to nearest tile so path isn't occluded from front
      const nearPath = dirs.some(([dx, dz]) => grid.has(`${x + dx},${z + dz}`));
      const prob = stage.theme === 'sea' ? (nearPath ? 0.12 : 0.06) : (nearPath ? 0.22 : 0.34);
      if (rand() < prob) {
        let kind = palette[Math.floor(rand() * palette.length)];
        // Avoid tall trees right in front (+Z) of a path tile so they don't block view
        if (kind === 'tree' && grid.has(`${x},${z - 1}`)) {
          kind = stage.theme === 'desert' || stage.theme === 'dark' ? 'rock' : 'flower';
        }
        decorations.push({
          kind,
          x: x + (rand() - 0.5) * 0.32,
          z: z + (rand() - 0.5) * 0.32,
          rotY: rand() * Math.PI * 2,
          scale: 0.82 + rand() * 0.36,
        });
      }
    }
  }

  return { tiles, startId, bossId, gateId, keyId, landmarks, decorations, pathCells, minX, maxX, minZ, maxZ };
}
