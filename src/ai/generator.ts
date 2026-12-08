/**
 * Track E (Demo B): Schema-validated procedural winter stages.
 *
 * Calls `askJson()` for a structured level blueprint (name, theme, hidden
 * broadcast signal, and ordered puzzle segments), compiles it into a
 * guaranteed-solvable rectangular `LevelDef`, and verifies the output with
 * `validateLevel()` before returning.
 *
 * When offline, in cooldown, or if the model returns invalid JSON, falls back
 * immediately to a deterministic seeded blueprint generator so the bonus stage
 * always works with zero stalls.
 *
 * Phaser-free so it can be unit-tested in plain Node.
 */
import { askJson } from '@/ai/client';
import { radioOffline } from '@/ai/radio';
import { validateLevel } from '@/utils/validateLevel';
import type { LevelDef, SpawnSpec, ThemeName } from '@/types';

export const GENERATED_LEVEL_ID = 'ai-bonus';

export type SegmentKind =
  | 'gate'
  | 'bridge'
  | 'cage'
  | 'icicles'
  | 'wisp_climb'
  | 'spring_vault';

export interface GeneratedBlueprint {
  name: string;
  theme: Extract<ThemeName, 'snow' | 'frostcave' | 'aurora' | 'frostdusk'>;
  signal: string;
  hint: string;
  segments: SegmentKind[];
}

export interface GeneratedStageResult {
  level: LevelDef;
  source: 'ai' | 'offline';
}

export const generatedState: { source: 'ai' | 'offline' | null } = { source: null };

const VALID_THEMES = new Set<GeneratedBlueprint['theme']>([
  'snow',
  'frostcave',
  'aurora',
  'frostdusk',
]);

const VALID_SEGMENTS = new Set<SegmentKind>([
  'gate',
  'bridge',
  'cage',
  'icicles',
  'wisp_climb',
  'spring_vault',
]);

const GEN_TIMEOUT_MS = 8_000;

const SYSTEM_PROMPT = `You design short winter puzzle-platformer levels for Decodify: The Signal Thaw.
Return JSON with keys:
- "name": 2-3 word atmospheric winter place name
- "theme": one of "snow", "frostcave", "aurora", "frostdusk"
- "signal": 5-7 UPPERCASE words of a mysterious radio transmission from the frozen valley
- "hint": short 1-sentence gameplay tip (max 12 words)
- "segments": array of exactly 4 segment types chosen from ["gate","bridge","cage","icicles","wisp_climb","spring_vault"] with at least 3 distinct types.`;

const FALLBACK_POOL: GeneratedBlueprint[] = [
  {
    name: 'Static Ridge',
    theme: 'aurora',
    signal: 'SIGNAL RELAY SEVEN STILL ON AIR',
    hint: 'Pulse E to melt ice gates and banish frost wisps.',
    segments: ['gate', 'bridge', 'wisp_climb', 'icicles'],
  },
  {
    name: 'Driftwood Pass',
    theme: 'snow',
    signal: 'FOLLOW THE GREEN LIGHT PAST THE FROST',
    hint: 'Cross the ice bridge carefully without pulsing E on top.',
    segments: ['cage', 'bridge', 'spring_vault', 'icicles'],
  },
  {
    name: 'Echo Cavern',
    theme: 'frostcave',
    signal: 'THE STORM CANNOT FREEZE OUR VOICES',
    hint: 'Keep moving beneath icicles and thaw cages from outside.',
    segments: ['icicles', 'cage', 'wisp_climb', 'gate'],
  },
  {
    name: 'Amber Outpost',
    theme: 'frostdusk',
    signal: 'KEEP THE LANTERN LIT UNTIL DAWN',
    hint: 'Hit the spring at full speed to claim the upper shard.',
    segments: ['gate', 'spring_vault', 'bridge', 'cage'],
  },
];

let fallbackCursor = 0;

/** Strict runtime guard for untrusted model JSON. */
export function isBlueprint(value: unknown): value is GeneratedBlueprint {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const v = value as Record<string, unknown>;
  if (typeof v.name !== 'string' || v.name.trim().length < 2) return false;
  if (typeof v.theme !== 'string' || !VALID_THEMES.has(v.theme as GeneratedBlueprint['theme'])) {
    return false;
  }
  if (typeof v.signal !== 'string' || v.signal.trim().length < 6) return false;
  if (typeof v.hint !== 'string' || v.hint.trim().length < 4) return false;
  if (!Array.isArray(v.segments) || v.segments.length < 3 || v.segments.length > 5) return false;
  return v.segments.every(
    (s) => typeof s === 'string' && VALID_SEGMENTS.has(s as SegmentKind),
  );
}

