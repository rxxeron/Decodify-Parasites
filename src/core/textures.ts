import Phaser from 'phaser';
import { seededRandom } from '@/utils/math';

/**
 * All art in the starter is **generated at runtime** with the canvas API.
 *
 * That is a deliberate choice:
 *  - no external asset downloads, no licensing questions
 *  - every pixel is replaceable — see docs/ASSETS.md
 *  - participants can read exactly how a sprite is made
 *
 * To use your own art, drop a PNG in `public/assets/` and either load it in
 * PreloadScene or replace a generator here.
 */

export const TEX = {
  hero: 'hero',
  walker: 'walker',
  npc: 'npc',
  coin: 'coin',
  goal: 'goal',
  spring: 'spring',
  spike: 'spike',
  platform: 'platform',
  particle: 'particle',
  tileGrass: 'tile-grass',
  tileDirt: 'tile-dirt',
  tileOneway: 'tile-oneway',
  // --- Signal Thaw additions -------------------------------------------
  tileSnow: 'tile-snow',
  tileStone: 'tile-stone',
  tileStoneTop: 'tile-stone-top',
  tileIce: 'tile-ice',
  shard: 'signal-shard',
  wisp: 'frost-wisp',
  icicle: 'icicle',
  ring: 'lantern-ring',
  ghost: 'sad-ghost',
  vee: 'npc-vee',
  juno: 'npc-juno',
  hut: 'radio-hut',
  checkpoint: 'checkpoint-cold',
  checkpointLit: 'checkpoint-lit',
} as const;

/** The hero sheet is 8 frames of 32×32, laid out left to right. */
export const HERO_FRAME_SIZE = 32;
export const HERO_FRAME_COUNT = 8;

type Ctx = CanvasRenderingContext2D;

function makeCanvas(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: (ctx: Ctx) => void,
): void {
  if (scene.textures.exists(key)) return;
  const texture = scene.textures.createCanvas(key, width, height);
  if (!texture) return;
  const ctx = texture.getContext();
  ctx.imageSmoothingEnabled = false;
  draw(ctx);
  texture.refresh();
}

