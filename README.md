# Sugoro Quest: The Quest of Dice Heroes (3D Remake)

<p align="center">
  <img src="docs/screenshots/title.png" alt="Sugoro Quest 3D Remake Title Screen" width="840" />
</p>

<p align="center">
  <strong>A cel-shaded 3D browser remake of Technos Japan's 1991 Famicom classic board-game RPG, built with TypeScript, Three.js, and Web Audio chiptune synthesis.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/TypeScript-5+-3178C6?logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Three.js-3D%20Procedural-000000?logo=threedotjs&logoColor=white" alt="Three.js" />
  <img src="https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white" alt="Vite" />
  <img src="https://img.shields.io/badge/Audio-Web%20Audio%20Chiptune-FF6B35" alt="Web Audio" />
</p>

---

## Overview

**Sugoro Quest** blends classic turn-based JRPG progression with **Sugoroku** (Japanese board-game) exploration. Choose one of four distinct heroes of **Siland Kingdom**, roll the 3D dice to traverse branching six-realm boards, discover relics to unlock sealed gates, recruit quirky **Dicemen** allies, and defeat **Dark Lord Zaruba** and his monster legions.

Every 3D model—all 4 heroes, 6 Dicemen, 30 monsters & bosses, castles, shrines, trees, and dice—is **procedurally generated in Three.js** with crisp cel-shaded outlines, accompanied by an original **Web Audio API 8-bit chiptune soundtrack and SFX engine** with zero external audio assets.

---

## Screenshots

| Hero Selection & 3D Spotlight | 3D Sugoroku Board Exploration |
| :---: | :---: |
| ![Hero Selection](docs/screenshots/hero-select.png) | ![3D Sugoroku Board](docs/screenshots/board.png) |

| 3D Boss Arena & Bestiary Showcase |
| :---: |
| ![Dark Lord Zaruba Boss Showcase](docs/screenshots/boss-bestiary.png) |

---

## Playable Heroes

Choose your champion at the start of your journey (you can also customize their name):

| Hero | Default Name | Archetype | Base HP | Base MP | STR | DEF | AGI | MAG | Playstyle |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **Fighter** | Leo | Swordsman | 32 | 4 | 8 | 7 | 5 | 3 | Balanced front-liner with sturdy stats and basic healing magic. Ideal for first-time players. |
| **Elf** | Tiffany | Archmage | 20 | 18 | 4 | 4 | 7 | 9 | Fragile glass cannon who masters devastating elemental spells (`Fireball`, `Ice Blade`, `Thunderbolt`, `Meteor`) and `Sleep`. |
| **Dwarf** | Barga | Berserker | 38 | 0 | 10 | 8 | 3 | 0 | Unmatched physical powerhouse with massive HP, heavy axes, and high critical hit rate—cannot use magic at all. |
| **Half-Elf** | Celia | Spellblade | 24 | 10 | 6 | 5 | 8 | 6 | Agile late-bloomer with support buffs (`Power Up`, `Haste`) and `Holy Blade`. Growth surges by **1.6x after Level 10**. |

### Spell Progression Highlights
- **Fighter**: `Heal` (Lv 3) → `Fireball` (Lv 9) → `Full Heal` (Lv 15)
- **Elf**: `Fireball` (Lv 1) → `Heal` (Lv 2) → `Sleep` (Lv 4) → `Ice Blade` (Lv 6) → `Thunderbolt` (Lv 9) → `Full Heal` (Lv 12) → `Meteor` (Lv 15)
- **Dwarf**: *Pure melee warrior — no spells, relies on high STR, crits, and Dicemen.*
- **Half-Elf**: `Power Up` (Lv 1) → `Heal` (Lv 3) → `Haste` (Lv 6) → `Thunderbolt` (Lv 8) → `Full Heal` (Lv 12) → `Holy Blade` (Lv 15)

---

## Dicemen Allies

Collect up to **8 Dicemen** on the board and summon them in battle! Rolling a die determines which Diceman answers your call (or use **Diceman Feed** to guarantee a Rank 4–6 summon without consuming stock):

