import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

/**
 * A frozen Signal Relay post. Walking past it or pulsing the Thaw Lantern
 * nearby thaws the beacon and saves a mid-level respawn point (preserving
 * Signal Shards already found on this attempt).
 *
 * Level JSON: `{ "type": "checkpoint", "x": 46, "y": 14 }`
 */
export class Checkpoint extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.StaticBody;

  activated = false;
  readonly tileX: number;
  readonly tileY: number;

  constructor(scene: GameScene, x: number, y: number, tileX: number, tileY: number) {
    // Bottom-anchored on the ground tile (32x48 sprite).
    super(scene, x, y + 16, TEX.checkpoint);
    this.tileX = tileX;
    this.tileY = tileY;
    this.setOrigin(0.5, 1);
    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.setDepth(DEPTH.items);
    this.body.setSize(28, 44);
    this.body.setOffset(2, 4);
    this.body.updateFromGameObject();
    scene.groups.checkpoints.add(this);
  }

  /** Light the beacon. Returns true the first time it activates. */
  activate(silent = false): boolean {
    if (this.activated) return false;
    this.activated = true;
    this.setTexture(TEX.checkpointLit);
    if (!silent) {
      this.scene.tweens.add({
        targets: this,
        scaleY: 1.18,
        scaleX: 0.92,
        duration: 130,
        yoyo: true,
        ease: 'Back.easeOut',
      });
    }
    return true;
  }
}