function rounded(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function circle(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.closePath();
}

/* ------------------------------------------------------------------ tiles */

function drawDirt(ctx: Ctx): void {
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(0, 0, 32, 32);

  // subtle banding so large ground masses do not look flat
  ctx.fillStyle = 'rgba(0, 0, 0, 0.10)';
  ctx.fillRect(0, 22, 32, 10);

  const rand = seededRandom(7);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
  for (let i = 0; i < 9; i++) {
    ctx.fillRect(Math.floor(rand() * 28), 10 + Math.floor(rand() * 20), 3, 2);
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  for (let i = 0; i < 5; i++) {
    ctx.fillRect(Math.floor(rand() * 28), 4 + Math.floor(rand() * 16), 2, 2);
  }

  ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, 31, 31);
}

function drawGrassTop(ctx: Ctx): void {
  drawDirt(ctx);

  ctx.fillStyle = '#4fae56';
  ctx.fillRect(0, 0, 32, 9);
  ctx.fillStyle = '#6fd272';
  ctx.fillRect(0, 0, 32, 4);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
  ctx.fillRect(0, 9, 32, 2);

  // little blades poking down into the dirt
  ctx.fillStyle = '#4fae56';
  for (let i = 0; i < 4; i++) {
    const x = 3 + i * 8;
    ctx.fillRect(x, 9, 3, 3);
    ctx.fillRect(x + 1, 12, 1, 2);
  }
}

function drawOneway(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#c98a4b';
  ctx.fillRect(0, 6, 32, 8);
  ctx.fillStyle = '#e8ab63';
  ctx.fillRect(0, 6, 32, 3);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
  ctx.fillRect(0, 12, 32, 2);
  // a hint of support so the platform reads as solid
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.fillRect(6, 14, 3, 4);
  ctx.fillRect(23, 14, 3, 4);
}

function drawSpike(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#3d4450';
  ctx.fillRect(2, 26, 28, 5);
  ctx.fillStyle = '#c9d1d9';
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    const x = 2 + i * 7;
    ctx.beginPath();
    ctx.moveTo(x, 26);
    ctx.lineTo(x + 3.5, 12);
    ctx.lineTo(x + 7, 26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  for (let i = 0; i < 4; i++) {
    const x = 2 + i * 7;
    ctx.fillRect(x + 3, 16, 1, 8);
  }
}

function drawSpring(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  // base
  ctx.fillStyle = '#4b5563';
  ctx.fillRect(3, 27, 26, 5);
  // coil
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(9, 26);
  ctx.lineTo(23, 23);
  ctx.lineTo(9, 20);
  ctx.lineTo(23, 17);
  ctx.stroke();
  // top plate
  ctx.fillStyle = '#ef476f';
  rounded(ctx, 4, 11, 24, 7, 3);
  ctx.fill();
  ctx.fillStyle = '#ff7a99';
  ctx.fillRect(6, 11, 20, 3);
}

function drawPlatform(ctx: Ctx): void {
  ctx.clearRect(0, 0, 96, 24);
  ctx.fillStyle = '#b07a3c';
  rounded(ctx, 0, 2, 96, 18, 5);
  ctx.fill();
  ctx.fillStyle = '#d79a55';
  ctx.fillRect(2, 3, 92, 5);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.fillRect(2, 17, 92, 3);
  ctx.fillStyle = '#5d3d1c';
  [10, 48, 86].forEach((x) => {
    circle(ctx, x, 11, 2);
    ctx.fill();
  });
}

/* ------------------------------------------------------------------- items */

function drawCoin(ctx: Ctx): void {
  ctx.clearRect(0, 0, 24, 24);
  circle(ctx, 12, 12, 10);
  ctx.fillStyle = '#c98a12';
  ctx.fill();
  circle(ctx, 12, 12, 8);
  ctx.fillStyle = '#ffd166';
  ctx.fill();
  circle(ctx, 12, 12, 5);
  ctx.fillStyle = '#f2b632';
  ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(9, 8, 3, Math.PI * 0.9, Math.PI * 1.7);
  ctx.strokeStyle = '#fff3c4';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#b8790a';
  ctx.fillRect(11, 7, 2, 10);
}

function drawGoal(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 96);
  // pole
  ctx.fillStyle = '#b9c2cc';
  ctx.fillRect(13, 6, 6, 90);
  ctx.fillStyle = '#e8eef4';
  ctx.fillRect(13, 6, 2, 90);
  // ball on top
  circle(ctx, 16, 6, 4);
  ctx.fillStyle = '#ffd166';
  ctx.fill();
  // flag
  ctx.fillStyle = '#ef476f';
  ctx.beginPath();
  ctx.moveTo(19, 10);
  ctx.lineTo(31, 18);
  ctx.lineTo(19, 26);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ff8ba5';
  ctx.beginPath();
  ctx.moveTo(19, 10);
  ctx.lineTo(26, 14);
  ctx.lineTo(19, 18);
  ctx.closePath();
  ctx.fill();
}

function drawNpc(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  // antenna
  ctx.strokeStyle = '#9fb4cc';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(16, 7);
  ctx.lineTo(16, 3);
  ctx.stroke();
  circle(ctx, 16, 3, 2);
  ctx.fillStyle = '#ffd166';
  ctx.fill();
  // body
  ctx.fillStyle = '#5aa9f2';
  rounded(ctx, 7, 7, 18, 20, 7);
  ctx.fill();
  ctx.fillStyle = '#8ac6ff';
  rounded(ctx, 9, 8, 14, 8, 5);
  ctx.fill();
  // visor
  ctx.fillStyle = '#122030';
  rounded(ctx, 9, 14, 14, 7, 3);
  ctx.fill();
  ctx.fillStyle = '#7ef2d0';
  circle(ctx, 13, 17, 1.6);
  ctx.fill();
  circle(ctx, 19, 17, 1.6);
  ctx.fill();
  // feet
  ctx.fillStyle = '#2f5f8f';
  rounded(ctx, 8, 26, 6, 4, 2);
  ctx.fill();
  rounded(ctx, 18, 26, 6, 4, 2);
  ctx.fill();
}

function drawWalker(ctx: Ctx): void {
  // two 32×32 frames side by side
  ctx.clearRect(0, 0, 64, 32);
  const frame = (ox: number, squash: number, footShift: number) => {
    const h = 18 + squash;
    const top = 30 - h;
    ctx.fillStyle = '#8f5cf7';
    rounded(ctx, ox + 6, top, 20, h, 8);
    ctx.fill();
    ctx.fillStyle = '#b58bff';
    rounded(ctx, ox + 8, top + 2, 16, 7, 5);
    ctx.fill();

    // eyes
    ctx.fillStyle = '#ffffff';
    circle(ctx, ox + 12, top + 8, 3);
    ctx.fill();
    circle(ctx, ox + 20, top + 8, 3);
    ctx.fill();
    ctx.fillStyle = '#241a12';
    circle(ctx, ox + 12.8, top + 8.4, 1.4);
    ctx.fill();
    circle(ctx, ox + 20.8, top + 8.4, 1.4);
    ctx.fill();

    // feet
    ctx.fillStyle = '#4a2f99';
    rounded(ctx, ox + 7 + footShift, 27, 7, 4, 2);
    ctx.fill();
    rounded(ctx, ox + 18 - footShift, 27, 7, 4, 2);
    ctx.fill();
  };
  frame(0, 0, 1);
  frame(32, 2, -1);
}

/**
 * The Signal Thaw courier: a hooded parka with a fur rim, a trailing signal-
 * green scarf and a glowing Thaw Lantern in the right hand.
 * Same 8-frame layout as the starter hero (idle, run x4, jump, fall, hurt).
 */
function drawHero(ctx: Ctx): void {
  const ink = '#1a2233';
  const parka = '#2f6fb0';
  const parkaDark = '#235283';
  const fur = '#f1f5fb';
  const face = '#ffd9b8';
  const scarf = '#3fdca0';
  const boot = '#3a2a22';

  const drawFrame = (index: number) => {
    const ox = index * HERO_FRAME_SIZE;
    ctx.save();
    ctx.clearRect(ox, 0, 32, 32);

    const isRun = index >= 1 && index <= 4;
    const phase = isRun ? index - 1 : 0;
    const bob = isRun && phase % 2 === 1 ? 1 : 0;
    const hurt = index === 7;
    const air = index === 5 || index === 6;

    let footA = 26;
    let footB = 26;
    let offA = -6;
    let offB = 2;
    if (isRun) {
      const swing = [0, 2, 0, -2][phase] ?? 0;
      const lift = [0, 1, 0, 1][phase] ?? 0;
      offA = -6 + swing;
      offB = 2 - swing;
      footA = 26 - lift;
      footB = 26 - (1 - lift);
    } else if (index === 5) {
      footA = 24;
      footB = 24;
      offA = -5;
      offB = 1;
    } else if (index === 6 || hurt) {
      offA = -8;
      offB = 4;
      footA = hurt ? 25 : 26;
      footB = footA;
    }

    // boots
    ctx.fillStyle = boot;
    rounded(ctx, ox + 16 + offA, footA, 6, 4, 2);
    ctx.fill();
    rounded(ctx, ox + 16 + offB, footB, 6, 4, 2);
    ctx.fill();

    // scarf tail streaming behind (left side), longer while moving
    ctx.fillStyle = scarf;
    const tail = isRun || air ? 7 : 4;
    const flap = isRun ? (phase % 2) * 2 : air ? -2 : 0;
    ctx.beginPath();
    ctx.moveTo(ox + 9, 17 + bob);
    ctx.lineTo(ox + 9 - tail, 16 + bob + flap);
    ctx.lineTo(ox + 9 - tail + 1, 20 + bob + flap);
    ctx.lineTo(ox + 9, 21 + bob);
    ctx.closePath();
    ctx.fill();

    // parka body
    ctx.fillStyle = parka;
    rounded(ctx, ox + 8, 6 + bob, 16, 21, 7);
    ctx.fill();
    ctx.fillStyle = parkaDark;
    rounded(ctx, ox + 8, 21 + bob, 16, 6, 5);
    ctx.fill();
    // zipper
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(ox + 16, 21 + bob, 1, 5);

    // hood: fur rim framing the face
    ctx.fillStyle = fur;
    rounded(ctx, ox + 9, 7 + bob, 14, 11, 5);
    ctx.fill();
    ctx.fillStyle = face;
    rounded(ctx, ox + 11, 9 + bob, 10, 8, 4);
    ctx.fill();

    // scarf wrap
    ctx.fillStyle = scarf;
    rounded(ctx, ox + 8, 16 + bob, 16, 4, 2);
    ctx.fill();

    // eyes
    if (hurt) {
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.3;
      [13.5, 18.5].forEach((x) => {
        ctx.beginPath();
        ctx.moveTo(ox + x - 1.4, 11.2 + bob);
        ctx.lineTo(ox + x + 1.4, 14 + bob);
        ctx.moveTo(ox + x + 1.4, 11.2 + bob);
        ctx.lineTo(ox + x - 1.4, 14 + bob);
        ctx.stroke();
      });
    } else {
      ctx.fillStyle = ink;
      circle(ctx, ox + 14, 12.6 + bob, 1.4);
      ctx.fill();
      circle(ctx, ox + 19, 12.6 + bob, 1.4);
      ctx.fill();
      // rosy cheeks
      ctx.fillStyle = 'rgba(239, 90, 110, 0.45)';
      ctx.fillRect(ox + 12, 14 + bob, 2, 1);
      ctx.fillRect(ox + 19, 14 + bob, 2, 1);
    }

    // left arm
    ctx.fillStyle = parka;
    if (index === 5) rounded(ctx, ox + 5, 10 + bob, 4, 8, 2);
    else rounded(ctx, ox + 5, 15 + bob, 4, 7, 2);
    ctx.fill();

    // right arm + Thaw Lantern
    const lx = ox + 26;
    const ly = (index === 5 ? 14 : 21) + bob;
    ctx.fillStyle = parka;
    rounded(ctx, ox + 23, ly - 7, 4, 7, 2);
    ctx.fill();
    const glow = ctx.createRadialGradient(lx, ly + 2, 0, lx, ly + 2, 6);
    glow.addColorStop(0, 'rgba(255, 210, 120, 0.9)');
    glow.addColorStop(1, 'rgba(255, 170, 70, 0)');
    ctx.fillStyle = glow;
    circle(ctx, lx, ly + 2, 6);
    ctx.fill();
    ctx.fillStyle = '#5b4632';
    ctx.fillRect(lx - 2, ly - 1, 4, 1);
    ctx.fillStyle = hurt ? '#a0743a' : '#ffcf6b';
    rounded(ctx, lx - 2, ly, 4, 5, 1);
    ctx.fill();

    // outline
    ctx.strokeStyle = 'rgba(26, 34, 51, 0.6)';
    ctx.lineWidth = 1;
    rounded(ctx, ox + 8, 6 + bob, 16, 21, 7);
    ctx.stroke();

    ctx.restore();
  };

  for (let i = 0; i < HERO_FRAME_COUNT; i++) drawFrame(i);
}

/* ------------------------------------------------------- Signal Thaw art */

function drawSnowTop(ctx: Ctx): void {
  drawDirt(ctx);
  ctx.fillStyle = '#e9f3ff';
  ctx.fillRect(0, 0, 32, 10);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 32, 4);
  ctx.fillStyle = '#c4d8f0';
  ctx.fillRect(0, 9, 32, 2);
  // drips of snow sliding over the edge
  ctx.fillStyle = '#e9f3ff';
  for (let i = 0; i < 4; i++) {
    const x = 2 + i * 8;
    ctx.fillRect(x, 10, 4, 2 + (i % 2) * 2);
  }
}

