import type { HeroClass, MonsterId, Theme } from '../models/types';

// ============================================================== heroes

export interface ClassDef {
  id: HeroClass;
  name: string;
  jp: string;
  desc: string;
  base: { hp: number; mp: number; str: number; def: number; agi: number; mag: number };
  grow: { hp: number; mp: number; str: number; def: number; agi: number; mag: number };
  /** growth multiplier after level 10 (half-elf late bloomer) */
  lateBloom?: number;
  critBonus: number;
  spells: { lv: number; id: SpellId }[];
}

export const CLASSES: Record<HeroClass, ClassDef> = {
  fighter: {
    id: 'fighter', name: 'Fighter', jp: 'Swordsman',
    desc: 'A balanced knight with strong offense and defense. Learns basic healing magic—ideal for beginners.',
    base: { hp: 32, mp: 4, str: 8, def: 7, agi: 5, mag: 3 },
    grow: { hp: 8, mp: 1.5, str: 2.4, def: 2.0, agi: 1.2, mag: 0.8 },
    critBonus: 0.03,
    spells: [{ lv: 3, id: 'heal' }, { lv: 9, id: 'fire' }, { lv: 15, id: 'healAll' }],
  },
  elf: {
    id: 'elf', name: 'Elf', jp: 'Archmage',
    desc: 'Low HP, but masters devastating attack magic. Manage MP carefully to dominate every battle.',
    base: { hp: 20, mp: 18, str: 4, def: 4, agi: 7, mag: 9 },
    grow: { hp: 5, mp: 5, str: 1.2, def: 1.2, agi: 1.8, mag: 2.8 },
    critBonus: 0,
    spells: [
      { lv: 1, id: 'fire' }, { lv: 2, id: 'heal' }, { lv: 4, id: 'sleep' }, { lv: 6, id: 'ice' },
      { lv: 9, id: 'thunder' }, { lv: 12, id: 'healAll' }, { lv: 15, id: 'meteor' },
    ],
  },
  dwarf: {
    id: 'dwarf', name: 'Dwarf', jp: 'Berserker',
    desc: 'An unmatched heavy warrior with massive strength and high critical rate, but cannot cast any magic.',
    base: { hp: 38, mp: 0, str: 10, def: 8, agi: 3, mag: 0 },
    grow: { hp: 10, mp: 0, str: 3.0, def: 2.3, agi: 1.0, mag: 0 },
    critBonus: 0.1,
    spells: [],
  },
  halfelf: {
    id: 'halfelf', name: 'Half-Elf', jp: 'Spellblade',
    desc: 'A nimble spellblade skilled in support magic. Starts humble, but surges in power after Level 10.',
    base: { hp: 24, mp: 10, str: 6, def: 5, agi: 8, mag: 6 },
    grow: { hp: 6, mp: 3, str: 1.9, def: 1.6, agi: 2.0, mag: 2.0 },
    lateBloom: 1.6,
    critBonus: 0.05,
    spells: [
      { lv: 1, id: 'power' }, { lv: 3, id: 'heal' }, { lv: 6, id: 'haste' }, { lv: 8, id: 'thunder' },
      { lv: 12, id: 'healAll' }, { lv: 15, id: 'holy' },
    ],
  },
};

export const MAX_LEVEL = 30;
export const expToNext = (lv: number) => Math.round(12 * Math.pow(lv, 1.85));

// ============================================================== spells