/** Pick a deterministic offline blueprint, cycling through varied templates. */
export function fallbackBlueprint(seed?: number): GeneratedBlueprint {
  const index =
    typeof seed === 'number'
      ? Math.abs(Math.floor(seed)) % FALLBACK_POOL.length
      : fallbackCursor++ % FALLBACK_POOL.length;
  return FALLBACK_POOL[index];
}

/**
 * Compile a validated blueprint into a rectangular, guaranteed-solvable
 * `LevelDef` (height = 17 rows, ground at rows 15–16).
 */
export function compileBlueprint(bp: GeneratedBlueprint, source: 'ai' | 'offline'): LevelDef {
  const H = 17;
  const SEG_W = 16;
  const START_W = 10;
  const END_W = 10;
  const segments = bp.segments.slice(0, 4);
  const W = START_W + segments.length * SEG_W + END_W;

  const grid: string[][] = Array.from({ length: H }, () => Array<string>(W).fill('.'));
  const objects: SpawnSpec[] = [];

  const set = (x: number, y: number, ch: string) => {
    if (x >= 0 && x < W && y >= 0 && y < H) grid[y][x] = ch;
  };
  const fillGround = (x0: number, x1: number) => {
    for (let x = x0; x < x1; x++) {
      set(x, 15, '#');
      set(x, 16, '#');
    }
  };

  // Start pad
  fillGround(0, START_W);
  objects.push({
    type: 'npc.keeper',
    x: 5,
    y: 14,
    texture: 'npc-vee',
    name: 'Operator Vee',
    lines: [
      `Picking up a ${source === 'ai' ? 'live' : 'cached'} signal echo: ${bp.name}.`,
      bp.hint.trim().slice(0, 88),
    ],
  });
  objects.push({ type: 'coin', x: 7, y: 14 }, { type: 'coin', x: 8, y: 14 });

  // Place exactly 3 Signal Shards across segments 0, 2, and 3 (or last 3).
  const shardSegs = new Set<number>(
    segments.length >= 4 ? [0, 1, 3] : segments.map((_, i) => i).slice(0, 3),
  );

  segments.forEach((kind, idx) => {
    const ox = START_W + idx * SEG_W;
    fillGround(ox, ox + SEG_W);

    // Mid-level checkpoint at the start of segment 2.
    if (idx === 2) {
      objects.push({ type: 'checkpoint', x: ox + 1, y: 14 });
    }

    const wantShard = shardSegs.has(idx);

    switch (kind) {
      case 'gate': {
        // Ice wall topped by solid ceiling, plus an elevated coin/shard ledge.
        for (let y = 5; y <= 11; y++) {
          set(ox + 6, y, '#');
          set(ox + 7, y, '#');
        }
        for (let y = 12; y <= 14; y++) {
          set(ox + 6, y, 'I');
          set(ox + 7, y, 'I');
        }
        for (let x = ox + 10; x <= ox + 13; x++) set(x, 12, '=');
        objects.push(
          { type: 'coin', x: ox + 3, y: 14 },
          { type: 'coin', x: ox + 4, y: 14 },
          { type: 'enemy.walker', x: ox + 12, y: 14 },
          wantShard
            ? { type: 'shard', x: ox + 11, y: 11 }
            : { type: 'coin', x: ox + 11, y: 11 },
        );
        break;
      }

      case 'bridge': {
        // 5-tile ice bridge over spikes + floating coins/shard above.
        for (let x = ox + 5; x <= ox + 9; x++) {
          set(x, 15, 'I');
          set(x, 16, '^');
        }
        objects.push(
          { type: 'coin', x: ox + 6, y: 13 },
          wantShard
            ? { type: 'shard', x: ox + 7, y: 12 }
            : { type: 'coin', x: ox + 7, y: 13 },
          { type: 'coin', x: ox + 8, y: 13 },
          { type: 'enemy.wisp', x: ox + 12, y: 13, range: 2 },
        );
        break;
      }

      case 'cage': {
        // 5x4 ice cage enclosing a shard or coin cache, guarded by a walker.
        for (let x = ox + 5; x <= ox + 9; x++) set(x, 11, 'I');
        for (let y = 12; y <= 14; y++) {
          set(ox + 5, y, 'I');
          set(ox + 9, y, 'I');
        }
        objects.push(
          wantShard
            ? { type: 'shard', x: ox + 7, y: 13 }
            : { type: 'coin', x: ox + 7, y: 13 },
          { type: 'coin', x: ox + 6, y: 14 },
          { type: 'coin', x: ox + 8, y: 14 },
          { type: 'enemy.walker', x: ox + 13, y: 14 },
        );
        break;
      }

      case 'icicles': {
        // Solid ceiling slab with 3 rhythmic falling icicles.
        for (let x = ox + 3; x <= ox + 13; x++) set(x, 8, '#');
        objects.push(
          { type: 'hazard.icicle', x: ox + 5, y: 9 },
          { type: 'hazard.icicle', x: ox + 8, y: 9 },
          { type: 'hazard.icicle', x: ox + 11, y: 9 },
          { type: 'coin', x: ox + 6, y: 14 },
          wantShard
            ? { type: 'shard', x: ox + 9, y: 14 }
            : { type: 'coin', x: ox + 9, y: 14 },
          { type: 'coin', x: ox + 12, y: 14 },
        );
        break;
      }

      case 'wisp_climb': {
        // Two stepped one-way shelves guarded by a Frost Wisp.
        for (let x = ox + 3; x <= ox + 6; x++) set(x, 12, '=');
        for (let x = ox + 8; x <= ox + 12; x++) set(x, 9, '=');
        objects.push(
          { type: 'enemy.wisp', x: ox + 8, y: 10, range: 2 },
          { type: 'coin', x: ox + 4, y: 11 },
          { type: 'coin', x: ox + 5, y: 11 },
          wantShard
            ? { type: 'shard', x: ox + 10, y: 8 }
            : { type: 'coin', x: ox + 10, y: 8 },
          { type: 'enemy.walker', x: ox + 13, y: 14 },
        );
        break;
      }

      case 'spring_vault': {
        // Spring launching onto a high shelf (6 tiles up, within 8-tile reach).
        set(ox + 4, 14, 'S');
        for (let x = ox + 6; x <= ox + 12; x++) set(x, 8, '=');
        objects.push(
          { type: 'enemy.wisp', x: ox + 10, y: 7, range: 2 },
          { type: 'coin', x: ox + 7, y: 7 },
          wantShard
            ? { type: 'shard', x: ox + 9, y: 7 }
            : { type: 'coin', x: ox + 9, y: 7 },
          { type: 'coin', x: ox + 11, y: 7 },
        );
        break;
      }
    }
  });

  // End pad + Goal
  const endX = START_W + segments.length * SEG_W;
  fillGround(endX, W);
  objects.push(
    { type: 'coin', x: endX + 2, y: 14 },
    { type: 'coin', x: endX + 3, y: 14 },
    { type: 'goal', x: W - 3, y: 14 },
  );

  const cleanName = bp.name.trim().slice(0, 26);
  const cleanSignal = bp.signal
    .toUpperCase()
    .replace(/[^A-Z0-9' ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 48);

  return {
    id: GENERATED_LEVEL_ID,
    world: 2,
    name: `${cleanName} (${source === 'ai' ? 'AI' : 'Offline'})`,
    theme: bp.theme,
    playerStart: { x: 2, y: 13 },
    legend: {
      '#': 'solid',
      '=': 'oneway',
      '^': 'spike',
      I: 'ice',
      S: 'spring',
    },
    hint: bp.hint.trim().slice(0, 88),
    signal: cleanSignal || 'SIGNAL ECHO DECODED THROUGH THE STATIC',
    map: grid.map((row) => row.join('')),
    objects,
  };
}

type AskJsonFn = typeof askJson;

function withTimeout<T>(promise: Promise<T | null>, ms: number): Promise<T | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), ms);
    promise.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      () => {
        clearTimeout(timer);
        resolve(null);
      },
    );
  });
}

