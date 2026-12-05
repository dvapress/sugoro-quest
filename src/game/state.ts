/**
 * Core RPG player state, stat calculation, inventory/equipment, leveling, and save/load.
 */
import type { HeroClass, MonsterId } from '../models/types';
import { CLASSES, ITEMS, MAX_LEVEL, STAGES, expToNext, type ItemDef, type SpellId } from './data';

export interface InventorySlot {
  id: string;
  qty: number;
}

export interface HeroState {
  name: string;
  cls: HeroClass;
  lv: number;
  exp: number;
  hp: number;
  mp: number;
  gold: number;
  dicemen: number;       // 0..8 carried Dicemen
  poisoned: boolean;
  goldDieReady: boolean; // next board roll lets player pick 1..6
  equip: {
    weapon: string | null;
    armor: string | null;
    shield: string | null;
  };
  items: InventorySlot[];
  keys: string[];        // collected stage key IDs ('key1'..'key6')
  unlockedStage: number; // 1..6
  clearedStages: number[];
  stageId: number;       // currently active stage 1..6
  tileId: number;
  prevTileId: number;
  openedChests: Record<string, boolean>; // `${stageId}:${tileId}`
  turns: number;
  battlesWon: number;
}

export interface ComputedStats {
  maxHp: number;
  maxMp: number;
  str: number;
  def: number;
  agi: number;
  mag: number;
  atk: number;
  totalDef: number;
  crit: number;
}

const DEFAULT_NAMES: Record<HeroClass, string> = {
  fighter: 'Leo',
  elf: 'Tiffany',
  dwarf: 'Barga',
  halfelf: 'Celia',
};

const SAVE_KEY = 'sugoro_quest_en_save_v1';

export function createNewHero(cls: HeroClass, customName?: string): HeroState {
  const startEquip: HeroState['equip'] =
    cls === 'fighter'
      ? { weapon: 'dagger', armor: 'cloth', shield: 'buckler' }
      : cls === 'elf'
      ? { weapon: 'staff', armor: 'cloth', shield: null }
      : cls === 'dwarf'
      ? { weapon: 'dagger', armor: 'leather', shield: 'buckler' }
      : { weapon: 'dagger', armor: 'cloth', shield: null };

  const startItems: InventorySlot[] =
    cls === 'dwarf'
      ? [{ id: 'herb', qty: 4 }, { id: 'feed', qty: 1 }]
      : cls === 'elf'
      ? [{ id: 'herb', qty: 2 }, { id: 'ether', qty: 2 }]
      : [{ id: 'herb', qty: 3 }];

  const h: HeroState = {
    name: (customName && customName.trim()) || DEFAULT_NAMES[cls],
    cls,
    lv: 1,
    exp: 0,
    hp: 1,
    mp: 0,
    gold: 60,
    dicemen: 2,
    poisoned: false,
    goldDieReady: false,
    equip: startEquip,
    items: startItems,
    keys: [],
    unlockedStage: 1,
    clearedStages: [],
    stageId: 1,
    tileId: 0,
    prevTileId: -1,
    openedChests: {},
    turns: 0,
    battlesWon: 0,
  };
  const st = computeStats(h);
  h.hp = st.maxHp;
  h.mp = st.maxMp;
  return h;
}

export function computeStats(h: HeroState): ComputedStats {
  const c = CLASSES[h.cls];
  const lvGain = h.lv - 1;
  const early = Math.min(lvGain, 9);
  const late = Math.max(0, lvGain - 9) * (c.lateBloom ?? 1);
  const gFactor = early + late;

  const maxHp = Math.round(c.base.hp + c.grow.hp * gFactor);
  const maxMp = c.base.mp === 0 && c.grow.mp === 0 ? 0 : Math.round(c.base.mp + c.grow.mp * gFactor);
  const str = Math.round(c.base.str + c.grow.str * gFactor);
  const def = Math.round(c.base.def + c.grow.def * gFactor);
  let agi = Math.round(c.base.agi + c.grow.agi * gFactor);
  let mag = c.base.mag === 0 && c.grow.mag === 0 ? 0 : Math.round(c.base.mag + c.grow.mag * gFactor);

  let eqAtk = 0, eqDef = 0;
  for (const slot of [h.equip.weapon, h.equip.armor, h.equip.shield]) {
    if (!slot) continue;
    const it = ITEMS[slot];
    if (!it) continue;
    eqAtk += it.atk ?? 0;
    eqDef += it.def ?? 0;
    agi += it.agi ?? 0;
    if (h.cls !== 'dwarf') mag += it.mag ?? 0;
  }
  agi = Math.max(1, agi);
  const atk = str + eqAtk;
  const totalDef = def + eqDef;
  const crit = Math.min(0.45, 0.05 + c.critBonus + agi * 0.002);

  return { maxHp, maxMp, str, def, agi, mag, atk, totalDef, crit };
}