export type SpellId = 'fire' | 'ice' | 'thunder' | 'meteor' | 'heal' | 'healAll' | 'sleep' | 'power' | 'haste' | 'holy';
export interface SpellDef { id: SpellId; name: string; mp: number; kind: 'damage' | 'heal' | 'buff' | 'status'; power: number; desc: string; color: number }
export const SPELLS: Record<SpellId, SpellDef> = {
  fire: { id: 'fire', name: 'Fireball', mp: 3, kind: 'damage', power: 1.4, desc: 'Scorches the enemy with flame', color: 0xff6a20 },
  ice: { id: 'ice', name: 'Ice Blade', mp: 6, kind: 'damage', power: 2.1, desc: 'Summons razor-sharp shards of ice', color: 0x7fdcff },
  thunder: { id: 'thunder', name: 'Thunderbolt', mp: 9, kind: 'damage', power: 2.9, desc: 'Calls down a bolt of lightning', color: 0xffe94a },
  meteor: { id: 'meteor', name: 'Meteor', mp: 18, kind: 'damage', power: 4.6, desc: 'Rains a blazing meteor from above', color: 0xff3a6a },
  holy: { id: 'holy', name: 'Holy Blade', mp: 14, kind: 'damage', power: 3.8, desc: 'Strikes with a blade of sacred light', color: 0xfff6c0 },
  heal: { id: 'heal', name: 'Heal', mp: 4, kind: 'heal', power: 0.45, desc: 'Restores roughly half of max HP', color: 0x7dff9a },
  healAll: { id: 'healAll', name: 'Full Heal', mp: 12, kind: 'heal', power: 1, desc: 'Fully restores HP and cures poison', color: 0xb6ffcf },
  sleep: { id: 'sleep', name: 'Sleep', mp: 4, kind: 'status', power: 0.7, desc: 'Puts the enemy into a deep slumber', color: 0xc9a0ff },
  power: { id: 'power', name: 'Power Up', mp: 3, kind: 'buff', power: 1.5, desc: 'Boosts attack power for this battle', color: 0xff9a5a },
  haste: { id: 'haste', name: 'Haste', mp: 5, kind: 'buff', power: 1, desc: 'Strike twice per attack this battle', color: 0x9affff },
};

// ============================================================== items

export type ItemKind = 'use' | 'weapon' | 'armor' | 'shield' | 'key';
export interface ItemDef {
  id: string; name: string; kind: ItemKind; price: number; desc: string;
  atk?: number; def?: number; mag?: number; agi?: number;
  classes?: HeroClass[];
  /** consumable effect */
  effect?: 'heal' | 'mp' | 'full' | 'cure' | 'feed' | 'smoke' | 'bomb' | 'goldDie' | 'wing';
  amount?: number;
  battle?: boolean; field?: boolean;
}

const ALL: HeroClass[] = ['fighter', 'elf', 'dwarf', 'halfelf'];
const MELEE: HeroClass[] = ['fighter', 'dwarf', 'halfelf'];
const HEAVY: HeroClass[] = ['fighter', 'dwarf'];
const CASTER: HeroClass[] = ['elf', 'halfelf'];

