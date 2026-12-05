import type * as THREE from 'three';
import type { Model } from './models/common';

export interface PreviewItem {
  name: string;
  object: THREE.Object3D;
  model?: Model;
  update?: (dt: number) => void;
  /** grid cell size hint */
  size?: number;
}

/** Each file in src/previews/*.ts exports `sets: Record<string, () => PreviewItem[]>` */
const mods = import.meta.glob('./previews/*.ts', { eager: true }) as Record<string, { sets?: Record<string, () => PreviewItem[]> }>;
export const PREVIEW_SETS: Record<string, () => PreviewItem[]> = {};
for (const m of Object.values(mods)) Object.assign(PREVIEW_SETS, m.sets ?? {});
