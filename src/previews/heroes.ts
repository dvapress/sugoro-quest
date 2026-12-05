import type { PreviewItem } from '../previewSets';
import { createHero } from '../models/heroes';
import { createDiceman, Die3D, DieValue } from '../models/dice';
import type { HeroClass } from '../models/types';

export const sets: Record<string, () => PreviewItem[]> = {
  heroes: () => {
    const classes: HeroClass[] = ['fighter', 'elf', 'dwarf', 'halfelf'];
    return classes.map((cls) => {
      const m = createHero(cls);
      return {
        name: cls,
        object: m.root,
        model: m,
        size: 1.65,
      };
    });
  },
  dice: () => {
    const ranks: DieValue[] = [1, 2, 3, 4, 5, 6];
    const items: PreviewItem[] = ranks.map((n) => {
      const m = createDiceman(n);
      return {
        name: `diceman${n}`,
        object: m.root,
        model: m,
        size: 1.35,
      };
    });

    const dieSpin = new Die3D({ size: 0.68 });
    dieSpin.spinIdle();
    items.push({
      name: 'die_spin',
      object: dieSpin.root,
      update: (dt) => dieSpin.update(dt),
      size: 1.35,
    });

    const dieRoll = new Die3D({ size: 0.68 });
    dieRoll.roll(1);
    items.push({
      name: 'die_roll',
      object: dieRoll.root,
      update: (dt) => dieRoll.update(dt),
      size: 1.35,
    });

    return items;
  },
};
