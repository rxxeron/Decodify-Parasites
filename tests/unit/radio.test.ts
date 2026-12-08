import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  fallbackHint,
  fallbackOperatorLines,
  STORY_BEATS,
  getOperatorLines,
  getStuckHint,
  radioOffline,
  resetRadio,
  fallbackShardLine,
  getShardLine,
  sanitizeLines,
  type OperatorContext,
} from '@/ai/radio';

const ctx: OperatorContext = {
  levelId: '2-1',
  levelName: 'Frozen Creek',
  theme: 'snow',
  deaths: 0,
  seconds: 10,
  shardTotal: 3,
};

beforeEach(() => resetRadio());

describe('Radio Operator offline fallback', () => {
  it('reacts to deaths without a network', () => {
    expect(fallbackOperatorLines(ctx)[0]).toContain('Frozen Creek');
    expect(fallbackOperatorLines({ ...ctx, deaths: 4 })[0]).toContain('4 drops');
    expect(fallbackOperatorLines(ctx).length).toBeLessThanOrEqual(3);
  });

  it('falls back when the model returns null (gateway offline)', async () => {
    const ask = vi.fn().mockResolvedValue(null);
    const reply = await getOperatorLines(ctx, ask);
    expect(reply.source).toBe('offline');
    expect(reply.lines).toEqual(fallbackOperatorLines(ctx));
  });

  it('falls back when the model throws', async () => {
    const ask = vi.fn().mockRejectedValue(new Error('network down'));
    const reply = await getOperatorLines(ctx, ask);
    expect(reply.source).toBe('offline');
  });

  it('stops calling a dead gateway for a cool-down', async () => {
    const ask = vi.fn().mockResolvedValue(null);
    await getOperatorLines(ctx, ask);
    expect(radioOffline()).toBe(true);
    await getOperatorLines(ctx, ask);
    expect(ask).toHaveBeenCalledTimes(1);
  });

  it('uses sanitised AI lines when the model answers', async () => {
    const ask = vi.fn().mockResolvedValue(['"Operator Vee: Hello courier"', 'Mind the ice.', 'x', 'Go.', 'Extra']);
    const reply = await getOperatorLines(ctx, ask);
    expect(reply.source).toBe('ai');
    expect(reply.lines[0]).toBe('Hello courier');
    expect(reply.lines.length).toBeLessThanOrEqual(3);
  });
});

describe('adaptive hints', () => {
  it('picks the hint for where the player keeps dying', () => {
    expect(fallbackHint('2-1', 2)).toMatch(/ice gate/);
    expect(fallbackHint('2-1', 30)).toMatch(/bridge/);
    expect(fallbackHint('unknown', 5)).toMatch(/Timing/);
  });

  it('returns the cached hint offline', async () => {
    const hint = await getStuckHint('2-2', 'Icicle Hollow', 46, 3, vi.fn().mockResolvedValue(null));
    expect(hint.source).toBe('offline');
    expect(hint.text).toMatch(/bridge/);
  });
});

describe('sanitizeLines', () => {
  it('trims long and empty lines', () => {
    const long = 'a'.repeat(200);
    const out = sanitizeLines([long, '', '  ']);
    expect(out).toHaveLength(1);
    expect(out[0].length).toBeLessThanOrEqual(90);
    expect(sanitizeLines(null)).toEqual([]);
  });
});

describe('shard lines', () => {
  it('cached line covers first, middle and last shard', () => {
    expect(fallbackShardLine(1, 3)).toMatch(/First shard/);
    expect(fallbackShardLine(2, 3)).toMatch(/2 of 3/);
    expect(fallbackShardLine(3, 3)).toMatch(/every shard/);
  });

  it('returns null when the model gives nothing, throws or sends junk', async () => {
    expect(await getShardLine('L', 1, 3, async () => null)).toBeNull();
    resetRadio();
    expect(await getShardLine('L', 1, 3, async () => { throw new Error('down'); })).toBeNull();
    resetRadio();
    expect(await getShardLine('L', 1, 3, async () => ['', '  '])).toBeNull();
  });

  it('passes a small token cap and returns the live line', async () => {
    const ask = vi.fn(async (_p: string, _o?: { maxTokens?: number }) => ['Nice catch, courier!']);
    expect(await getShardLine('L', 2, 3, ask)).toBe('Nice catch, courier!');
    expect(ask.mock.calls[0][1]).toMatchObject({ maxTokens: 60 });
  });

  it('a slow shard line does not take the radio offline', async () => {
    vi.useFakeTimers();
    const pending = getShardLine('L', 1, 3, () => new Promise(() => {}));
    await vi.advanceTimersByTimeAsync(4100);
    expect(await pending).toBeNull();
    vi.useRealTimers();
    expect(radioOffline()).toBe(false);
  });

  it('a failed shard call still starts the cooldown', async () => {
    expect(await getShardLine('L', 1, 3, async () => null)).toBeNull();
    expect(radioOffline()).toBe(true);
  });
});

describe('story beats', () => {
  it('every level line-up includes Vee\'s story beat for that level', () => {
    const base = { levelName: 'X', theme: 'snow', deaths: 0, seconds: 10, shardTotal: 3 };
    for (const [levelId, beat] of Object.entries(STORY_BEATS)) {
      expect(fallbackOperatorLines({ ...base, levelId })).toContain(beat);
    }
  });
});

describe('Homecoming hints', () => {
  it('dying at the ice bridge gets the bridge hint, the gap after the step gets its own', () => {
    expect(fallbackHint('2-4', 33)).toMatch(/ice bridge/);
    expect(fallbackHint('2-4', 50)).toMatch(/edge of the raised step/);
    expect(fallbackHint('2-4', 58)).toMatch(/ice gate/);
  });
});
