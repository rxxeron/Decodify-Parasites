import Phaser from 'phaser';
import { GAME, SCENES } from '@/config/game';
import { resolveTheme } from '@/config/theme';
import { CHAPTERS } from '@/content/chapters';
import { PLAYER_SPEC } from '@/content/player';
import { createBackground } from '@/core/background';
import { TEX } from '@/core/textures';
import { save } from '@/systems/SaveManager';
import { sfx } from '@/systems/Sfx';
import { createBadge } from '@/ui/Badge';

/**
 * The finale after Homecoming: the courier and Juno walk up to Vee's radio
 * hut at sunrise, Vee runs out to meet her brother, and the three of them
 * stand together. Then THE END and the full row of chapter badges.
 */

const GROUND_Y = 430;

const LINES: Array<{ text: string; color: string }> = [
  { text: 'Vee: Juno! You stubborn, brave idiot. You stayed on the air.', color: '#ffd59a' },
  { text: 'Juno: Somebody had to. And somebody had to come and get me.', color: '#7cffc4' },
  { text: 'Vee: Thank you, courier. Come in out of the cold. All of us.', color: '#ffd59a' },
];

export class ReunionScene extends Phaser.Scene {
  private finished = false;

  constructor() {
    super(SCENES.REUNION);
  }

  create(): void {
    this.finished = false;
    sfx.startMusic('sunrise');
    const theme = resolveTheme('frostdusk');
    createBackground(this, theme, GAME.WIDTH);

    // Sunrise: a warm glow that grows as they meet.
    const glow = this.add
      .circle(GAME.WIDTH * 0.72, GROUND_Y - 40, 70, 0xffd59a, 1)
      .setAlpha(0)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({
      targets: glow,
      alpha: 0.28,
      radius: 220,
      duration: 7000,
      ease: 'Sine.easeOut',
    });

    this.add.rectangle(0, GROUND_Y, GAME.WIDTH, GAME.HEIGHT - GROUND_Y, 0xf4f8ff).setOrigin(0);
    this.add.rectangle(0, GROUND_Y, GAME.WIDTH, 4, 0xc8d8ee).setOrigin(0);

    this.add.image(800, GROUND_Y, TEX.hut).setOrigin(0.5, 1).setScale(2);
    const vee = this.add
      .image(760, GROUND_Y - 32, TEX.vee)
      .setScale(2)
      .setFlipX(true);
    const hero = this.add.sprite(-60, GROUND_Y - 32, PLAYER_SPEC.texture, 0).setScale(2);
    const juno = this.add.image(-130, GROUND_Y - 32, TEX.juno).setScale(2);
    hero.play('player-run');

    const walkMs = 3200;
    this.tweens.add({ targets: hero, x: 470, duration: walkMs, ease: 'Sine.easeOut' });
    this.tweens.add({
      targets: juno,
      x: 560,
      duration: walkMs + 300,
      ease: 'Sine.easeOut',
      onComplete: () => this.meet(hero, juno, vee),
    });
    // A little bounce in their step.
    this.tweens.add({ targets: juno, y: GROUND_Y - 36, duration: 180, yoyo: true, repeat: 8 });

    // Skipping is allowed only after the meeting has had a moment to play,
    // so a stray click or a held Enter from the level doesn't eat the ending.
    this.time.delayedCall(2500, () => {
      this.input.keyboard?.on('keydown-ENTER', (e: KeyboardEvent) => {
        if (!e.repeat) this.finish();
      });
      this.input.on('pointerdown', () => this.finish());
    });
    this.input.keyboard?.on('keydown-ESC', () => this.finish());
  }

  private meet(
    hero: Phaser.GameObjects.Sprite,
    juno: Phaser.GameObjects.Image,
    vee: Phaser.GameObjects.Image,
  ): void {
    hero.play('player-idle');
    // Vee runs out of the hut to her brother.
    this.tweens.add({
      targets: vee,
      x: 610,
      duration: 650,
      ease: 'Quad.easeIn',
      onComplete: () => {
        sfx.win();
        this.cameras.main.flash(300, 255, 230, 200);
        this.hug(juno, vee);
        this.hearts(585, GROUND_Y - 80);
        this.typeLines();
      },
    });
  }

