import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  compileBlueprint,
  fallbackBlueprint,
  generateBonusStage,
  isBlueprint,
  GENERATED_LEVEL_ID,
  type GeneratedBlueprint,
} from '@/ai/generator';
import { resetRadio } from '@/ai/radio';
import { validateLevel } from '@/utils/validateLevel';

beforeEach(() => resetRadio());

describe('AI Procedural Bonus Stage (Demo B)', () => {
  it('validates every deterministic offline fallback blueprint via validateLevel()', () => {
    for (let seed = 0; seed < 4; seed++) {
      const bp = fallbackBlueprint(seed);
      expect(isBlueprint(bp)).toBe(true);
      const level = compileBlueprint(bp, 'offline');
      const report = validateLevel(level);
      expect(report.errors).toEqual([]);
      expect(level.id).toBe(GENERATED_LEVEL_ID);
      expect((level.objects ?? []).filter((o) => o.type === 'shard')).toHaveLength(3);
      expect((level.objects ?? []).some((o) => o.type === 'checkpoint')).toBe(true);
    }
  });

  it('rejects malformed model JSON in isBlueprint()', () => {
    expect(isBlueprint(null)).toBe(false);
    expect(isBlueprint({ name: 'X', theme: 'volcano', signal: 'HI', hint: 'ok', segments: ['gate', 'bridge', 'cage'] })).toBe(false);
    expect(isBlueprint({ name: 'X', theme: 'snow', signal: 'HI THERE', hint: 'ok', segments: ['invalid'] })).toBe(false);
  });

  it('uses validated AI blueprint when model answers cleanly', async () => {
    const aiBp: GeneratedBlueprint = {
      name: 'Frostbite Relay',
      theme: 'aurora',
      signal: 'NORTH RIDGE BEACON IS ONLINE AGAIN',
      hint: 'Melt the gate and jump the wisps.',
      segments: ['gate', 'wisp_climb', 'bridge', 'spring_vault'],
    };
    const mockAsk = vi.fn().mockResolvedValue(aiBp);
    const result = await generateBonusStage(mockAsk as never, 1);
    expect(result.source).toBe('ai');
    expect(result.level.name).toContain('Frostbite Relay');
    expect(validateLevel(result.level).errors).toEqual([]);
  });

  it('falls back cleanly to an offline valid level when gateway fails or throws', async () => {
    const nullAsk = vi.fn().mockResolvedValue(null);
    const offline = await generateBonusStage(nullAsk as never, 2);
    expect(offline.source).toBe('offline');
    expect(validateLevel(offline.level).errors).toEqual([]);

    const throwingAsk = vi.fn().mockRejectedValue(new Error('network down'));
    const recovered = await generateBonusStage(throwingAsk as never, 3);
    expect(recovered.source).toBe('offline');
    expect(validateLevel(recovered.level).errors).toEqual([]);
  });
});
