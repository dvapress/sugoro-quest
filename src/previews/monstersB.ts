import type { PreviewItem } from '../previewSets';
import type { MonsterId } from '../models/types';
import { MONSTERS_B, createMonsterB } from '../models/monstersB';

const STAGE_4: MonsterId[] = ['crab', 'merman', 'jellyfish', 'ghostPirate', 'kraken'];
const STAGE_5: MonsterId[] = ['yeti', 'iceWisp', 'evilEye', 'golem', 'iceDragon'];
const STAGE_6: MonsterId[] = ['darkKnight', 'gargoyle', 'lich', 'hellHound', 'darkLord'];

function buildItems(ids: MonsterId[]): PreviewItem[] {
  return ids.map((id) => {
    const model = createMonsterB(id)!;
    const size = id === 'darkLord' ? 4.8 : model.height > 2.2 ? 4.2 : 2.3;
    return {
      name: id,
      object: model.root,
      model,
      size,
    };
  });
}

export const sets: Record<string, () => PreviewItem[]> = {
  monstersB: () => buildItems(MONSTERS_B),
  stage4: () => buildItems(STAGE_4),
  stage5: () => buildItems(STAGE_5),
  stage6: () => buildItems(STAGE_6),
};