export function getKnownSpells(h: HeroState): SpellId[] {
  return CLASSES[h.cls].spells.filter((s) => h.lv >= s.lv).map((s) => s.id);
}

export function addItem(h: HeroState, itemId: string, qty = 1) {
  const it = ITEMS[itemId];
  if (!it) return;
  if (it.kind === 'key') {
    if (!h.keys.includes(itemId)) h.keys.push(itemId);
    return;
  }
  const existing = h.items.find((s) => s.id === itemId);
  if (existing) existing.qty = Math.min(99, existing.qty + qty);
  else h.items.push({ id: itemId, qty: Math.min(99, qty) });
}

export function removeItem(h: HeroState, itemId: string, qty = 1): boolean {
  const idx = h.items.findIndex((s) => s.id === itemId);
  if (idx < 0 || h.items[idx].qty < qty) return false;
  h.items[idx].qty -= qty;
  if (h.items[idx].qty <= 0) h.items.splice(idx, 1);
  return true;
}

export function itemCount(h: HeroState, itemId: string): number {
  return h.items.find((s) => s.id === itemId)?.qty ?? 0;
}

export function canEquip(h: HeroState, it: ItemDef): boolean {
  if (it.kind !== 'weapon' && it.kind !== 'armor' && it.kind !== 'shield') return false;
  return !it.classes || it.classes.includes(h.cls);
}

export function equipItem(h: HeroState, itemId: string): string | null {
  const it = ITEMS[itemId];
  if (!it || !canEquip(h, it)) return 'Your class cannot equip this item!';
  if (!removeItem(h, itemId, 1)) return 'Item not found in your bag.';
  const slot = it.kind as 'weapon' | 'armor' | 'shield';
  const prev = h.equip[slot];
  if (prev) addItem(h, prev, 1);
  h.equip[slot] = itemId;
  const st = computeStats(h);
  h.hp = Math.min(h.hp, st.maxHp);
  h.mp = Math.min(h.mp, st.maxMp);
  return null;
}

export interface LevelUpResult {
  oldLv: number;
  newLv: number;
  hpGain: number;
  mpGain: number;
  newSpells: SpellId[];
}

export function grantExp(h: HeroState, amount: number): LevelUpResult | null {
  if (h.lv >= MAX_LEVEL || amount <= 0) return null;
  const oldLv = h.lv;
  const oldStats = computeStats(h);
  const oldSpells = new Set(getKnownSpells(h));

  h.exp += amount;
  while (h.lv < MAX_LEVEL && h.exp >= expToNext(h.lv)) {
    h.exp -= expToNext(h.lv);
    h.lv++;
  }
  if (h.lv === oldLv) return null;

  const newStats = computeStats(h);
  const hpGain = newStats.maxHp - oldStats.maxHp;
  const mpGain = newStats.maxMp - oldStats.maxMp;
  h.hp = newStats.maxHp;
  h.mp = newStats.maxMp;
  const newSpells = getKnownSpells(h).filter((s) => !oldSpells.has(s));

  return { oldLv, newLv: h.lv, hpGain, mpGain, newSpells };
}

export function pickWeightedMonster(stageId: number): MonsterId {
  const st = STAGES.find((s) => s.id === stageId) ?? STAGES[0];
  const total = st.pool.reduce((acc, [, w]) => acc + w, 0);
  let r = Math.random() * total;
  for (const [id, w] of st.pool) {
    r -= w;
    if (r <= 0) return id;
  }
  return st.pool[0][0];
}

export function saveHero(h: HeroState) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(h));
  } catch { /* ignore storage errors */ }
}

export function loadHero(): HeroState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as HeroState;
    if (!parsed || !parsed.cls || !CLASSES[parsed.cls]) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function hasSave(): boolean {
  return loadHero() !== null;
}

export function clearSave() {
  try { localStorage.removeItem(SAVE_KEY); } catch {}
}
