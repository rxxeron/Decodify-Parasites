import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import { sfx } from '@/systems/Sfx';
import type { GameScene } from '@/scenes/GameScene';

/** How long a melted block stays open before it refreezes, in ms. */
export const ICE_REFREEZE_MS = 4000;
/** The last part of the open window flickers as a warning. */
const WARN_MS = 900;

/**
 * A solid block of ice that the Thaw Lantern can melt.
 *
 * Melted ice loses its body and fades to a faint outline, then refreezes.
 * It will never refreeze on top of the player: if the player is standing
 * inside the tile when the timer runs out, it waits until they leave.
 */
export class IceBlock extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.StaticBody;

  melted = false;
  private refreezeAt = 0;
  private warned = false;

  constructor(
    private game: GameScene,
    x: number,
    y: number,
  ) {
    super(game, x, y, TEX.tileIce);
    game.add.existing(this);
    game.physics.add.existing(this, true);
    this.setDepth(DEPTH.tiles + 1);
    game.groups.ice.add(this);
    this.addToUpdateList();
  }

  /** Returns true if this call actually melted the block. */
  melt(now: number): boolean {
    if (this.melted) {
      // Re-melting just extends the open window.
      this.refreezeAt = now + ICE_REFREEZE_MS;
      this.warned = false;
      this.game.tweens.killTweensOf(this);
      this.setAlpha(0.18);
      return false;
    }
    this.melted = true;
    this.warned = false;
    this.refreezeAt = now + ICE_REFREEZE_MS;
    this.body.enable = false;
    this.game.tweens.killTweensOf(this);
    this.game.tweens.add({ targets: this, alpha: 0.18, scale: 0.9, duration: 160 });
    return true;
  }

  preUpdate(time: number, _delta: number): void {
    if (!this.melted) return;

    if (!this.warned && time >= this.refreezeAt - WARN_MS) {
      this.warned = true;
      this.game.tweens.add({
        targets: this,
        alpha: { from: 0.18, to: 0.55 },
        duration: 110,
        yoyo: true,
        repeat: Math.floor(WARN_MS / 220),
      });
    }

    if (time < this.refreezeAt) return;
    if (this.overlapsPlayer()) return; // never trap the player inside ice

    this.melted = false;
    this.body.enable = true;
    this.game.tweens.killTweensOf(this);
    this.setScale(1.08).setAlpha(1);
    this.game.tweens.add({ targets: this, scale: 1, duration: 120 });
    sfx.refreeze();
  }

  private overlapsPlayer(): boolean {
    const p = this.game.player?.body;
    if (!p) return false;
    const half = 16;
    return (
      p.right > this.x - half && p.left < this.x + half && p.bottom > this.y - half && p.top < this.y + half
    );
  }
}