  private hug(juno: Phaser.GameObjects.Image, vee: Phaser.GameObjects.Image): void {
    this.tweens.add({ targets: [juno, vee], scaleY: 1.85, duration: 160, yoyo: true, repeat: 2 });
  }

  private hearts(x: number, y: number): void {
    for (let i = 0; i < 9; i++) {
      const heart = this.add
        .text(x + Phaser.Math.Between(-60, 60), y, '♥', {
          fontFamily: GAME.FONT,
          fontSize: `${Phaser.Math.Between(18, 30)}px`,
          color: i % 3 === 0 ? '#ffd166' : '#ff8fb3',
        })
        .setOrigin(0.5)
        .setAlpha(0);
      this.tweens.add({
        targets: heart,
        y: y - Phaser.Math.Between(60, 140),
        alpha: { from: 1, to: 0 },
        delay: i * 140,
        duration: 1600,
        ease: 'Sine.easeOut',
      });
    }
  }

  private typeLines(): void {
    const box = this.add
      .text(GAME.WIDTH / 2, GROUND_Y + 50, '', {
        fontFamily: GAME.FONT,
        fontSize: '18px',
        color: '#1a2233',
        align: 'center',
        wordWrap: { width: 820 },
      })
      .setOrigin(0.5);
    LINES.forEach((line, i) => {
      this.time.delayedCall(i * 2600, () => {
        box.setColor(line.color === '#7cffc4' ? '#1f7a58' : '#a3521f').setText(line.text);
      });
    });
    this.time.delayedCall(LINES.length * 2600 + 400, () => this.theEnd());
  }

  private theEnd(): void {
    const veil = this.add.rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, 0x0b1220, 0).setOrigin(0);
    this.tweens.add({ targets: veil, fillAlpha: 0.72, duration: 900 });

    const title = this.add
      .text(GAME.WIDTH / 2, 150, 'THE END', {
        fontFamily: GAME.FONT,
        fontSize: '56px',
        fontStyle: 'bold',
        color: '#ffe9a8',
        stroke: '#1b2430',
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setAlpha(0);
    const sub = this.add
      .text(GAME.WIDTH / 2, 205, 'Decodify: The Signal Thaw · everyone made it home', {
        fontFamily: GAME.MONO,
        fontSize: '14px',
        color: '#dbe7ff',
      })
      .setOrigin(0.5)
      .setAlpha(0);
    this.tweens.add({ targets: [title, sub], alpha: 1, delay: 500, duration: 800 });

    const spacing = 120;
    const startX = GAME.WIDTH / 2 - ((CHAPTERS.length - 1) * spacing) / 2;
    CHAPTERS.forEach((chapter, i) => {
      const earned = Boolean(save.bestFor(chapter.levelId));
      const badge = createBadge(this, startX + i * spacing, 300, chapter, earned, 26).setAlpha(0);
      const label = this.add
        .text(startX + i * spacing, 352, `${chapter.number}. ${chapter.title}`, {
          fontFamily: GAME.MONO,
          fontSize: '11px',
          color: earned ? '#eaf3ff' : '#7d8ea6',
          align: 'center',
          wordWrap: { width: 110 },
        })
        .setOrigin(0.5, 0)
        .setAlpha(0);
      this.tweens.add({
        targets: [badge, label],
        alpha: 1,
        delay: 1100 + i * 220,
        duration: 400,
        onStart: () => sfx.coin(),
      });
    });

    this.add
      .text(GAME.WIDTH / 2, GAME.HEIGHT - 40, 'ENTER  back to level select', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: '#c9d6e8',
      })
      .setOrigin(0.5);
  }

  private finish(): void {
    if (this.finished) return;
    this.finished = true;
    sfx.startMusic('winter');
    this.cameras.main.fadeOut(450, 5, 10, 20);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start(SCENES.LEVEL_SELECT);
    });
  }
}
