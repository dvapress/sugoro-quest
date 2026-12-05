import type { PreviewItem } from '../previewSets';
import type { MonsterId } from '../models/types';
import { createMonsterA, MONSTERS_A } from '../models/monstersA';

const STAGE1_IDS: MonsterId[] = ['slime', 'bat', 'goblin', 'wolf', 'kingSlime'];
const STAGE2_IDS: MonsterId[] = ['mushroom', 'killerBee', 'orc', 'snake', 'treant'];
const STAGE3_IDS: MonsterId[] = ['scorpion', 'mummy', 'sandWorm', 'skeleton', 'sphinx'];
const BOSS_IDS = new Set<MonsterId>(['kingSlime', 'treant', 'sphinx']);

function makeItems(ids: MonsterId[]): PreviewItem[] {
  const out: PreviewItem[] = [];
  for (const id of ids) {
    const m = createMonsterA(id);
    if (!m) continue;
    out.push({
      name: id,
      object: m.root,
      model: m,
      size: BOSS_IDS.has(id) ? 2.9 : 1.9,
    });
  }
  return out;
}

export const sets: Record<string, () => PreviewItem[]> = {
  monstersA: () => makeItems(MONSTERS_A),
  stage1: () => makeItems(STAGE1_IDS),
  stage2: () => makeItems(STAGE2_IDS),
  stage3: () => makeItems(STAGE3_IDS),
};
