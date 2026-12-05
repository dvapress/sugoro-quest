import type * as THREE from 'three';
import type { Model } from '../models/common';
import type { DecoKind, HeroClass, LandmarkKind, MonsterId, Theme, TileType } from '../models/types';

export type DieValue = 1 | 2 | 3 | 4 | 5 | 6;

export interface DieHandle {
  root: THREE.Group;
  readonly isRolling: boolean;
  spinIdle(): void;
  roll(value: DieValue, onDone?: () => void): void;
  update(dt: number): void;
}

export interface ThemeAtmosphere {
  sky: number;
  fog: number;
  fogNear: number;
  fogFar: number;
  ground: number;
  ambient: number;
  sun: number;
  sunIntensity: number;
}

export interface ModelAssets {
  tileTop: number;
  heroColors: Record<HeroClass, number>;
  themeStyle: Record<Theme, ThemeAtmosphere>;
  createHero(cls: HeroClass): Model;
  createDie(opts?: { size?: number; color?: number; pipColor?: number }): DieHandle;
  createDiceman(n: DieValue): Model;
  createMonster(id: MonsterId): Model;
  createTile(type: TileType, theme: Theme): THREE.Group;
  createPathConnector(from: THREE.Vector3, to: THREE.Vector3, theme: Theme): THREE.Object3D;
  createDecoration(kind: DecoKind, theme: Theme, rand: () => number): THREE.Object3D;
  createLandmark(kind: LandmarkKind, theme: Theme): THREE.Object3D;
  createTerrain(theme: Theme, minX: number, maxX: number, minZ: number, maxZ: number, rand: () => number, pathCells?: Set<string>): THREE.Group;
  createBattleArena(theme: Theme): THREE.Group;
}