export const ITEMS: Record<string, ItemDef> = {
  // consumables
  herb: { id: 'herb', name: 'Herb', kind: 'use', price: 12, desc: 'Restores 30 HP', effect: 'heal', amount: 30, battle: true, field: true },
  herb2: { id: 'herb2', name: 'High Herb', kind: 'use', price: 40, desc: 'Restores 100 HP', effect: 'heal', amount: 100, battle: true, field: true },
  elixir: { id: 'elixir', name: 'Elixir', kind: 'use', price: 180, desc: 'Fully restores HP & MP', effect: 'full', battle: true, field: true },
  ether: { id: 'ether', name: 'Magic Water', kind: 'use', price: 35, desc: 'Restores 20 MP', effect: 'mp', amount: 20, battle: true, field: true },
  antidote: { id: 'antidote', name: 'Antidote', kind: 'use', price: 10, desc: 'Cures poison', effect: 'cure', battle: true, field: true },
  feed: { id: 'feed', name: 'Diceman Feed', kind: 'use', price: 60, desc: 'Guarantees a Rank 4-6 Diceman next summon (no stock cost)', effect: 'feed', battle: true },
  smoke: { id: 'smoke', name: 'Smoke Bomb', kind: 'use', price: 25, desc: 'Guaranteed escape from battle (except bosses)', effect: 'smoke', battle: true },
  bomb: { id: 'bomb', name: 'Bomb', kind: 'use', price: 45, desc: 'Deals 60+ explosive damage to the enemy', effect: 'bomb', amount: 60, battle: true },
  goldDie: { id: 'goldDie', name: 'Golden Die', kind: 'use', price: 120, desc: 'Choose your exact roll (1-6) on the next move', effect: 'goldDie', field: true },
  wing: { id: 'wing', name: 'Return Wing', kind: 'use', price: 30, desc: 'Warps back to the stage starting tile', effect: 'wing', field: true },

  // weapons
  dagger: { id: 'dagger', name: 'Short Sword', kind: 'weapon', price: 40, atk: 4, desc: 'ATK +4', classes: ALL },
  staff: { id: 'staff', name: 'Oak Staff', kind: 'weapon', price: 50, atk: 2, mag: 3, desc: 'ATK +2, MAG +3', classes: CASTER },
  sword: { id: 'sword', name: 'Long Sword', kind: 'weapon', price: 160, atk: 10, desc: 'ATK +10', classes: MELEE },
  axe: { id: 'axe', name: 'Battle Axe', kind: 'weapon', price: 220, atk: 14, agi: -1, desc: 'ATK +14, AGI -1', classes: HEAVY },
  rod: { id: 'rod', name: 'Arcane Rod', kind: 'weapon', price: 260, atk: 5, mag: 7, desc: 'ATK +5, MAG +7', classes: CASTER },
  rapier: { id: 'rapier', name: 'Rapier', kind: 'weapon', price: 300, atk: 13, agi: 3, desc: 'ATK +13, AGI +3', classes: ['fighter', 'halfelf'] },
  flameSword: { id: 'flameSword', name: 'Flame Sword', kind: 'weapon', price: 900, atk: 24, desc: 'ATK +24', classes: MELEE },
  greatAxe: { id: 'greatAxe', name: 'Giant Axe', kind: 'weapon', price: 1100, atk: 32, agi: -2, desc: 'ATK +32, AGI -2', classes: ['dwarf'] },
  moonStaff: { id: 'moonStaff', name: 'Moon Staff', kind: 'weapon', price: 1000, atk: 9, mag: 15, desc: 'ATK +9, MAG +15', classes: CASTER },
  mithrilSword: { id: 'mithrilSword', name: 'Mithril Sword', kind: 'weapon', price: 2400, atk: 38, agi: 2, desc: 'ATK +38, AGI +2', classes: MELEE },
  sageStaff: { id: 'sageStaff', name: 'Sage Staff', kind: 'weapon', price: 2600, atk: 14, mag: 26, desc: 'ATK +14, MAG +26', classes: CASTER },
  dragonAxe: { id: 'dragonAxe', name: 'Dragon Axe', kind: 'weapon', price: 3600, atk: 55, desc: 'ATK +55', classes: ['dwarf'] },
  holySword: { id: 'holySword', name: 'Holy Sword', kind: 'weapon', price: 0, atk: 60, mag: 10, desc: 'Legendary blade: ATK +60, MAG +10', classes: ALL },

  // armor
  cloth: { id: 'cloth', name: 'Traveler Tunic', kind: 'armor', price: 30, def: 3, desc: 'DEF +3', classes: ALL },
  robe: { id: 'robe', name: 'Magic Robe', kind: 'armor', price: 120, def: 6, mag: 2, desc: 'DEF +6, MAG +2', classes: CASTER },
  leather: { id: 'leather', name: 'Leather Armor', kind: 'armor', price: 140, def: 8, desc: 'DEF +8', classes: MELEE },
  chain: { id: 'chain', name: 'Chain Mail', kind: 'armor', price: 420, def: 15, agi: -1, desc: 'DEF +15, AGI -1', classes: HEAVY },
  silkRobe: { id: 'silkRobe', name: 'Elven Silk Robe', kind: 'armor', price: 600, def: 14, mag: 5, desc: 'DEF +14, MAG +5', classes: CASTER },
  plate: { id: 'plate', name: 'Steel Plate', kind: 'armor', price: 1200, def: 26, agi: -2, desc: 'DEF +26, AGI -2', classes: HEAVY },
  mithrilMail: { id: 'mithrilMail', name: 'Mithril Mail', kind: 'armor', price: 2600, def: 36, desc: 'DEF +36', classes: ALL },
  dragonMail: { id: 'dragonMail', name: 'Dragon Scale Mail', kind: 'armor', price: 4200, def: 48, desc: 'DEF +48', classes: MELEE },

  // shields
  buckler: { id: 'buckler', name: 'Buckler', kind: 'shield', price: 60, def: 3, desc: 'DEF +3', classes: MELEE },
  kite: { id: 'kite', name: 'Kite Shield', kind: 'shield', price: 380, def: 8, desc: 'DEF +8', classes: HEAVY.concat('halfelf') },
  amulet: { id: 'amulet', name: 'Guardian Amulet', kind: 'shield', price: 450, def: 6, mag: 4, desc: 'DEF +6, MAG +4', classes: ALL },
  mirrorShield: { id: 'mirrorShield', name: 'Mirror Shield', kind: 'shield', price: 2000, def: 18, desc: 'DEF +18', classes: MELEE },

  // stage keys
  key1: { id: 'key1', name: 'Bronze Key', kind: 'key', price: 0, desc: 'Unlocks the gate at the edge of Siland Plains' },
  key2: { id: 'key2', name: 'Elven Harp', kind: 'key', price: 0, desc: 'Its melody parts the Briar Gate' },
  key3: { id: 'key3', name: 'Eye of Pharaoh', kind: 'key', price: 0, desc: 'Breaks the ancient seal of the pyramid' },
  key4: { id: 'key4', name: 'Sea God Conch', kind: 'key', price: 0, desc: 'Calms the raging maelstrom when blown' },
  key5: { id: 'key5', name: 'Flame Orb', kind: 'key', price: 0, desc: 'Melts through eternal glacial ice' },
  key6: { id: 'key6', name: 'Holy Crest', kind: 'key', price: 0, desc: 'Shatters the Dark Lord\'s barrier' },
};

