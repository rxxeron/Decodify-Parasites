import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import type { Theme } from '@/types';

/**
 * Cheap parallax backdrop: three layers of shapes at different scroll factors.
 * No textures, no assets. Swap in tile sprites if you want a richer look.
 */
export function createBackground(scene: Phaser.Scene, theme: Theme, widthPx: number): void {
  scene.cameras.main.setBackgroundColor(theme.sky);

  // Sun / moon, pinned to the camera.
  const sun = scene.add
    .graphics()
    .setScrollFactor(0)
    .setDepth(DEPTH.hills - 1);
  sun.fillStyle(0xffffff, 0.18);
  sun.fillCircle(GAME.WIDTH - 150, 110, 80);
  sun.fillStyle(0xffffff, 0.3);
  sun.fillCircle(GAME.WIDTH - 150, 110, 52);

  const farWidth = widthPx * 0.25 + GAME.WIDTH;
  const far = scene.add.graphics().setScrollFactor(0.25).setDepth(DEPTH.hills);
  far.fillStyle(theme.hillFar, 1);
  for (let x = -80; x < farWidth + 200; x += 180) {
    far.fillEllipse(x, GAME.HEIGHT - 6, 340, 220);
  }

  const nearWidth = widthPx * 0.45 + GAME.WIDTH;
  const near = scene.add
    .graphics()
    .setScrollFactor(0.45)
    .setDepth(DEPTH.hills + 1);
  near.fillStyle(theme.hillNear, 1);
  for (let x = 40; x < nearWidth + 200; x += 240) {
    near.fillEllipse(x, GAME.HEIGHT + 18, 420, 210);
  }

  const cloudWidth = widthPx * 0.1 + GAME.WIDTH;
  const clouds = scene.add.graphics().setScrollFactor(0.1).setDepth(DEPTH.clouds);
  clouds.fillStyle(theme.cloud, 0.75);
  let seed = 3;
  for (let x = 0; x < cloudWidth + 300; x += 260) {
    const y = 70 + ((seed = (seed * 7 + 5) % 11) / 11) * 110;
    clouds.fillEllipse(x, y, 150, 34);
    clouds.fillEllipse(x + 50, y - 12, 100, 30);
  }
}

/**
 * Winter extras layered on top of the base backdrop: aurora bands pinned to
 * the camera and a gentle snowfall emitter. Purely cosmetic.
 */
export function createWeather(scene: Phaser.Scene, theme: Theme): void {
  if (theme.aurora) {
    const bands = scene.add.graphics().setScrollFactor(0.05).setDepth(DEPTH.clouds - 1);
    const colors = [0x7cffc4, 0x6fb7ff, 0xc58cff];
    colors.forEach((color, i) => {
      bands.fillStyle(color, 0.12);
      for (let x = -40; x < GAME.WIDTH + 400; x += 16) {
        const y = 60 + i * 34 + Math.sin(x / 90 + i) * 26;
        bands.fillRect(x, y, 16, 46 + Math.sin(x / 50) * 12);
      }
    });
    scene.tweens.add({
      targets: bands,
      alpha: { from: 0.55, to: 1 },
      duration: 2600,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  if (theme.snowfall) {
    const snow = scene.add.particles(0, 0, 'particle', {
      x: { min: -40, max: GAME.WIDTH + 40 },
      y: -10,
      lifespan: 7000,
      speedY: { min: 28, max: 70 },
      speedX: { min: -22, max: 10 },
      scale: { min: 0.25, max: 0.6 },
      alpha: { min: 0.45, max: 0.9 },
      frequency: 70,
      quantity: 1,
    });
    snow.setScrollFactor(0).setDepth(DEPTH.effects - 1);
  }
}
