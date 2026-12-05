import * as THREE from 'three';
import type { HeroClass, MonsterId } from '../models/types';
import type { DieValue, ModelAssets } from '../game/assetsContract';
import { audio } from '../game/audio';
import {
  CLASSES, DICEMAN_FX, ITEMS, MONSTERS, SPELLS, STAGES, expToNext,
  type MonsterDef, type SpellId, type StageDef,
} from '../game/data';
import {
  addItem, canEquip, computeStats, createNewHero, equipItem, getKnownSpells,
  grantExp, hasSave, itemCount, loadHero, pickWeightedMonster, removeItem, saveHero,
  type HeroState,
} from '../game/state';
import { World3D } from '../game/world3d';

type ScreenState = 'title' | 'select' | 'castle' | 'board' | 'battle' | 'bestiary' | 'ending';

interface BattleState {
  monster: MonsterDef;
  hp: number;
  maxHp: number;
  asleepTurns: number;
  frozenTurns: number;
  atkBuff: number;
  haste: boolean;
  feedPrimed: boolean;
  busy: boolean;
  logs: string[];
}

const TILE_LABELS: Record<string, string> = {
  start: 'Castle Gate', plain: 'Stone Road', monster: 'Monster Lair', treasure: 'Treasure Chest',
  shop: 'Item & Arms Shop', inn: 'Inn', spring: 'Healing Spring', trap: 'Spike Trap',
  warp: 'Warp Circle', event: 'Mystery Event', diceman: 'Diceman Ally', key: 'Relic Altar',
  gate: 'Sealed Gate', boss: 'Boss Throne',
};

