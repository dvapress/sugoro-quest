/**
 * Unified 3D World Controller for Showcase (Title/Select/Castle), Sugoroku Board, and Battle Arena.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { Model } from '../models/common';
import type { HeroClass, MonsterId, Theme } from '../models/types';
import type { DieHandle, DieValue, ModelAssets } from './assetsContract';
import { mulberry32, parseStageBoard, type ParsedBoard } from './boardParser';
import type { StageDef } from './data';
import { VfxManager } from './vfx';

export type SceneMode = 'showcase' | 'board' | 'battle';

export class World3D {
  readonly renderer: THREE.WebGLRenderer;
  readonly camera: THREE.PerspectiveCamera;
  readonly controls: OrbitControls;
  readonly vfx = new VfxManager();

  private assets: ModelAssets;
  private mode: SceneMode = 'showcase';
  private scene = new THREE.Scene();
  private hemi = new THREE.HemisphereLight(0xffffff, 0x445566, 1.25);
  private sun = new THREE.DirectionalLight(0xffffff, 2.2);
  private clock = new THREE.Clock();
  private elapsed = 0;

  // Groups for each mode
  private showcaseGroup = new THREE.Group();
  private boardGroup = new THREE.Group();
  private battleGroup = new THREE.Group();

  // Showcase state
  private showcaseModels: Model[] = [];
  private showcaseDie: DieHandle | null = null;
  private showcaseTurntable = new THREE.Group();

  // Board state
  parsedBoard: ParsedBoard | null = null;
  private tileGroups: THREE.Group[] = [];
  private boardUpdatables: ((dt: number, t: number) => void)[] = [];
  private boardHero: Model | null = null;
  private boardHeroCls: HeroClass | null = null;
  private boardDie: DieHandle | null = null;
  private camFollowTarget = new THREE.Vector3();
  private camFollowEnabled = true;
  private highlightedTileIds = new Set<number>();
  private onTileClickCb: ((tileId: number) => void) | null = null;

  // Battle state
  private battleArena: THREE.Group | null = null;
  private battleHero: Model | null = null;
  private battleMonster: Model | null = null;
  private battleHeroDie: DieHandle | null = null;
  private battleEnemyDie: DieHandle | null = null;
  private battleDiceman: Model | null = null;
  private shakeTime = 0;
  private shakeMag = 0;
  private battleCamBase = new THREE.Vector3(0, 2.55, 7.3);
  private battleLookBase = new THREE.Vector3(0, 1.05, 0);

  // Active tween coroutines
  private tweens: ((dt: number) => boolean)[] = [];

  constructor(container: HTMLElement, assets: ModelAssets) {
    this.assets = assets;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(38, (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight), 0.1, 220);
    this.camera.position.set(0, 8, 10);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.maxPolarAngle = Math.PI * 0.44;
    this.controls.minPolarAngle = Math.PI * 0.16;
    this.controls.minDistance = 4.5;
    this.controls.maxDistance = 24;
    this.controls.enabled = false;

    this.sun.position.set(10, 18, 12);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera as THREE.OrthographicCamera;
    sc.left = -22; sc.right = 22; sc.top = 22; sc.bottom = -22;
    sc.near = 1; sc.far = 65;
    this.sun.shadow.bias = -0.0006;

    this.scene.add(this.hemi, this.sun, this.showcaseGroup, this.boardGroup, this.battleGroup, this.vfx.root);

    window.addEventListener('resize', () => this.resize());
    this.renderer.domElement.addEventListener('pointerdown', (e) => this.handlePointerDown(e));

    const loop = () => {
      const dt = Math.min(0.05, this.clock.getDelta());
      this.update(dt);
      this.renderer.render(this.scene, this.camera);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  applyAtmosphere(theme: Theme) {
    const st = this.assets.themeStyle[theme] ?? this.assets.themeStyle.plains;
    this.scene.background = new THREE.Color(st.sky);
    this.scene.fog = new THREE.Fog(st.fog, st.fogNear, st.fogFar);
    this.hemi.color.setHex(st.ambient);
    this.hemi.groundColor.setHex(st.ground);
    this.sun.color.setHex(st.sun);
    this.sun.intensity = st.sunIntensity;
  }

  shake(mag = 0.22, dur = 0.32) {
    this.shakeMag = mag;
    this.shakeTime = dur;
  }

  /** Project a 3D world point to 2D viewport pixel coordinates */
  worldToScreen(pos: THREE.Vector3): { x: number; y: number } {
    const v = pos.clone().project(this.camera);
    return {
      x: ((v.x + 1) * 0.5) * window.innerWidth,
      y: ((1 - v.y) * 0.5) * window.innerHeight,
    };
  }

  private setModeGroups(m: SceneMode) {
    this.mode = m;
    this.showcaseGroup.visible = m === 'showcase';
    this.boardGroup.visible = m === 'board';
    this.battleGroup.visible = m === 'battle';
    this.vfx.clear();
    this.controls.enabled = m === 'board';
  }

  // ============================================================== SHOWCASE MODE (Title / Hero Select / Hub)

  showTitleParty() {
    this.setModeGroups('showcase');
    this.showcaseGroup.clear();
    this.showcaseModels = [];
    this.applyAtmosphere('plains');

    const arena = this.assets.createBattleArena('plains');
    this.showcaseGroup.add(arena);

    const classes: HeroClass[] = ['fighter', 'elf', 'dwarf', 'halfelf'];
    const xs = [-2.1, -0.7, 0.7, 2.1];
    const zs = [0.2, 0.75, 0.75, 0.2];
    classes.forEach((cls, i) => {
      const m = this.assets.createHero(cls);
      m.root.position.set(xs[i], 0, zs[i]);
      m.root.rotation.y = (0 - xs[i]) * 0.16;
      m.play(i === 0 ? 'victory' : 'idle');
      this.showcaseGroup.add(m.root);
      this.showcaseModels.push(m);
    });

    this.showcaseDie = this.assets.createDie({ size: 0.44 });
    this.showcaseDie.root.position.set(0, 0.88, 1.55);
    this.showcaseDie.spinIdle();
    this.showcaseGroup.add(this.showcaseDie.root);

    this.camera.position.set(0, 2.35, 6.6);
    this.camera.lookAt(0, 1.05, 0);
  }

  showHeroSpotlight(cls: HeroClass, theme: Theme = 'plains') {
    this.setModeGroups('showcase');
    this.showcaseGroup.clear();
    this.showcaseModels = [];
    this.showcaseDie = null;
    this.applyAtmosphere(theme);

    const arena = this.assets.createBattleArena(theme);
    this.showcaseGroup.add(arena);

    this.showcaseTurntable = new THREE.Group();
    this.showcaseTurntable.position.set(-1.35, 0, 0.9);
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.1, 0.22, 24),
      new THREE.MeshToonMaterial({ color: 0xe6dcc8 })
    );
    pedestal.position.y = 0.11;
    pedestal.receiveShadow = true;
    pedestal.castShadow = true;
    this.showcaseTurntable.add(pedestal);

    const hero = this.assets.createHero(cls);
    hero.root.position.y = 0.22;
    hero.root.scale.setScalar(1.35);
    hero.play('idle');
    this.showcaseTurntable.add(hero.root);
    this.showcaseModels.push(hero);

    this.showcaseGroup.add(this.showcaseTurntable);
    this.camera.position.set(0, 2.15, 5.6);
    this.camera.lookAt(0.1, 1.05, 0);
  }

  playShowcaseAnim(anim: 'attack' | 'cast' | 'victory') {
    for (const m of this.showcaseModels) m.play(anim);
  }

  // ============================================================== BOARD MODE

  buildStageBoard(stage: StageDef, heroCls: HeroClass, currentTileId: number, hasKey: boolean, openedChests: Record<string, boolean>) {
    this.setModeGroups('board');
    this.boardGroup.clear();
    this.tileGroups = [];
    this.boardUpdatables = [];
    this.highlightedTileIds.clear();
    this.applyAtmosphere(stage.theme);

    const parsed = parseStageBoard(stage);
    this.parsedBoard = parsed;
    const rand = mulberry32(stage.id * 5501 + 19);

    // Terrain diorama
    const terrain = this.assets.createTerrain(
      stage.theme, parsed.minX, parsed.maxX, parsed.minZ, parsed.maxZ, rand, parsed.pathCells
    );
    this.boardGroup.add(terrain);
    if (terrain.userData?.update) this.boardUpdatables.push(terrain.userData.update);

    // Tiles
    for (const node of parsed.tiles) {
      const tg = this.assets.createTile(node.type, stage.theme);
      tg.position.set(node.x, 0, node.z);
      tg.userData.tileId = node.id;
      if (node.type === 'gate' && tg.userData.setGateOpen) tg.userData.setGateOpen(hasKey);
      if (node.type === 'key' && tg.userData.setCleared) tg.userData.setCleared(hasKey);
      if (node.type === 'treasure' && tg.userData.setCleared) {
        tg.userData.setCleared(!!openedChests[`${stage.id}:${node.id}`]);
      }
      if (tg.userData.update) this.boardUpdatables.push(tg.userData.update);
      this.boardGroup.add(tg);
      this.tileGroups[node.id] = tg;
    }

    // Connectors (each undirected edge once)
    for (const node of parsed.tiles) {
      for (const nid of node.neighbors) {
        if (nid > node.id) {
          const nb = parsed.tiles[nid];
          const conn = this.assets.createPathConnector(
            new THREE.Vector3(node.x, 0, node.z),
            new THREE.Vector3(nb.x, 0, nb.z),
            stage.theme
          );
          this.boardGroup.add(conn);
        }
      }
    }

    // Landmarks
    for (const lm of parsed.landmarks) {
      const obj = this.assets.createLandmark(lm.kind, stage.theme);
      obj.position.set(lm.x, 0, lm.z);
      if (obj.userData?.update) this.boardUpdatables.push(obj.userData.update);
      this.boardGroup.add(obj);
    }

    // Decorations
    for (const dc of parsed.decorations) {
      const obj = this.assets.createDecoration(dc.kind, stage.theme, rand);
      obj.position.set(dc.x, 0, dc.z);
      obj.rotation.y = dc.rotY;
      obj.scale.setScalar(dc.scale);
      if (obj.userData?.update) this.boardUpdatables.push(obj.userData.update);
      this.boardGroup.add(obj);
    }

    // Hero piece
    this.boardHero = this.assets.createHero(heroCls);
    this.boardHeroCls = heroCls;
    const t0 = parsed.tiles[currentTileId] ?? parsed.tiles[parsed.startId];
    this.boardHero.root.position.set(t0.x, this.assets.tileTop, t0.z);
    this.boardHero.play('idle');
    this.boardGroup.add(this.boardHero.root);

    // Board 3D Die
    this.boardDie = this.assets.createDie({ size: 0.62 });
    this.boardDie.root.visible = false;
    this.boardGroup.add(this.boardDie.root);

    // Position camera nicely over hero
    this.camFollowTarget.set(t0.x, this.assets.tileTop, t0.z);
    this.camFollowEnabled = true;
    this.controls.target.copy(this.camFollowTarget);
    this.camera.position.set(t0.x, 8.6, t0.z + 8.8);
    this.controls.update();
  }

  refreshBoardStates(stageId: number, hasKey: boolean, openedChests: Record<string, boolean>) {
    if (!this.parsedBoard) return;
    for (const node of this.parsedBoard.tiles) {
      const tg = this.tileGroups[node.id];
      if (!tg) continue;
      if (node.type === 'gate' && tg.userData.setGateOpen) tg.userData.setGateOpen(hasKey);
      if (node.type === 'key' && tg.userData.setCleared) tg.userData.setCleared(hasKey);
      if (node.type === 'treasure' && tg.userData.setCleared) {
        tg.userData.setCleared(!!openedChests[`${stageId}:${node.id}`]);
      }
    }
  }

  getBoardHeroWorldPos(): THREE.Vector3 {
    return this.boardHero ? this.boardHero.root.position.clone() : new THREE.Vector3();
  }

  snapCameraToHero() {
    if (!this.boardHero) return;
    const p = this.boardHero.root.position;
    this.camFollowTarget.copy(p);
    this.camFollowEnabled = true;
  }

  showIdleBoardDie(show: boolean) {
    if (!this.boardDie || !this.boardHero) return;
    this.boardDie.root.visible = show;
    if (show) {
      const p = this.boardHero.root.position;
      this.boardDie.root.position.set(p.x, p.y + 1.05, p.z);
      this.boardDie.spinIdle();
    }
  }

  rollBoardDie(value: DieValue): Promise<void> {
    return new Promise((resolve) => {
      if (!this.boardDie || !this.boardHero) { resolve(); return; }
      const p = this.boardHero.root.position;
      this.boardDie.root.visible = true;
      this.boardDie.root.position.set(p.x + 0.55, p.y, p.z + 0.65);
      this.camFollowTarget.copy(p);
      this.camFollowEnabled = true;
      this.boardDie.roll(value, () => {
        setTimeout(() => {
          if (this.boardDie) this.boardDie.root.visible = false;
          resolve();
        }, 380);
      });
    });
  }

  hopHeroToTile(tileId: number, duration = 0.24): Promise<void> {
    return new Promise((resolve) => {
      if (!this.boardHero || !this.parsedBoard) { resolve(); return; }
      const targetNode = this.parsedBoard.tiles[tileId];
      if (!targetNode) { resolve(); return; }
      const hero = this.boardHero;
      const start = hero.root.position.clone();
      const end = new THREE.Vector3(targetNode.x, this.assets.tileTop, targetNode.z);
      const dx = end.x - start.x;
      const dz = end.z - start.z;
      if (Math.abs(dx) + Math.abs(dz) > 0.01) {
        hero.root.rotation.y = Math.atan2(dx, dz);
      }
      hero.play('walk');
      let t = 0;
      this.tweens.push((dt) => {
        t += dt;
        const p = Math.min(1, t / duration);
        hero.root.position.lerpVectors(start, end, p);
        hero.root.position.y = this.assets.tileTop + Math.sin(p * Math.PI) * 0.42;
        this.camFollowTarget.copy(hero.root.position);
        if (p >= 1) {
          hero.root.position.copy(end);
          hero.play('idle');
          resolve();
          return true;
        }
        return false;
      });
    });
  }

  warpHeroToTile(tileId: number): Promise<void> {
    return new Promise((resolve) => {
      if (!this.boardHero || !this.parsedBoard) { resolve(); return; }
      const targetNode = this.parsedBoard.tiles[tileId];
      if (!targetNode) { resolve(); return; }
      const hero = this.boardHero;
      this.vfx.sparkles(hero.root.position, 0x6ef3ff);
      const dest = new THREE.Vector3(targetNode.x, this.assets.tileTop, targetNode.z);
      let t = 0;
      this.tweens.push((dt) => {
        t += dt;
        if (t < 0.35) {
          const k = t / 0.35;
          hero.root.rotation.y += dt * 18;
          hero.root.scale.set(1 - k * 0.7, 1 + k * 0.8, 1 - k * 0.7);
          return false;
        }
        if (t < 0.7) {
          hero.root.position.copy(dest);
          this.camFollowTarget.copy(dest);
          const k = (t - 0.35) / 0.35;
          hero.root.rotation.y += dt * 14;
          hero.root.scale.set(0.3 + k * 0.7, 1.8 - k * 0.8, 0.3 + k * 0.7);
          return false;
        }
        hero.root.position.copy(dest);
        hero.root.scale.set(1, 1, 1);
        hero.root.rotation.y = 0;
        this.vfx.sparkles(dest, 0x6ef3ff);
        resolve();
        return true;
      });
    });
  }

  playBoardHeroAnim(anim: 'hurt' | 'victory' | 'cast') {
    this.boardHero?.play(anim);
  }

  highlightChoices(tileIds: number[], onPick: (tileId: number) => void) {
    this.clearHighlights();
    this.onTileClickCb = onPick;
    for (const id of tileIds) {
      this.highlightedTileIds.add(id);
      this.tileGroups[id]?.userData?.setHighlight?.(true, 0xffe44d);
    }
  }

  clearHighlights() {
    for (const id of this.highlightedTileIds) {
      this.tileGroups[id]?.userData?.setHighlight?.(false);
    }
    this.highlightedTileIds.clear();
    this.onTileClickCb = null;
  }

  private handlePointerDown(e: PointerEvent) {
    if (this.mode !== 'board' || !this.highlightedTileIds.size || !this.onTileClickCb) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    const candidates = [...this.highlightedTileIds].map((id) => this.tileGroups[id]).filter(Boolean);
    const hits = ray.intersectObjects(candidates, true);
    if (hits.length > 0) {
      let cur: THREE.Object3D | null = hits[0].object;
      while (cur) {
        if (typeof cur.userData?.tileId === 'number' && this.highlightedTileIds.has(cur.userData.tileId)) {
          const picked = cur.userData.tileId as number;
          const cb = this.onTileClickCb;
          this.clearHighlights();
          cb(picked);
          return;
        }
        cur = cur.parent;
      }
    }
  }

  // ============================================================== BATTLE MODE

  enterBattle(theme: Theme, heroCls: HeroClass, monsterId: MonsterId, isBoss: boolean) {
    this.setModeGroups('battle');
    this.battleGroup.clear();
    this.applyAtmosphere(theme);

    this.battleArena = this.assets.createBattleArena(theme);
    this.battleGroup.add(this.battleArena);

    this.battleHero = this.assets.createHero(heroCls);
    this.battleHero.root.position.set(-2.05, 0, 0.25);
    this.battleHero.root.rotation.y = Math.PI * 0.46;
    this.battleHero.root.scale.setScalar(1.18);
    this.battleHero.play('idle');
    this.battleGroup.add(this.battleHero.root);

    this.battleMonster = this.assets.createMonster(monsterId);
    this.battleMonster.root.position.set(isBoss ? 2.15 : 1.95, 0, 0.15);
    this.battleMonster.root.rotation.y = -Math.PI * 0.46;
    this.battleMonster.play('idle');
    this.battleGroup.add(this.battleMonster.root);

    this.battleHeroDie = this.assets.createDie({ size: 0.56 });
    this.battleHeroDie.root.visible = false;
    this.battleGroup.add(this.battleHeroDie.root);

    this.battleEnemyDie = this.assets.createDie({ size: 0.56, color: 0x2c2238, pipColor: 0xff5a6a });
    this.battleEnemyDie.root.visible = false;
    this.battleGroup.add(this.battleEnemyDie.root);

    this.battleDiceman = null;

    this.battleCamBase.set(0, isBoss ? 2.8 : 2.4, isBoss ? 7.9 : 7.0);
    this.battleLookBase.set(0.1, isBoss ? 1.35 : 1.0, 0);
    // Dramatic intro sweep
    this.camera.position.set(2.4, 3.6, 9.6);
    this.camera.lookAt(this.battleLookBase);
    let t = 0;
    const from = this.camera.position.clone();
    this.tweens.push((dt) => {
      t += dt;
      const p = Math.min(1, t / 0.55);
      const e = 1 - Math.pow(1 - p, 3);
      this.camera.position.lerpVectors(from, this.battleCamBase, e);
      this.camera.lookAt(this.battleLookBase);
      return p >= 1;
    });
  }

  returnToBoard() {
    this.setModeGroups('board');
    if (this.boardHero) {
      const p = this.boardHero.root.position;
      this.controls.target.copy(p);
      this.camera.position.set(p.x, 8.6, p.z + 8.8);
      this.controls.update();
    }
  }

  getBattlePositions(): { hero: THREE.Vector3; monster: THREE.Vector3; heroHead: THREE.Vector3; monsterHead: THREE.Vector3 } {
    const hp = this.battleHero ? this.battleHero.root.position.clone() : new THREE.Vector3(-2, 0, 0);
    const mp = this.battleMonster ? this.battleMonster.root.position.clone() : new THREE.Vector3(2, 0, 0);
    const hh = hp.clone().add(new THREE.Vector3(0, (this.battleHero?.height ?? 1.1) + 0.35, 0));
    const mh = mp.clone().add(new THREE.Vector3(0, (this.battleMonster?.height ?? 1.4) + 0.35, 0));
    return { hero: hp, monster: mp, heroHead: hh, monsterHead: mh };
  }

  rollBattleDie(who: 'hero' | 'enemy', value: DieValue): Promise<void> {
    return new Promise((resolve) => {
      const die = who === 'hero' ? this.battleHeroDie : this.battleEnemyDie;
      if (!die) { resolve(); return; }
      die.root.visible = true;
      die.root.position.set(who === 'hero' ? -0.68 : 0.68, 0, 1.35);
      die.roll(value, () => {
        setTimeout(() => {
          die.root.visible = false;
          resolve();
        }, 320);
      });
    });
  }

  animateBattleAttack(who: 'hero' | 'monster', onImpact: () => void): Promise<void> {
    return new Promise((resolve) => {
      const actor = who === 'hero' ? this.battleHero : this.battleMonster;
      const target = who === 'hero' ? this.battleMonster : this.battleHero;
      if (!actor || !target) { onImpact(); resolve(); return; }

      const home = actor.root.position.clone();
      const strikePos = home.clone().lerp(target.root.position, 0.58);
      let hitTriggered = false;
      let t = 0;

      this.tweens.push((dt) => {
        t += dt;
        if (t < 0.18) {
          actor.root.position.lerpVectors(home, strikePos, t / 0.18);
          return false;
        }
        if (!hitTriggered) {
          hitTriggered = true;
          actor.play('attack');
          onImpact();
        }
        if (t < 0.52) return false;
        if (t < 0.72) {
          actor.root.position.lerpVectors(strikePos, home, (t - 0.52) / 0.2);
          return false;
        }
        actor.root.position.copy(home);
        resolve();
        return true;
      });
    });
  }

  animateBattleCast(who: 'hero' | 'monster', onCastPeak: () => void): Promise<void> {
    return new Promise((resolve) => {
      const actor = who === 'hero' ? this.battleHero : this.battleMonster;
      if (!actor) { onCastPeak(); resolve(); return; }
      actor.play('cast');
      setTimeout(() => onCastPeak(), 320);
      setTimeout(() => resolve(), 820);
    });
  }

  playBattleHurt(who: 'hero' | 'monster') {
    const m = who === 'hero' ? this.battleHero : this.battleMonster;
    m?.play('hurt');
  }

  playBattleDie(who: 'hero' | 'monster'): Promise<void> {
    return new Promise((resolve) => {
      const m = who === 'hero' ? this.battleHero : this.battleMonster;
      if (!m) { resolve(); return; }
      m.play('die', () => resolve());
      setTimeout(resolve, 950);
    });
  }

  playBattleVictory() {
    this.battleHero?.play('victory');
  }

  summonBattleDiceman(rank: DieValue, onAct: () => void): Promise<void> {
    return new Promise((resolve) => {
      if (this.battleDiceman) {
        this.battleGroup.remove(this.battleDiceman.root);
      }
      const dm = this.assets.createDiceman(rank);
      dm.root.position.set(-0.35, 2.4, 0.95);
      dm.root.rotation.y = rank === 1 || rank === 3 ? -Math.PI * 0.35 : Math.PI * 0.45;
      dm.root.scale.setScalar(1.25);
      this.battleDiceman = dm;
      this.battleGroup.add(dm.root);

      let acted = false;
      let t = 0;
      this.tweens.push((dt) => {
        t += dt;
        if (t < 0.28) {
          const p = t / 0.28;
          dm.root.position.y = 2.4 * (1 - p * p);
          return false;
        }
        if (!acted) {
          acted = true;
          dm.root.position.y = 0;
          this.vfx.sparkles(dm.root.position, 0xffe45e);
          dm.play(rank === 3 || rank === 5 ? 'cast' : 'attack');
          setTimeout(() => onAct(), 260);
        }
        if (t < 1.25) return false;
        this.battleGroup.remove(dm.root);
        if (this.battleDiceman === dm) this.battleDiceman = null;
        resolve();
        return true;
      });
    });
  }

  // ============================================================== FRAME LOOP

  private update(dt: number) {
    this.elapsed += dt;

    // Run active tweens
    for (let i = this.tweens.length - 1; i >= 0; i--) {
      if (this.tweens[i](dt)) this.tweens.splice(i, 1);
    }

    this.vfx.update(dt);

    if (this.mode === 'showcase') {
      for (const m of this.showcaseModels) m.update(dt);
      this.showcaseDie?.update(dt);
      if (this.showcaseTurntable.parent) {
        this.showcaseTurntable.rotation.y += dt * 0.75;
      }
    } else if (this.mode === 'board') {
      this.boardHero?.update(dt);
      this.boardDie?.update(dt);
      for (const fn of this.boardUpdatables) fn(dt, this.elapsed);

      if (this.camFollowEnabled) {
        const prevTarget = this.controls.target.clone();
        this.controls.target.lerp(this.camFollowTarget, Math.min(1, dt * 6));
        const delta = this.controls.target.clone().sub(prevTarget);
        this.camera.position.add(delta);
      }
      this.controls.update();
    } else if (this.mode === 'battle') {
      this.battleHero?.update(dt);
      this.battleMonster?.update(dt);
      this.battleHeroDie?.update(dt);
      this.battleEnemyDie?.update(dt);
      this.battleDiceman?.update(dt);
      this.battleArena?.userData?.update?.(dt, this.elapsed);

      if (this.shakeTime > 0) {
        this.shakeTime -= dt;
        const s = this.shakeMag * Math.max(0, this.shakeTime / 0.32);
        this.camera.position.set(
          this.battleCamBase.x + (Math.random() - 0.5) * s,
          this.battleCamBase.y + (Math.random() - 0.5) * s,
          this.battleCamBase.z
        );
      }
    }
  }
}
