/**
 * Shared type contract between game code and model modules. DO NOT change names without
 * coordinating – game logic imports these.
 */
export type HeroClass = 'fighter' | 'elf' | 'dwarf' | 'halfelf';

export type Theme = 'plains' | 'forest' | 'desert' | 'sea' | 'snow' | 'dark';

export type TileType =
  | 'start'     // stage start (castle gate / dock)
  | 'plain'     // blank road tile (random encounter chance)
  | 'monster'   // guaranteed battle (red)
  | 'treasure'  // treasure chest
  | 'shop'      // weapon/item shop
  | 'inn'       // inn (heal for gold)
  | 'spring'    // healing spring / shrine (free heal)
  | 'trap'      // trap (damage / lose gold)
  | 'warp'      // magic warp circle
  | 'event'     // "?" random event
  | 'diceman'   // gain a Diceman
  | 'key'       // stage key item shrine
  | 'gate'      // locked gate – requires stage key
  | 'boss';     // boss lair

export type MonsterId =
  // stage 1 plains
  | 'slime' | 'bat' | 'goblin' | 'wolf' | 'kingSlime'
  // stage 2 forest
  | 'mushroom' | 'killerBee' | 'orc' | 'snake' | 'treant'
  // stage 3 desert
  | 'scorpion' | 'mummy' | 'sandWorm' | 'skeleton' | 'sphinx'
  // stage 4 sea
  | 'crab' | 'merman' | 'jellyfish' | 'ghostPirate' | 'kraken'
  // stage 5 snow
  | 'yeti' | 'iceWisp' | 'evilEye' | 'golem' | 'iceDragon'
  // stage 6 dark castle
  | 'darkKnight' | 'gargoyle' | 'lich' | 'hellHound' | 'darkLord';

export type DecoKind = 'tree' | 'bush' | 'rock' | 'flower' | 'house' | 'fence' | 'lamp' | 'crystal' | 'ruin';

export type LandmarkKind = 'castle' | 'town' | 'shrine' | 'tower' | 'bossCastle' | 'dock' | 'windmill';
