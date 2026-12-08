import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { getLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { radioState } from '@/ai/radio';
import { TouchControls } from '@/ui/TouchControls';
import { formatTime } from '@/utils/math';

/**
 * Heads-up display, running as a parallel scene above the game.
 *
 * It listens to the event bus rather than reaching into GameScene. That keeps
 * the HUD replaceable: delete this file and the game still runs.
 */
export class HudScene extends Phaser.Scene {
  private coinsText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private livesText!: Phaser.GameObjects.Text;
  private shardText?: Phaser.GameObjects.Text;
  private radioText?: Phaser.GameObjects.Text;
  private timerText!: Phaser.GameObjects.Text;
  private chillPill!: Phaser.GameObjects.Text;
  private chillTint!: Phaser.GameObjects.Rectangle;
  private elapsedMs = 0;
  private lanternRing!: Phaser.GameObjects.Graphics;
  private lanternReadyAt = 0;
  private lanternCooldown = 1;
  private toast!: Phaser.GameObjects.Text;
  private toastTimer?: Phaser.Time.TimerEvent;
  private touch?: TouchControls;
  private unsubscribers: Array<() => void> = [];
  private levelId = '';

  constructor() {
    super(SCENES.HUD);
  }

  create(data: { levelId?: string }): void {
    this.levelId = data.levelId ?? gameState.currentLevelId;
    this.lanternReadyAt = 0;
    this.shardText = undefined;
    this.elapsedMs = 0;
    const level = getLevel(this.levelId);

    this.add
      .rectangle(0, 0, GAME.WIDTH, 54, 0x0b1220, 0.5)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud - 1);

    this.add.image(30, 27, TEX.coin).setScrollFactor(0).setDepth(DEPTH.hud);

    this.coinsText = this.add
      .text(48, 27, '', { fontFamily: GAME.FONT, fontSize: '18px', color: '#ffe9a8' })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud);

    this.scoreText = this.add
      .text(118, 27, '', { fontFamily: GAME.MONO, fontSize: '14px', color: '#dbe7ff' })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud);

    this.add
      .text(GAME.WIDTH / 2, 16, level?.name ?? '', {
        fontFamily: GAME.FONT,
        fontSize: '17px',
        color: '#ffffff',
      })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.hud)
      .setShadow(0, 2, '#00000088', 3);

    this.livesText = this.add
      .text(GAME.WIDTH - 62, 27, '', { fontFamily: GAME.FONT, fontSize: '20px', color: '#ff8ba5' })
      .setOrigin(1, 0.5)
      .setDepth(DEPTH.hud);

    this.add
      .text(GAME.WIDTH - 24, 27, '❚❚', {
        fontFamily: GAME.MONO,
        fontSize: '16px',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.pauseGame());

    this.toast = this.add
      // Anchored to the bottom edge so it sits over the dirt, not the walking
      // surface: long messages grow upward from there.
      .text(GAME.WIDTH / 2, GAME.HEIGHT - 6, '', {
        fontFamily: GAME.FONT,
        fontSize: '14px',
        color: '#ffffff',
        backgroundColor: '#0b1220cc',
        padding: { x: 12, y: 5 },
        align: 'center',
        wordWrap: { width: 720 },
      })
      .setOrigin(0.5, 1)
      .setDepth(DEPTH.hud)
      .setAlpha(0);

    // --- Signal Shards + Speedrun Timer + Thaw Lantern cooldown ------------
    const shardTotal = (level?.objects ?? []).filter((o) => o.type === 'shard').length;
    if (shardTotal > 0) {
      this.add.image(244, 27, TEX.shard).setScale(0.8).setDepth(DEPTH.hud);
      this.shardText = this.add
        .text(260, 27, `${gameState.levelShards}/${shardTotal}`, {
          fontFamily: GAME.FONT,
          fontSize: '18px',
          color: '#7cffc4',
        })
        .setOrigin(0, 0.5)
        .setDepth(DEPTH.hud);
    }
    this.timerText = this.add
      .text(GAME.WIDTH - 252, 27, '00:00.0', {
        fontFamily: GAME.MONO,
        fontSize: '13px',
        color: '#dbe7ff',
      })
      .setOrigin(1, 0.5)
      .setDepth(DEPTH.hud);
    this.chillTint = this.add
      .rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, 0x7fd8ff, 0)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud - 2);
    this.chillPill = this.add
      .text(GAME.WIDTH / 2, 64, '❄ CHILLED — pulse E to warm up', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: '#dff6ff',
        backgroundColor: '#12304bcc',
        padding: { x: 10, y: 3 },
      })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.hud)
      .setAlpha(0);
    this.add
      .text(GAME.WIDTH - 196, 27, 'E', {
        fontFamily: GAME.MONO,
        fontSize: '13px',
        color: '#ffd9a0',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud);
    this.lanternRing = this.add.graphics().setDepth(DEPTH.hud);
    this.radioText = this.add
      .text(GAME.WIDTH / 2, 40, '', { fontFamily: GAME.MONO, fontSize: '10px', color: '#9fb4cc' })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.hud);
    this.drawLantern(1);

    this.refreshStats();
    this.showRadio(radioState.source);

    this.unsubscribers.push(
      bus.on('coins:changed', () => this.refreshStats()),
      bus.on('score:changed', () => this.refreshStats()),
      bus.on('lives:changed', () => this.refreshStats()),
      bus.on('toast', ({ text }) => this.showToast(text)),
      bus.on('shards:changed', ({ shards, total }) => {
        this.shardText?.setText(`${shards}/${total}`);
        if (this.shardText) {
          this.tweens.add({ targets: this.shardText, scale: 1.5, duration: 120, yoyo: true });
        }
      }),
      bus.on('radio:status', ({ source }) => this.showRadio(source)),
      bus.on('lantern:used', ({ cooldownMs }) => {
        this.lanternCooldown = cooldownMs;
        this.lanternReadyAt = this.time.now + cooldownMs;
      }),
      bus.on('player:chilled', ({ ms }) => {
        this.tweens.killTweensOf([this.chillTint, this.chillPill]);
        this.chillTint.setFillStyle(0x7fd8ff, 0.16);
        this.chillPill.setAlpha(1);
        this.tweens.add({ targets: this.chillTint, fillAlpha: 0, duration: ms, ease: 'Sine.easeOut' });
        this.tweens.add({ targets: this.chillPill, alpha: 0, delay: Math.max(200, ms - 300), duration: 300 });
      }),
    );

    if (level?.hint) {
      this.time.delayedCall(400, () => this.showToast(level.hint ?? ''));
    }

    if (typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches) {
      this.touch = new TouchControls(this);
    }

    this.events.once('shutdown', () => {
      this.unsubscribers.forEach((off) => off());
      this.unsubscribers = [];
      this.touch?.destroy();
      this.touch = undefined;
    });
  }

  private showRadio(source: 'ai' | 'offline' | 'connecting'): void {
    // Only levels with the Radio Operator show the status tag.
    const label =
      source === 'ai' ? '📻 RADIO LIVE' : source === 'offline' ? '📻 RADIO CACHED' : '📻 tuning…';
    this.radioText?.setText(label).setColor(source === 'ai' ? '#7cffc4' : '#9fb4cc');
  }

  override update(time: number, delta: number): void {
    const left = this.lanternReadyAt - time;
    this.drawLantern(left <= 0 ? 1 : 1 - left / this.lanternCooldown);
    if (this.scene.isActive(SCENES.GAME)) {
      this.elapsedMs += Math.min(delta, 100);
      this.timerText.setText(formatTime(this.elapsedMs));
    }
  }

  /** Cooldown ring for the Thaw Lantern: fills clockwise, glows when ready. */
  private drawLantern(progress: number): void {
    const g = this.lanternRing;
    const x = GAME.WIDTH - 196;
    const y = 27;
    g.clear();
    g.lineStyle(4, 0x000000, 0.35);
    g.strokeCircle(x, y, 15);
    const ready = progress >= 1;
    g.lineStyle(4, ready ? 0xffb347 : 0x8a6a40, 1);
    g.beginPath();
    g.arc(x, y, 15, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, progress));
    g.strokePath();
    if (ready) {
      g.fillStyle(0xffb347, 0.25);
      g.fillCircle(x, y, 12);
    }
  }

  private refreshStats(): void {
    this.coinsText.setText(`${gameState.coins}`);
    this.scoreText.setText(`SCORE ${gameState.score}`);
    const filled = '♥'.repeat(gameState.lives);
    const empty = '♡'.repeat(Math.max(0, 3 - gameState.lives));
    this.livesText.setText(filled + empty);
  }

  private showToast(text: string): void {
    this.tweens.killTweensOf(this.toast);
    this.toastTimer?.remove();
    this.toast.setText(text).setAlpha(0);

    this.tweens.add({
      targets: this.toast,
      alpha: 1,
      duration: 180,
      onComplete: () => {
        this.toastTimer = this.time.delayedCall(4200, () => {
          this.tweens.add({ targets: this.toast, alpha: 0, duration: 400 });
        });
      },
    });
  }

  private pauseGame(): void {
    if (this.scene.isPaused(SCENES.GAME)) return;
    this.scene.pause(SCENES.GAME);
    this.scene.launch(SCENES.PAUSE, { levelId: this.levelId });
  }
}
