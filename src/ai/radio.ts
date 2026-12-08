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

type AskLinesFn = (
  prompt: string,
  options?: { system?: string; temperature?: number; maxTokens?: number },
) => Promise<string[] | null>;

/** Reply caps: three short lines, or a single line. */
const LINES_TOKENS = 120;
const ONE_LINE_TOKENS = 60;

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

const SYSTEM = `You are Operator Vee, radio operator in the winter game Decodify.
Your younger brother Juno ran the frozen broadcast tower and went silent the night the signal froze.
A courier is climbing to the tower; each Signal Shard thaws part of Juno's last broadcast.
You are warm and wry, but worried for him. Short radio lines only. No emojis, no quotes, never mention AI.`;

/** Vee's story beat for each level: her worry for Juno grows as the courier climbs. */
export const STORY_BEATS: Record<string, string> = {
  '1-1': 'Juno ran the tower radio. He went quiet the night it froze.',
  '1-2': 'If his last broadcast is up there, I need to hear it.',
  '2-1': 'The shards are his voice, courier. Every one thaws more of it.',
  '2-2': 'I heard him in the static just now. Keep going. Please.',
  '2-3': "Top of the tower. Whatever he said, I'm ready.",
  '2-4': "He's alive. He's really alive. Bring him home to me, courier.",
};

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

  const beat = STORY_BEATS[ctx.levelId];
  if (beat) lines.push(beat);

  // One closing line, so the three-line cap never drops the lantern tip.
  const shards = ctx.shardTotal > 0 ? `${ctx.shardTotal} shards hide here. ` : '';
  if (ctx.seconds > 240) lines.push(`${shards}No rush. The tower has waited all winter.`);
  else lines.push(`${shards}Press E to pulse the lantern: ice melts, then refreezes.`);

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
  '2-4': [
    { from: 0, text: 'Take the pits at a run. Juno will follow your path.' },
    { from: 30, text: "Walk the ice bridge, don't pulse on it. Melt it and you drop onto spikes." },
    { from: 40, text: 'Run off the very edge of the raised step to clear the next gap.' },
    { from: 53, text: 'Let the wisp drift near the ice gate, then one pulse clears both.' },
    { from: 60, text: 'Hit the spring and steer for the high shelf to grab the shard.' },
    { from: 72, text: 'Icicles drop after a short shake. Step in, step back, then run.' },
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
  return `Level "${ctx.levelName}". Deaths here: ${ctx.deaths}. Pace: ${pace}. Shards hidden: ${ctx.shardTotal}.
${
  STORY_BEATS[ctx.levelId]
    ? `Story beat to convey in one line: ${STORY_BEATS[ctx.levelId]}
`
    : ''
}Write 3 radio lines reacting to this, max 12 words each, one per row.`;
}

export function hintPrompt(levelName: string, zoneHint: string, deaths: number): string {
  return `The courier died ${deaths} times at one spot in "${levelName}". The fix: "${zoneHint}"
Rephrase the fix as one encouraging line, max 16 words.`;
}

/* --------------------------------------------------------------- calls */

/** Resolved by withDeadline when the deadline passes before the call settles. */
const TIMED_OUT = Symbol('timed out');

function withDeadline<T>(promise: Promise<T>, ms: number): Promise<T | null | typeof TIMED_OUT> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(TIMED_OUT), ms);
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

async function tryLines(
  prompt: string,
  ask: AskLinesFn,
  maxTokens = LINES_TOKENS,
  deadlineMs = RADIO_TIMEOUT_MS,
): Promise<string[] | null> {
  if (radioOffline()) return null;
  const raw = await withDeadline(
    ask(prompt, { system: SYSTEM, temperature: 0.8, maxTokens }),
    deadlineMs,
  );
  // A short-deadline miss (shard reactions) only means the model was slow;
  // it must not take the whole radio offline. Real failures still do.
  if (raw === TIMED_OUT && deadlineMs < RADIO_TIMEOUT_MS) return null;
  const lines = sanitizeLines(raw === TIMED_OUT ? null : raw);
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
  const lines = await tryLines(hintPrompt(levelName, base, deaths), ask, ONE_LINE_TOKENS);
  return lines?.[0] ? { text: lines[0], source: 'ai' } : { text: base, source: 'offline' };
}

/* ---------------------------------------------------------- shard lines */

/** Deadline for a shard reaction: late replies are dropped, not queued. */
export const SHARD_LINE_DEADLINE_MS = 4000;

/** Cached reaction to picking up a Signal Shard. Always available. */
export function fallbackShardLine(found: number, total: number): string {
  if (total > 0 && found >= total)
    return 'That is every shard here. The whole message is coming through!';
  if (found === 1) return 'First shard! I can hear a word under the static.';
  return `Shard ${found} of ${total}. The signal is getting clearer.`;
}

export function shardPrompt(levelName: string, found: number, total: number): string {
  return `In "${levelName}" the courier just found Signal Shard ${found} of ${total}.
Write one excited radio line, max 12 words.`;
}

/** Live reaction to a shard pickup, or null when the radio is offline or slow. */
export async function getShardLine(
  levelName: string,
  found: number,
  total: number,
  ask: AskLinesFn = askLines,
): Promise<string | null> {
  const lines = await tryLines(
    shardPrompt(levelName, found, total),
    ask,
    ONE_LINE_TOKENS,
    SHARD_LINE_DEADLINE_MS,
  );
  return lines?.[0] ?? null;
}
