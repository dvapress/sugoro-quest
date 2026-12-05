import './ui/styles.css';
import type { ModelAssets } from './game/assetsContract';
import { createHero, HERO_COLORS } from './models/heroes';
import { Die3D, createDiceman } from './models/dice';
import { createMonsterA } from './models/monstersA';
import { createMonsterB } from './models/monstersB';
import {
  TILE_TOP,
  THEME_STYLE,
  createTile,
  createPathConnector,
  createDecoration,
  createLandmark,
  createTerrain,
  createBattleArena,
} from './models/environment';
import { GameApp } from './ui/gameApp';

const assets: ModelAssets = {
  tileTop: TILE_TOP,
  heroColors: HERO_COLORS,
  themeStyle: THEME_STYLE,
  createHero,
  createDie: (opts) => new Die3D(opts),
  createDiceman,
  createMonster: (id) => {
    const m = createMonsterA(id) ?? createMonsterB(id);
    if (!m) throw new Error(`Unknown monster id: ${id}`);
    return m;
  },
  createTile,
  createPathConnector,
  createDecoration,
  createLandmark,
  createTerrain,
  createBattleArena,
};

const stageContainer = document.getElementById('stage3d')!;
const uiRoot = document.getElementById('ui-root')!;
new GameApp(uiRoot, stageContainer, assets);
