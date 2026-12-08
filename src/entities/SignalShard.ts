import { TEX } from '@/core/textures';
import { Coin } from '@/entities/Coin';
import type { GameScene } from '@/scenes/GameScene';

/**
 * A fragment of the frozen transmission. Uses the coin pickup pipeline, but
 * each shard decodes one word of the level's `signal` on the Result screen.
 *
 * Level JSON: `{ "type": "shard", "x": 12, "y": 4 }`
 */
export class SignalShard extends Coin {
  readonly isShard = true;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y);
    this.setTexture(TEX.shard);
    this.body.setSize(20, 24);
    this.body.setOffset(2, 2);
    // A slow spin-shimmer on top of the coin bob.
    scene.tweens.add({
      targets: this,
      scaleX: { from: 1, to: 0.55 },
      duration: 650,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }
}