function drawStone(ctx: Ctx): void {
  ctx.fillStyle = '#3a4a66';
  ctx.fillRect(0, 0, 32, 32);
  ctx.fillStyle = '#31405a';
  ctx.fillRect(0, 0, 15, 15);
  ctx.fillRect(17, 17, 15, 15);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, 31, 31);
  ctx.beginPath();
  ctx.moveTo(0, 16.5);
  ctx.lineTo(32, 16.5);
  ctx.moveTo(16.5, 0);
  ctx.lineTo(16.5, 16);
  ctx.stroke();
}

function drawStoneTop(ctx: Ctx): void {
  drawStone(ctx);
  ctx.fillStyle = '#bfe6ff';
  ctx.fillRect(0, 0, 32, 5);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 32, 2);
  ctx.fillStyle = '#bfe6ff';
  ctx.fillRect(5, 5, 3, 4);
  ctx.fillRect(20, 5, 2, 6);
}

function drawIce(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  const grad = ctx.createLinearGradient(0, 0, 32, 32);
  grad.addColorStop(0, '#d8f6ff');
  grad.addColorStop(1, '#6cc6f0');
  ctx.fillStyle = grad;
  rounded(ctx, 1, 1, 30, 30, 4);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(6, 22);
  ctx.lineTo(14, 8);
  ctx.moveTo(17, 26);
  ctx.lineTo(25, 12);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(30, 90, 140, 0.6)';
  ctx.lineWidth = 1.5;
  rounded(ctx, 1.5, 1.5, 29, 29, 4);
  ctx.stroke();
}

