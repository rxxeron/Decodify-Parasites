import { TEX } from '@/core/textures';
import { Enemy } from '@/entities/Enemy';
import type { GameScene } from '@/scenes/GameScene';

/**
 * A drifting spirit of frost.
 *
 * - Floats in a lazy figure-eight around its home point and ignores gravity.
 * - Cannot be stomped: you pass straight through and get **chilled** (slower
 *   run, lower jump) instead of losing a life.
 * - The Thaw Lantern dispels it for points.
 *
 * Level JSON: `{ "type": "enemy.wisp", "x": 20, "y": 9, "range": 3 }`
 * `range` is the horizontal drift in tiles (default 3).
 */
export class FrostWisp extends Enemy {
  readonly stompable = false;
  private homeX: number;
  private homeY: number;
  private range: number;
  private phase = Math.random() * Math.PI * 2;
  /** After chilling the player, the wisp backs off briefly. */
  private recoilUntil = 0;

  constructor(scene: GameScene, x: number, y: number, rangeTiles = 3) {
    super(scene, x, y, TEX.wisp, 0);
    this.homeX = x;
    this.homeY = y;
    this.range = rangeTiles * 32;
    this.points = 200;
    scene.groups.enemies.add(this);
    this.body.setAllowGravity(false);
    this.body.setSize(20, 20);
    this.body.setOffset(6, 4);
    this.body.checkCollision.none = false;
    this.setAlpha(0.92);
  }

  protected tick(time: number, delta: number): void {
    const speed = time < this.recoilUntil ? 0.0006 : 0.0013;
    this.phase += delta * speed;
    const tx = this.homeX + Math.sin(this.phase) * this.range;
    const ty = this.homeY + Math.sin(this.phase * 2) * 14;
    // Move by velocity (not position) so arcade overlap stays reliable.
    this.body.setVelocity((tx - this.x) * 6, (ty - this.y) * 6);
    this.setFlipX(Math.cos(this.phase) > 0);
  }

  /** Called after the wisp chills the player. */
  recoil(time: number): void {
    this.recoilUntil = time + 1400;
    this.scene.tweens.add({ targets: this, alpha: 0.35, duration: 120, yoyo: true, repeat: 3 });
  }
}