const randDie = (): DieValue => (Math.floor(Math.random() * 6) + 1) as DieValue;
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export class GameApp {
  private root: HTMLElement;
  private world: World3D;
  private assets: ModelAssets;

  private screen: ScreenState = 'title';
  private hero: HeroState | null = null;
  private selectedClass: HeroClass = 'fighter';
  private customName = '';

  // Board runtime state
  private boardBusy = false;
  private modalEl: HTMLElement | null = null;
  private dialogQueue: { title?: string; lines: string[]; resolve: () => void } | null = null;
  private dialogIdx = 0;

  // Battle runtime state
  private battle: BattleState | null = null;

  // Bestiary state
  private bestiaryTab: 'heroes' | 'dicemen' | 'monsters' = 'heroes';
  private bestiaryIdx = 0;

  constructor(uiRoot: HTMLElement, stageContainer: HTMLElement, assets: ModelAssets) {
    this.root = uiRoot;
    this.assets = assets;
    this.world = new World3D(stageContainer, assets);

    window.addEventListener('keydown', (e) => this.onKeyDown(e));
    this.enterTitle();
  }

  // ============================================================== GLOBAL HELPERS

  private spawnPopup(worldPos: THREE.Vector3, text: string, color = '#ffffff', crit = false) {
    const pt = this.world.worldToScreen(worldPos);
    const el = document.createElement('div');
    el.className = `float-pop${crit ? ' crit' : ''}`;
    el.style.left = `${pt.x}px`;
    el.style.top = `${pt.y}px`;
    if (!crit) el.style.color = color;
    el.textContent = text;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 980);
  }

  private showDiceBanner(text: string, ms = 950) {
    const el = document.createElement('div');
    el.className = 'fc-win dice-banner';
    el.textContent = text;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), ms);
  }

  private showDialog(lines: string[], title?: string): Promise<void> {
    return new Promise((resolve) => {
      this.dialogQueue = { title, lines, resolve };
      this.dialogIdx = 0;
      this.renderDialogBox();
    });
  }

  private renderDialogBox() {
    document.getElementById('sq-dialog')?.remove();
    if (!this.dialogQueue) return;
    const { title, lines } = this.dialogQueue;
    const box = document.createElement('div');
    box.id = 'sq-dialog';
    box.className = 'fc-win dialog-box interactive';
    box.innerHTML = `
      ${title ? `<div class="fc-title-tag">${title}</div>` : ''}
      <div>${lines[this.dialogIdx]}<span class="blink-arrow">▼</span></div>
    `;
    box.onclick = () => this.advanceDialog();
    this.root.appendChild(box);
  }

  private advanceDialog() {
    if (!this.dialogQueue) return;
    audio.sfxClick();
    this.dialogIdx++;
    if (this.dialogIdx >= this.dialogQueue.lines.length) {
      const done = this.dialogQueue.resolve;
      this.dialogQueue = null;
      document.getElementById('sq-dialog')?.remove();
      done();
    } else {
      this.renderDialogBox();
    }
  }

  private closeModal() {
    this.modalEl?.remove();
    this.modalEl = null;
  }

  private renderTopBar(extraBtns = '') {
    return `
      <div class="top-bar">
        ${extraBtns}
        <button class="fc-btn icon-btn" id="btn-mute">${audio.muted ? '🔇 Muted' : '🎵 Music'}</button>
      </div>
    `;
  }

  private bindTopBar() {
    document.getElementById('btn-mute')?.addEventListener('click', () => {
      audio.unlock();
      const m = audio.toggleMute();
      const b = document.getElementById('btn-mute');
      if (b) b.textContent = m ? '🔇 Muted' : '🎵 Music';
    });
  }

  private onKeyDown(e: KeyboardEvent) {
    if (e.target instanceof HTMLInputElement) return;
    if (this.dialogQueue && (e.code === 'Space' || e.code === 'Enter')) {
      e.preventDefault();
      this.advanceDialog();
      return;
    }
    if (e.code === 'Escape' && this.modalEl) {
      audio.sfxCancel();
      this.closeModal();
      return;
    }
    if (this.screen === 'board' && !this.boardBusy && !this.modalEl && (e.code === 'Space' || e.code === 'Enter')) {
      e.preventDefault();
      this.triggerBoardRoll();
    }
  }

  // ============================================================== 1. TITLE SCREEN

  enterTitle() {
    this.screen = 'title';
    this.closeModal();
    this.world.showTitleParty();
    audio.playBGM('title');

    const saved = loadHero();
    const saveDesc = saved
      ? `Continue (${saved.name} · ${CLASSES[saved.cls].name} Lv.${saved.lv} · Stage ${saved.stageId})`
      : '';

    this.root.innerHTML = `
      ${this.renderTopBar()}
      <div class="title-overlay">
        <div class="logo-box">
          <div class="logo-jp">THE QUEST OF DICE HEROES</div>
          <div class="logo-cn">SUGORO QUEST</div>
          <div class="logo-sub">1991 TECHNOS JAPAN CLASSIC BOARD-GAME RPG · 3D REMAKE</div>
        </div>

        <div class="fc-win title-menu">
          ${saved ? `<button class="fc-btn fc-btn-gold" id="btn-continue">▶ ${saveDesc}</button>` : ''}
          <button class="fc-btn ${saved ? '' : 'fc-btn-gold'}" id="btn-new">🎲 New Adventure</button>
          <button class="fc-btn" id="btn-bestiary">🔍 3D Hero &amp; Monster Bestiary</button>
        </div>
      </div>
    `;
    this.bindTopBar();

    document.getElementById('btn-new')?.addEventListener('click', () => {
      audio.sfxConfirm();
      audio.playBGM('title');
      this.enterHeroSelect();
    });
    document.getElementById('btn-continue')?.addEventListener('click', () => {
      if (!saved) return;
      audio.sfxConfirm();
      this.hero = saved;
      this.enterCastleHub();
    });
    document.getElementById('btn-bestiary')?.addEventListener('click', () => {
      audio.sfxConfirm();
      this.enterBestiary('title');
    });
  }

  // ============================================================== 2. HERO SELECT

  enterHeroSelect() {
    this.screen = 'select';
    this.world.showHeroSpotlight(this.selectedClass, 'plains');
    this.renderHeroSelectUI();
  }

  private renderHeroSelectUI() {
    const def = CLASSES[this.selectedClass];
    const defaultNames: Record<HeroClass, string> = {
      fighter: 'Leo', elf: 'Tiffany', dwarf: 'Barga', halfelf: 'Celia',
    };
    const shownName = this.customName || defaultNames[this.selectedClass];
    const bar = (v: number, max: number) => `<span class="mini-meter"><i style="width:${Math.min(100, Math.round((v / max) * 100))}%"></i></span>`;

    this.root.innerHTML = `
      ${this.renderTopBar(`<button class="fc-btn icon-btn" id="btn-back-title">← Title</button>`)}
      <div class="side-panel-layout">
        <div class="fc-win hero-select-card">
          <div class="fc-title-tag">Choose Your Champion of Siland</div>
          <div class="class-tabs">
            ${(['fighter', 'elf', 'dwarf', 'halfelf'] as HeroClass[]).map((c) => `
              <button class="fc-btn class-tab ${c === this.selectedClass ? 'active' : ''}" data-cls="${c}">
                ${CLASSES[c].name}
              </button>
            `).join('')}
          </div>

          <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:6px">
            <span style="font-size:22px;color:var(--fc-gold)">${def.name} <small style="font-size:13px;color:var(--fc-cyan)">${def.jp}</small></span>
            <div style="display:flex;gap:6px">
              <button class="fc-btn icon-btn" id="btn-anim-atk">Attack</button>
              <button class="fc-btn icon-btn" id="btn-anim-cast">Skill</button>
            </div>
          </div>

          <p style="margin:6px 0 12px;color:var(--fc-muted);font-size:14px;line-height:1.6">${def.desc}</p>

          <div class="stat-grid">
            <div class="stat-bar-row"><span>HP ${def.base.hp}</span>${bar(def.base.hp, 40)}</div>
            <div class="stat-bar-row"><span>MP ${def.base.mp}</span>${bar(def.base.mp, 20)}</div>
            <div class="stat-bar-row"><span>STR ${def.base.str}</span>${bar(def.base.str, 11)}</div>
            <div class="stat-bar-row"><span>DEF ${def.base.def}</span>${bar(def.base.def, 10)}</div>
            <div class="stat-bar-row"><span>AGI ${def.base.agi}</span>${bar(def.base.agi, 10)}</div>
            <div class="stat-bar-row"><span>MAG ${def.base.mag}</span>${bar(def.base.mag, 10)}</div>
          </div>

          <div style="font-size:13px;color:var(--fc-cyan);margin:10px 0">
            Spells: ${def.spells.length ? def.spells.map((s) => `${SPELLS[s.id].name} (Lv${s.lv})`).join(' · ') : 'None (Pure melee powerhouse with high crit rate)'}
          </div>

          <div style="display:flex;align-items:center;justify-content:space-between;margin-top:14px;gap:10px">
            <label style="font-size:14px">Hero Name:
              <input class="name-input" id="inp-hero-name" maxlength="12" value="${shownName}" />
            </label>
            <button class="fc-btn fc-btn-gold" id="btn-start-game">Embark ▶</button>
          </div>
        </div>
      </div>
    `;

    this.bindTopBar();
    document.getElementById('btn-back-title')?.addEventListener('click', () => {
      audio.sfxCancel();
      this.enterTitle();
    });
    this.root.querySelectorAll<HTMLButtonElement>('.class-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cls = btn.dataset.cls as HeroClass;
        if (cls === this.selectedClass) return;
        audio.sfxClick();
        this.selectedClass = cls;
        this.customName = '';
        this.world.showHeroSpotlight(cls, 'plains');
        this.renderHeroSelectUI();
      });
    });
    document.getElementById('btn-anim-atk')?.addEventListener('click', () => {
      audio.sfxSlash();
      this.world.playShowcaseAnim('attack');
    });
    document.getElementById('btn-anim-cast')?.addEventListener('click', () => {
      audio.sfxMagic();
      this.world.playShowcaseAnim('cast');
    });
    document.getElementById('inp-hero-name')?.addEventListener('input', (e) => {
      this.customName = (e.target as HTMLInputElement).value;
    });
    document.getElementById('btn-start-game')?.addEventListener('click', async () => {
      audio.sfxConfirm();
      const nameVal = (document.getElementById('inp-hero-name') as HTMLInputElement | null)?.value;
      this.hero = createNewHero(this.selectedClass, nameVal);
      saveHero(this.hero);
      this.enterCastleHub(true);
    });
  }

  // ============================================================== 3. SILAND CASTLE HUB

  async enterCastleHub(firstTime = false) {
    if (!this.hero) return;
    this.screen = 'castle';
    this.closeModal();
    const h = this.hero;
    const st = computeStats(h);
    saveHero(h);

    this.world.showHeroSpotlight(h.cls, 'plains');
    audio.playBGM('title');

    this.root.innerHTML = `
      ${this.renderTopBar(`
        <button class="fc-btn icon-btn" id="btn-hub-bestiary">🔍 Bestiary</button>
        <button class="fc-btn icon-btn" id="btn-hub-title">🏠 Title</button>
      `)}
      <div class="side-panel-layout">
        <div class="fc-win hero-select-card">
          <div class="fc-title-tag">🏰 Siland Castle · Adventurer's Guild</div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
            <div>
              <span style="font-size:20px;color:var(--fc-gold)">${h.name}</span>
              <span style="font-size:13px;color:var(--fc-cyan);margin-left:6px">${CLASSES[h.cls].name} Lv.${h.lv}</span>
            </div>
            <div style="font-size:14px;color:var(--fc-gold)">💰 ${h.gold}G · 🎲×${h.dicemen}</div>
          </div>

          <div style="font-size:13px;color:var(--fc-muted);margin-bottom:10px">
            HP ${h.hp}/${st.maxHp} · MP ${h.mp}/${st.maxMp} · ATK ${st.atk} · DEF ${st.totalDef} · AGI ${st.agi}
          </div>

          <div style="display:flex;gap:8px;margin-bottom:12px">
            <button class="fc-btn" style="flex:1" id="btn-hub-rest">🛏️ Castle Rest (Free)</button>
            <button class="fc-btn" style="flex:1" id="btn-hub-bag">🎒 Gear &amp; Bag</button>
          </div>

          <div class="fc-title-tag">Select Stage (6 Chapters)</div>
          <div class="item-list">
            ${STAGES.map((s) => {
              const unlocked = s.id <= h.unlockedStage;
              const cleared = h.clearedStages.includes(s.id);
              return `
                <div class="item-row">
                  <div>
                    <div style="color:${unlocked ? 'var(--fc-gold)' : '#778'}">
                      Stage ${s.id} · ${s.name} ${cleared ? '✅' : ''}
                    </div>
                    <div style="font-size:12px;color:var(--fc-muted)">
                      Boss: ${MONSTERS[s.boss].name} · Inn ${s.innPrice}G
                    </div>
                  </div>
                  <button class="fc-btn ${s.id === h.unlockedStage ? 'fc-btn-gold' : ''}"
                    style="font-size:13px;padding:6px 12px"
                    data-stage="${s.id}" ${unlocked ? '' : 'disabled'}>
                    ${unlocked ? 'Depart ▶' : 'Locked'}
                  </button>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </div>
    `;

    this.bindTopBar();
    document.getElementById('btn-hub-title')?.addEventListener('click', () => {
      audio.sfxCancel();
      this.enterTitle();
    });
    document.getElementById('btn-hub-bestiary')?.addEventListener('click', () => {
      audio.sfxConfirm();
      this.enterBestiary('castle');
    });
    document.getElementById('btn-hub-rest')?.addEventListener('click', () => {
      const stats = computeStats(h);
      h.hp = stats.maxHp;
      h.mp = stats.maxMp;
      h.poisoned = false;
      if (h.dicemen < 2) h.dicemen = 2;
      saveHero(h);
      audio.jingleInn();
      this.world.playShowcaseAnim('victory');
      this.enterCastleHub(false);
    });
    document.getElementById('btn-hub-bag')?.addEventListener('click', () => {
      audio.sfxClick();
      this.openInventoryModal(() => this.enterCastleHub(false));
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-stage]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sid = parseInt(btn.dataset.stage || '1', 10);
        audio.sfxConfirm();
        this.launchStage(sid);
      });
    });

    if (firstTime) {
      await this.showDialog([
        `King of Siland: "Hero ${h.name}! Dark Lord Zaruba's monster army has seized all six realms!"`,
        '"Across this Sugoroku continent, only by rolling the Dice of Fate and rallying Dicemen allies can you break through!"',
        '"Head to Stage 1, Siland Plains, and defeat King Slime. May the Dice God smile upon you!"',
      ], '👑 King of Siland');
    }
  }

  // ============================================================== 4. SUGOROKU 3D BOARD

  async launchStage(stageId: number) {
    if (!this.hero) return;
    const stage = STAGES.find((s) => s.id === stageId) ?? STAGES[0];
    this.hero.stageId = stage.id;
    this.screen = 'board';
    this.boardBusy = true;

    const hasKey = this.hero.keys.includes(stage.key);
    this.world.buildStageBoard(stage, this.hero.cls, 0, hasKey, this.hero.openedChests);
    const startId = this.world.parsedBoard?.startId ?? 0;
    this.hero.tileId = startId;
    this.hero.prevTileId = -1;
    // Place hero right on startId
    await this.world.hopHeroToTile(startId, 0.05);
    saveHero(this.hero);

    audio.playBGM(stage.theme === 'dark' ? 'darkBoard' : 'board');
    this.renderBoardUI();

    await this.showDialog(stage.intro, `🗺️ Stage ${stage.id} · ${stage.name}`);
    this.boardBusy = false;
    this.world.showIdleBoardDie(true);
    this.renderBoardUI();
  }

  private currentStage(): StageDef {
    return STAGES.find((s) => s.id === (this.hero?.stageId ?? 1)) ?? STAGES[0];
  }

  private renderBoardUI() {
    if (!this.hero || this.screen !== 'board') return;
    const h = this.hero;
    const st = computeStats(h);
    const stage = this.currentStage();
    const curNode = this.world.parsedBoard?.tiles[h.tileId];
    const hasKey = h.keys.includes(stage.key);
    const hpPct = Math.max(0, Math.round((h.hp / st.maxHp) * 100));
    const mpPct = st.maxMp > 0 ? Math.max(0, Math.round((h.mp / st.maxMp) * 100)) : 0;

    this.root.innerHTML = `
      ${this.renderTopBar(`
        <button class="fc-btn icon-btn" id="btn-cam-center" title="Center camera on hero">🎯 Camera</button>
        <button class="fc-btn icon-btn" id="btn-retreat">🏰 Castle</button>
      `)}

      <div class="fc-win hud-hero">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <span style="font-size:17px;color:var(--fc-gold)">${h.name} <small style="color:var(--fc-cyan)">Lv.${h.lv}</small></span>
          <span style="font-size:12px;color:${h.poisoned ? 'var(--fc-purple)' : 'var(--fc-muted)'}">
            ${h.poisoned ? '☠️ Poisoned' : CLASSES[h.cls].name}
          </span>
        </div>

        <div class="bar-wrap">
          <div class="bar-label"><span>HP</span><span>${h.hp} / ${st.maxHp}</span></div>
          <div class="hp-track"><div class="hp-fill ${hpPct <= 30 ? 'low' : ''}" style="width:${hpPct}%"></div></div>
        </div>

        <div class="bar-wrap">
          <div class="bar-label"><span>MP</span><span>${h.mp} / ${st.maxMp}</span></div>
          <div class="hp-track"><div class="mp-fill" style="width:${mpPct}%"></div></div>
        </div>

        <div class="hud-meta">
          <span>💰 ${h.gold}G</span>
          <span>🎲 Dicemen ×${h.dicemen}</span>
          <span>✨ EXP ${h.exp}/${expToNext(h.lv)}</span>
          <span style="color:${hasKey ? 'var(--fc-green)' : '#99a'}">
            🗝️ ${hasKey ? ITEMS[stage.key].name : 'No Key Yet'}
          </span>
        </div>
      </div>

      <div class="fc-win stage-banner">
        Stage ${stage.id} · <b style="color:var(--fc-gold)">${stage.name}</b>
        <span style="color:var(--fc-muted);margin-left:10px">Tile: ${TILE_LABELS[curNode?.type ?? 'plain']}</span>
      </div>

      <div class="fc-win minimap-box">
        <div style="font-size:11px;color:var(--fc-muted);margin-bottom:4px">Board Minimap (Drag to orbit 3D view)</div>
        <canvas id="minimap-cv" class="minimap-canvas" width="176" height="114"></canvas>
      </div>

      <div class="board-dock">
        <button class="fc-btn" id="btn-board-magic" ${this.boardBusy || getKnownSpells(h).length === 0 ? 'disabled' : ''}>✨ Magic</button>
        <button class="fc-btn fc-btn-gold" id="btn-roll-die" ${this.boardBusy ? 'disabled' : ''}>
          ${h.goldDieReady ? '🌟 Pick Roll (Golden Die)' : '🎲 Roll Dice [Space]'}
        </button>
        <button class="fc-btn" id="btn-board-bag" ${this.boardBusy ? 'disabled' : ''}>🎒 Bag / Gear</button>
      </div>
    `;

    this.bindTopBar();
    this.drawMinimap();

    document.getElementById('btn-cam-center')?.addEventListener('click', () => {
      audio.sfxClick();
      this.world.snapCameraToHero();
    });
    document.getElementById('btn-retreat')?.addEventListener('click', () => {
      if (this.boardBusy) return;
      audio.sfxCancel();
      this.enterCastleHub(false);
    });
    document.getElementById('btn-roll-die')?.addEventListener('click', () => {
      this.triggerBoardRoll();
    });
    document.getElementById('btn-board-bag')?.addEventListener('click', () => {
      if (this.boardBusy) return;
      audio.sfxClick();
      this.openInventoryModal(() => this.renderBoardUI());
    });
    document.getElementById('btn-board-magic')?.addEventListener('click', () => {
      if (this.boardBusy) return;
      audio.sfxClick();
      this.openFieldMagicModal();
    });
  }

  private drawMinimap() {
    const cv = document.getElementById('minimap-cv') as HTMLCanvasElement | null;
    const pb = this.world.parsedBoard;
    if (!cv || !pb || !this.hero) return;
    const ctx = cv.getContext('2d')!;
    ctx.clearRect(0, 0, cv.width, cv.height);

    const spanX = Math.max(1, pb.maxX - pb.minX + 2);
    const spanZ = Math.max(1, pb.maxZ - pb.minZ + 2);
    const cell = Math.min(Math.floor(cv.width / spanX), Math.floor(cv.height / spanZ));
    const ox = Math.floor((cv.width - spanX * cell) / 2);
    const oz = Math.floor((cv.height - spanZ * cell) / 2);

    const toPx = (x: number, z: number) => [
      ox + (x - pb.minX + 1) * cell,
      oz + (z - pb.minZ + 1) * cell,
    ];

    // Edges
    ctx.strokeStyle = 'rgba(200,215,255,0.45)';
    ctx.lineWidth = 2;
    for (const t of pb.tiles) {
      const [x1, y1] = toPx(t.x, t.z);
      for (const nid of t.neighbors) {
        if (nid > t.id) {
          const nb = pb.tiles[nid];
          const [x2, y2] = toPx(nb.x, nb.z);
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        }
      }
    }

    const colorMap: Record<string, string> = {
      start: '#65ff8f', plain: '#9fb0d8', monster: '#ff5263', treasure: '#ffd859',
      shop: '#ffa742', inn: '#7ce7ff', spring: '#48f0d4', trap: '#b85cff',
      warp: '#55d6ff', event: '#ffffff', diceman: '#ff94d6', key: '#ffe64b',
      gate: '#999999', boss: '#ff1e38',
    };
    for (const t of pb.tiles) {
      const [px, py] = toPx(t.x, t.z);
      ctx.fillStyle = colorMap[t.type] ?? '#ccc';
      const s = t.type === 'boss' || t.type === 'key' ? cell * 0.8 : cell * 0.58;
      ctx.fillRect(px - s / 2, py - s / 2, s, s);
    }

    // Hero pulsing marker
    const cur = pb.tiles[this.hero.tileId];
    if (cur) {
      const [hx, hy] = toPx(cur.x, cur.z);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#ff2244';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(hx, hy, Math.max(4, cell * 0.52), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  private async triggerBoardRoll() {
    if (!this.hero || this.boardBusy || this.screen !== 'board') return;
    const h = this.hero;

    // Golden Die picker
    let chosenVal: DieValue | null = null;
    if (h.goldDieReady) {
      chosenVal = await this.promptGoldenDieValue();
      if (!chosenVal) return;
      h.goldDieReady = false;
    }

    this.boardBusy = true;
    this.world.showIdleBoardDie(false);
    this.renderBoardUI();

    const roll = chosenVal ?? randDie();
    audio.sfxDiceRoll();
    await this.world.rollBoardDie(roll);
    this.showDiceBanner(`🎲 Rolled a ${roll}!`, 900);

    await this.moveHeroSteps(roll);
  }

  private promptGoldenDieValue(): Promise<DieValue | null> {
    return new Promise((resolve) => {
      this.closeModal();
      const wrap = document.createElement('div');
      wrap.className = 'modal-backdrop';
      wrap.innerHTML = `
        <div class="fc-win modal-card" style="max-width:380px;text-align:center">
          <div class="fc-title-tag">🌟 Power of the Golden Die</div>
          <p style="margin:8px 0 14px">Choose the exact number of steps to move:</p>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:12px">
            ${[1, 2, 3, 4, 5, 6].map((n) => `<button class="fc-btn fc-btn-gold" data-die="${n}">🎲 ${n}</button>`).join('')}
          </div>
          <button class="fc-btn" id="btn-cancel-gold">Cancel</button>
        </div>
      `;
      this.root.appendChild(wrap);
      this.modalEl = wrap;
      wrap.querySelectorAll<HTMLButtonElement>('[data-die]').forEach((b) => {
        b.onclick = () => {
          const v = parseInt(b.dataset.die || '1', 10) as DieValue;
          audio.sfxConfirm();
          this.closeModal();
          resolve(v);
        };
      });
      wrap.querySelector('#btn-cancel-gold')?.addEventListener('click', () => {
        audio.sfxCancel();
        this.closeModal();
        resolve(null);
      });
    });
  }

  private async moveHeroSteps(steps: number) {
    const h = this.hero!;
    const pb = this.world.parsedBoard!;
    const stage = this.currentStage();
    const hasKey = h.keys.includes(stage.key);

    for (let rem = steps; rem > 0; rem--) {
      const cur = pb.tiles[h.tileId];
      // Candidate next tiles: exclude prevTileId unless dead-end
      let nextIds = cur.neighbors.filter((id) => id !== h.prevTileId);
      if (nextIds.length === 0) nextIds = [...cur.neighbors];

      // Filter out boss tile behind locked gate if standing on gate without key
      if (cur.type === 'gate' && !hasKey) {
        nextIds = nextIds.filter((id) => pb.tiles[id].type !== 'boss');
        if (nextIds.length === 0) nextIds = [...cur.neighbors].filter((id) => pb.tiles[id].type !== 'boss');
      }

      let chosenId = nextIds[0];
      if (nextIds.length > 1) {
        chosenId = await this.askBranchDirection(cur.id, nextIds, rem);
      }

      const nextTile = pb.tiles[chosenId];
      h.prevTileId = h.tileId;
      h.tileId = chosenId;
      audio.sfxStep();
      await this.world.hopHeroToTile(chosenId);
      this.drawMinimap();

      // Stop early if stepping onto a locked gate without key, or onto the Boss tile!
      if (nextTile.type === 'gate' && !hasKey) {
        await this.showDialog([stage.gateText, `Search the board for the "${ITEMS[stage.key].name}" first!`], '🔒 Sealed Gate');
        break;
      }
      if (nextTile.type === 'boss') {
        break;
      }
    }

    h.turns++;
    // Poison tick on board
    if (h.poisoned && h.hp > 1) {
      const dmg = Math.max(1, Math.round(computeStats(h).maxHp * 0.05));
      h.hp = Math.max(1, h.hp - dmg);
      this.spawnPopup(this.world.getBoardHeroWorldPos().add(new THREE.Vector3(0, 1.2, 0)), `-${dmg} PSN`, '#d580ff');
    }

    saveHero(h);
    this.renderBoardUI();
    await this.resolveLandedTile();
  }

  private askBranchDirection(fromId: number, candidateIds: number[], remSteps: number): Promise<number> {
    return new Promise((resolve) => {
      const pb = this.world.parsedBoard!;
      const cur = pb.tiles[fromId];

      const chooser = document.createElement('div');
      chooser.className = 'fc-win branch-chooser interactive';
      const btnsHtml = candidateIds.map((nid) => {
        const nb = pb.tiles[nid];
        const dx = nb.x - cur.x;
        const dz = nb.z - cur.z;
        const dir = dz < 0 ? '⬆️ North' : dz > 0 ? '⬇️ South' : dx < 0 ? '⬅️ West' : '➡️ East';
        return `<button class="fc-btn fc-btn-gold" style="font-size:14px;padding:7px 12px" data-pick="${nid}">${dir} (${TILE_LABELS[nb.type]})</button>`;
      }).join('');

      chooser.innerHTML = `
        <div style="font-size:14px;color:var(--fc-gold);margin-bottom:8px">Choose Path (${remSteps} step${remSteps === 1 ? '' : 's'} left · or click a glowing tile)</div>
        <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">${btnsHtml}</div>
      `;
      this.root.appendChild(chooser);

      const finish = (pickedId: number) => {
        audio.sfxConfirm();
        this.world.clearHighlights();
        chooser.remove();
        resolve(pickedId);
      };

      this.world.highlightChoices(candidateIds, finish);
      chooser.querySelectorAll<HTMLButtonElement>('[data-pick]').forEach((b) => {
        b.onclick = () => finish(parseInt(b.dataset.pick!, 10));
      });
    });
  }

  // ============================================================== 5. TILE EVENTS

  private async resolveLandedTile() {
    if (!this.hero || !this.world.parsedBoard) return;
    const h = this.hero;
    const stage = this.currentStage();
    const node = this.world.parsedBoard.tiles[h.tileId];
    const heroTop = this.world.getBoardHeroWorldPos().add(new THREE.Vector3(0, 1.3, 0));

    switch (node.type) {
      case 'start': {
        const st = computeStats(h);
        if (h.hp < st.maxHp) {
          const rec = Math.round(st.maxHp * 0.25);
          h.hp = Math.min(st.maxHp, h.hp + rec);
          audio.sfxHeal();
          this.world.vfx.sparkles(this.world.getBoardHeroWorldPos());
          this.spawnPopup(heroTop, `+${rec} HP`, '#6dff9c');
        }
        break;
      }

      case 'plain': {
        if (Math.random() < stage.encounter) {
          audio.sfxEncounter();
          await sleep(420);
          await this.startBattle(pickWeightedMonster(stage.id), false);
        }
        break;
      }

      case 'monster': {
        audio.sfxEncounter();
        await sleep(420);
        await this.startBattle(pickWeightedMonster(stage.id), false);
        break;
      }

      case 'boss': {
        audio.sfxEncounter();
        const bossDef = MONSTERS[stage.boss];
        await this.showDialog([
          `Rumble... "${bossDef.name}", ruler of ${stage.name}, appears before you!`,
          'Grip your weapon and dice—prepare for a battle to the finish!',
        ], `💀 Boss Battle · ${bossDef.name}`);
        await this.startBattle(stage.boss, true);
        break;
      }

      case 'treasure': {
        const chestKey = `${stage.id}:${node.id}`;
        if (!h.openedChests[chestKey]) {
          h.openedChests[chestKey] = true;
          this.world.refreshBoardStates(stage.id, h.keys.includes(stage.key), h.openedChests);
          audio.sfxChest();
          this.world.vfx.sparkles(this.world.getBoardHeroWorldPos(), 0xffe055);
          if (Math.random() < 0.55) {
            const [gMin, gMax] = stage.treasure.gold;
            const gold = gMin + Math.floor(Math.random() * (gMax - gMin + 1));
            h.gold += gold;
            this.spawnPopup(heroTop, `+${gold}G`, '#ffd859');
            await this.showDialog([`You opened the treasure chest and found ${gold} Gold!`], '🎁 Treasure Chest');
          } else {
            const pool = stage.treasure.items;
            const itemId = pool[Math.floor(Math.random() * pool.length)];
            addItem(h, itemId, 1);
            this.spawnPopup(heroTop, `+${ITEMS[itemId].name}`, '#7ce7ff');
            await this.showDialog([`You opened the treasure chest and obtained "${ITEMS[itemId].name}"!`], '🎁 Treasure Chest');
          }
        } else {
          const small = 5 + stage.id * 4;
          h.gold += small;
          audio.sfxCoin();
          this.spawnPopup(heroTop, `+${small}G`, '#ffd859');
        }
        break;
      }

      case 'key': {
        if (!h.keys.includes(stage.key)) {
          addItem(h, stage.key, 1);
          this.world.refreshBoardStates(stage.id, true, h.openedChests);
          audio.jingleLevelUp();
          this.world.playBoardHeroAnim('victory');
          this.world.vfx.sparkles(this.world.getBoardHeroWorldPos(), 0xffe44d);
          await this.showDialog([stage.keyText, 'The sealed gate leading to the boss throne is now open!'], `🗝️ Relic Obtained · ${ITEMS[stage.key].name}`);
        } else {
          await this.showDialog(['A warm, gentle glow lingers upon the altar.'], '🗝️ Relic Altar');
        }
        break;
      }

      case 'diceman': {
        if (h.dicemen < 8) {
          h.dicemen++;
          audio.sfxChest();
          this.world.vfx.sparkles(this.world.getBoardHeroWorldPos(), 0xff94d6);
          this.spawnPopup(heroTop, '🎲 Diceman +1', '#ff94d6');
          await this.showDialog([`A lively Diceman joined your party! (Now carrying ${h.dicemen})`, 'Summon Dicemen in battle to turn the tide!'], '🎲 Diceman Ally');
        } else {
          h.gold += 30 * stage.id;
          audio.sfxCoin();
          await this.showDialog([`Your Diceman squad is full (8 max), so they gifted you ${30 * stage.id}G for your journey!`], '🎲 Diceman Ally');
        }
        break;
      }

      case 'spring': {
        const st = computeStats(h);
        const hpRec = Math.max(10, Math.round(st.maxHp * 0.65));
        const mpRec = Math.round(st.maxMp * 0.65);
        h.hp = Math.min(st.maxHp, h.hp + hpRec);
        h.mp = Math.min(st.maxMp, h.mp + mpRec);
        h.poisoned = false;
        audio.sfxHeal();
        this.world.vfx.sparkles(this.world.getBoardHeroWorldPos(), 0x5dffb6);
        this.spawnPopup(heroTop, `+${hpRec} HP`, '#5dffb6');
        await this.showDialog(['You drank from the pure spring! HP and MP are greatly restored, and poison is cured!'], '⛲ Healing Spring');
        break;
      }

      case 'inn': {
        await this.openInnModal(stage);
        break;
      }

      case 'shop': {
        await this.openShopModal(stage);
        break;
      }

      case 'trap': {
        await this.showDialog(['Click! You triggered an ancient trap! Roll 4 or higher to dodge!'], '⚠️ Spike Trap');
        const saveRoll = randDie();
        audio.sfxDiceRoll();
        await this.world.rollBoardDie(saveRoll);
        if (saveRoll >= 4) {
          this.showDiceBanner(`🎲 Rolled ${saveRoll} · Clean Dodge!`, 900);
          audio.sfxConfirm();
        } else {
          const dmg = Math.max(4, Math.round(computeStats(h).maxHp * 0.16));
          h.hp = Math.max(1, h.hp - dmg);
          audio.sfxHurt();
          this.world.playBoardHeroAnim('hurt');
          this.world.shake(0.18, 0.28);
          this.spawnPopup(heroTop, `-${dmg} HP`, '#ff5263');
          await this.showDialog([`Rolled a ${saveRoll}... You couldn't evade the spikes and took ${dmg} damage!`], '💥 Trap Sprung');
        }
        break;
      }

      case 'warp': {
        if (node.warpPartnerId !== undefined) {
          audio.sfxWarp();
          await this.world.warpHeroToTile(node.warpPartnerId);
          h.prevTileId = -1;
          h.tileId = node.warpPartnerId;
          this.drawMinimap();
        }
        break;
      }

      case 'event': {
        await this.runMysteryEvent(stage);
        break;
      }
    }

    saveHero(h);
    this.boardBusy = false;
    if (this.screen === 'board') {
      this.world.showIdleBoardDie(true);
      this.renderBoardUI();
    }
  }

  private async runMysteryEvent(stage: StageDef) {
    const h = this.hero!;
    const heroTop = this.world.getBoardHeroWorldPos().add(new THREE.Vector3(0, 1.3, 0));
    const pick = Math.floor(Math.random() * 4);

    if (pick === 0) {
      // Tribute to FC Sugoro Quest's famous Magic School 100-point Quiz!
      const quizzes = [
        { q: '[Royal Magic Academy Quiz] In Sugoro Quest, which hero class cannot cast magic at all, yet boasts the highest raw strength?', opts: ['Elf', 'Dwarf', 'Half-Elf'], ans: 1 },
        { q: '[Royal Magic Academy Quiz] Which item guarantees summoning a powerful Rank 4-6 Diceman in battle?', opts: ['Diceman Feed', 'Antidote', 'Smoke Bomb'], ans: 0 },
        { q: '[Royal Magic Academy Quiz] Which hero class starts humble, but becomes a late-blooming powerhouse after Level 10?', opts: ['Fighter', 'Dwarf', 'Half-Elf'], ans: 2 },
      ];
      const qz = quizzes[Math.floor(Math.random() * quizzes.length)];
      const choice = await this.promptQuiz(qz.q, qz.opts);
      if (choice === qz.ans) {
        audio.jingleLevelUp();
        addItem(h, 'feed', 1);
        const bonusExp = 12 * stage.id;
        const lvUp = grantExp(h, bonusExp);
        await this.showDialog([
          `"Perfect 100 points!!" The instructor applauds and awards you Diceman Feed ×1 and ${bonusExp} EXP!`,
          ...(lvUp ? [`🎉 Level Up! Reached Lv.${lvUp.newLv}!`] : []),
        ], '🎓 Magic Academy Quiz');
      } else {
        audio.sfxCancel();
        const smallExp = 4 * stage.id;
        grantExp(h, smallExp);
        await this.showDialog([`"Oops, not quite right... Good effort though!" You gained ${smallExp} EXP.`], '🎓 Magic Academy Quiz');
      }
      return;
    }

    if (pick === 1) {
      // Gambler's Dice Duel
      const bet = Math.min(h.gold, 20 * stage.id);
      if (bet >= 10) {
        const play = await this.promptConfirm('🎰 Wandering Gambler', `"Hey, hero! Dare to wager ${bet}G on a high-roll dice duel? Win and I'll pay double!"`);
        if (play) {
          h.gold -= bet;
          const myRoll = randDie();
          const hisRoll = randDie();
          audio.sfxDiceRoll();
          await this.world.rollBoardDie(myRoll);
          if (myRoll >= hisRoll) {
            const win = bet * 2;
            h.gold += win;
            audio.sfxCoin();
            this.spawnPopup(heroTop, `+${win}G`, '#ffd859');
            await this.showDialog([`You rolled ${myRoll}, the gambler rolled ${hisRoll}—you won ${win}G!`], '🎰 Dice Duel');
          } else {
            audio.sfxCancel();
            await this.showDialog([`You rolled ${myRoll}, the gambler rolled ${hisRoll}... Tough luck!`], '🎰 Dice Duel');
          }
          return;
        }
      }
    }

    if (pick === 2) {
      // Goddess Blessing
      const exp = 15 * stage.id;
      const lvUp = grantExp(h, exp);
      const st = computeStats(h);
      h.hp = st.maxHp;
      h.mp = st.maxMp;
      audio.sfxHeal();
      this.world.vfx.sparkles(this.world.getBoardHeroWorldPos(), 0xffe875);
      await this.showDialog([
        `A statue of the Dice Goddess bestows her blessing! HP & MP fully restored, plus ${exp} EXP!`,
        ...(lvUp ? [`🎉 Level Up! Reached Lv.${lvUp.newLv}!`] : []),
      ], '✨ Goddess Blessing');
      return;
    }

    // Wandering Merchant gift
    const gift = Math.random() < 0.5 ? 'goldDie' : 'feed';
    addItem(h, gift, 1);
    audio.sfxChest();
    this.spawnPopup(heroTop, `+${ITEMS[gift].name}`, '#7ce7ff');
    await this.showDialog([`You met a kindly traveling merchant who gifted you "${ITEMS[gift].name}"!`], '🎒 Road Encounter');
  }

  private promptConfirm(title: string, desc: string): Promise<boolean> {
    return new Promise((resolve) => {
      this.closeModal();
      const wrap = document.createElement('div');
      wrap.className = 'modal-backdrop';
      wrap.innerHTML = `
        <div class="fc-win modal-card" style="max-width:420px">
          <div class="fc-title-tag">${title}</div>
          <p style="line-height:1.7">${desc}</p>
          <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:14px">
            <button class="fc-btn" id="btn-cf-no">Decline</button>
            <button class="fc-btn fc-btn-gold" id="btn-cf-yes">Accept</button>
          </div>
        </div>
      `;
      this.root.appendChild(wrap);
      this.modalEl = wrap;
      wrap.querySelector('#btn-cf-yes')?.addEventListener('click', () => { audio.sfxConfirm(); this.closeModal(); resolve(true); });
      wrap.querySelector('#btn-cf-no')?.addEventListener('click', () => { audio.sfxCancel(); this.closeModal(); resolve(false); });
    });
  }

  private promptQuiz(question: string, options: string[]): Promise<number> {
    return new Promise((resolve) => {
      this.closeModal();
      const wrap = document.createElement('div');
      wrap.className = 'modal-backdrop';
      wrap.innerHTML = `
        <div class="fc-win modal-card" style="max-width:460px">
          <div class="fc-title-tag">🎓 Royal Magic Academy</div>
          <p style="line-height:1.7;margin-bottom:12px">${question}</p>
          <div style="display:flex;flex-direction:column;gap:8px">
            ${options.map((opt, idx) => `<button class="fc-btn" data-ans="${idx}">${idx + 1}. ${opt}</button>`).join('')}
          </div>
        </div>
      `;
      this.root.appendChild(wrap);
      this.modalEl = wrap;
      wrap.querySelectorAll<HTMLButtonElement>('[data-ans]').forEach((b) => {
        b.onclick = () => {
          const i = parseInt(b.dataset.ans!, 10);
          this.closeModal();
          resolve(i);
        };
      });
    });
  }

  // ============================================================== SHOP, INN & INVENTORY MODALS

  private openInnModal(stage: StageDef): Promise<void> {
    return new Promise((resolve) => {
      const h = this.hero!;
      this.closeModal();
      const wrap = document.createElement('div');
      wrap.className = 'modal-backdrop';
      wrap.innerHTML = `
        <div class="fc-win modal-card" style="max-width:400px">
          <div class="fc-title-tag">🛏️ Traveler's Inn</div>
          <p style="line-height:1.7">"Welcome! One night's stay costs <b style="color:var(--fc-gold)">${stage.innPrice}G</b>, fully restoring HP &amp; MP and curing poison. Care to rest?"</p>
          <div style="font-size:13px;color:var(--fc-gold);margin-bottom:12px">Gold: ${h.gold}G</div>
          <div style="display:flex;justify-content:flex-end;gap:10px">
            <button class="fc-btn" id="btn-inn-leave">Leave</button>
            <button class="fc-btn fc-btn-gold" id="btn-inn-stay" ${h.gold < stage.innPrice ? 'disabled' : ''}>Rest (${stage.innPrice}G)</button>
          </div>
        </div>
      `;
      this.root.appendChild(wrap);
      this.modalEl = wrap;

      wrap.querySelector('#btn-inn-leave')?.addEventListener('click', () => {
        audio.sfxCancel();
        this.closeModal();
        resolve();
      });
      wrap.querySelector('#btn-inn-stay')?.addEventListener('click', async () => {
        h.gold -= stage.innPrice;
        const st = computeStats(h);
        h.hp = st.maxHp;
        h.mp = st.maxMp;
        h.poisoned = false;
        this.closeModal();
        audio.jingleInn();
        this.world.vfx.sparkles(this.world.getBoardHeroWorldPos(), 0x7dffb3);
        await sleep(800);
        resolve();
      });
    });
  }

  private openShopModal(stage: StageDef): Promise<void> {
    return new Promise((resolve) => {
      const h = this.hero!;
      let tab: 'buy' | 'sell' = 'buy';
      let toast = '"Welcome to the Item & Arms Shop! Take a look around!"';

      const render = () => {
        this.closeModal();
        const wrap = document.createElement('div');
        wrap.className = 'modal-backdrop';

        const listHtml = tab === 'buy'
          ? stage.shop.map((id) => {
              const it = ITEMS[id];
              const equipOk = it.kind === 'use' || canEquip(h, it);
              const owned = itemCount(h, id) + (Object.values(h.equip).includes(id) ? 1 : 0);
              return `
                <div class="item-row">
                  <div>
                    <div style="color:${equipOk ? 'var(--fc-text)' : '#889'}">
                      ${it.name} <small style="color:var(--fc-muted)">(Owned ${owned})</small>
                    </div>
                    <div style="font-size:12px;color:var(--fc-muted)">${it.desc}${!equipOk ? ' [Cannot equip]' : ''}</div>
                  </div>
                  <button class="fc-btn" style="font-size:13px;padding:6px 12px" data-buy="${id}" ${h.gold < it.price ? 'disabled' : ''}>
                    Buy ${it.price}G
                  </button>
                </div>
              `;
            }).join('')
          : (h.items.length === 0
              ? '<div style="padding:16px;color:var(--fc-muted);text-align:center">No sellable items in your bag.</div>'
              : h.items.map((slot) => {
                  const it = ITEMS[slot.id];
                  const sellPrice = Math.max(1, Math.floor(it.price / 2));
                  return `
                    <div class="item-row">
                      <div>
                        <div>${it.name} ×${slot.qty}</div>
                        <div style="font-size:12px;color:var(--fc-muted)">${it.desc}</div>
                      </div>
                      <button class="fc-btn" style="font-size:13px;padding:6px 12px" data-sell="${slot.id}">
                        Sell +${sellPrice}G
                      </button>
                    </div>
                  `;
                }).join(''));

        wrap.innerHTML = `
          <div class="fc-win modal-card">
            <div style="display:flex;justify-content:space-between;align-items:center">
              <span class="fc-title-tag">🏪 Royal Merchant · Stage ${stage.id}</span>
              <span style="color:var(--fc-gold)">💰 ${h.gold}G</span>
            </div>
            <div style="font-size:13px;color:var(--fc-cyan);margin:4px 0 10px">${toast}</div>
            <div style="display:flex;gap:8px;margin-bottom:8px">
              <button class="fc-btn ${tab === 'buy' ? 'fc-btn-gold' : ''}" style="font-size:14px;padding:6px 14px" id="tab-buy">Buy</button>
              <button class="fc-btn ${tab === 'sell' ? 'fc-btn-gold' : ''}" style="font-size:14px;padding:6px 14px" id="tab-sell">Sell</button>
            </div>
            <div class="item-list">${listHtml}</div>
            <div style="display:flex;justify-content:flex-end;margin-top:10px">
              <button class="fc-btn" id="btn-shop-exit">Leave Shop</button>
            </div>
          </div>
        `;
        this.root.appendChild(wrap);
        this.modalEl = wrap;

        wrap.querySelector('#tab-buy')?.addEventListener('click', () => { audio.sfxClick(); tab = 'buy'; render(); });
        wrap.querySelector('#tab-sell')?.addEventListener('click', () => { audio.sfxClick(); tab = 'sell'; render(); });
        wrap.querySelector('#btn-shop-exit')?.addEventListener('click', () => { audio.sfxCancel(); this.closeModal(); resolve(); });

        wrap.querySelectorAll<HTMLButtonElement>('[data-buy]').forEach((b) => {
          b.onclick = () => {
            const id = b.dataset.buy!;
            const it = ITEMS[id];
            if (h.gold < it.price) return;
            h.gold -= it.price;
            addItem(h, id, 1);
            audio.sfxCoin();
            if ((it.kind === 'weapon' || it.kind === 'armor' || it.kind === 'shield') && canEquip(h, it)) {
              equipItem(h, id);
              toast = `Bought and equipped "${it.name}"!`;
            } else {
              toast = `Bought "${it.name}"!`;
            }
            saveHero(h);
            render();
          };
        });
        wrap.querySelectorAll<HTMLButtonElement>('[data-sell]').forEach((b) => {
          b.onclick = () => {
            const id = b.dataset.sell!;
            const it = ITEMS[id];
            if (removeItem(h, id, 1)) {
              const gain = Math.max(1, Math.floor(it.price / 2));
              h.gold += gain;
              audio.sfxCoin();
              toast = `Sold "${it.name}" for ${gain}G!`;
              saveHero(h);
              render();
            }
          };
        });
      };

      render();
    });
  }

  private openInventoryModal(onClose: () => void) {
    if (!this.hero) return;
    const h = this.hero;
    let msg = 'Equip gear or use field items at any time.';

    const render = () => {
      this.closeModal();
      const st = computeStats(h);
      const wrap = document.createElement('div');
      wrap.className = 'modal-backdrop';
      const eqName = (id: string | null) => (id ? ITEMS[id].name : 'None');

      wrap.innerHTML = `
        <div class="fc-win modal-card">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <span class="fc-title-tag">🎒 Status · Gear &amp; Bag</span>
            <span style="font-size:13px;color:var(--fc-gold)">ATK ${st.atk} · DEF ${st.totalDef} · MAG ${st.mag} · AGI ${st.agi}</span>
          </div>
          <div style="font-size:13px;color:var(--fc-muted);margin-bottom:6px">
            Weapon: <b style="color:var(--fc-gold)">${eqName(h.equip.weapon)}</b> |
            Armor: <b style="color:var(--fc-gold)">${eqName(h.equip.armor)}</b> |
            Shield: <b style="color:var(--fc-gold)">${eqName(h.equip.shield)}</b>
          </div>
          <div style="font-size:13px;color:var(--fc-cyan);margin-bottom:8px">${msg}</div>

          <div class="item-list">
            ${h.items.length === 0 ? '<div style="padding:16px;text-align:center;color:var(--fc-muted)">Your bag is empty.</div>' : h.items.map((slot) => {
              const it = ITEMS[slot.id];
              const isEq = it.kind === 'weapon' || it.kind === 'armor' || it.kind === 'shield';
              const usableField = it.kind === 'use' && it.field && (this.screen === 'board' || it.effect !== 'wing' && it.effect !== 'goldDie');
              return `
                <div class="item-row">
                  <div>
                    <div>${it.name} ×${slot.qty}</div>
                    <div style="font-size:12px;color:var(--fc-muted)">${it.desc}</div>
                  </div>
                  ${isEq
                    ? `<button class="fc-btn" style="font-size:13px;padding:5px 12px" data-eq="${slot.id}" ${canEquip(h, it) ? '' : 'disabled'}>Equip</button>`
                    : usableField
                    ? `<button class="fc-btn" style="font-size:13px;padding:5px 12px" data-use="${slot.id}">Use</button>`
                    : `<span style="font-size:12px;color:var(--fc-muted)">Battle Only</span>`
                  }
                </div>
              `;
            }).join('')}
          </div>

          ${h.keys.length ? `<div style="font-size:12px;color:var(--fc-gold);margin-top:6px">Relics: ${h.keys.map((k) => ITEMS[k].name).join(' · ')}</div>` : ''}

          <div style="display:flex;justify-content:flex-end;margin-top:10px">
            <button class="fc-btn" id="btn-bag-close">Close</button>
          </div>
        </div>
      `;
      this.root.appendChild(wrap);
      this.modalEl = wrap;

      wrap.querySelector('#btn-bag-close')?.addEventListener('click', () => {
        audio.sfxCancel();
        this.closeModal();
        onClose();
      });
      wrap.querySelectorAll<HTMLButtonElement>('[data-eq]').forEach((b) => {
        b.onclick = () => {
          const id = b.dataset.eq!;
          const err = equipItem(h, id);
          if (err) { audio.sfxCancel(); msg = err; }
          else { audio.sfxConfirm(); msg = `Equipped "${ITEMS[id].name}"!`; saveHero(h); }
          render();
        };
      });
      wrap.querySelectorAll<HTMLButtonElement>('[data-use]').forEach((b) => {
        b.onclick = async () => {
          const id = b.dataset.use!;
          const it = ITEMS[id];
          if (!removeItem(h, id, 1)) return;
          const stNow = computeStats(h);
          if (it.effect === 'heal') {
            h.hp = Math.min(stNow.maxHp, h.hp + (it.amount ?? 30));
            audio.sfxHeal();
            msg = `Used ${it.name}—HP restored!`;
          } else if (it.effect === 'mp') {
            h.mp = Math.min(stNow.maxMp, h.mp + (it.amount ?? 20));
            audio.sfxHeal();
            msg = `Used ${it.name}—MP restored!`;
          } else if (it.effect === 'full') {
            h.hp = stNow.maxHp; h.mp = stNow.maxMp; h.poisoned = false;
            audio.sfxHeal();
            msg = `Used ${it.name}—fully recovered!`;
          } else if (it.effect === 'cure') {
            h.poisoned = false;
            audio.sfxHeal();
            msg = 'Poison cured!';
          } else if (it.effect === 'goldDie') {
            h.goldDieReady = true;
            audio.sfxConfirm();
            msg = 'Choose any roll (1-6) on your next move!';
          } else if (it.effect === 'wing' && this.screen === 'board') {
            audio.sfxWarp();
            this.closeModal();
            const startId = this.world.parsedBoard?.startId ?? 0;
            await this.world.warpHeroToTile(startId);
            h.tileId = startId;
            h.prevTileId = -1;
            saveHero(h);
            onClose();
            return;
          }
          saveHero(h);
          render();
        };
      });
    };

    render();
  }

  private openFieldMagicModal() {
    if (!this.hero) return;
    const h = this.hero;
    const healSpells = getKnownSpells(h).filter((s) => SPELLS[s].kind === 'heal');
    this.closeModal();
    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop';
    wrap.innerHTML = `
      <div class="fc-win modal-card" style="max-width:400px">
        <div class="fc-title-tag">✨ Field Magic</div>
        <div class="item-list">
          ${healSpells.length === 0 ? '<div style="padding:12px;color:var(--fc-muted)">No healing spells available to cast on the board.</div>' : healSpells.map((sid) => {
            const sp = SPELLS[sid];
            return `
              <div class="item-row">
                <div>
                  <div>${sp.name} <small style="color:var(--fc-cyan)">(MP ${sp.mp})</small></div>
                  <div style="font-size:12px;color:var(--fc-muted)">${sp.desc}</div>
                </div>
                <button class="fc-btn" style="font-size:13px;padding:5px 12px" data-fspell="${sid}" ${h.mp < sp.mp ? 'disabled' : ''}>Cast</button>
              </div>
            `;
          }).join('')}
        </div>
        <div style="display:flex;justify-content:flex-end;margin-top:8px">
          <button class="fc-btn" id="btn-fspell-close">Close</button>
        </div>
      </div>
    `;
    this.root.appendChild(wrap);
    this.modalEl = wrap;
    wrap.querySelector('#btn-fspell-close')?.addEventListener('click', () => { audio.sfxCancel(); this.closeModal(); });
    wrap.querySelectorAll<HTMLButtonElement>('[data-fspell]').forEach((b) => {
      b.onclick = () => {
        const sid = b.dataset.fspell as SpellId;
        const sp = SPELLS[sid];
        if (h.mp < sp.mp) return;
        h.mp -= sp.mp;
        const st = computeStats(h);
        if (sid === 'healAll') { h.hp = st.maxHp; h.poisoned = false; }
        else h.hp = Math.min(st.maxHp, h.hp + Math.round(st.maxHp * sp.power));
        audio.sfxHeal();
        this.world.playBoardHeroAnim('cast');
        this.world.vfx.sparkles(this.world.getBoardHeroWorldPos(), 0x7dff9a);
        saveHero(h);
        this.closeModal();
        this.renderBoardUI();
      };
    });
  }

  // ============================================================== 6. DICE-DRIVEN 3D BATTLE

  private startBattle(monsterId: MonsterId, isBoss: boolean): Promise<void> {
    return new Promise((resolve) => {
      const h = this.hero!;
      const stage = this.currentStage();
      const def = MONSTERS[monsterId];

      this.screen = 'battle';
      this.battle = {
        monster: def,
        hp: def.hp,
        maxHp: def.hp,
        asleepTurns: 0,
        frozenTurns: 0,
        atkBuff: 1,
        haste: false,
        feedPrimed: false,
        busy: false,
        logs: [`⚡ A wild "${def.name}" attacks! Roll high to unleash a devastating strike!`],
      };

      this.world.enterBattle(stage.theme, h.cls, monsterId, isBoss);
      audio.playBGM(isBoss ? 'boss' : 'battle');
      this.renderBattleUI(resolve);
    });
  }

  private addBattleLog(line: string, onBattleEnd: () => void) {
    if (!this.battle) return;
    this.battle.logs.push(line);
    if (this.battle.logs.length > 6) this.battle.logs.shift();
    this.renderBattleUI(onBattleEnd);
    const logEl = document.getElementById('battle-log-box');
    if (logEl) logEl.scrollTop = logEl.scrollHeight;
  }

  private renderBattleUI(onBattleEnd: () => void) {
    if (!this.hero || !this.battle || this.screen !== 'battle') return;
    const h = this.hero;
    const b = this.battle;
    const st = computeStats(h);
    const hpPct = Math.max(0, Math.round((h.hp / st.maxHp) * 100));
    const mpPct = st.maxMp > 0 ? Math.max(0, Math.round((h.mp / st.maxMp) * 100)) : 0;
    const ePct = Math.max(0, Math.round((b.hp / b.maxHp) * 100));
    const spells = getKnownSpells(h);

    this.root.innerHTML = `
      ${this.renderTopBar()}

      <div class="fc-win hud-hero">
        <div style="display:flex;justify-content:space-between">
          <span style="color:var(--fc-gold);font-size:16px">${h.name} Lv.${h.lv}</span>
          <span style="font-size:12px;color:var(--fc-cyan)">
            🎲×${h.dicemen}${b.feedPrimed ? ' 🌟Feed Ready' : ''}${b.haste ? ' ⚡Haste' : ''}${b.atkBuff > 1 ? ' 🔥ATK+' : ''}
          </span>
        </div>
        <div class="bar-wrap">
          <div class="bar-label"><span>HP</span><span>${h.hp}/${st.maxHp}</span></div>
          <div class="hp-track"><div class="hp-fill ${hpPct <= 30 ? 'low' : ''}" style="width:${hpPct}%"></div></div>
        </div>
        <div class="bar-wrap">
          <div class="bar-label"><span>MP</span><span>${h.mp}/${st.maxMp}</span></div>
          <div class="hp-track"><div class="mp-fill" style="width:${mpPct}%"></div></div>
        </div>
      </div>

      <div class="fc-win enemy-hud">
        <div style="font-size:17px;color:${b.monster.boss ? 'var(--fc-gold)' : 'var(--fc-text)'}">
          ${b.monster.boss ? '👑 ' : ''}${b.monster.name}
          ${b.frozenTurns > 0 ? '<small style="color:var(--fc-cyan)"> [❄️Frozen]</small>' : b.asleepTurns > 0 ? '<small style="color:var(--fc-purple)"> [💤Asleep]</small>' : ''}
        </div>
        <div class="bar-wrap">
          <div class="hp-track" style="height:12px">
            <div class="hp-fill low" style="width:${ePct}%"></div>
          </div>
          <div style="font-size:12px;color:var(--fc-muted);margin-top:3px">HP ${b.hp} / ${b.maxHp}</div>
        </div>
      </div>

      <div class="battle-bottom">
        <div class="fc-win battle-log" id="battle-log-box">
          ${b.logs.map((l) => `<div>▸ ${l}</div>`).join('')}
        </div>
        <div class="fc-win battle-cmds">
          <button class="fc-btn fc-btn-gold" style="font-size:15px" id="bcmd-atk" ${b.busy ? 'disabled' : ''}>⚔️ Attack</button>
          <button class="fc-btn" id="bcmd-magic" ${b.busy || spells.length === 0 ? 'disabled' : ''}>✨ Magic</button>
          <button class="fc-btn" id="bcmd-diceman" ${b.busy || (h.dicemen <= 0 && !b.feedPrimed) ? 'disabled' : ''}>🎲 Diceman (${b.feedPrimed ? '4+' : h.dicemen})</button>
          <button class="fc-btn" id="bcmd-item" ${b.busy ? 'disabled' : ''}>🧪 Item</button>
          <button class="fc-btn" style="grid-column:span 2;padding:6px" id="bcmd-run" ${b.busy || b.monster.boss ? 'disabled' : ''}>🏃 Flee</button>
        </div>
      </div>
    `;

    this.bindTopBar();
    document.getElementById('bcmd-atk')?.addEventListener('click', () => this.doHeroAttack(onBattleEnd));
    document.getElementById('bcmd-magic')?.addEventListener('click', () => this.openBattleSpellMenu(onBattleEnd));
    document.getElementById('bcmd-diceman')?.addEventListener('click', () => this.doSummonDiceman(onBattleEnd));
    document.getElementById('bcmd-item')?.addEventListener('click', () => this.openBattleItemMenu(onBattleEnd));
    document.getElementById('bcmd-run')?.addEventListener('click', () => this.doRunAway(onBattleEnd));
  }

  private async doHeroAttack(onBattleEnd: () => void) {
    if (!this.battle || !this.hero || this.battle.busy) return;
    const b = this.battle;
    const h = this.hero;
    b.busy = true;
    this.renderBattleUI(onBattleEnd);

    const strikes = b.haste ? 2 : 1;
    for (let s = 0; s < strikes && b.hp > 0; s++) {
      const roll = randDie();
      audio.sfxDiceRoll();
      await this.world.rollBattleDie('hero', roll);

      const st = computeStats(h);
      const isCrit = roll === 6 || Math.random() < st.crit;
      const mult = roll === 1 ? 0.68 : roll === 2 ? 0.9 : roll === 3 ? 1.02 : roll === 4 ? 1.18 : roll === 5 ? 1.32 : 1.75;
      const raw = Math.max(2, st.atk * b.atkBuff * (isCrit ? Math.max(1.75, mult) : mult) - b.monster.def * 0.48);
      const dmg = Math.max(1, Math.round(raw * (0.94 + Math.random() * 0.12)));

      await this.world.animateBattleAttack('hero', () => {
        const pos = this.world.getBattlePositions();
        this.world.vfx.slash(pos.monster.clone().add(new THREE.Vector3(0, 0.85, 0)), isCrit);
        this.world.playBattleHurt('monster');
        if (isCrit) { audio.sfxCrit(); this.world.shake(0.28, 0.35); }
        else { audio.sfxSlash(); this.world.shake(0.12, 0.18); }
        this.spawnPopup(pos.monsterHead, `${isCrit ? 'CRIT! ' : ''}-${dmg}`, isCrit ? '#ffe64b' : '#ffffff', isCrit);
      });

      b.hp = Math.max(0, b.hp - dmg);
      if (b.asleepTurns > 0) b.asleepTurns = 0;
      this.addBattleLog(`🎲 Rolled ${roll}! ${h.name} lands a ${isCrit ? 'critical hit' : 'strike'} for ${dmg} damage!`, onBattleEnd);
    }

    await this.afterHeroAction(onBattleEnd);
  }

  private openBattleSpellMenu(onBattleEnd: () => void) {
    if (!this.hero || !this.battle || this.battle.busy) return;
    const h = this.hero;
    const spells = getKnownSpells(h);
    this.closeModal();
    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop';
    wrap.innerHTML = `
      <div class="fc-win modal-card" style="max-width:430px">
        <div class="fc-title-tag">✨ Select Battle Spell (MP ${h.mp})</div>
        <div class="item-list">
          ${spells.map((sid) => {
            const sp = SPELLS[sid];
            return `
              <div class="item-row">
                <div>
                  <div>${sp.name} <small style="color:var(--fc-cyan)">MP ${sp.mp}</small></div>
                  <div style="font-size:12px;color:var(--fc-muted)">${sp.desc}</div>
                </div>
                <button class="fc-btn" style="font-size:13px;padding:6px 12px" data-cast="${sid}" ${h.mp < sp.mp ? 'disabled' : ''}>Cast</button>
              </div>
            `;
          }).join('')}
        </div>
        <div style="display:flex;justify-content:flex-end;margin-top:8px">
          <button class="fc-btn" id="btn-bspell-cancel">Back</button>
        </div>
      </div>
    `;
    this.root.appendChild(wrap);
    this.modalEl = wrap;
    wrap.querySelector('#btn-bspell-cancel')?.addEventListener('click', () => { audio.sfxCancel(); this.closeModal(); });
    wrap.querySelectorAll<HTMLButtonElement>('[data-cast]').forEach((btn) => {
      btn.onclick = async () => {
        const sid = btn.dataset.cast as SpellId;
        this.closeModal();
        await this.doCastSpell(sid, onBattleEnd);
      };
    });
  }

  private async doCastSpell(sid: SpellId, onBattleEnd: () => void) {
    if (!this.hero || !this.battle) return;
    const h = this.hero;
    const b = this.battle;
    const sp = SPELLS[sid];
    if (h.mp < sp.mp) return;

    b.busy = true;
    h.mp -= sp.mp;
    this.renderBattleUI(onBattleEnd);

    const pos = this.world.getBattlePositions();
    const st = computeStats(h);

    await this.world.animateBattleCast('hero', () => {
      if (sp.kind === 'damage') {
        audio.sfxMagic();
        const fxKind = sid === 'ice' ? 'ice' : sid === 'thunder' ? 'thunder' : sid === 'meteor' ? 'meteor' : sid === 'holy' ? 'holy' : 'fire';
        this.world.vfx.spell(fxKind, pos.hero, pos.monster);
      } else if (sp.kind === 'status') {
        audio.sfxMagic();
        this.world.vfx.spell('sleep', pos.hero, pos.monster);
      } else {
        audio.sfxHeal();
        this.world.vfx.sparkles(pos.hero, sp.color);
      }
    });

    if (sp.kind === 'damage') {
      const weak = b.monster.magWeak ?? 1;
      const dmg = Math.max(4, Math.round((st.mag * 2.5 + 10) * sp.power * weak * (0.93 + Math.random() * 0.14)));
      b.hp = Math.max(0, b.hp - dmg);
      this.world.playBattleHurt('monster');
      this.world.shake(0.2, 0.28);
      this.spawnPopup(pos.monsterHead, `-${dmg}`, '#7ce7ff', weak > 1.1);
      this.addBattleLog(`${h.name} casts "${sp.name}"! Deals ${dmg} magic damage to ${b.monster.name}!`, onBattleEnd);
    } else if (sp.kind === 'heal') {
      const rec = sid === 'healAll' ? st.maxHp : Math.round(st.maxHp * sp.power + st.mag * 1.4);
      h.hp = Math.min(st.maxHp, h.hp + rec);
      if (sid === 'healAll') h.poisoned = false;
      this.spawnPopup(pos.heroHead, `+${rec}`, '#6dff9c');
      this.addBattleLog(`${h.name} casts "${sp.name}" and restores HP!`, onBattleEnd);
    } else if (sp.kind === 'status') {
      const chance = b.monster.boss ? 0.35 : sp.power;
      if (Math.random() < chance) {
        b.asleepTurns = 2;
        this.spawnPopup(pos.monsterHead, '💤 Asleep', '#d29bff');
        this.addBattleLog(`${b.monster.name} fell fast asleep!`, onBattleEnd);
      } else {
        this.addBattleLog(`"${sp.name}" had no effect on ${b.monster.name}!`, onBattleEnd);
      }
    } else if (sp.kind === 'buff') {
      if (sid === 'power') {
        b.atkBuff = 1.45;
        this.spawnPopup(pos.heroHead, 'ATK UP!', '#ff9a5a');
        this.addBattleLog(`${h.name} surges with fighting spirit—attack power sharply increased!`, onBattleEnd);
      } else if (sid === 'haste') {
        b.haste = true;
        this.spawnPopup(pos.heroHead, 'DOUBLE!', '#9affff');
        this.addBattleLog(`${h.name} moves like lightning—attacks now strike twice!`, onBattleEnd);
      }
    }

    await this.afterHeroAction(onBattleEnd);
  }

  private async doSummonDiceman(onBattleEnd: () => void) {
    if (!this.hero || !this.battle || this.battle.busy) return;
    const h = this.hero;
    const b = this.battle;
    if (!b.feedPrimed && h.dicemen <= 0) return;

    b.busy = true;
    let rank: DieValue;
    if (b.feedPrimed) {
      b.feedPrimed = false;
      rank = (4 + Math.floor(Math.random() * 3)) as DieValue;
    } else {
      h.dicemen--;
      rank = randDie();
    }
    this.renderBattleUI(onBattleEnd);

    audio.sfxDiceRoll();
    await this.world.rollBattleDie('hero', rank);

    const fxInfo = DICEMAN_FX[rank];
    const st = computeStats(h);
    const pos = this.world.getBattlePositions();

    await this.world.summonBattleDiceman(rank, () => {
      if (rank === 1) {
        const selfDmg = Math.max(2, Math.round(st.maxHp * 0.08));
        h.hp = Math.max(1, h.hp - selfDmg);
        audio.sfxHurt();
        this.world.playBattleHurt('hero');
        this.spawnPopup(pos.heroHead, `-${selfDmg} Ouch!`, '#ff8566');
        this.addBattleLog(`🎲 #1 "${fxInfo.name}" trips on entrance and accidentally hits you for ${selfDmg} HP!`, onBattleEnd);
      } else if (rank === 2) {
        const stolen = Math.max(10, Math.round(b.monster.gold * 0.55));
        const dmg = Math.max(4, Math.round(st.atk * 0.85));
        h.gold += stolen;
        b.hp = Math.max(0, b.hp - dmg);
        audio.sfxCoin();
        this.world.playBattleHurt('monster');
        this.spawnPopup(pos.monsterHead, `-${dmg} / +${stolen}G`, '#ffd859');
        this.addBattleLog(`🎲 #2 "${fxInfo.name}" dashes in for ${dmg} damage and swipes ${stolen}G!`, onBattleEnd);
      } else if (rank === 3) {
        const rec = Math.round(st.maxHp * 0.6);
        h.hp = Math.min(st.maxHp, h.hp + rec);
        h.poisoned = false;
        audio.sfxHeal();
        this.world.vfx.sparkles(pos.hero, 0x7dffb3);
        this.spawnPopup(pos.heroHead, `+${rec} HP`, '#7dffb3');
        this.addBattleLog(`🎲 #3 "${fxInfo.name}" waves a heart wand, restoring ${rec} HP!`, onBattleEnd);
      } else if (rank === 4) {
        const dmg = Math.max(12, Math.round(st.atk * 2.15));
        b.hp = Math.max(0, b.hp - dmg);
        audio.sfxCrit();
        this.world.vfx.slash(pos.monster.clone().add(new THREE.Vector3(0, 0.8, 0)), true);
        this.world.playBattleHurt('monster');
        this.world.shake(0.26, 0.32);
        this.spawnPopup(pos.monsterHead, `-${dmg}`, '#ffa64d', true);
        this.addBattleLog(`🎲 #4 "${fxInfo.name}" charges through defense for ${dmg} crushing damage!`, onBattleEnd);
      } else if (rank === 5) {
        const dmg = Math.max(10, Math.round((st.atk + st.mag) * 1.65));
        b.hp = Math.max(0, b.hp - dmg);
        b.frozenTurns = 2;
        audio.sfxMagic();
        this.world.vfx.spell('ice', pos.hero, pos.monster);
        this.world.playBattleHurt('monster');
        this.spawnPopup(pos.monsterHead, `❄️ -${dmg}`, '#7ce7ff');
        this.addBattleLog(`🎲 #5 "${fxInfo.name}" deals ${dmg} frost damage and freezes ${b.monster.name} solid!`, onBattleEnd);
      } else {
        const dmg = Math.max(25, Math.round((st.atk + st.mag) * 3.2 + 20));
        b.hp = Math.max(0, b.hp - dmg);
        b.atkBuff = Math.max(b.atkBuff, 1.35);
        audio.sfxCrit();
        this.world.vfx.spell('holy', pos.hero, pos.monster);
        this.world.playBattleHurt('monster');
        this.world.shake(0.36, 0.42);
        this.spawnPopup(pos.monsterHead, `🌟 NOVA -${dmg}`, '#ffe64b', true);
        this.addBattleLog(`🎲 #6 "${fxInfo.name}" descends! Ultimate "Six-Star Nova" blasts for ${dmg} damage!`, onBattleEnd);
      }
    });

    await this.afterHeroAction(onBattleEnd);
  }

  private openBattleItemMenu(onBattleEnd: () => void) {
    if (!this.hero || !this.battle || this.battle.busy) return;
    const h = this.hero;
    const usable = h.items.filter((s) => ITEMS[s.id]?.battle);
    this.closeModal();
    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop';
    wrap.innerHTML = `
      <div class="fc-win modal-card" style="max-width:430px">
        <div class="fc-title-tag">🧪 Select Battle Item</div>
        <div class="item-list">
          ${usable.length === 0 ? '<div style="padding:14px;color:var(--fc-muted);text-align:center">No usable battle items.</div>' : usable.map((slot) => {
            const it = ITEMS[slot.id];
            return `
              <div class="item-row">
                <div>
                  <div>${it.name} ×${slot.qty}</div>
                  <div style="font-size:12px;color:var(--fc-muted)">${it.desc}</div>
                </div>
                <button class="fc-btn" style="font-size:13px;padding:6px 12px" data-bitem="${slot.id}">Use</button>
              </div>
            `;
          }).join('')}
        </div>
        <div style="display:flex;justify-content:flex-end;margin-top:8px">
          <button class="fc-btn" id="btn-bitem-cancel">Back</button>
        </div>
      </div>
    `;
    this.root.appendChild(wrap);
    this.modalEl = wrap;
    wrap.querySelector('#btn-bitem-cancel')?.addEventListener('click', () => { audio.sfxCancel(); this.closeModal(); });
    wrap.querySelectorAll<HTMLButtonElement>('[data-bitem]').forEach((btn) => {
      btn.onclick = async () => {
        const id = btn.dataset.bitem!;
        this.closeModal();
        await this.doUseBattleItem(id, onBattleEnd);
      };
    });
  }

  private async doUseBattleItem(itemId: string, onBattleEnd: () => void) {
    if (!this.hero || !this.battle) return;
    const h = this.hero;
    const b = this.battle;
    const it = ITEMS[itemId];
    if (!removeItem(h, itemId, 1)) return;

    b.busy = true;
    this.renderBattleUI(onBattleEnd);
    const st = computeStats(h);
    const pos = this.world.getBattlePositions();

    if (it.effect === 'smoke') {
      if (b.monster.boss) {
        addItem(h, itemId, 1);
        this.addBattleLog('Cannot use Smoke Bomb to flee from a boss battle!', onBattleEnd);
        b.busy = false;
        this.renderBattleUI(onBattleEnd);
        return;
      }
      audio.sfxWarp();
      this.addBattleLog('Threw a Smoke Bomb and escaped safely!', onBattleEnd);
      await sleep(550);
      this.finishBattleToBoard(onBattleEnd);
      return;
    }

    if (it.effect === 'heal') {
      const rec = it.amount ?? 30;
      h.hp = Math.min(st.maxHp, h.hp + rec);
      audio.sfxHeal();
      this.world.vfx.sparkles(pos.hero, 0x6dff9c);
      this.spawnPopup(pos.heroHead, `+${rec}`, '#6dff9c');
      this.addBattleLog(`Used "${it.name}" and restored HP!`, onBattleEnd);
    } else if (it.effect === 'mp') {
      const rec = it.amount ?? 20;
      h.mp = Math.min(st.maxMp, h.mp + rec);
      audio.sfxHeal();
      this.world.vfx.sparkles(pos.hero, 0x67e8ff);
      this.spawnPopup(pos.heroHead, `+${rec} MP`, '#67e8ff');
      this.addBattleLog(`Drank "${it.name}" and restored MP!`, onBattleEnd);
    } else if (it.effect === 'full') {
      h.hp = st.maxHp; h.mp = st.maxMp; h.poisoned = false;
      audio.sfxHeal();
      this.world.vfx.sparkles(pos.hero, 0xffe66d);
      this.spawnPopup(pos.heroHead, 'FULL HEAL!', '#ffe66d');
      this.addBattleLog(`Used "${it.name}"—HP and MP fully restored!`, onBattleEnd);
    } else if (it.effect === 'cure') {
      h.poisoned = false;
      audio.sfxHeal();
      this.addBattleLog(`Used "${it.name}"—poison cured!`, onBattleEnd);
    } else if (it.effect === 'feed') {
      b.feedPrimed = true;
      audio.sfxConfirm();
      this.world.vfx.sparkles(pos.hero, 0xff94d6);
      this.spawnPopup(pos.heroHead, '🎲 Feed Ready!', '#ff94d6');
      this.addBattleLog('Scattered Diceman Feed! Next summon guarantees a Rank 4-6 Diceman at zero stock cost!', onBattleEnd);
    } else if (it.effect === 'bomb') {
      const dmg = (it.amount ?? 60) + this.currentStage().id * 12;
      b.hp = Math.max(0, b.hp - dmg);
      audio.sfxCrit();
      this.world.vfx.spell('fire', pos.hero, pos.monster);
      this.world.playBattleHurt('monster');
      this.world.shake(0.26, 0.3);
      this.spawnPopup(pos.monsterHead, `💣 -${dmg}`, '#ff9a42', true);
      this.addBattleLog(`Threw a Bomb! The blast deals ${dmg} damage!`, onBattleEnd);
    }

    await sleep(420);
    await this.afterHeroAction(onBattleEnd);
  }

  private async doRunAway(onBattleEnd: () => void) {
    if (!this.hero || !this.battle || this.battle.busy || this.battle.monster.boss) return;
    const b = this.battle;
    b.busy = true;
    this.renderBattleUI(onBattleEnd);

    const roll = randDie();
    audio.sfxDiceRoll();
    await this.world.rollBattleDie('hero', roll);
    const agi = computeStats(this.hero).agi;
    const chance = 0.42 + (roll - 3) * 0.12 + (agi - b.monster.agi) * 0.025;
    if (roll >= 5 || Math.random() < chance) {
      audio.sfxConfirm();
      this.addBattleLog(`🎲 Rolled ${roll}! You deftly escaped from ${b.monster.name}!`, onBattleEnd);
      await sleep(500);
      this.finishBattleToBoard(onBattleEnd);
    } else {
      audio.sfxCancel();
      this.addBattleLog(`🎲 Rolled ${roll}... Failed to escape—the enemy cuts you off!`, onBattleEnd);
      await sleep(350);
      await this.doEnemyTurn(onBattleEnd);
    }
  }

  private async afterHeroAction(onBattleEnd: () => void) {
    if (!this.battle || !this.hero) return;
    const b = this.battle;
    const h = this.hero;

    // Check victory!
    if (b.hp <= 0) {
      await this.world.playBattleDie('monster');
      this.world.playBattleVictory();
      audio.jingleVictory();

      h.battlesWon++;
      h.gold += b.monster.gold;
      const lvUp = grantExp(h, b.monster.exp);
      let dropMsg = '';
      if (b.monster.drop && Math.random() < b.monster.drop.chance) {
        addItem(h, b.monster.drop.item, 1);
        dropMsg = `Looted "${ITEMS[b.monster.drop.item].name}"!`;
      }

      const stage = this.currentStage();
      if (b.monster.boss) {
        if (!h.clearedStages.includes(stage.id)) h.clearedStages.push(stage.id);
        if (stage.id < 6 && h.unlockedStage <= stage.id) h.unlockedStage = stage.id + 1;

        const winLines = [
          `Victory! Stage Boss "${b.monster.name}" has been defeated!`,
          ...(b.monster.exp > 0 ? [`Gained ${b.monster.exp} EXP and ${b.monster.gold}G!`] : []),
          ...(lvUp ? [`🎉 Level Up! Reached Lv.${lvUp.newLv}! (HP +${lvUp.hpGain}, MP +${lvUp.mpGain})`] : []),
        ];
        if (stage.id === 5 && !Object.values(h.equip).includes('holySword') && itemCount(h, 'holySword') === 0) {
          addItem(h, 'holySword', 1);
          winLines.push('⚔️ From the altar guarded by the Ice Dragon, you drew the legendary "Holy Sword"!!');
        }
        saveHero(h);
        await this.showDialog(winLines, '🏆 Boss Defeated');

        if (stage.id === 6) {
          this.enterGrandEnding();
          onBattleEnd();
          return;
        }
        this.enterCastleHub(false);
        onBattleEnd();
        return;
      }

      const lines = [
        `Defeated "${b.monster.name}"! Gained ${b.monster.exp} EXP and ${b.monster.gold}G!`,
        ...(dropMsg ? [dropMsg] : []),
        ...(lvUp ? [`🎉 Level Up! Reached Lv.${lvUp.newLv}!${lvUp.newSpells.length ? ' Learned: ' + lvUp.newSpells.map((s) => SPELLS[s].name).join(', ') : ''}`] : []),
      ];
      saveHero(h);
      await this.showDialog(lines, '⚔️ Victory');
      this.finishBattleToBoard(onBattleEnd);
      return;
    }

    await this.doEnemyTurn(onBattleEnd);
  }

  private async doEnemyTurn(onBattleEnd: () => void) {
    if (!this.battle || !this.hero) return;
    const b = this.battle;
    const h = this.hero;
    const st = computeStats(h);
    const pos = this.world.getBattlePositions();

    if (b.frozenTurns > 0) {
      b.frozenTurns--;
      this.addBattleLog(`❄️ ${b.monster.name} is frozen solid and cannot move!`, onBattleEnd);
      await sleep(450);
    } else if (b.asleepTurns > 0) {
      b.asleepTurns--;
      this.addBattleLog(`💤 ${b.monster.name} is fast asleep...`, onBattleEnd);
      await sleep(450);
    } else {
      const sk = b.monster.skill;
      const useSkill = sk && Math.random() < sk.chance;
      const eRoll = randDie();
      audio.sfxDiceRoll();
      await this.world.rollBattleDie('enemy', eRoll);
      const rollFactor = 0.8 + eRoll * 0.08;

      if (useSkill && sk) {
        if (sk.kind === 'magic') {
          await this.world.animateBattleCast('monster', () => {
            audio.sfxMagic();
            this.world.vfx.spell('dark', pos.monster, pos.hero);
          });
          const dmg = Math.max(3, Math.round((b.monster.atk * (sk.power ?? 1.4) - st.totalDef * 0.35) * rollFactor));
          h.hp = Math.max(0, h.hp - dmg);
          audio.sfxHurt();
          this.world.playBattleHurt('hero');
          this.world.shake(0.24, 0.3);
          this.spawnPopup(pos.heroHead, `-${dmg}`, '#ff6178');
          this.addBattleLog(`${b.monster.name} casts "${sk.name}"! You take ${dmg} damage!`, onBattleEnd);
        } else {
          await this.world.animateBattleAttack('monster', () => {
            audio.sfxHurt();
            this.world.vfx.slash(pos.hero.clone().add(new THREE.Vector3(0, 0.7, 0)), sk.kind === 'strong');
            this.world.playBattleHurt('hero');
            this.world.shake(0.22, 0.28);
          });
          const mult = sk.kind === 'strong' ? (sk.power ?? 1.6) : sk.kind === 'multi' ? 1.45 : 1.1;
          const dmg = Math.max(2, Math.round((b.monster.atk * mult - st.totalDef * 0.5) * rollFactor));
          h.hp = Math.max(0, h.hp - dmg);
          this.spawnPopup(pos.heroHead, `-${dmg}`, '#ff5263');
          let extra = '';
          if (sk.kind === 'poison' && !h.poisoned) {
            h.poisoned = true;
            extra = ' You are poisoned!';
          } else if (sk.kind === 'drain') {
            const drain = Math.round(dmg * 0.5);
            b.hp = Math.min(b.maxHp, b.hp + drain);
            extra = ` Drained ${drain} HP!`;
          }
          this.addBattleLog(`${b.monster.name} uses "${sk.name}" for ${dmg} damage!${extra}`, onBattleEnd);
        }
      } else {
        await this.world.animateBattleAttack('monster', () => {
          audio.sfxHurt();
          this.world.vfx.slash(pos.hero.clone().add(new THREE.Vector3(0, 0.7, 0)), eRoll === 6);
          this.world.playBattleHurt('hero');
          this.world.shake(0.15, 0.22);
        });
        const dmg = Math.max(1, Math.round((b.monster.atk - st.totalDef * 0.52) * rollFactor));
        h.hp = Math.max(0, h.hp - dmg);
        this.spawnPopup(pos.heroHead, `-${dmg}`, '#ff5263');
        this.addBattleLog(`🎲 Rolled ${eRoll}! ${b.monster.name} attacks—you take ${dmg} damage!`, onBattleEnd);
      }
    }

    // Poison tick in battle
    if (h.hp > 0 && h.poisoned) {
      const pDmg = Math.max(1, Math.round(st.maxHp * 0.05));
      h.hp = Math.max(1, h.hp - pDmg);
      this.spawnPopup(pos.heroHead, `-${pDmg} PSN`, '#d29bff');
    }

    // Check Hero Defeat
    if (h.hp <= 0) {
      await this.world.playBattleDie('hero');
      audio.sfxCancel();
      const lostGold = Math.floor(h.gold * 0.35);
      h.gold -= lostGold;
      h.hp = st.maxHp;
      h.mp = st.maxMp;
      h.poisoned = false;
      saveHero(h);
      await this.showDialog([
        `${h.name} collapsed in exhaustion...`,
        `Siland's rescue party carried you back to the castle to recover (lost ${lostGold}G; levels and gear remain intact).`,
      ], '💫 Defeated');
      this.battle = null;
      this.enterCastleHub(false);
      onBattleEnd();
      return;
    }

    b.busy = false;
    this.renderBattleUI(onBattleEnd);
  }

  private finishBattleToBoard(onBattleEnd: () => void) {
    const stage = this.currentStage();
    this.battle = null;
    this.screen = 'board';
    this.boardBusy = false;
    this.world.returnToBoard();
    this.world.showIdleBoardDie(true);
    audio.playBGM(stage.theme === 'dark' ? 'darkBoard' : 'board');
    this.renderBoardUI();
    onBattleEnd();
  }

  // ============================================================== 7. 3D MODEL BESTIARY

  enterBestiary(returnTo: 'title' | 'castle') {
    this.screen = 'bestiary';
    this.renderBestiary(returnTo);
  }

  private renderBestiary(returnTo: 'title' | 'castle') {
    const heroIds: HeroClass[] = ['fighter', 'elf', 'dwarf', 'halfelf'];
    const dicemanIds: DieValue[] = [1, 2, 3, 4, 5, 6];
    const monsterIds = Object.keys(MONSTERS) as MonsterId[];

    const total = this.bestiaryTab === 'heroes' ? heroIds.length : this.bestiaryTab === 'dicemen' ? dicemanIds.length : monsterIds.length;
    this.bestiaryIdx = ((this.bestiaryIdx % total) + total) % total;

    let title = '';
    let desc = '';
    if (this.bestiaryTab === 'heroes') {
      const cls = heroIds[this.bestiaryIdx];
      const d = CLASSES[cls];
      title = `${d.name} (${d.jp})`;
      desc = d.desc;
      this.world.showHeroSpotlight(cls, 'plains');
    } else if (this.bestiaryTab === 'dicemen') {
      const rank = dicemanIds[this.bestiaryIdx];
      title = `#${rank} · ${DICEMAN_FX[rank].name}`;
      desc = DICEMAN_FX[rank].desc;
      // Show diceman on battle stage!
      this.world.enterBattle('plains', 'fighter', 'slime', false);
      this.world.summonBattleDiceman(rank, () => {});
    } else {
      const mid = monsterIds[this.bestiaryIdx];
      const m = MONSTERS[mid];
      const stageIdx = Math.min(5, Math.floor(this.bestiaryIdx / 5));
      const theme = STAGES[stageIdx].theme;
      title = `${m.boss ? '👑 Boss · ' : ''}${m.name}`;
      desc = `HP ${m.hp} · ATK ${m.atk} · DEF ${m.def} · AGI ${m.agi} · Bounty ${m.gold}G${m.skill ? ` · Skill: "${m.skill.name}"` : ''}`;
      this.world.enterBattle(theme, 'fighter', mid, !!m.boss);
    }

    this.root.innerHTML = `
      ${this.renderTopBar(`<button class="fc-btn icon-btn" id="btn-bestiary-exit">← Back</button>`)}
      <div style="position:fixed;bottom:20px;left:50%;transform:translateX(-50%);width:min(620px,94vw);z-index:25">
        <div class="fc-win">
          <div style="display:flex;gap:8px;margin-bottom:10px;flex-wrap:wrap">
            <button class="fc-btn ${this.bestiaryTab === 'heroes' ? 'fc-btn-gold' : ''}" style="font-size:13px;padding:6px 12px" data-btab="heroes">4 Heroes</button>
            <button class="fc-btn ${this.bestiaryTab === 'dicemen' ? 'fc-btn-gold' : ''}" style="font-size:13px;padding:6px 12px" data-btab="dicemen">6 Dicemen</button>
            <button class="fc-btn ${this.bestiaryTab === 'monsters' ? 'fc-btn-gold' : ''}" style="font-size:13px;padding:6px 12px" data-btab="monsters">30 Monsters &amp; Bosses</button>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px">
            <button class="fc-btn" id="btn-prev-model">◀ Prev</button>
            <div style="text-align:center;flex:1">
              <div style="font-size:19px;color:var(--fc-gold)">${title} <small style="color:var(--fc-muted)">(${this.bestiaryIdx + 1}/${total})</small></div>
              <div style="font-size:13px;color:var(--fc-muted);margin-top:4px">${desc}</div>
            </div>
            <button class="fc-btn" id="btn-next-model">Next ▶</button>
          </div>
          <div style="display:flex;justify-content:center;gap:8px;margin-top:10px">
            <button class="fc-btn icon-btn" id="btn-b-atk">⚔️ Attack</button>
            <button class="fc-btn icon-btn" id="btn-b-cast">✨ Cast / Roar</button>
          </div>
        </div>
      </div>
    `;

    this.bindTopBar();
    document.getElementById('btn-bestiary-exit')?.addEventListener('click', () => {
      audio.sfxCancel();
      if (returnTo === 'castle') this.enterCastleHub(false);
      else this.enterTitle();
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-btab]').forEach((b) => {
      b.onclick = () => {
        audio.sfxClick();
        this.bestiaryTab = b.dataset.btab as 'heroes' | 'dicemen' | 'monsters';
        this.bestiaryIdx = 0;
        this.renderBestiary(returnTo);
      };
    });
    document.getElementById('btn-prev-model')?.addEventListener('click', () => {
      audio.sfxClick();
      this.bestiaryIdx--;
      this.renderBestiary(returnTo);
    });
    document.getElementById('btn-next-model')?.addEventListener('click', () => {
      audio.sfxClick();
      this.bestiaryIdx++;
      this.renderBestiary(returnTo);
    });
    document.getElementById('btn-b-atk')?.addEventListener('click', () => {
      audio.sfxSlash();
      if (this.bestiaryTab === 'heroes') this.world.playShowcaseAnim('attack');
      else this.world.animateBattleAttack('monster', () => {});
    });
    document.getElementById('btn-b-cast')?.addEventListener('click', () => {
      audio.sfxMagic();
      if (this.bestiaryTab === 'heroes') this.world.playShowcaseAnim('cast');
      else this.world.animateBattleCast('monster', () => {});
    });
  }

  // ============================================================== 8. GRAND ENDING

  private enterGrandEnding() {
    if (!this.hero) return;
    this.screen = 'ending';
    const h = this.hero;
    this.world.showTitleParty();
    audio.playBGM('ending');

    this.root.innerHTML = `
      ${this.renderTopBar()}
      <div class="title-overlay">
        <div class="logo-box">
          <div class="logo-jp">CONGRATULATIONS · LEGEND OF THE DICE</div>
          <div class="logo-cn">PEACE RETURNS TO SILAND!</div>
        </div>
        <div class="fc-win" style="max-width:540px;text-align:center;line-height:1.8">
          <div class="fc-title-tag">👑 Legendary Dice Hero</div>
          <p>Thanks to the bravery of <b style="color:var(--fc-gold)">${h.name}</b> (${CLASSES[h.cls].name} Lv.${h.lv}) and the Dicemen, Dark Lord Zaruba has been sealed away forever!</p>
          <p style="font-size:14px;color:var(--fc-cyan)">
            Total Turns: ${h.turns} | Battles Won: ${h.battlesWon} | Gold Held: ${h.gold}G
          </p>
          <div style="display:flex;justify-content:center;gap:12px;margin-top:14px">
            <button class="fc-btn fc-btn-gold" id="btn-end-castle">🏰 Return to Siland Castle</button>
          </div>
        </div>
      </div>
    `;
    this.bindTopBar();
    document.getElementById('btn-end-castle')?.addEventListener('click', () => {
      audio.sfxConfirm();
      this.enterCastleHub(false);
    });
  }
}
