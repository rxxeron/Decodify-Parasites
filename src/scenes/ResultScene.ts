import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { bus } from '@/core/EventBus';
import { getLevel, nextLevel, registerLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { save } from '@/systems/SaveManager';
import { Button } from '@/ui/Button';
import { createBadge } from '@/ui/Badge';
import { chapterFor } from '@/content/chapters';
import { GENERATED_LEVEL_ID, generateBonusStage } from '@/ai/generator';
import { formatTime } from '@/utils/math';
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
  private generating = false;

  constructor() {
    super(SCENES.RESULT);
  }

  create(data: RunResult): void {
    this.result = data;
    this.generating = false;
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

    const timeLine = data.timeMs ? `Time              ${formatTime(data.timeMs)}` : null;
    const lines = complete
      ? [
          `Coins collected   ${data.coins}`,
          `Score             ${data.score}`,
          `Lives remaining   ${data.lives}`,
          ...(timeLine ? [timeLine] : []),
        ]
      : [`Coins collected   ${data.coins}`, `Score             ${data.score}`];

    this.add
      .text(GAME.WIDTH / 2, 200, lines.join('\n'), {
        fontFamily: GAME.MONO,
        fontSize: '16px',
        color: '#dbe7ff',
        align: 'center',
        lineSpacing: 6,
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
        .text(GAME.WIDTH / 2, 346, `SIGNAL ${found}/${data.shardTotal ?? 0}   "${decoded}"`, {
          fontFamily: GAME.MONO,
          fontSize: '15px',
          color: '#7cffc4',
          align: 'center',
          wordWrap: { width: 820 },
        })
        .setOrigin(0.5)
        .setDepth(DEPTH.overlay);
    }

    if (complete && best && data.levelId !== GENERATED_LEVEL_ID) {
      const bestTime = best.timeMs ? `  ·  fastest ${formatTime(best.timeMs)}` : '';
      this.add
        .text(
          GAME.WIDTH / 2,
          318,
          `best on this level   ${best.coins} coins  ·  ${best.score} pts${bestTime}`,
          {
            fontFamily: GAME.MONO,
            fontSize: '13px',
            color: '#9fb4cc',
          },
        )
        .setOrigin(0.5)
        .setDepth(DEPTH.overlay);
    } else if (complete && data.generatedSource) {
      this.add
        .text(
          GAME.WIDTH / 2,
          318,
          data.generatedSource === 'ai'
            ? '⚡ AI-generated & schema-validated bonus sector'
            : '⚡ Offline procedural bonus sector (validated fallback)',
          {
            fontFamily: GAME.MONO,
            fontSize: '13px',
            color: '#7cffc4',
          },
        )
        .setOrigin(0.5)
        .setDepth(DEPTH.overlay);
    }

    if (complete) this.addChapterBadge(data.levelId, Boolean(data.firstClear));
    this.addActions(this.actionsFor(complete, next));
    this.input.keyboard?.on('keydown-ESC', (e: KeyboardEvent) => {
      if (!e.repeat) this.toSelect();
    });
    this.input.keyboard?.on('keydown-R', (e: KeyboardEvent) => {
      if (!e.repeat) this.retry();
    });
    if (data.levelId === GENERATED_LEVEL_ID) {
      this.input.keyboard?.on('keydown-G', (e: KeyboardEvent) => {
        if (!e.repeat) void this.generateAnother();
      });
    }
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
    if (complete && this.result.levelId === GENERATED_LEVEL_ID) {
      const run = () => void this.generateAnother();
      return {
        primary: { label: '⚡ Generate another bonus stage', run, highlight: true },
        secondary: { label: 'Level select', run: () => this.toSelect() },
        enter: run,
        footer: 'ENTER / G  new bonus stage      R  retry      ESC  level select',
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
      new Button(this, x, 396, actions.primary.label, {
        primary: actions.primary.highlight,
        onClick: actions.primary.run,
      }),
      new Button(this, x, 454, actions.secondary.label, { onClick: actions.secondary.run }),
    ];
    this.add
      .text(x, GAME.HEIGHT - 26, actions.footer, {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: '#c9d6e8',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);
    this.input.keyboard?.on('keydown-ENTER', (e: KeyboardEvent) => {
      if (!e.repeat) actions.enter();
    });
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

  private async generateAnother(): Promise<void> {
    if (this.generating) return;
    this.generating = true;
    const { level } = await generateBonusStage();
    if (!this.scene.isActive()) return;
    registerLevel(level);
    gameState.startRun(level.id);
    this.scene.start(SCENES.GAME, { levelId: level.id });
  }

  private toSelect(): void {
    bus.emit('toast', { text: '' });
    gameState.reset();
    this.scene.start(SCENES.LEVEL_SELECT);
  }
}
