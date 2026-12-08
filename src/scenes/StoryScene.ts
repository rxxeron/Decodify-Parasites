import Phaser from 'phaser';
import { GAME, SCENES } from '@/config/game';
import { resolveTheme } from '@/config/theme';
import { createBackground, createWeather } from '@/core/background';
import { gameState } from '@/systems/GameState';
import { sfx } from '@/systems/Sfx';

/** The final level, played right after Juno's live answer. */
const HOMECOMING_ID = '2-4';

/**
 * "The Last Broadcast": the story cards shown before the first level and after
 * the Tower. Plain text pages, typed out like a radio transmission. Space,
 * Enter or a click advances; Esc skips. Always ends at level select.
 */

export type StoryKind = 'intro' | 'tower';

interface Page {
  text: string;
  /** Who is speaking; changes the colour. */
  voice?: 'juno' | 'vee';
}

export const STORY_PAGES: Record<StoryKind, Page[]> = {
  intro: [
    { text: 'The night the storm came, the broadcast tower on the ridge went silent.' },
    {
      text: "Juno, the tower's radio keeper, sent one last message. Then the signal froze and shattered across the valley.",
    },
    { text: 'His sister Vee has been listening to static ever since.', voice: 'vee' },
    { text: 'You are the courier. Climb to the tower. Bring back his words.' },
  ],
  tower: [
    { text: 'The last shard thaws. The tower hums. A voice comes through the static...' },
    {
      text: '"Vee, the storm is coming in fast. I kept the warning on the air. You got everyone home. Now go home too."',
      voice: 'juno',
    },
    { text: 'The recording ends. Then, under the hiss, something else. A live voice.' },
    {
      text: `"...Vee? It's me. The radio room just thawed. I'm okay. I'm coming down."`,
      voice: 'juno',
    },
    { text: 'JUNO! Courier, please. Bring him home.', voice: 'vee' },
  ],
};

/** The intro plays once per browser, the first time someone presses Play. */
const INTRO_SEEN_KEY = 'decodify.story.intro.v1';

/** Fallback for this session when localStorage is unavailable. */
let introSeenThisSession = false;

export function introSeen(): boolean {
  if (introSeenThisSession) return true;
  try {
    return window.localStorage.getItem(INTRO_SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

function markIntroSeen(): void {
  introSeenThisSession = true;
  try {
    window.localStorage.setItem(INTRO_SEEN_KEY, '1');
  } catch {
    /* storage is optional */
  }
}

const VOICE_COLOR: Record<string, string> = {
  juno: '#7cffc4',
  vee: '#ffd59a',
  narrator: '#eaf3ff',
};

const TYPE_MS = 28;

export class StoryScene extends Phaser.Scene {
  private kind: StoryKind = 'intro';
  private page = 0;
  private body!: Phaser.GameObjects.Text;
  private prompt!: Phaser.GameObjects.Text;
  private typing?: Phaser.Time.TimerEvent;
  private shown = '';
  private target = '';
  private done = false;

  constructor() {
    super(SCENES.STORY);
  }

  init(data: { kind?: StoryKind }): void {
    this.kind = data.kind ?? 'intro';
    this.page = 0;
    this.done = false;
  }

  create(): void {
    const ending = this.kind === 'tower';
    const theme = resolveTheme(ending ? 'aurora' : 'frostdusk');
    createBackground(this, theme, GAME.WIDTH);
    createWeather(this, theme);

    // A dark veil that lifts during the ending, like the sky clearing.
    const veil = this.add.rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, 0x050a14, 0.72).setOrigin(0);

    this.add
      .text(GAME.WIDTH / 2, 70, ending ? 'THE LAST BROADCAST' : 'DECODIFY · THE LAST BROADCAST', {
        fontFamily: GAME.MONO,
        fontSize: '14px',
        color: '#9fb4cc',
        letterSpacing: 3,
      })
      .setOrigin(0.5);

    this.body = this.add
      .text(GAME.WIDTH / 2, GAME.HEIGHT / 2 - 10, '', {
        fontFamily: GAME.FONT,
        fontSize: '24px',
        color: VOICE_COLOR.narrator,
        align: 'center',
        lineSpacing: 10,
        wordWrap: { width: 680 },
      })
      .setOrigin(0.5);

    this.prompt = this.add
      .text(GAME.WIDTH / 2, GAME.HEIGHT - 40, 'SPACE  continue      ESC  skip', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: '#c9d6e8',
      })
      .setOrigin(0.5)
      .setAlpha(0);

    if (ending) {
      this.tweens.add({ targets: veil, alpha: 0.25, duration: 9000, ease: 'Sine.easeInOut' });
    }

    this.input.keyboard?.on('keydown-SPACE', (e: KeyboardEvent) => {
      // Held keys auto-repeat; act once per press.
      if (!e.repeat) this.advance();
    });
    this.input.keyboard?.on('keydown-ENTER', (e: KeyboardEvent) => {
      // Held keys auto-repeat; act once per press.
      if (!e.repeat) this.advance();
    });
    this.input.keyboard?.on('keydown-ESC', () => this.finish());
    this.input.on('pointerdown', () => this.advance());

    this.showPage();
  }

  private showPage(): void {
    const page = STORY_PAGES[this.kind][this.page];
    if (!page) return;
    this.body.setColor(VOICE_COLOR[page.voice ?? 'narrator']);
    this.body.setFontStyle(page.voice === 'juno' ? 'italic' : 'normal');
    this.target = page.text;
    this.shown = '';
    this.body.setText('');
    this.prompt.setAlpha(0);
    this.typing?.remove();
    this.typing = this.time.addEvent({
      delay: TYPE_MS,
      repeat: this.target.length - 1,
      callback: () => {
        this.shown = this.target.slice(0, this.shown.length + 1);
        this.body.setText(this.shown);
        if (this.shown.length % 3 === 0 && this.shown.at(-1) !== ' ') sfx.blip();
        if (this.shown.length >= this.target.length) this.prompt.setAlpha(1);
      },
    });
  }

  private advance(): void {
    if (this.done) return;
    // First press finishes the typing; the next one turns the page.
    if (this.shown.length < this.target.length) {
      this.typing?.remove();
      this.shown = this.target;
      this.body.setText(this.shown);
      this.prompt.setAlpha(1);
      return;
    }
    this.page += 1;
    if (this.page >= STORY_PAGES[this.kind].length) this.finish();
    else this.showPage();
  }

  private finish(): void {
    if (this.done) return;
    this.done = true;
    this.typing?.remove();
    if (this.kind === 'intro') markIntroSeen();
    else sfx.win();
    this.cameras.main.fadeOut(450, 5, 10, 20);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      if (this.kind === 'tower') {
        // Juno answered: straight into the final level to bring him home.
        gameState.startRun(HOMECOMING_ID);
        this.scene.start(SCENES.GAME, { levelId: HOMECOMING_ID });
      } else {
        this.scene.start(SCENES.LEVEL_SELECT);
      }
    });
  }
}