/**
 * Generate a validated bonus stage via AI (`askJson`), falling back cleanly to
 * a deterministic seeded blueprint when offline, slow, or invalid.
 */
export async function generateBonusStage(
  ask: AskJsonFn = askJson,
  seed?: number,
): Promise<GeneratedStageResult> {
  let blueprint: GeneratedBlueprint | null = null;
  let source: 'ai' | 'offline' = 'offline';

  if (!radioOffline()) {
    const prompt = `Invent a fresh winter bonus signal sector (seed ${seed ?? Date.now() % 997}). Reply with JSON only.`;
    const candidate = await withTimeout(
      ask(prompt, isBlueprint, {
        system: SYSTEM_PROMPT,
        temperature: 0.9,
        maxTokens: 220,
      }),
      GEN_TIMEOUT_MS,
    );
    if (candidate) {
      const compiled = compileBlueprint(candidate, 'ai');
      if (validateLevel(compiled).errors.length === 0) {
        blueprint = candidate;
        source = 'ai';
      }
    }
  }

  const finalBp = blueprint ?? fallbackBlueprint(seed);
  const level = compileBlueprint(finalBp, source);
  // Final safety assertion: every returned stage must pass validateLevel().
  const report = validateLevel(level);
  if (report.errors.length > 0) {
    const safe = compileBlueprint(fallbackBlueprint(0), 'offline');
    generatedState.source = 'offline';
    return { level: safe, source: 'offline' };
  }

  generatedState.source = source;
  return { level, source };
}
