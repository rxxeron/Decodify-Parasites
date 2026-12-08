import Phaser from 'phaser';
import { GAME } from '@/config/game';
import type { Chapter } from '@/content/chapters';

/**
 * A chapter medal: ribbon tails, a gold rim, the chapter colour and its glyph.
 * Locked chapters draw as a dim grey medal with a padlock-ish dot.
 */
export function createBadge(
  scene: Phaser.Scene,
  x: number,
  y: number,
  chapter: Chapter,
  earned: boolean,
  radius = 22,
): Phaser.GameObjects.Container {
  const g = scene.add.graphics();
  const color = earned ? chapter.color : 0x3a4558;
  // ribbon tails
  g.fillStyle(earned ? 0xd94a6a : 0x2a3344, 1);
  g.fillTriangle(
    -radius * 0.7,
    radius * 0.4,
    -radius * 0.15,
    radius * 0.5,
    -radius * 0.55,
    radius * 1.45,
  );
  g.fillTriangle(
    radius * 0.7,
    radius * 0.4,
    radius * 0.15,
    radius * 0.5,
    radius * 0.55,
    radius * 1.45,
  );
  // rim and face
  g.fillStyle(earned ? 0xffd166 : 0x566275, 1);
  g.fillCircle(0, 0, radius);
  g.fillStyle(color, 1);
  g.fillCircle(0, 0, radius * 0.78);
  g.fillStyle(0xffffff, earned ? 0.28 : 0.08);
  g.fillCircle(-radius * 0.25, -radius * 0.3, radius * 0.32);

  const icon = scene.add
    .text(0, 1, earned ? chapter.icon : '?', {
      fontFamily: GAME.FONT,
      fontSize: `${Math.round(radius * 0.95)}px`,
      color: earned ? '#1a2233' : '#8b97aa',
      fontStyle: 'bold',
    })
    .setOrigin(0.5);

  return scene.add.container(x, y, [g, icon]);
}
