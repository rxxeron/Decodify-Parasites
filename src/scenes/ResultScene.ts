import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { bus } from '@/core/EventBus';
import { getLevel, nextLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { save } from '@/systems/SaveManager';
import { Button } from '@/ui/Button';
import { createBadge } from '@/ui/Badge';
import { chapterFor } from '@/content/chapters';
import { TEX } from '@/core/textures';
import { sfx } from '@/systems/Sfx';
import type { RunResult } from '@/types';

/** Completing The Tower plays Juno's broadcast; completing Homecoming plays the reunion. */
const TOWER_ID = '2-3';
const HOMECOMING_ID = '2-4';

interface ResultActions {
  primary: { label: string; run: () => void; highlight: boolean };
  secondary: { label: string; run: () => void };
  /** What ENTER does (not always the primary button: on game over it is level select). */
  enter: () => void;
  footer: string;
}

/** End-of-level / game-over screen. */

export class ResultScene extends Phaser.Scene {
  private result!: RunResult;
  private buttons: Button[] = [];

  constructor() {
    super(SCENES.RESULT);
  }

  create(data: RunResult): void {
    this.result = data;
    const complete = data.outcome === 'complete';
    const level = getLevel(data.levelId);
    const next = nextLevel(data.levelId);
    const best = save.bestFor(data.levelId);

    this.add
      .rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, complete ? 0x10251c : 0x26141a, 0.92)
      .setOrigin(0)
      .setDepth(DEPTH.background);

    this.add
      .text(GAME.WIDTH / 2, 118, complete ? 'LEVEL COMPLETE' : 'GAME OVER', {
        fontFamily: GAME.FONT,
        fontSize: '54px',
        fontStyle: 'bold',
        color: complete ? '#b7f0c8' : '#ffb4b4',
        stroke: '#0b1220',
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.add
      .text(GAME.WIDTH / 2, 172, level?.name ?? data.levelId, {
        fontFamily: GAME.FONT,
        fontSize: '20px',
        color: '#eaf3ff',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    const lines = complete
      ? [
          `Coins collected   ${data.coins}`,
          `Score             ${data.score}`,
          `Lives remaining   ${data.lives}`,
        ]
      : [`Coins collected   ${data.coins}`, `Score             ${data.score}`];

    this.add
      .text(GAME.WIDTH / 2, 214, lines.join('\n'), {
        fontFamily: GAME.MONO,
        fontSize: '17px',
        color: '#dbe7ff',
        align: 'center',
        lineSpacing: 8,
      })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.overlay);

    // --- the decoded transmission ------------------------------------------
    if (complete && level?.signal) {
      const words = level.signal.split(/\s+/);
      const found = data.shards ?? 0;
      const total = Math.max(1, data.shardTotal ?? words.length);
      // Reveal words proportionally to shards found; unrevealed words stay static.
      const reveal = Math.round((found / total) * words.length);
      const decoded = words
        .map((w, i) => (i < reveal ? w : w.replace(/[A-Za-z0-9]/g, '▒')))
        .join(' ');
      this.add
        .text(GAME.WIDTH / 2, 352, `SIGNAL ${found}/${data.shardTotal ?? 0}   "${decoded}"`, {
          fontFamily: GAME.MONO,
          fontSize: '15px',
          color: '#7cffc4',
          align: 'center',
          wordWrap: { width: 820 },
        })
        .setOrigin(0.5)
        .setDepth(DEPTH.overlay);
    }

    if (complete && best) {
      this.add
        .text(
          GAME.WIDTH / 2,
          326,
          `best on this level   ${best.coins} coins  ·  ${best.score} pts`,
          {
            fontFamily: GAME.MONO,
            fontSize: '13px',
            color: '#9fb4cc',
          },
        )
        .setOrigin(0.5)
        .setDepth(DEPTH.overlay);
    }

    if (complete) this.addChapterBadge(data.levelId, Boolean(data.firstClear));
    this.addActions(this.actionsFor(complete, next));
    this.input.keyboard?.on('keydown-ESC', () => this.toSelect());
    this.input.keyboard?.on('keydown-R', () => this.retry());
  }

  private actionsFor(
    complete: boolean,
    next: { id: string; name: string } | undefined,
  ): ResultActions {
    const retry = { label: 'Retry this level', run: () => this.retry() };
    if (complete && this.result.levelId === TOWER_ID) {
      const run = () => this.toStory();
      return {
        primary: { label: "Hear Juno's broadcast", run, highlight: true },
        secondary: retry,
        enter: run,
        footer: 'ENTER  hear the broadcast      R  retry      ESC  level select',
      };
    }
    if (complete && this.result.levelId === HOMECOMING_ID) {
      const run = () => this.toReunion();
      return {
        primary: { label: 'Go home together', run, highlight: true },
        secondary: retry,
        enter: run,
        footer: 'ENTER  go home together      R  retry      ESC  level select',
      };
    }
    if (complete && next) {
      const run = () => this.startNext(next.id);
      return {
        primary: { label: `Next: ${next.name}`, run, highlight: true },
        secondary: retry,
        enter: run,
        footer: 'ENTER  next      R  retry      ESC  level select',
      };
    }
    const toSelect = () => this.toSelect();
    return {
      primary: complete
        ? { label: 'Back to level select', run: toSelect, highlight: false }
        : { label: 'Try again', run: () => this.retry(), highlight: true },
      secondary: { label: 'Level select', run: toSelect },
      enter: complete ? toSelect : () => this.retry(),
      footer: complete ? 'ENTER / ESC  level select      R  retry' : 'ENTER / R  try again      ESC  level select',
    };
  }

  private addActions(actions: ResultActions): void {
    const x = GAME.WIDTH / 2;
    this.buttons = [
      new Button(this, x, 392, actions.primary.label, {
        primary: actions.primary.highlight,
        onClick: actions.primary.run,
      }),
      new Button(this, x, 452, actions.secondary.label, { onClick: actions.secondary.run }),
    ];
    this.add
      .text(x, GAME.HEIGHT - 26, actions.footer, {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: '#c9d6e8',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);
    this.input.keyboard?.on('keydown-ENTER', actions.enter);
  }

  private toStory(): void {
    bus.emit('toast', { text: '' });
    gameState.reset();
    this.scene.start(SCENES.STORY, { kind: 'tower' });
  }

  private toReunion(): void {
    bus.emit('toast', { text: '' });
    gameState.reset();
    this.scene.start(SCENES.REUNION);
  }

  /** The chapter medal for this level, with a little ceremony the first time. */
  private addChapterBadge(levelId: string, firstClear: boolean): void {
    const chapter = chapterFor(levelId);
    if (!chapter) return;
    const x = 150;
    const y = 250;
    const badge = createBadge(this, x, y, chapter, true, 34).setDepth(DEPTH.overlay);
    const label = this.add
      .text(
        x,
        y + 56,
        `CHAPTER ${chapter.number}
${chapter.title}`,
        {
          fontFamily: GAME.MONO,
          fontSize: '12px',
          color: '#ffe9a8',
          align: 'center',
          wordWrap: { width: 190 },
        },
      )
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.overlay);
    if (!firstClear) return;

    const banner = this.add
      .text(x, y - 58, 'CHAPTER UNLOCKED!', {
        fontFamily: GAME.FONT,
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#ffd166',
        stroke: '#0b1220',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay)
      .setAlpha(0);
    badge.setScale(0).setAngle(-200);
    label.setAlpha(0);
    this.tweens.add({
      targets: badge,
      scale: 1,
      angle: 0,
      duration: 700,
      delay: 250,
      ease: 'Back.easeOut',
    });
    this.tweens.add({ targets: [label, banner], alpha: 1, duration: 400, delay: 800 });
    this.tweens.add({
      targets: banner,
      y: y - 64,
      duration: 600,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    this.time.delayedCall(450, () => sfx.shard());
    const sparkle = this.add.particles(x, y, TEX.particle, {
      speed: { min: 60, max: 160 },
      lifespan: 700,
      scale: { start: 0.8, end: 0 },
      tint: [chapter.color, 0xffd166, 0xffffff],
      emitting: false,
    });
    sparkle.setDepth(DEPTH.overlay);
    this.time.delayedCall(700, () => sparkle.explode(24));
  }

  private startNext(levelId: string): void {
    gameState.startLevel(levelId);
    this.scene.start(SCENES.GAME, { levelId });
  }

  private retry(): void {
    gameState.startRun(this.result.levelId);
    this.scene.start(SCENES.GAME, { levelId: this.result.levelId });
  }

  private toSelect(): void {
    bus.emit('toast', { text: '' });
    gameState.reset();
    this.scene.start(SCENES.LEVEL_SELECT);
  }
}