function drawShard(ctx: Ctx): void {
  ctx.clearRect(0, 0, 24, 28);
  ctx.fillStyle = '#7cffc4';
  ctx.beginPath();
  ctx.moveTo(12, 1);
  ctx.lineTo(22, 12);
  ctx.lineTo(12, 27);
  ctx.lineTo(2, 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e8fff6';
  ctx.beginPath();
  ctx.moveTo(12, 4);
  ctx.lineTo(17, 12);
  ctx.lineTo(12, 13);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#1d7a5a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(12, 1);
  ctx.lineTo(22, 12);
  ctx.lineTo(12, 27);
  ctx.lineTo(2, 12);
  ctx.closePath();
  ctx.stroke();
}

function drawWisp(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  const glow = ctx.createRadialGradient(16, 14, 2, 16, 14, 15);
  glow.addColorStop(0, 'rgba(230, 250, 255, 1)');
  glow.addColorStop(0.55, 'rgba(140, 215, 255, 0.85)');
  glow.addColorStop(1, 'rgba(140, 215, 255, 0)');
  ctx.fillStyle = glow;
  circle(ctx, 16, 14, 15);
  ctx.fill();
  // wispy tail
  ctx.fillStyle = 'rgba(170, 225, 255, 0.7)';
  ctx.beginPath();
  ctx.moveTo(9, 18);
  ctx.quadraticCurveTo(12, 31, 16, 24);
  ctx.quadraticCurveTo(20, 31, 23, 18);
  ctx.closePath();
  ctx.fill();
  // eyes
  ctx.fillStyle = '#16314f';
  ctx.fillRect(11, 11, 3, 5);
  ctx.fillRect(18, 11, 3, 5);
}

function drawIcicle(ctx: Ctx): void {
  ctx.clearRect(0, 0, 16, 32);
  ctx.fillStyle = '#bfefff';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(16, 0);
  ctx.lineTo(8, 31);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(3, 0);
  ctx.lineTo(7, 0);
  ctx.lineTo(7, 20);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#5aa9d6';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0.5, 0.5);
  ctx.lineTo(8, 31);
  ctx.lineTo(15.5, 0.5);
  ctx.stroke();
}

/** A gloomy little ghost: wavy hem, droopy brows, frown, a single tear. */
function drawGhost(ctx: Ctx): void {
  // Body: dome top, straight sides, wavy hem.
  ctx.beginPath();
  ctx.moveTo(4, 34);
  ctx.lineTo(4, 16);
  ctx.arc(16, 16, 12, Math.PI, 0);
  ctx.lineTo(28, 34);
  for (let i = 0; i < 4; i++) {
    const x = 28 - i * 6;
    ctx.quadraticCurveTo(x - 1.5, 39, x - 3, 35);
    ctx.quadraticCurveTo(x - 4.5, 31, x - 6, 34);
  }
  ctx.closePath();
  ctx.fillStyle = 'rgba(232, 244, 255, 0.92)';
  ctx.fill();
  ctx.strokeStyle = '#9fc4e8';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Soft shading on one side.
  rounded(ctx, 21, 12, 5, 20, 2.5);
  ctx.fillStyle = 'rgba(159, 196, 232, 0.35)';
  ctx.fill();

  // Droopy brows (high in the middle, sloping down outward).
  ctx.strokeStyle = '#33415c';
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(8, 15);
  ctx.lineTo(13, 12.5);
  ctx.moveTo(24, 15);
  ctx.lineTo(19, 12.5);
  ctx.stroke();

  // Half-closed eyes.
  ctx.fillStyle = '#33415c';
  rounded(ctx, 9, 16, 4, 3, 1.5);
  ctx.fill();
  rounded(ctx, 19, 16, 4, 3, 1.5);
  ctx.fill();

  // Tear.
  ctx.fillStyle = '#6fc8ff';
  ctx.beginPath();
  ctx.moveTo(10.5, 20);
  ctx.quadraticCurveTo(8.5, 24, 10.5, 25);
  ctx.quadraticCurveTo(12.5, 24, 10.5, 20);
  ctx.fill();

  // Frown.
  ctx.strokeStyle = '#33415c';
  ctx.beginPath();
  ctx.arc(16, 28, 4, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();
}

/* ------------------------------------------------------- story cast */

interface PersonLook {
  coat: string;
  coatDark: string;
  face: string;
}

/** Shared chibi body for the story cast, in the same style as the courier. */
function drawPerson(ctx: Ctx, look: PersonLook): void {
  ctx.clearRect(0, 0, 32, 32);
  // boots
  ctx.fillStyle = '#3a2a22';
  rounded(ctx, 10, 26, 6, 4, 2);
  ctx.fill();
  rounded(ctx, 17, 26, 6, 4, 2);
  ctx.fill();
  // coat
  ctx.fillStyle = look.coat;
  rounded(ctx, 8, 12, 16, 16, 6);
  ctx.fill();
  ctx.fillStyle = look.coatDark;
  rounded(ctx, 8, 22, 16, 6, 4);
  ctx.fill();
  // head
  ctx.fillStyle = look.face;
  circle(ctx, 16, 10, 6.5);
  ctx.fill();
  // eyes and smile
  ctx.fillStyle = '#1a2233';
  ctx.fillRect(13, 9, 2, 2);
  ctx.fillRect(18, 9, 2, 2);
  ctx.strokeStyle = '#1a2233';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(16.5, 12, 2, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  // cheeks
  ctx.fillStyle = 'rgba(255, 120, 140, 0.45)';
  circle(ctx, 12, 12.5, 1.3);
  ctx.fill();
  circle(ctx, 21, 12.5, 1.3);
  ctx.fill();
}

/** Operator Vee: orange parka, dark hair in a bun, radio headset. */
function drawVee(ctx: Ctx): void {
  drawPerson(ctx, {
    coat: '#e8814a',
    coatDark: '#b85f33',
    face: '#ffd9b8',
  });
  // hair cap and bun
  ctx.fillStyle = '#4a2c22';
  ctx.beginPath();
  ctx.arc(16, 9, 7, Math.PI, 0);
  ctx.fill();
  circle(ctx, 16, 2.5, 3);
  ctx.fill();
  // headset band, ear cup and mic
  ctx.strokeStyle = '#2b3445';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(16, 9, 8, Math.PI * 1.05, Math.PI * 1.95);
  ctx.stroke();
  ctx.fillStyle = '#2b3445';
  rounded(ctx, 22, 7, 3.5, 6, 1.5);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(23, 13);
  ctx.quadraticCurveTo(22, 16, 19, 15.5);
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  circle(ctx, 19, 15.5, 1.2);
  ctx.fill();
}

/** Juno: navy coat, green beanie and scarf (the courier's scarf came from him). */
function drawJuno(ctx: Ctx): void {
  drawPerson(ctx, {
    coat: '#34507a',
    coatDark: '#24395a',
    face: '#ffd9b8',
  });
  // beanie with a pompom
  ctx.fillStyle = '#3fdca0';
  ctx.beginPath();
  ctx.arc(16, 9, 7, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#2fae7e';
  ctx.fillRect(9, 7, 14, 2.5);
  ctx.fillStyle = '#f1f5fb';
  circle(ctx, 16, 1.8, 2.2);
  ctx.fill();
  // scarf
  ctx.fillStyle = '#3fdca0';
  rounded(ctx, 10, 15, 12, 3.5, 1.5);
  ctx.fill();
  ctx.fillRect(19, 17, 3, 6);
  // little radio antenna over the shoulder
  ctx.strokeStyle = '#9fb4cc';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(8, 18);
  ctx.lineTo(4, 8);
  ctx.stroke();
  ctx.fillStyle = '#ff6b6b';
  circle(ctx, 4, 8, 1.4);
  ctx.fill();
}

/** Vee's radio hut: log walls, snowy roof, a warm lit window and an antenna mast. */
function drawHut(ctx: Ctx): void {
  // mast
  ctx.strokeStyle = '#6b7a90';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(78, 34);
  ctx.lineTo(78, 4);
  ctx.moveTo(72, 12);
  ctx.lineTo(84, 12);
  ctx.moveTo(74, 20);
  ctx.lineTo(82, 20);
  ctx.stroke();
  ctx.fillStyle = '#ff6b6b';
  circle(ctx, 78, 4, 2.5);
  ctx.fill();
  // walls
  ctx.fillStyle = '#7a4b2e';
  ctx.fillRect(10, 40, 76, 40);
  ctx.strokeStyle = '#5c361f';
  ctx.lineWidth = 2;
  for (let y = 46; y < 80; y += 7) {
    ctx.beginPath();
    ctx.moveTo(10, y);
    ctx.lineTo(86, y);
    ctx.stroke();
  }
  // roof with snow
  ctx.fillStyle = '#4a2c22';
  ctx.beginPath();
  ctx.moveTo(2, 42);
  ctx.lineTo(48, 18);
  ctx.lineTo(94, 42);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f4f8ff';
  ctx.beginPath();
  ctx.moveTo(0, 42);
  ctx.lineTo(48, 16);
  ctx.lineTo(96, 42);
  ctx.lineTo(90, 44);
  ctx.lineTo(48, 22);
  ctx.lineTo(6, 44);
  ctx.closePath();
  ctx.fill();
  // warm window
  ctx.fillStyle = '#ffd166';
  rounded(ctx, 18, 50, 20, 16, 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 140, 60, 0.5)';
  ctx.fillRect(18, 60, 20, 6);
  ctx.strokeStyle = '#5c361f';
  ctx.beginPath();
  ctx.moveTo(28, 50);
  ctx.lineTo(28, 66);
  ctx.moveTo(18, 58);
  ctx.lineTo(38, 58);
  ctx.stroke();
  // door
  ctx.fillStyle = '#4a2c22';
  rounded(ctx, 54, 52, 18, 28, 3);
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  circle(ctx, 68, 67, 1.5);
  ctx.fill();
}

function drawCheckpoint(ctx: Ctx, lit: boolean): void {
  // Steel relay pole + base plate
  ctx.fillStyle = '#3c4c63';
  rounded(ctx, 6, 42, 20, 6, 2);
  ctx.fill();
  ctx.fillStyle = '#5c728f';
  ctx.fillRect(14, 14, 4, 30);
  // Crossbars
  ctx.fillStyle = '#8aa3c2';
  ctx.fillRect(9, 20, 14, 2);
  ctx.fillRect(11, 26, 10, 2);
  // Beacon globe
  if (lit) {
    const g = ctx.createRadialGradient(16, 11, 2, 16, 11, 13);
    g.addColorStop(0, 'rgba(255, 232, 140, 0.95)');
    g.addColorStop(0.55, 'rgba(124, 255, 196, 0.45)');
    g.addColorStop(1, 'rgba(124, 255, 196, 0)');
    ctx.fillStyle = g;
    circle(ctx, 16, 11, 13);
    ctx.fill();
  }
  ctx.fillStyle = lit ? '#ffe680' : '#8fb7d9';
  circle(ctx, 16, 11, 5.5);
  ctx.fill();
  ctx.fillStyle = lit ? '#ffffff' : '#d8f1ff';
  circle(ctx, 14.5, 9.5, 1.8);
  ctx.fill();
  // Little frost cap when cold
  if (!lit) {
    ctx.fillStyle = '#eef8ff';
    ctx.fillRect(11, 5, 10, 2);
  }
}

function drawRing(ctx: Ctx): void {
  ctx.clearRect(0, 0, 64, 64);
  const g = ctx.createRadialGradient(32, 32, 18, 32, 32, 31);
  g.addColorStop(0, 'rgba(255, 190, 90, 0)');
  g.addColorStop(0.75, 'rgba(255, 170, 70, 0.55)');
  g.addColorStop(0.92, 'rgba(255, 236, 180, 0.95)');
  g.addColorStop(1, 'rgba(255, 170, 70, 0)');
  ctx.fillStyle = g;
  circle(ctx, 32, 32, 31);
  ctx.fill();
}

/* ------------------------------------------------------------------- entry */

export function createGameTextures(scene: Phaser.Scene): void {
  makeCanvas(scene, TEX.tileDirt, 32, 32, drawDirt);
  makeCanvas(scene, TEX.tileGrass, 32, 32, drawGrassTop);
  makeCanvas(scene, TEX.tileOneway, 32, 32, drawOneway);
  makeCanvas(scene, TEX.spike, 32, 32, drawSpike);
  makeCanvas(scene, TEX.spring, 32, 32, drawSpring);
  makeCanvas(scene, TEX.platform, 96, 24, drawPlatform);
  makeCanvas(scene, TEX.coin, 24, 24, drawCoin);
  makeCanvas(scene, TEX.goal, 32, 96, drawGoal);
  makeCanvas(scene, TEX.npc, 32, 32, drawNpc);
  makeCanvas(scene, TEX.walker, 64, 32, drawWalker);
  makeCanvas(scene, TEX.tileSnow, 32, 32, drawSnowTop);
  makeCanvas(scene, TEX.tileStone, 32, 32, drawStone);
  makeCanvas(scene, TEX.tileStoneTop, 32, 32, drawStoneTop);
  makeCanvas(scene, TEX.tileIce, 32, 32, drawIce);
  makeCanvas(scene, TEX.shard, 24, 28, drawShard);
  makeCanvas(scene, TEX.wisp, 32, 32, drawWisp);
  makeCanvas(scene, TEX.icicle, 16, 32, drawIcicle);
  makeCanvas(scene, TEX.ring, 64, 64, drawRing);
  makeCanvas(scene, TEX.ghost, 32, 40, drawGhost);
  makeCanvas(scene, TEX.vee, 32, 32, drawVee);
  makeCanvas(scene, TEX.juno, 32, 32, drawJuno);
  makeCanvas(scene, TEX.hut, 96, 80, drawHut);
  makeCanvas(scene, TEX.checkpoint, 32, 48, (ctx) => drawCheckpoint(ctx, false));
  makeCanvas(scene, TEX.checkpointLit, 32, 48, (ctx) => drawCheckpoint(ctx, true));
  makeCanvas(scene, TEX.particle, 8, 8, (ctx) => {
    circle(ctx, 4, 4, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  });

  // Hero and walker are strips, so we slice them into frames manually.
  makeCanvas(scene, TEX.hero, HERO_FRAME_SIZE * HERO_FRAME_COUNT, HERO_FRAME_SIZE, (ctx) => {
    drawHero(ctx);
  });
  addStripFrames(scene, TEX.hero, HERO_FRAME_COUNT, HERO_FRAME_SIZE);

  addStripFrames(scene, TEX.walker, 2, 32);
}

function addStripFrames(scene: Phaser.Scene, key: string, count: number, size: number): void {
  const texture = scene.textures.get(key);
  if (texture.frameTotal > 1) return;
  for (let i = 0; i < count; i++) {
    texture.add(i, 0, i * size, 0, size, size);
  }
}
