import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import type { GameScene } from '@/scenes/GameScene';

/** How many frames behind the courier the follower walks. */
const TRAIL_FRAMES = 22;

/**
 * A companion that retraces the courier's steps a moment later (Juno in
 * Homecoming). Purely visual: no body, so it can never block or hurt.
 */
export class Follower extends Phaser.GameObjects.Image {
  private readonly trail: Array<{ x: number; y: number }> = [];
  private readonly game: GameScene;

  constructor(scene: GameScene, x: number, y: number, texture: string) {
    super(scene, x, y, texture);
    this.game = scene;
    scene.add.existing(this);
    this.addToUpdateList();
    this.setDepth(DEPTH.player - 1);
  }

  preUpdate(): void {
    const player = this.game.player;
    if (!player?.active || player.dead) return;
    this.trail.push({ x: player.x, y: player.y });
    if (this.trail.length <= TRAIL_FRAMES) return;
    const next = this.trail.shift();
    if (!next) return;
    if (Math.abs(next.x - this.x) > 0.5) this.setFlipX(next.x < this.x);
    this.setPosition(next.x, next.y);
  }
}
