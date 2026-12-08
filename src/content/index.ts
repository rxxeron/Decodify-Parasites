import { registerEntity } from '@/core/Registry';
import { Coin } from '@/entities/Coin';
import { Goal } from '@/entities/Goal';
import { MovingPlatform } from '@/entities/MovingPlatform';
import { Npc } from '@/entities/Npc';
import { Walker } from '@/entities/enemies/Walker';

/**
 * ┌──────────────────────────────────────────────────────────────────┐
 * │  YOUR GAME LIVES HERE                                            │
 * └──────────────────────────────────────────────────────────────────┘
 *
 * Every object in a level JSON is created by a factory registered below.
 * `"type": "coin"` in JSON -> the coin factory -> `new Coin(...)`.
 *
 * The built-ins are registered first. Add your own in the PARTICIPANT ZONE.
 *
 * The factory receives pixel coordinates (the level loader has already
 * converted the tile position for you).
 */

/* ------------------------------------------------------------ built-ins */

registerEntity('coin', (scene, spec) => new Coin(scene, spec.x, spec.y));

registerEntity('enemy.walker', (scene, spec) => new Walker(scene, spec.x, spec.y));

registerEntity('goal', (scene, spec) => new Goal(scene, spec.x, spec.y));

registerEntity('platform.moving', (scene, spec) => {
  return new MovingPlatform(scene, spec.x, spec.y, {
    dx: Number(spec.dx ?? 0),
    dy: Number(spec.dy ?? 0),
    speed: Number(spec.speed ?? 80),
  });
});

registerEntity('npc.keeper', (scene, spec) => {
  return new Npc(scene, spec.x, spec.y, {
    name: String(spec.name ?? 'Keeper'),
    lines: Array.isArray(spec.lines) ? spec.lines.map(String) : [],
    // Optional: `"texture": "npc-smith"` in level JSON after preloading
    // `assets/npc-smith.png`. See docs/CHARACTERS.md.
    texture: typeof spec.texture === 'string' ? spec.texture : undefined,
  });
});

/* ------------------------------------------------- PARTICIPANT ZONE ___ */

import { Checkpoint } from '@/entities/Checkpoint';
import { FrostWisp } from '@/entities/enemies/FrostWisp';
import { Icicle } from '@/entities/Icicle';
import { SignalShard } from '@/entities/SignalShard';
import { GAME } from '@/config/game';

/** Signal Thaw cast: see README "Custom mechanics". */
registerEntity('shard', (scene, spec) => new SignalShard(scene, spec.x, spec.y));
registerEntity('checkpoint', (scene, spec) => {
  const tileX = Math.floor(spec.x / GAME.TILE_SIZE);
  const tileY = Math.floor(spec.y / GAME.TILE_SIZE);
  return new Checkpoint(scene, spec.x, spec.y, tileX, tileY);
});
registerEntity(
  'enemy.wisp',
  (scene, spec) => new FrostWisp(scene, spec.x, spec.y, Number(spec.range ?? 3)),
);
registerEntity('hazard.icicle', (scene, spec) => new Icicle(scene, spec.x, spec.y));

// TODO(workshop): register your NPC here (challenge 1).
// TODO(workshop): register your enemy here (challenge 2).
// TODO(workshop): register your collectible here (challenge 6).
//
// One line each. The walkthroughs are in docs/CHALLENGES.md.
//
// Pattern:
//   import { MyThing } from '@/entities/MyThing';
//   registerEntity('my.thing', (scene, spec) => new MyThing(scene, spec.x, spec.y));

/**
 * A second NPC type. Copy this pattern for your own characters.
 *
 *   import { Npc } from '@/entities/Npc';
 *
 *   registerEntity('npc.smith', (scene, spec) =>
 *     new Npc(scene, spec.x, spec.y, {
 *       name: 'Smith',
 *       lines: ['I fix things.', 'Mostly things I broke.'],
 *     }),
 *   );
 *
 * Then in any level JSON:
 *
 *   { "type": "npc.smith", "x": 12, "y": 13 }
 */

/**
 * Your first enemy. Copy `Walker` (src/entities/enemies/Walker.ts) to a new
 * file, change how it moves, then register it here.
 *
 *   import { MySlime } from '@/entities/enemies/MySlime';
 *   registerEntity('enemy.slime', (scene, spec) => new MySlime(scene, spec.x, spec.y));
 */

// Nothing else needed: importing this file runs the registrations.

/** Homecoming: Juno walks behind the courier, and Vee's radio hut marks the end. */
import { Follower } from '@/entities/Follower';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';

registerEntity('npc.follower', (scene, spec) => {
  const texture = typeof spec.texture === 'string' ? spec.texture : TEX.juno;
  return new Follower(scene, spec.x, spec.y, texture);
});
registerEntity('decor.hut', (scene, spec) =>
  // Bottom-anchored so `y` is the ground tile the hut stands on.
  scene.add
    .image(spec.x, spec.y + 16, TEX.hut)
    .setOrigin(0.5, 1)
    .setDepth(DEPTH.npcs - 1),
);
