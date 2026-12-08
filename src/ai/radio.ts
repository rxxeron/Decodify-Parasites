/**
 * The Radio Operator: an AI-voiced NPC that reacts to how the run is going,
 * plus adaptive hints when the player keeps dying in the same spot.
 *
 * Design rules (see docs/AI.md and README "AI behaviour"):
 *  - Deterministic, hand-written fallback lines are shown IMMEDIATELY.
 *  - The model call runs in the background with a short timeout; if it
 *    returns something valid it replaces the fallback, otherwise nothing
 *    changes. The game never waits on it.
 *  - After a failure the radio stays "offline" for a cool-down so a dead
 *    gateway is not hammered every restart.
 *
 * Everything in this file is Phaser-free so it can be unit-tested.
 */
import { askLines } from './client';

export interface OperatorContext {
  levelId: string;
  levelName: string;
  theme: string;
  deaths: number;
  seconds: number;
  shardTotal: number;
  /** Optional level hint used as flavour for the model. */
  hint?: string;
}

export type LinesSource = 'ai' | 'offline';

export interface OperatorReply {
  lines: string[];
  source: LinesSource;
}

type AskLinesFn = (prompt: string, options?: { system?: string; temperature?: number }) => Promise<string[] | null>;

/** Model replies longer than this are trimmed; dialogue bubbles are small. */
const MAX_LINE = 90;
const MAX_LINES = 3;
/** The game-side deadline. Shorter than the client's 25 s hard timeout. */
export const RADIO_TIMEOUT_MS = 15000;
/** After a failed call, skip the network for this long. */
const OFFLINE_COOLDOWN_MS = 60_000;

let offlineUntil = 0;

/** Last known radio status, so a HUD that starts late can show it. */
export const radioState: { source: LinesSource | 'connecting' } = { source: 'connecting' };

export const OPERATOR_NAME = 'Operator Vee';

const SYSTEM = `You are Operator Vee, a warm, slightly wry radio operator in a winter
platformer called Decodify. A courier is climbing to a frozen broadcast tower,
melting ice with a Thaw Lantern (E key) and collecting green Signal Shards.
Speak over the radio in short lines. Never mention being an AI. No emojis.`;

/* ------------------------------------------------------------- fallbacks */

/**
 * Deterministic lines used offline (and shown first even when online).
 * Chosen from the same context the model would get, so the operator still
 * feels reactive without a network.
 */
export function fallbackOperatorLines(ctx: OperatorContext): string[] {
  const lines: string[] = [];

  if (ctx.deaths === 0) {
    lines.push(`Vee here. ${ctx.levelName} is quiet on my end. Go easy.`);
  } else if (ctx.deaths < 3) {
    lines.push(`Lost your signal ${ctx.deaths} time${ctx.deaths === 1 ? '' : 's'}. Shake it off.`);
  } else if (ctx.deaths < 6) {
    lines.push(`${ctx.deaths} drops so far. Slow down and read the ice.`);
  } else {
    lines.push(`${ctx.deaths} tries. Stubborn. I like stubborn.`);
  }

  if (ctx.shardTotal > 0) {
    lines.push(`${ctx.shardTotal} shards hide here. Each one thaws a word.`);
  }

  if (ctx.seconds > 240) lines.push('No rush. The tower has waited all winter.');
  else lines.push('Press E to pulse the lantern. Ice melts, then refreezes.');

  return lines.slice(0, MAX_LINES);
}

/**
 * Static hints per level, keyed by where the player keeps dying. `from` is a
 * tile column for side-scrolling levels and a tile row for vertical ones (see
 * GameScene.deathKey). The last entry with `from <= key` wins.
 */
const HINTS: Record<string, Array<{ from: number; text: string }>> = {
  '2-1': [
    { from: 0, text: 'Stand right against the ice gate, then press E.' },
    { from: 24, text: 'Melting the bridge drops you on spikes. Just walk across.' },
    { from: 44, text: 'The cage melts from outside. Grab the shard before it refreezes.' },
    { from: 54, text: 'Icicles drop after a short shake. Step in, step back, then run.' },
  ],
  '2-2': [
    { from: 0, text: 'Keep moving under the icicles. Stopping is what gets you hit.' },
    { from: 30, text: 'Wisps cannot be stomped. Pulse E when one drifts close.' },
    { from: 45, text: 'Do not press E while you are standing on the ice bridge.' },
    { from: 63, text: 'Hit the spring and steer right to reach the high shelf.' },
    { from: 75, text: 'Last icicle run. Do not stop until you reach the beacon.' },
  ],
  '2-3': [
    { from: 0, text: 'Pulse the wisp away first, then take the right-hand ledges.' },
    { from: 14, text: 'Wisps patrol this floor. Pulse first, then climb the left side.' },
    { from: 26, text: 'Stand under the hatch, pulse, jump through, drift to the side.' },
  ],
};