// ============================================================== monsters

export interface MonsterDef {
  id: MonsterId; name: string; hp: number; atk: number; def: number; agi: number;
  exp: number; gold: number; boss?: boolean;
  /** special ability */
  skill?: { name: string; kind: 'poison' | 'sleep' | 'strong' | 'drain' | 'heal' | 'magic' | 'multi'; chance: number; power?: number };
  drop?: { item: string; chance: number };
  /** weakness to magic (damage multiplier) */
  magWeak?: number;
}

const M = (d: MonsterDef) => d;
export const MONSTERS: Record<MonsterId, MonsterDef> = {
  // stage 1
  slime: M({ id: 'slime', name: 'Slime', hp: 14, atk: 7, def: 2, agi: 3, exp: 5, gold: 6, drop: { item: 'herb', chance: 0.2 } }),
  bat: M({ id: 'bat', name: 'Vampire Bat', hp: 16, atk: 9, def: 2, agi: 9, exp: 7, gold: 7, skill: { name: 'Blood Drain', kind: 'drain', chance: 0.3 } }),
  goblin: M({ id: 'goblin', name: 'Goblin', hp: 24, atk: 11, def: 4, agi: 5, exp: 10, gold: 14, drop: { item: 'herb', chance: 0.25 } }),
  wolf: M({ id: 'wolf', name: 'Wild Wolf', hp: 28, atk: 13, def: 4, agi: 8, exp: 13, gold: 10, skill: { name: 'Double Bite', kind: 'multi', chance: 0.25 } }),
  kingSlime: M({ id: 'kingSlime', name: 'King Slime', hp: 150, atk: 17, def: 7, agi: 4, exp: 110, gold: 200, boss: true, skill: { name: 'Body Slam', kind: 'strong', chance: 0.3, power: 1.8 } }),
  // stage 2
  mushroom: M({ id: 'mushroom', name: 'Poison Shroom', hp: 38, atk: 17, def: 8, agi: 4, exp: 20, gold: 22, skill: { name: 'Toxic Spores', kind: 'poison', chance: 0.35 }, drop: { item: 'antidote', chance: 0.3 } }),
  killerBee: M({ id: 'killerBee', name: 'Killer Bee', hp: 34, atk: 20, def: 7, agi: 13, exp: 22, gold: 20, skill: { name: 'Venom Sting', kind: 'poison', chance: 0.3 } }),
  orc: M({ id: 'orc', name: 'Orc', hp: 60, atk: 24, def: 11, agi: 5, exp: 30, gold: 36, skill: { name: 'Heavy Smash', kind: 'strong', chance: 0.25, power: 1.6 } }),
  snake: M({ id: 'snake', name: 'King Cobra', hp: 44, atk: 21, def: 9, agi: 10, exp: 25, gold: 26, skill: { name: 'Hypnotic Gaze', kind: 'sleep', chance: 0.2 } }),
  treant: M({ id: 'treant', name: 'Elder Treant', hp: 360, atk: 32, def: 16, agi: 5, exp: 320, gold: 500, boss: true, magWeak: 1.4, skill: { name: 'Root Bind', kind: 'drain', chance: 0.3 } }),
  // stage 3
  scorpion: M({ id: 'scorpion', name: 'Giant Scorpion', hp: 70, atk: 32, def: 18, agi: 8, exp: 45, gold: 48, skill: { name: 'Venom Tail', kind: 'poison', chance: 0.35 } }),
  mummy: M({ id: 'mummy', name: 'Mummy', hp: 90, atk: 34, def: 15, agi: 4, exp: 50, gold: 54, magWeak: 1.5, skill: { name: 'Cursed Wraps', kind: 'sleep', chance: 0.2 } }),
  sandWorm: M({ id: 'sandWorm', name: 'Sand Worm', hp: 110, atk: 38, def: 14, agi: 6, exp: 58, gold: 50, skill: { name: 'Devour', kind: 'strong', chance: 0.25, power: 1.7 } }),
  skeleton: M({ id: 'skeleton', name: 'Skeleton Warrior', hp: 80, atk: 36, def: 20, agi: 9, exp: 52, gold: 60, magWeak: 1.3, skill: { name: 'Twin Slash', kind: 'multi', chance: 0.25 } }),
  sphinx: M({ id: 'sphinx', name: 'Sphinx', hp: 700, atk: 50, def: 26, agi: 10, exp: 800, gold: 1200, boss: true, skill: { name: 'Ancient Curse', kind: 'magic', chance: 0.35, power: 1.7 } }),
  // stage 4
  crab: M({ id: 'crab', name: 'Giant Crab', hp: 120, atk: 48, def: 34, agi: 6, exp: 80, gold: 80, skill: { name: 'Twin Pincers', kind: 'multi', chance: 0.3 } }),
  merman: M({ id: 'merman', name: 'Merman Warrior', hp: 130, atk: 54, def: 24, agi: 12, exp: 90, gold: 92, skill: { name: 'Trident Thrust', kind: 'strong', chance: 0.25, power: 1.6 } }),
  jellyfish: M({ id: 'jellyfish', name: 'Shock Jelly', hp: 100, atk: 46, def: 20, agi: 10, exp: 84, gold: 76, skill: { name: 'Stun Tentacle', kind: 'sleep', chance: 0.3 } }),
  ghostPirate: M({ id: 'ghostPirate', name: 'Ghost Pirate', hp: 150, atk: 58, def: 26, agi: 11, exp: 110, gold: 160, magWeak: 1.5, skill: { name: 'Soul Drain', kind: 'drain', chance: 0.3 }, drop: { item: 'ether', chance: 0.3 } }),
  kraken: M({ id: 'kraken', name: 'Kraken', hp: 1300, atk: 72, def: 36, agi: 12, exp: 1800, gold: 2500, boss: true, skill: { name: 'Tentacle Storm', kind: 'multi', chance: 0.35 } }),
  // stage 5
  yeti: M({ id: 'yeti', name: 'Yeti', hp: 220, atk: 72, def: 38, agi: 9, exp: 150, gold: 140, skill: { name: 'Avalanche Fist', kind: 'strong', chance: 0.3, power: 1.6 } }),
  iceWisp: M({ id: 'iceWisp', name: 'Ice Wisp', hp: 160, atk: 64, def: 30, agi: 16, exp: 140, gold: 130, skill: { name: 'Frost Breath', kind: 'magic', chance: 0.4, power: 1.4 } }),
  evilEye: M({ id: 'evilEye', name: 'Evil Eye', hp: 180, atk: 66, def: 32, agi: 14, exp: 160, gold: 150, skill: { name: 'Hypnotic Ray', kind: 'sleep', chance: 0.3 } }),
  golem: M({ id: 'golem', name: 'Stone Golem', hp: 300, atk: 80, def: 52, agi: 4, exp: 190, gold: 170, magWeak: 1.4, skill: { name: 'Boulder Crush', kind: 'strong', chance: 0.25, power: 1.8 } }),
  iceDragon: M({ id: 'iceDragon', name: 'Ice Dragon', hp: 2400, atk: 98, def: 50, agi: 14, exp: 3800, gold: 5000, boss: true, skill: { name: 'Absolute Zero', kind: 'magic', chance: 0.35, power: 1.8 } }),
  // stage 6
  darkKnight: M({ id: 'darkKnight', name: 'Dark Knight', hp: 380, atk: 104, def: 62, agi: 14, exp: 300, gold: 260, skill: { name: 'Shadow Cleave', kind: 'strong', chance: 0.3, power: 1.6 } }),
  gargoyle: M({ id: 'gargoyle', name: 'Gargoyle', hp: 340, atk: 96, def: 66, agi: 16, exp: 290, gold: 240, skill: { name: 'Dive Strike', kind: 'multi', chance: 0.3 } }),
  lich: M({ id: 'lich', name: 'Lich', hp: 320, atk: 92, def: 48, agi: 15, exp: 320, gold: 300, magWeak: 1.3, skill: { name: 'Death Ray', kind: 'magic', chance: 0.4, power: 1.6 }, drop: { item: 'ether', chance: 0.4 } }),
  hellHound: M({ id: 'hellHound', name: 'Hellhound', hp: 360, atk: 108, def: 54, agi: 18, exp: 310, gold: 250, skill: { name: 'Hellfire', kind: 'magic', chance: 0.35, power: 1.5 } }),
  darkLord: M({ id: 'darkLord', name: 'Dark Lord Zaruba', hp: 5200, atk: 132, def: 70, agi: 18, exp: 0, gold: 0, boss: true, skill: { name: 'Dark Wave', kind: 'magic', chance: 0.4, power: 1.9 } }),
};

