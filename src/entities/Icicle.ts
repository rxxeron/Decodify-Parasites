import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import { sfx } from '@/systems/Sfx';
import type { GameScene } from '@/scenes/GameScene';

type State = 'hanging' | 'shaking' | 'falling' | 'gone';

/**
 * Hangs from a ceiling. When the hero walks underneath it shakes for a beat,
 * then drops. It shatters on the ground (or on ice) and grows back a few
 * seconds later, so a room full of icicles is a rhythm puzzle, not a trap.
 *
 * Level JSON: `{ "type": "hazard.icicle", "x": 14, "y": 3 }` (place it in the
 * empty tile directly under a ceiling).
 */
export class Icicle extends Phaser.GameObjects.Image {
  private mode: State = 'hanging';
  private vy = 0;
  private modeAt = 0;
  private readonly homeX: number;
  private readonly homeY: number;

  constructor(
    private game: GameScene,
    x: number,
    y: number,
  ) {
    // Anchor the icicle to the top of its tile.
    super(game, x, y - 16, TEX.icicle);
    this.setOrigin(0.5, 0);
    this.homeX = x;
    this.homeY = y - 16;
    game.add.existing(this);
    this.setDepth(DEPTH.hazards);
    this.addToUpdateList();
  }

  preUpdate(time: number, delta: number): void {
    const player = this.game.player;
    if (!player) return;

    switch (this.mode) {
      case 'hanging': {
        const below = player.y > this.y && player.y - this.y < 9 * 32;
        if (below && Math.abs(player.x - this.x) < 26) {
          this.mode = 'shaking';
          this.modeAt = time;
        }
        break;
      }
      case 'shaking':
        this.x = this.homeX + Math.sin(time / 18) * 2;
        if (time - this.modeAt > 320) {
          this.x = this.homeX;
          this.mode = 'falling';
          this.vy = 0;
        }
        break;
      case 'falling': {
        const dt = Math.min(delta, 40) / 1000;
        this.vy = Math.min(this.vy + 1800 * dt, 900);
        this.y += this.vy * dt;
        const tipY = this.y + 30;

        if (this.hitsPlayer(tipY)) {
          this.game.damagePlayer(this.x);
          this.shatter(time);
        } else if (
          this.game.level.isSolidAt(this.x, tipY) ||
          this.game.isIceAt(this.x, tipY) ||
          tipY > this.game.level.heightPx
        ) {
          this.shatter(time);
        }
        break;
      }
      case 'gone':
        if (time - this.modeAt > 2600) this.regrow();
        break;
    }
  }

  private hitsPlayer(tipY: number): boolean {
    const b = this.game.player.body;
    if (!b || this.game.player.dead) return false;
    return this.x > b.left - 6 && this.x < b.right + 6 && tipY > b.top && this.y < b.bottom;
  }

  private shatter(time: number): void {
    this.mode = 'gone';
    this.modeAt = time;
    this.setVisible(false);
    sfx.shatter();
    this.game.burstAt(this.x, this.y + 26, 0xcff4ff, 8);
  }

  private regrow(): void {
    this.mode = 'hanging';
    this.setPosition(this.homeX, this.homeY).setVisible(true).setScale(1, 0.1);
    this.game.tweens.add({ targets: this, scaleY: 1, duration: 500, ease: 'Back.easeOut' });
  }
}
