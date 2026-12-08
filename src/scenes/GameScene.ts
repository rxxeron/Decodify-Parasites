import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { TUNING } from '@/config/physics';
import { resolveTheme } from '@/config/theme';
import { createBackground, createWeather } from '@/core/background';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { createPlayer } from '@/content/player';
import type { Checkpoint } from '@/entities/Checkpoint';
import type { Coin } from '@/entities/Coin';
import { FrostWisp } from '@/entities/enemies/FrostWisp';
import type { IceBlock } from '@/entities/IceBlock';
import { SignalShard } from '@/entities/SignalShard';
import { GENERATED_LEVEL_ID, generatedState } from '@/ai/generator';
import { sfx } from '@/systems/Sfx';
import { runStats } from '@/systems/RunStats';
import { Npc } from '@/entities/Npc';
import {
  OPERATOR_NAME,
  fallbackOperatorLines,
  fallbackShardLine,
  getOperatorLines,
  getShardLine,
  getStuckHint,
  radioState,
  type LinesSource,
  type OperatorContext,
} from '@/ai/radio';

/** Hints that resolved while the scene was restarting, shown on next create. */
const pendingHints = new Map<string, { text: string; source: LinesSource }>();
import type { Enemy } from '@/entities/Enemy';
import type { MovingPlatform } from '@/entities/MovingPlatform';
import type { Player } from '@/entities/Player';
import type { Spring } from '@/entities/Spring';
import { getLevel, nextLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { input } from '@/systems/InputManager';
import { LevelManager } from '@/systems/LevelManager';
import { save } from '@/systems/SaveManager';
import { TuningPanel } from '@/ui/TuningPanel';
import type { LevelDef, RunResult } from '@/types';

/** When Operator Vee's radio lines go out after a level starts, in ms. */
const RADIO_FIRST_MS = 5200;
const RADIO_GAP_MS = 6500;

/** Thaw Lantern tuning. */
export const LANTERN = {
  /** Pulse radius in px (about three tiles). */
  radius: 100,
  cooldownMs: 1100,
};

export interface WorldGroups {
  coins: Phaser.Physics.Arcade.Group;
  enemies: Phaser.Physics.Arcade.Group;
  npcs: Phaser.Physics.Arcade.StaticGroup;
  springs: Phaser.Physics.Arcade.StaticGroup;
  hazards: Phaser.Physics.Arcade.StaticGroup;
  platforms: Phaser.Physics.Arcade.Group;
  ice: Phaser.Physics.Arcade.StaticGroup;
  checkpoints: Phaser.Physics.Arcade.StaticGroup;
}

interface GameSceneData {
  levelId?: string;
  preserveCheckpoint?: boolean;
}

/**
 * The level scene: builds the world, owns the player, and resolves every
 * interaction (collect, stomp, hurt, bounce, finish).
 *
 * Deliberately flat — you can read it top to bottom. Systems live in
 * `src/systems` so this file stays about *rules*, not plumbing.
 */
/** How long the death ghost rises before the level restarts. */
const GHOST_RISE_MS = 1100;

export class GameScene extends Phaser.Scene {
  groups!: WorldGroups;
  level!: LevelManager;
  player!: Player;
  levelDef!: LevelDef;

  private finished = false;
  private dying = false;
  private tuning?: TuningPanel;
  /** Last-seen platform positions, so we can compute their per-frame motion. */
  private platformPrev = new Map<MovingPlatform, { x: number; y: number }>();
  /** Thaw Lantern: next time a pulse is allowed. */
  private lanternReadyAt = 0;
  shardTotal = 0;
  /** Bumped on every (re)start so stale radio replies are ignored. */
  private radioGen = 0;
  /** Set on completion: was this the first time the level was cleared? */
  private firstClear = false;
  /** Elapsed active gameplay time on this level attempt, in ms (speedrun timer). */
  private elapsedMs = 0;

  constructor() {
    super(SCENES.GAME);
  }

  create(data: GameSceneData): void {
    const levelId = data.levelId ?? gameState.currentLevelId;
    const def = getLevel(levelId);
    if (!def) {
      this.scene.start(SCENES.LEVEL_SELECT);
      return;
    }

    this.levelDef = def;
    this.finished = false;
    this.dying = false;
    this.elapsedMs = 0;
    this.platformPrev.clear();
    this.lanternReadyAt = 0;
    this.shardTotal = (def.objects ?? []).filter((o) => o.type === 'shard').length;
    gameState.startLevel(def.id, Boolean(data.preserveCheckpoint));
    input.clearTransient();
    sfx.startMusic('winter');

    this.physics.world.gravity.y = TUNING.gravity;

    const theme = resolveTheme(def.theme);
    createBackground(this, theme, (def.map[0]?.length ?? 0) * GAME.TILE_SIZE);
    createWeather(this, theme);

    this.groups = {
      coins: this.physics.add.group({ allowGravity: false }),
      enemies: this.physics.add.group(),
      npcs: this.physics.add.staticGroup(),
      springs: this.physics.add.staticGroup(),
      hazards: this.physics.add.staticGroup(),
      platforms: this.physics.add.group({ allowGravity: false }),
      ice: this.physics.add.staticGroup(),
      checkpoints: this.physics.add.staticGroup(),
    };

    this.level = new LevelManager(this, def);
    this.level.build();

    // Restore active checkpoint state (respawn point + already-found shards).
    const activeCp =
      gameState.checkpoint && gameState.checkpoint.levelId === def.id ? gameState.checkpoint : null;
    if (activeCp) {
      for (const child of this.groups.checkpoints.getChildren()) {
        const cp = child as Checkpoint;
        if (cp.tileX === activeCp.tileX && cp.tileY === activeCp.tileY) cp.activate(true);
      }
      for (const child of [...this.groups.coins.getChildren()]) {
        if (!(child instanceof SignalShard)) continue;
        const key = `${Math.round(child.x)},${Math.round(child.y)}`;
        if (gameState.collectedShardKeys.has(key)) child.destroy();
      }
    }

    const spawn = activeCp
      ? this.level.tileToWorld(activeCp.tileX, activeCp.tileY - 1)
      : this.level.tileToWorld(def.playerStart.x, def.playerStart.y);
    this.player = createPlayer(this, spawn.x, spawn.y);

    this.setupCamera();
    this.setupCollisions();

    // HUD is a parallel scene so it never scrolls or fades with the camera.
    this.scene.launch(SCENES.HUD, { levelId: def.id });
    this.scene.bringToTop(SCENES.HUD);

    bus.emit('level:started', {
      levelId: def.id,
      name: def.name,
      hint: def.hint,
      lives: gameState.lives,
      coins: gameState.coins,
      score: gameState.score,
    });
    if (gameState.levelShards > 0) {
      bus.emit('shards:changed', { shards: gameState.levelShards, total: this.shardTotal });
    }

    this.bindKeys();
    this.startRadio();

    this.events.once('shutdown', () => {
      this.scene.stop(SCENES.HUD);
      this.tuning?.destroy();
      this.tuning = undefined;
    });
  }

  override update(time: number, delta: number): void {
    if (!this.level || !this.player) return;

    // Live-tunable gravity.
    this.physics.world.gravity.y = TUNING.gravity;

    if (this.finished || this.dying) return;

    this.elapsedMs += Math.min(delta, 100);
    this.player.update(time, delta);
    this.carryRiders();
    // Keep the courier inside the horizontal level bounds so open edges never drop into the void.
    const minX = 10;
    const maxX = Math.max(minX, this.level.widthPx - 10);
    if (this.player.x < minX) {
      this.player.x = minX;
      if (this.player.body.velocity.x < 0) this.player.body.setVelocityX(0);
    } else if (this.player.x > maxX) {
      this.player.x = maxX;
      if (this.player.body.velocity.x > 0) this.player.body.setVelocityX(0);
    }
    if (input.consumeLantern()) this.pulseLantern(time);

    if (this.player.y > this.level.heightPx + 120) this.killPlayer();
  }

  /* ------------------------------------------------------------- setup */

  private setupCamera(): void {
    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.level.widthPx, Math.max(this.level.heightPx, GAME.HEIGHT));
    cam.startFollow(this.player, true, 0.14, 0.14);
    cam.setDeadzone(150, 90);
    cam.fadeIn(220, 0, 0, 0);
  }

  private setupCollisions(): void {
    this.physics.add.collider(this.player, this.level.solids);
    this.physics.add.collider(this.player, this.level.oneways);
    this.physics.add.collider(this.player, this.groups.platforms);
    this.physics.add.collider(this.player, this.groups.ice);
    this.physics.add.collider(this.groups.enemies, this.groups.ice, undefined, (enemy) => {
      return !(enemy instanceof FrostWisp);
    });

    const notWisp = (enemy: unknown) => !(enemy instanceof FrostWisp);
    this.physics.add.collider(this.groups.enemies, this.level.solids, undefined, notWisp);
    this.physics.add.collider(this.groups.enemies, this.level.oneways, undefined, notWisp);
    this.physics.add.collider(this.groups.enemies, this.groups.platforms, undefined, notWisp);
    this.physics.add.collider(this.groups.enemies, this.groups.enemies, undefined, (a, b) => notWisp(a) && notWisp(b));

    this.physics.add.overlap(this.player, this.groups.coins, (_p, object) => {
      this.handleCoin(object as Coin);
    });

    this.physics.add.overlap(this.player, this.groups.enemies, (_p, object) => {
      this.handleEnemy(object as Enemy);
    });

    this.physics.add.overlap(this.player, this.groups.hazards, () => {
      this.killPlayer();
    });

    this.physics.add.overlap(this.player, this.groups.springs, (_p, object) => {
      this.handleSpring(object as Spring);
    });

    this.physics.add.overlap(this.player, this.groups.npcs, (_p, object) => {
      (object as Npc).talk(this.time.now);
    });

    this.physics.add.overlap(this.player, this.groups.checkpoints, (_p, object) => {
      this.handleCheckpoint(object as Checkpoint);
    });

    if (this.level.goal) {
      this.physics.add.overlap(this.player, this.level.goal, () => {
        this.completeLevel();
      });
    }
  }

  private bindKeys(): void {
    this.input.keyboard?.on('keydown-ESC', (e: KeyboardEvent) => {
      if (!e.repeat) this.pauseGame();
    });
    this.input.keyboard?.on('keydown-P', (e: KeyboardEvent) => {
      if (!e.repeat) this.pauseGame();
    });
    this.input.keyboard?.on('keydown-R', (e: KeyboardEvent) => {
      if (e.repeat || this.finished || this.dying) return;
      gameState.clearCheckpoint();
      this.scene.restart({ levelId: this.levelDef.id });
    });
    this.input.keyboard?.on('keydown-M', (e: KeyboardEvent) => {
      if (e.repeat) return;
      sfx.muted = !sfx.muted;
      bus.emit('toast', { text: sfx.muted ? 'Sound off (M)' : 'Sound on (M)' });
    });
    this.input.keyboard?.on('keydown-BACKTICK', (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (!this.tuning) this.tuning = new TuningPanel(this);
      this.tuning.toggle();
    });
  }

  /* ------------------------------------------------------- interaction */

  private handleCoin(coin: Coin): void {
    if (!coin.collect()) return;
    if (coin instanceof SignalShard) {
      const key = `${Math.round(coin.x)},${Math.round(coin.y)}`;
      gameState.addShard(this.shardTotal, key);
      sfx.shard();
      this.burst(coin.x, coin.y, 0x7cffc4, 14);
      this.cameras.main.flash(90, 160, 255, 220);
      bus.emit('toast', {
        text: `Signal Shard ${gameState.levelShards}/${this.shardTotal}: part of the broadcast thaws...`,
      });
      this.shardRadio(gameState.levelShards);
      return;
    }
    gameState.addCoin();
    sfx.coin();
    this.burst(coin.x, coin.y, 0xffd166, 6);
  }

  private handleCheckpoint(cp: Checkpoint): void {
    if (!cp.activate()) return;
    gameState.setCheckpoint(this.levelDef.id, cp.tileX, cp.tileY);
    sfx.checkpoint();
    this.burst(cp.x, cp.y - 32, 0xffe680, 12);
    bus.emit('toast', { text: 'Signal Relay thawed — checkpoint saved!' });
  }

  private handleEnemy(enemy: Enemy): void {
    if (!enemy.alive) return;

    const player = this.player;

    // Frost Wisps cannot be stomped: they chill instead of hurting.
    if (enemy instanceof FrostWisp) {
      if (player.isChilled(this.time.now)) return;
      player.chill(this.time.now, 1600);
      enemy.recoil(this.time.now);
      sfx.chill();
      this.burst(player.x, player.y, 0x9fd8ff, 10);
      bus.emit('player:chilled', { ms: 1600 });
      return;
    }

    const stomping = player.body.velocity.y > 40 && player.body.bottom <= enemy.body.top + 18;

    if (stomping) {
      enemy.kill();
      player.bounce();
      gameState.addScore(enemy.points);
      sfx.stomp();
      this.burst(enemy.x, enemy.y, 0x9a6cff, 8);
      this.cameras.main.shake(70, 0.0035);
      this.hitstop(45);
      return;
    }

    this.damagePlayer(enemy.x);
  }

  /** Hurt the player from a source at `fromX`. Shared by enemies and icicles. */
  damagePlayer(fromX: number): void {
    if (this.finished || this.dying) return;
    if (!this.player.hurt(fromX, this.time.now)) return;
    sfx.hurt();
    this.burst(this.player.x, this.player.y, 0xff6b6b, 5);
    this.cameras.main.shake(90, 0.005);
    this.recordDeath();
    if (!gameState.loseLife()) this.gameOver();
  }

  /** Public particle helper for entities. */
  burstAt(x: number, y: number, tint: number, quantity: number): void {
    this.burst(x, y, tint, quantity);
  }

  /** Is there a solid (unmelted) ice block at this world position? */
  isIceAt(px: number, py: number): boolean {
    return this.groups.ice.getChildren().some((child) => {
      const ice = child as IceBlock;
      return !ice.melted && Math.abs(ice.x - px) < 16 && Math.abs(ice.y - py) < 16;
    });
  }

  /* ---------------------------------------------- Radio Operator (AI) */

  /**
   * Give the operator context-aware fallback lines immediately, then ask the
   * model in the background. Nothing here ever blocks or throws.
   */
  private startRadio(): void {
    runStats.begin(this.levelDef.id);

    const pending = pendingHints.get(this.levelDef.id);
    if (pending) {
      pendingHints.delete(this.levelDef.id);
      this.time.delayedCall(1300, () => this.announceHint(pending.text, pending.source));
    }

    const npcs = this.groups.npcs.getChildren() as Npc[];
    // The on-screen operator is optional: the radio works in every level.
    const operator = npcs.find((n) => n.npcName === OPERATOR_NAME);

    const ctx: OperatorContext = {
      levelId: this.levelDef.id,
      levelName: this.levelDef.name,
      theme: this.levelDef.theme ?? 'meadow',
      deaths: runStats.deaths(this.levelDef.id),
      seconds: runStats.seconds(this.levelDef.id),
      shardTotal: this.shardTotal,
      hint: this.levelDef.hint,
    };
    // Authored tutorial lines from the level JSON. On a fresh attempt they
    // come first; on a retry the operator reacts first, then repeats them.
    const spec = (this.levelDef.objects ?? []).find((o) => o.name === OPERATOR_NAME);
    const authored = Array.isArray(spec?.lines) ? spec.lines.map(String) : [];
    const compose = (reactive: string[]) =>
      ctx.deaths === 0 ? [...authored, ...reactive] : [...reactive, ...authored];

    operator?.setLines(compose(fallbackOperatorLines(ctx)));
    radioState.source = 'connecting';
    bus.emit('radio:status', { source: 'connecting' });

    const gen = ++this.radioGen;
    // Whatever is ready when a broadcast slot comes up is what goes out: the
    // model's lines if they have arrived, otherwise the cached fallback. The
    // radio is therefore never silent while waiting on a slow gateway.
    let live: string[] | null = null;
    const cached = fallbackOperatorLines(ctx);
    for (let i = 0; i < 2; i++) {
      this.time.delayedCall(RADIO_FIRST_MS + i * RADIO_GAP_MS, () => {
        if (this.finished || this.dying) return;
        // Label each line by where *that line* came from.
        const liveLine = live?.[i];
        const line = liveLine ?? cached[i];
        if (line) this.announceHint(line, liveLine ? 'ai' : 'offline');
      });
    }

    void getOperatorLines(ctx).then(({ lines, source }) => {
      // The level was left or restarted while the model was thinking: this
      // reply belongs to an old run, so it must not touch the HUD status either.
      // A paused scene is still the current run; only a stopped one is stale.
      const current = this.scene.isActive() || this.scene.isPaused();
      if (gen !== this.radioGen || !current) return;
      radioState.source = source;
      bus.emit('radio:status', { source });
      if (source !== 'ai') return;
      live = lines;
      if (operator?.active) operator.setLines(compose(lines));
    });
  }

  /** Count a death and, if the player is stuck in one spot, fetch a hint. */
  private recordDeath(): void {
    const id = this.levelDef.id;
    const tall = this.level.heightTiles > 20;
    const key = Math.floor((tall ? this.player.y : this.player.x) / GAME.TILE_SIZE);
    const stuckAt = runStats.recordDeath(id, key);
    if (stuckAt === null) return;

    const attempt = runStats.attemptId(id);
    void getStuckHint(id, this.levelDef.name, stuckAt, runStats.deaths(id)).then((hint) => {
      // The level was completed (or abandoned) while the hint was in flight.
      if (runStats.attemptId(id) !== attempt) return;
      if (this.scene.isActive() && !this.dying && this.levelDef.id === id) {
        this.announceHint(hint.text, hint.source);
      } else {
        pendingHints.set(id, hint);
      }
    });
  }

  /** Vee reacts to a shard: cached line first, live line as a follow-up if it lands in time. */
  private shardRadio(found: number): void {
    const total = this.shardTotal;
    const gen = this.radioGen;
    const attempt = runStats.attemptId(this.levelDef.id);
    const stillHere = () =>
      gen === this.radioGen &&
      runStats.attemptId(this.levelDef.id) === attempt &&
      !this.finished &&
      !this.dying;
    this.time.delayedCall(900, () => {
      if (stillHere()) this.announceHint(fallbackShardLine(found, total), 'offline');
    });
    void getShardLine(this.levelDef.name, found, total).then((line) => {
      if (!line || !stillHere() || !this.scene.isActive()) return;
      this.time.delayedCall(1800, () => {
        if (stillHere()) this.announceHint(line, 'ai');
      });
    });
  }

  private announceHint(text: string, source: LinesSource): void {
    bus.emit('toast', {
      text: `📻 ${OPERATOR_NAME}${source === 'ai' ? '' : ' (cached)'}: ${text}`,
    });
  }

  /* ------------------------------------------------------ Thaw Lantern */

  /**
   * The signature mechanic: a pulse of heat around the hero. Melts every ice
   * block in range (they refreeze later) and dispels Frost Wisps.
   */
  private pulseLantern(time: number): void {
    if (time < this.lanternReadyAt) return;
    this.lanternReadyAt = time + LANTERN.cooldownMs;
    bus.emit('lantern:used', { cooldownMs: LANTERN.cooldownMs });
    sfx.lantern();

    const { x, y } = this.player;
    const ring = this.add.image(x, y, TEX.ring).setDepth(DEPTH.effects).setScale(0.3);
    this.tweens.add({
      targets: ring,
      scale: (LANTERN.radius * 2) / 64,
      alpha: { from: 1, to: 0 },
      duration: 340,
      ease: 'Cubic.easeOut',
      onComplete: () => ring.destroy(),
    });

    let melted = 0;
    for (const child of this.groups.ice.getChildren()) {
      const ice = child as IceBlock;
      if (Phaser.Math.Distance.Between(x, y, ice.x, ice.y) > LANTERN.radius) continue;
      if (ice.melt(time)) {
        melted++;
        this.burst(ice.x, ice.y, 0xbfefff, 4);
      }
    }
    if (melted > 0) sfx.melt();

    for (const child of [...this.groups.enemies.getChildren()]) {
      if (!(child instanceof FrostWisp) || !child.alive) continue;
      if (Phaser.Math.Distance.Between(x, y, child.x, child.y) > LANTERN.radius + 16) continue;
      child.kill();
      gameState.addScore(child.points);
      this.burst(child.x, child.y, 0xffc46b, 10);
    }

    for (const child of this.groups.checkpoints.getChildren()) {
      const cp = child as Checkpoint;
      if (cp.activated) continue;
      if (Phaser.Math.Distance.Between(x, y, cp.x, cp.y - 24) <= LANTERN.radius) {
        this.handleCheckpoint(cp);
      }
    }
  }

  /** A few frames of freeze-frame on impacts: cheap, but sells the hit. */
  private hitstop(ms: number): void {
    this.physics.world.pause();
    this.time.delayedCall(ms, () => this.physics.world.resume());
  }

  private handleSpring(spring: Spring): void {
    const player = this.player;
    // Only launch when not already travelling upward: avoids re-triggering.
    if (player.body.velocity.y < -50 || !spring.canTrigger()) return;
    spring.trigger();
    player.springBounce();
    sfx.spring();
    this.burst(spring.x, spring.y - 8, 0xff8ba5, 6);
  }

  /* ------------------------------------------------------------- state */

  private killPlayer(): void {
    if (this.dying || this.finished) return;
    this.dying = true;

    this.player.kill();
    sfx.die();
    this.recordDeath();
    const alive = gameState.loseLife();
    this.cameras.main.shake(140, 0.009);
    this.spawnGhost(this.player.x, this.player.y);

    this.time.delayedCall(GHOST_RISE_MS, () => {
      if (alive) this.scene.restart({ levelId: this.levelDef.id, preserveCheckpoint: true });
      else this.gameOver();
    });
  }

  /** A sad little ghost drifts up out of the hero, swaying, and fades away. */
  private spawnGhost(x: number, deathY: number): void {
    // After a pit fall the hero is below the screen: start the ghost at the
    // bottom edge so it visibly climbs out of the hole.
    const view = this.cameras.main.worldView;
    const y = Math.min(deathY, view.bottom - 6);
    const ghost = this.add
      .image(x, y - 4, TEX.ghost)
      .setDepth(50)
      .setAlpha(0)
      .setScale(0.6);
    this.tweens.add({ targets: ghost, alpha: 0.95, scale: 1, duration: 220, ease: 'Sine.easeOut' });
    this.tweens.add({
      targets: ghost,
      y: y - 90,
      duration: GHOST_RISE_MS,
      ease: 'Sine.easeOut',
    });
    this.tweens.add({
      targets: ghost,
      x: { from: x - 6, to: x + 6 },
      angle: { from: -6, to: 6 },
      duration: 320,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    this.tweens.add({ targets: ghost, alpha: 0, delay: GHOST_RISE_MS - 380, duration: 360 });
  }

  private gameOver(): void {
    if (this.finished) return;
    // Freeze input and goal checks during the short delay before the result screen.
    this.dying = true;
    this.time.delayedCall(120, () => this.finishRun('gameover'));
  }

  private completeLevel(): void {
    if (this.finished || this.dying) return;
    this.finished = true;

    this.player.body.setVelocity(0, 0);
    this.player.body.enable = false;

    const timeMs = Math.round(this.elapsedMs);
    this.firstClear = !save.bestFor(this.levelDef.id);
    if (this.levelDef.id !== GENERATED_LEVEL_ID) {
      save.recordBest(this.levelDef.id, {
        coins: gameState.levelCoins,
        score: gameState.score,
        ...(this.shardTotal > 0 ? { shards: gameState.levelShards, shardTotal: this.shardTotal } : {}),
        timeMs,
      });
    }
    gameState.clearCheckpoint();

    const next = nextLevel(this.levelDef.id);
    if (next) save.unlock(next.id);
    runStats.clear(this.levelDef.id);
    pendingHints.delete(this.levelDef.id);

    bus.emit('level:complete', {
      levelId: this.levelDef.id,
      coins: gameState.levelCoins,
      score: gameState.score,
      lives: gameState.lives,
    });

    sfx.win();
    this.burst(this.player.x, this.player.y - 24, 0x7ef2d0, 18);
    this.cameras.main.flash(180, 255, 255, 255);

    this.time.delayedCall(550, () => this.finishRun('complete'));
  }

  private finishRun(outcome: RunResult['outcome']): void {
    if (this.finished && outcome === 'gameover') return;
    this.finished = true;

    const result: RunResult = {
      outcome,
      levelId: this.levelDef.id,
      coins: gameState.coins,
      score: gameState.score,
      lives: outcome === 'gameover' ? 0 : gameState.lives,
      shards: gameState.levelShards,
      firstClear: outcome === 'complete' && this.firstClear && this.levelDef.id !== GENERATED_LEVEL_ID,
      shardTotal: this.shardTotal,
      timeMs: Math.round(this.elapsedMs),
      generatedSource:
        this.levelDef.id === GENERATED_LEVEL_ID ? (generatedState.source ?? undefined) : undefined,
    };

    this.scene.stop(SCENES.HUD);
    this.scene.start(SCENES.RESULT, result);
  }

  private pauseGame(): void {
    if (this.finished || this.dying) return;
    this.scene.pause();
    this.scene.launch(SCENES.PAUSE, { levelId: this.levelDef.id });
  }

  /* -------------------------------------------------------- platform ride */

  /**
   * Carry whoever stands on a moving platform by its per-frame motion.
   *
   * We cannot use `platform.body.deltaX()` here: Arcade resets its delta after
   * the physics step, so by the time the scene's `update` runs it is always 0.
   * Instead we remember where each platform was last frame and move the rider
   * by the difference.
   */
  private carryRiders(): void {
    const body = this.player.body;
    const seen = new Set<MovingPlatform>();

    for (const child of this.groups.platforms.getChildren()) {
      const platform = child as MovingPlatform;
      const platformBody = platform.body;
      if (!platformBody || !platformBody.enable) continue;

      seen.add(platform);
      const prev = this.platformPrev.get(platform);
      const dx = prev ? platform.x - prev.x : 0;
      const dy = prev ? platform.y - prev.y : 0;
      this.platformPrev.set(platform, { x: platform.x, y: platform.y });
      if (dx === 0 && dy === 0) continue;

      if (!body.blocked.down) continue;
      if (Math.abs(body.bottom - platformBody.top) > 8) continue;
      if (body.right <= platformBody.left || body.left >= platformBody.right) continue;

      this.player.x += dx;
      this.player.y += dy;
    }

    for (const platform of this.platformPrev.keys()) {
      if (!seen.has(platform)) this.platformPrev.delete(platform);
    }
  }

  /* ------------------------------------------------------------ effects */

  private burst(x: number, y: number, tint: number, quantity: number): void {
    const emitter = this.add.particles(x, y, TEX.particle, {
      speed: { min: 60, max: 190 },
      angle: { min: 200, max: 340 },
      lifespan: 420,
      gravityY: 520,
      scale: { start: 0.9, end: 0 },
      alpha: { start: 1, end: 0 },
      tint,
      emitting: false,
    });
    emitter.setDepth(DEPTH.effects);
    emitter.explode(quantity);
    this.time.delayedCall(700, () => emitter.destroy());
  }
}