// ============================================================== stages

/**
 * Board legend:
 *  S start   . plain   M monster  T treasure  $ shop  I inn  H spring  X trap
 *  W warp (pairs in reading order)  ? event  D diceman  K key  G gate  B boss
 * Landmarks (non-path, placed at that cell): c castle  t town  s shrine  o tower  w windmill  d dock  b bossCastle
 * Movement: grid-orthogonal neighbours; never reverse unless at a dead end.
 */
export interface StageDef {
  id: number; name: string; theme: Theme; boss: MonsterId; key: string;
  pool: [MonsterId, number][]; shop: string[]; innPrice: number; encounter: number;
  intro: string[]; keyText: string; gateText: string;
  map: string[];
  treasure: { gold: [number, number]; items: string[] };
}

export const STAGES: StageDef[] = [
  {
    id: 1, name: 'Siland Plains', theme: 'plains', boss: 'kingSlime', key: 'key1',
    pool: [['slime', 5], ['bat', 3], ['goblin', 3], ['wolf', 2]],
    shop: ['herb', 'antidote', 'wing', 'dagger', 'staff', 'sword', 'cloth', 'leather', 'robe', 'buckler'],
    innPrice: 10, encounter: 0.16,
    intro: ['Welcome to the sun-drenched plains outside Siland Castle.', 'Rumor says King Slime occupies the old keep at the edge of the plains.', 'Find the Bronze Key first to unlock the castle gate!'],
    keyText: 'You found the Bronze Key inside the ancient shrine!', gateText: 'The bronze gate is tightly locked... You need a key.',
    treasure: { gold: [15, 45], items: ['herb', 'herb', 'antidote', 'wing', 'feed', 'buckler'] },
    map: [
      '                    ',
      '  c  S..M.?.$   o   ',
      '     .      .       ',
      '     T      M..T.   ',
      '     .      .   .   ',
      '  t  I.?.D..X   ?   ',
      '     .          .   ',
      '     M..H..M.?..$   ',
      '           .        ',
      '  s   K.?..M     w  ',
      '           .        ',
      '    bB.G...T        ',
      '                    ',
    ],
  },
  {
    id: 2, name: 'Misty Forest', theme: 'forest', boss: 'treant', key: 'key2',
    pool: [['mushroom', 4], ['killerBee', 3], ['orc', 2], ['snake', 3]],
    shop: ['herb', 'herb2', 'antidote', 'ether', 'feed', 'smoke', 'sword', 'axe', 'rod', 'rapier', 'leather', 'chain', 'robe', 'kite'],
    innPrice: 24, encounter: 0.2,
    intro: ['A dark miasma from the Elder Treant blankets the elven Misty Forest.', 'Only the melody of the Elven Harp can part the thorny Briar Gate deep in the woods.'],
    keyText: 'Resting on the elven altar is the Elven Harp—you take it!', gateText: 'A dense wall of thorns blocks the path ahead...',
    treasure: { gold: [40, 110], items: ['herb2', 'antidote', 'ether', 'feed', 'smoke', 'bomb', 'kite'] },
    map: [
      '                      ',
      '   t S..M.?..T..X.    ',
      '     .           .    ',
      '     M  s K..D.  M    ',
      '     .        .  .    ',
      '     $.?.W..M.H..?    ',
      '     .           .    ',
      '     T..M.X..I.?.M  o ',
      '              .       ',
      '   W..?.M..D..T       ',
      '   .                  ',
      '   .M.$..?.G.B b      ',
      '                      ',
    ],
  },
  {
    id: 3, name: 'Scorching Desert', theme: 'desert', boss: 'sphinx', key: 'key3',
    pool: [['scorpion', 4], ['mummy', 3], ['sandWorm', 2], ['skeleton', 3]],
    shop: ['herb2', 'antidote', 'ether', 'feed', 'smoke', 'bomb', 'goldDie', 'rapier', 'flameSword', 'greatAxe', 'moonStaff', 'chain', 'silkRobe', 'plate', 'amulet'],
    innPrice: 50, encounter: 0.2,
    intro: ['An endless sea of dunes bakes beneath the blistering sun.', 'The Sphinx slumbers inside the pyramid, guarding the route to the coast.', 'Legend tells of the Eye of Pharaoh buried in the desert ruins.'],
    keyText: 'Deep within the ruins, you discover the gleaming Eye of Pharaoh!', gateText: 'A carved eye relief seals the pyramid\'s stone doorway...',
    treasure: { gold: [90, 240], items: ['herb2', 'ether', 'feed', 'bomb', 'goldDie', 'smoke', 'amulet'] },
    map: [
      '                       ',
      '  d S.?..M..T.X..$     ',
      '    .            .     ',
      '    M..H..W  o   M     ',
      '          .      .     ',
      '  K.D..M..?..T...?..   ',
      '                    .  ',
      '   I..M.X..?.W..M...$  ',
      '   .                .  ',
      '   T.?..M..D.H..M.?.X  ',
      '                       ',
      '     b B.G..M.?.T      ',
      '                       ',
    ],
  },
  {
    id: 4, name: 'Archipelago Sea', theme: 'sea', boss: 'kraken', key: 'key4',
    pool: [['crab', 3], ['merman', 3], ['jellyfish', 3], ['ghostPirate', 2]],
    shop: ['herb2', 'elixir', 'ether', 'feed', 'smoke', 'bomb', 'goldDie', 'flameSword', 'greatAxe', 'moonStaff', 'mithrilSword', 'plate', 'silkRobe', 'mithrilMail', 'mirrorShield'],
    innPrice: 90, encounter: 0.22,
    intro: ['Countless islets dot the azure sea, linked by wooden piers.', 'The Kraken whips up storms from the heart of a giant maelstrom.', 'Sound the Sea God Conch to calm the swirling waters.'],
    keyText: 'Inside the sunken temple chest rests the Sea God Conch!', gateText: 'A massive whirlpool blocks the sea lane—no ship can pass...',
    treasure: { gold: [200, 480], items: ['herb2', 'elixir', 'ether', 'feed', 'bomb', 'goldDie', 'mirrorShield'] },
    map: [
      '                        ',
      '  d S..M.?..W   s       ',
      '    .       .           ',
      '    T.X..M..$..?.M.D    ',
      '                   .    ',
      '  o  K..M.?.H..T.X.M    ',
      '                   .    ',
      '   I..?.M..W..M.?..T    ',
      '   .                    ',
      '   M.D..?.X.M..$.?..M   ',
      '                    .   ',
      '    b B.G..T..M..?..H   ',
      '                        ',
    ],
  },
  {
    id: 5, name: 'Frozen Peaks', theme: 'snow', boss: 'iceDragon', key: 'key5',
    pool: [['yeti', 3], ['iceWisp', 3], ['evilEye', 3], ['golem', 2]],
    shop: ['herb2', 'elixir', 'ether', 'feed', 'smoke', 'bomb', 'goldDie', 'mithrilSword', 'sageStaff', 'dragonAxe', 'mithrilMail', 'dragonMail', 'mirrorShield'],
    innPrice: 150, encounter: 0.24,
    intro: ['Bitter winds howl across the eternally snowbound peaks.', 'At the summit, the Ice Dragon sealed the pass to the Dark Citadel with ancient ice.', 'Rumors say the Flame Orb lies hidden within a volcanic crater nearby.'],
    keyText: 'The Flame Orb rises from the crater\'s magma—blazing hot!', gateText: 'A wall of eternal glacial ice seals the mountain pass...',
    treasure: { gold: [400, 900], items: ['herb2', 'elixir', 'ether', 'feed', 'bomb', 'goldDie'] },
    map: [
      '                        ',
      '  t S..M.?.X..T..M.W    ',
      '    .                   ',
      '    M..H..?.M  K.D.     ',
      '          .       .     ',
      '  o  $.M..T..X.M..?     ',
      '     .            .     ',
      '     W..?.M.D..I..M..T  ',
      '                     .  ',
      '   T.?..M.X..H.M..?..M  ',
      '   .                    ',
      '   .M..?.G.B b          ',
      '                        ',
    ],
  },
  {
    id: 6, name: 'Dark Citadel', theme: 'dark', boss: 'darkLord', key: 'key6',
    pool: [['darkKnight', 3], ['gargoyle', 3], ['lich', 2], ['hellHound', 3]],
    shop: ['herb2', 'elixir', 'ether', 'feed', 'smoke', 'bomb', 'goldDie', 'dragonAxe', 'sageStaff', 'mithrilSword', 'dragonMail', 'mithrilMail', 'mirrorShield'],
    innPrice: 220, encounter: 0.26,
    intro: ['At last, you stand before the fortress of Dark Lord Zaruba.', 'Amidst magma and shadow, the Dark Lord awaits the chosen hero.', 'Claim the Holy Crest to shatter the barrier protecting his throne!'],
    keyText: 'Upon the ancient altar, the Holy Crest blazes with radiant light!', gateText: 'A pitch-black barrier seals the throne room...',
    treasure: { gold: [700, 1500], items: ['elixir', 'herb2', 'ether', 'feed', 'bomb', 'goldDie'] },
    map: [
      '                         ',
      '  s S..M.?..X.T..M..I    ',
      '    .                .   ',
      '    M.D..W..M.?..H...M   ',
      '                     .   ',
      '   T..?.M.X..$..M.?..T   ',
      '   .                     ',
      '   M..H.?..M.W  K..D.M   ',
      '                      .  ',
      '  .?.M..X..T..M.?..$..M  ',
      '  .                      ',
      '  M.?..G.B b             ',
      '                         ',
    ],
  },
];

/** Diceman effect table (rolled when summoned). */
export const DICEMAN_FX: Record<number, { name: string; desc: string }> = {
  1: { name: 'Clumsy Diceman', desc: 'Trips on entrance... and bonks you instead!' },
  2: { name: 'Thief Diceman', desc: 'Strikes swiftly and steals enemy gold!' },
  3: { name: 'Nurse Diceman', desc: 'Restores your HP and cures poison!' },
  4: { name: 'Brawler Diceman', desc: 'Unleashes a devastating body slam!' },
  5: { name: 'Frost Diceman', desc: 'Freezes the enemy solid!' },
  6: { name: 'Hero Diceman', desc: 'Unleashes the ultimate Six-Star Nova!' },
};
