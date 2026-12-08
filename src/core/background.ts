import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import type { Theme } from '@/types';

/**
 * Procedural parallax backdrops, one silhouette language per theme so each
 * level reads as a different place, not the same hills recoloured:
 *   pines      snow valley: mountains, pine forest, small pale sun
 *   dusk-pines frostdusk: low sun, dark pine line
 *   cave       frostcave: stalactites, rock pillars, glowing crystals
 *   tower      aurora: stars, pine line, the broadcast tower silhouette
 *   hills      starter meadow/dusk: rolling hills and clouds
 * No textures, no assets.
 */

type Gfx = Phaser.GameObjects.Graphics;

/** Deterministic pseudo-random in [0, 1) so backdrops are stable per level. */
function rand(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function pine(g: Gfx, x: number, baseY: number, h: number, color: number, alpha = 1): void {
  const w = h * 0.42;
  g.fillStyle(color, alpha);
  g.fillRect(x - 3, baseY - h * 0.14, 6, h * 0.14);
  for (let i = 0; i < 3; i++) {
    const tierW = w * (1 - i * 0.24);
    const tierBase = baseY - h * 0.1 - i * h * 0.27;
    g.fillTriangle(x - tierW / 2, tierBase, x + tierW / 2, tierBase, x, tierBase - h * 0.42);
  }
  // Snow cap.
  g.fillStyle(0xffffff, alpha * 0.75);
  g.fillTriangle(x - w * 0.1, baseY - h * 0.88, x + w * 0.1, baseY - h * 0.88, x, baseY - h);
}

function pineLine(
  scene: Phaser.Scene,
  widthPx: number,
  scroll: number,
  depth: number,
  color: number,
  minH: number,
  maxH: number,
  step: number,
  seedBase: number,
): void {
  const g = scene.add.graphics().setScrollFactor(scroll, 0).setDepth(depth);
  const width = widthPx * scroll + GAME.WIDTH;
  // Ground band the trees stand on, so the line reads as a forest edge.
  g.fillStyle(color, 1);
  g.fillRect(-100, GAME.HEIGHT - 10, width + 300, 44);
  let i = 0;
  for (let x = -60; x < width + 120; x += step, i++) {
    const h = minH + rand(seedBase + i) * (maxH - minH);
    pine(g, x + rand(seedBase + 100 + i) * 30, GAME.HEIGHT - 4, h, color);
  }
}

function mountains(
  scene: Phaser.Scene,
  widthPx: number,
  scroll: number,
  depth: number,
  color: number,
  snowColor: number,
): void {
  const g = scene.add.graphics().setScrollFactor(scroll, 0).setDepth(depth);
  const width = widthPx * scroll + GAME.WIDTH;
  let i = 0;
  for (let x = -160; x < width + 260; x += 300, i++) {
    const peakY = 150 + rand(40 + i) * 90;
    const half = 210 + rand(80 + i) * 80;
    g.fillStyle(color, 1);
    g.fillTriangle(x - half, GAME.HEIGHT - 20, x + half, GAME.HEIGHT - 20, x, peakY);
    g.fillStyle(snowColor, 0.95);
    const cap = 34;
    g.fillTriangle(
      x - cap,
      peakY + cap * 1.5,
      x + cap,
      peakY + cap * 1.5,
      x,
      peakY,
    );
  }
}

function clouds(scene: Phaser.Scene, widthPx: number, theme: Theme, alpha = 0.55): void {
  const width = widthPx * 0.1 + GAME.WIDTH;
  const g = scene.add.graphics().setScrollFactor(0.1, 0).setDepth(DEPTH.clouds);
  g.fillStyle(theme.cloud, alpha);
  let i = 0;
  for (let x = -40; x < width + 240; x += 300, i++) {
    const y = 52 + rand(7 + i) * 70;
    g.fillEllipse(x, y, 130, 26);
    g.fillEllipse(x + 44, y - 10, 86, 22);
  }
}

function sunMoon(scene: Phaser.Scene, x: number, y: number, r: number, color: number): void {
  const g = scene.add.graphics().setScrollFactor(0).setDepth(DEPTH.hills - 1);
  g.fillStyle(color, 0.16);
  g.fillCircle(x, y, r * 1.7);
  g.fillStyle(color, 0.85);
  g.fillCircle(x, y, r);
}

function stars(scene: Phaser.Scene): void {
  const g = scene.add.graphics().setScrollFactor(0.05, 0).setDepth(DEPTH.hills - 1);
  for (let i = 0; i < 110; i++) {
    const x = rand(200 + i) * (GAME.WIDTH + 120) - 40;
    const y = rand(400 + i) * GAME.HEIGHT * 0.62;
    g.fillStyle(0xffffff, 0.35 + rand(600 + i) * 0.6);
    g.fillRect(x, y, rand(800 + i) > 0.85 ? 3 : 2, 2);
  }
}

function towerSilhouette(scene: Phaser.Scene, theme: Theme): void {
  const g = scene.add.graphics().setScrollFactor(0.18, 0).setDepth(DEPTH.hills);
  const x = GAME.WIDTH - 190;
  const baseY = GAME.HEIGHT - 16;
  g.fillStyle(theme.hillFar, 1);
  // Tapered mast with cross braces and a dish: the frozen broadcast tower.
  g.fillTriangle(x - 46, baseY, x + 46, baseY, x + 9, 120);
  g.fillTriangle(x - 46, baseY, x - 9, 120, x + 9, 120);
  g.fillRect(x - 3, 74, 6, 52);
  g.fillStyle(theme.accent, 0.9);
  g.fillCircle(x, 68, 6);
  g.lineStyle(4, theme.hillFar, 1);
  for (let i = 0; i < 5; i++) {
    const y = baseY - 50 - i * 72;
    const spread = 40 - i * 6;
    g.lineBetween(x - spread, y, x + spread, y - 44);
    g.lineBetween(x + spread, y, x - spread, y - 44);
  }
  // Signal rings, frozen mid-broadcast.
  g.lineStyle(3, theme.accent, 0.35);
  g.strokeCircle(x, 68, 26);
  g.lineStyle(3, theme.accent, 0.18);
  g.strokeCircle(x, 68, 44);
}

function caveBackdrop(scene: Phaser.Scene, widthPx: number, theme: Theme): void {
  // Far rock wall: pillars and a dark ceiling. No sun, no clouds underground.
  const far = scene.add.graphics().setScrollFactor(0.22).setDepth(DEPTH.hills);
  const farWidth = widthPx * 0.22 + GAME.WIDTH;
  far.fillStyle(theme.hillFar, 1);
  far.fillRect(-100, -20, farWidth + 300, 74);
  let i = 0;
  for (let x = -40; x < farWidth + 160; x += 190, i++) {
    const w = 54 + rand(20 + i) * 46;
    far.fillRect(x, 0, w, GAME.HEIGHT);
    const len = 70 + rand(60 + i) * 130;
    far.fillTriangle(x - 14, 40, x + w + 14, 40, x + w / 2, 40 + len);
  }

  // Near stalactites hanging into frame.
  const near = scene.add.graphics().setScrollFactor(0.45).setDepth(DEPTH.hills + 1);
  const nearWidth = widthPx * 0.45 + GAME.WIDTH;
  near.fillStyle(theme.hillNear, 1);
  near.fillRect(-100, -20, nearWidth + 300, 34);
  i = 0;
  for (let x = -30; x < nearWidth + 120; x += 120, i++) {
    const len = 44 + rand(120 + i) * 110;
    const w = 26 + rand(160 + i) * 30;
    near.fillTriangle(x - w / 2, 8, x + w / 2, 8, x, 8 + len);
  }

  // Glowing ice crystals along the cave floor.
  const crystals = scene.add.graphics().setScrollFactor(0.45).setDepth(DEPTH.hills + 1);
  i = 0;
  for (let x = 30; x < nearWidth + 120; x += 230, i++) {
    const baseY = GAME.HEIGHT - 14;
    const h = 34 + rand(220 + i) * 44;
    crystals.fillStyle(theme.accent, 0.28);
    crystals.fillCircle(x, baseY - h / 2, h * 0.8);
    crystals.fillStyle(theme.accent, 0.85);
    crystals.fillTriangle(x - 11, baseY, x + 11, baseY, x, baseY - h);
    crystals.fillStyle(0xffffff, 0.8);
    crystals.fillTriangle(x - 4, baseY, x + 4, baseY, x, baseY - h * 0.72);
  }
}

function hillsBackdrop(scene: Phaser.Scene, widthPx: number, theme: Theme): void {
  sunMoon(scene, GAME.WIDTH - 150, 110, 46, 0xffffff);
  const farWidth = widthPx * 0.25 + GAME.WIDTH;
  const far = scene.add.graphics().setScrollFactor(0.25).setDepth(DEPTH.hills);
  far.fillStyle(theme.hillFar, 1);
  for (let x = -80; x < farWidth + 200; x += 180) {
    far.fillEllipse(x, GAME.HEIGHT - 6, 340, 220);
  }
  const nearWidth = widthPx * 0.45 + GAME.WIDTH;
  const near = scene.add.graphics().setScrollFactor(0.45).setDepth(DEPTH.hills + 1);
  near.fillStyle(theme.hillNear, 1);
  for (let x = 40; x < nearWidth + 200; x += 240) {
    near.fillEllipse(x, GAME.HEIGHT + 18, 420, 210);
  }
  clouds(scene, widthPx, theme, 0.75);
}

export function createBackground(scene: Phaser.Scene, theme: Theme, widthPx: number): void {
  scene.cameras.main.setBackgroundColor(theme.sky);

  switch (theme.backdrop) {
    case 'pines':
      sunMoon(scene, GAME.WIDTH - 140, 92, 34, 0xfff6d8);
      clouds(scene, widthPx, theme, 0.5);
      mountains(scene, widthPx, 0.18, DEPTH.hills, theme.hillFar, 0xffffff);
      pineLine(scene, widthPx, 0.32, DEPTH.hills + 1, 0x5d84a8, 90, 150, 92, 11);
      pineLine(scene, widthPx, 0.5, DEPTH.hills + 2, 0x2e5d6e, 130, 210, 128, 31);
      break;
    case 'dusk-pines':
      sunMoon(scene, GAME.WIDTH - 210, 300, 52, theme.accent);
      clouds(scene, widthPx, theme, 0.4);
      mountains(scene, widthPx, 0.18, DEPTH.hills, theme.hillFar, 0xf3c9d6);
      pineLine(scene, widthPx, 0.34, DEPTH.hills + 1, 0x4b3a63, 90, 150, 94, 13);
      pineLine(scene, widthPx, 0.52, DEPTH.hills + 2, 0x2c2140, 130, 205, 126, 37);
      break;
    case 'cave':
      caveBackdrop(scene, widthPx, theme);
      break;
    case 'tower':
      stars(scene);
      sunMoon(scene, 128, 96, 30, 0xeaf2ff);
      mountains(scene, widthPx, 0.16, DEPTH.hills, theme.hillFar, 0xdceaff);
      towerSilhouette(scene, theme);
      pineLine(scene, widthPx, 0.42, DEPTH.hills + 2, 0x14263f, 110, 185, 118, 41);
      break;
    default:
      hillsBackdrop(scene, widthPx, theme);
  }
}

/**
 * Winter extras layered on top of the base backdrop: aurora bands pinned to
 * the camera and a gentle snowfall emitter. Purely cosmetic.
 */
export function createWeather(scene: Phaser.Scene, theme: Theme): void {
  if (theme.aurora) {
    const bands = scene.add.graphics().setScrollFactor(0.05, 0).setDepth(DEPTH.clouds - 1);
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