export function fallbackHint(levelId: string, key: number): string {
  const list = HINTS[levelId];
  if (!list || list.length === 0) {
    return 'Watch the pattern once before you jump. Timing beats speed.';
  }
  let pick = list[0].text;
  for (const entry of list) if (entry.from <= key) pick = entry.text;
  return pick;
}

/* -------------------------------------------------------------- sanitise */

/** Clean untrusted model output into short, safe dialogue lines. */
export function sanitizeLines(raw: string[] | null | undefined): string[] {
  if (!raw) return [];
  return raw
    .map((line) =>
      line
        .replace(/^["'“”\s]+|["'“”\s]+$/g, '')
        .replace(/^(operator\s+)?vee\s*:\s*/i, '')
        .replace(/\s+/g, ' ')
        .trim(),
    )
    .filter((line) => line.length >= 3)
    .map((line) => (line.length > MAX_LINE ? `${line.slice(0, MAX_LINE - 1).trimEnd()}…` : line))
    .slice(0, MAX_LINES);
}

/* ------------------------------------------------------------- prompts */

export function operatorPrompt(ctx: OperatorContext): string {
  const pace = ctx.seconds > 240 ? 'slow and careful' : ctx.seconds > 90 ? 'steady' : 'fast';
  return `The courier just entered "${ctx.levelName}" (${ctx.theme} area).
They have lost the signal (died) ${ctx.deaths} times here. Their pace is ${pace}.
This area hides ${ctx.shardTotal} Signal Shards.${ctx.hint ? `\nLevel tip: ${ctx.hint}` : ''}
Write exactly 3 short radio lines (max 12 words each) reacting to this. One line per row.`;
}

export function hintPrompt(levelName: string, zoneHint: string, deaths: number): string {
  return `The courier has died ${deaths} times at the same spot in "${levelName}".
The known solution there is: "${zoneHint}"
Rephrase that solution as ONE encouraging radio line, max 16 words.`;
}

/* --------------------------------------------------------------- calls */

function withDeadline<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      () => {
        clearTimeout(timer);
        resolve(null);
      },
    );
  });
}

/** True while the radio is skipping the network after a failure. */
export function radioOffline(now = Date.now()): boolean {
  return now < offlineUntil;
}

/** Test helper. */
export function resetRadio(): void {
  offlineUntil = 0;
}

async function tryLines(prompt: string, ask: AskLinesFn): Promise<string[] | null> {
  if (radioOffline()) return null;
  const raw = await withDeadline(ask(prompt, { system: SYSTEM, temperature: 0.8 }), RADIO_TIMEOUT_MS);
  const lines = sanitizeLines(raw);
  if (lines.length === 0) {
    offlineUntil = Date.now() + OFFLINE_COOLDOWN_MS;
    return null;
  }
  return lines;
}

/**
 * Get operator lines. Never throws, never rejects. Resolves to the model's
 * lines (`source: 'ai'`) or the deterministic fallback (`source: 'offline'`).
 */
export async function getOperatorLines(
  ctx: OperatorContext,
  ask: AskLinesFn = askLines,
): Promise<OperatorReply> {
  const lines = await tryLines(operatorPrompt(ctx), ask);
  return lines ? { lines, source: 'ai' } : { lines: fallbackOperatorLines(ctx), source: 'offline' };
}

/** Get an adaptive hint for a zone the player keeps dying in. */
export async function getStuckHint(
  levelId: string,
  levelName: string,
  key: number,
  deaths: number,
  ask: AskLinesFn = askLines,
): Promise<{ text: string; source: LinesSource }> {
  const base = fallbackHint(levelId, key);
  const lines = await tryLines(hintPrompt(levelName, base, deaths), ask);
  return lines?.[0] ? { text: lines[0], source: 'ai' } : { text: base, source: 'offline' };
}