| Roll | Diceman | Battle Effect |
| :---: | :--- | :--- |
| **1** | **Clumsy Diceman** | Trips on entrance and accidentally bonks *you* for minor self-damage. |
| **2** | **Thief Diceman** | Strikes swiftly and steals a chunk of gold straight from the enemy. |
| **3** | **Nurse Diceman** | Restores 60% of your max HP and cures poison. |
| **4** | **Brawler Diceman** | Ignores enemy defense with a heavy body slam. |
| **5** | **Frost Diceman** | Deals frost damage and freezes the enemy solid for 2 turns. |
| **6** | **Hero Diceman** | Unleashes the ultimate **Six-Star Nova**, dealing massive damage and boosting your ATK. |

---

## Six Realms & Bosses

Each stage features a unique 3D biome, branching paths, shops, inns, healing springs, warp circles, spike traps, mystery events (including the **Royal Magic Academy Quiz** and **Wandering Gambler Dice Duel**), a hidden Relic key, and a Stage Boss:

| Stage | Realm | Biome | Required Relic | Stage Boss |
| :---: | :--- | :--- | :--- | :--- |
| **1** | Siland Plains | Plains | Bronze Key | **King Slime** |
| **2** | Misty Forest | Forest | Elven Harp | **Elder Treant** |
| **3** | Scorching Desert | Desert | Eye of Pharaoh | **Sphinx** |
| **4** | Archipelago Sea | Sea | Sea God Conch | **Kraken** |
| **5** | Frozen Peaks | Snow | Flame Orb | **Ice Dragon** *(guards the legendary Holy Sword)* |
| **6** | Dark Citadel | Dark | Holy Crest | **Dark Lord Zaruba** |

---

## Features

- **Procedural 3D Cel-Shaded Art**: Custom Three.js geometry for 4 heroes, 6 Dicemen, 30 monsters/bosses, animated dice, and 6 distinct themed boards.
- **Dice-Driven Combat**: Every attack roll scales damage and critical chance; combine weapons, armor, shields, spells, items, and Dicemen summons.
- **Interactive 3D Camera & Minimap**: Drag to orbit the 3D board, click glowing tiles directly at forks, and track your route on the pixel minimap.
- **Built-in 3D Bestiary**: Inspect all 4 heroes, 6 Dicemen, and 30 monsters & bosses with live attack and cast/roar animation triggers.
- **Web Audio Chiptune Synth**: Authentic FC-style BGM tracks (Title, Board, Dark Board, Battle, Boss, Ending) and retro SFX with instant mute toggle.
- **Auto-Save**: Progress is automatically persisted to `localStorage` so you can resume your campaign anytime.

---

## Controls

| Action | Input |
| :--- | :--- |
| Roll Dice / Advance Dialog | `Space` / `Enter` or Click |
| Orbit 3D Board Camera | Click & Drag on canvas |
| Choose Fork Path | Click direction button or click glowing 3D tile |
| Close Modal / Menu | `Esc` |

---

## Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) 18+

### Install & Run Locally

```bash
git clone https://github.com/dvapress/sugoro-quest.git
cd sugoro-quest
npm install
npm run dev
```

Open the local URL printed by Vite (default `http://127.0.0.1:5180`).

### Production Build

```bash
npm run build
npm run preview
```

---

## Project Structure

```text
sugoro-quest/
├── index.html              # Game entry point
├── preview.html            # Standalone 3D model viewer
├── public/fonts/           # Pixel font asset (Zpix)
├── docs/screenshots/       # Gameplay screenshots for README
└── src/
    ├── main.ts             # Bootstrap & asset wiring
    ├── game/
    │   ├── data.ts         # Classes, spells, items, 30 monsters, 6 stage maps
    │   ├── state.ts        # RPG stat math, inventory, leveling, localStorage save
    │   ├── boardParser.ts  # ASCII stage map → 3D board graph parser
    │   ├── world3d.ts      # Three.js scene, camera, board & battle animations
    │   ├── vfx.ts          # Slash, spell, and sparkle 3D particle effects
    │   └── audio.ts        # Procedural Web Audio 8-bit chiptune synth
    ├── models/             # Procedural 3D meshes (heroes, dice, monsters, environment)
    └── ui/
        ├── gameApp.ts      # Full game loop, HUD, modals, battle & bestiary UI
        └── styles.css      # Classic double-border FC RPG window styling
```

---

## License

This project is released under a **Non-Commercial Software License** — see the [LICENSE](LICENSE) file for full terms. You are free to play, study, modify, and share this project for personal and educational purposes, while commercial use and monetization are prohibited.

*Fan Tribute Notice: This project is an independent, non-commercial 3D remake inspired by Sugoro Quest: Dice no Senshitachi (1991). All original trademarks belong to their respective owners.*
