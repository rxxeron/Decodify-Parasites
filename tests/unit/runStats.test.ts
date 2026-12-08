import { describe, expect, it } from 'vitest';
import { runStats } from '@/systems/RunStats';

describe('RunStats', () => {
  it('flags a zone as stuck on the third death, once', () => {
    runStats.clear('t-1');
    runStats.begin('t-1');
    expect(runStats.recordDeath('t-1', 10)).toBeNull();
    expect(runStats.recordDeath('t-1', 11)).toBeNull();
    expect(runStats.recordDeath('t-1', 12)).toBe(12);
    expect(runStats.recordDeath('t-1', 13)).toBeNull();
    expect(runStats.deaths('t-1')).toBe(4);
  });

  it('gives a stale attempt id once the level is cleared', () => {
    runStats.begin('t-2');
    const attempt = runStats.attemptId('t-2');
    expect(attempt).not.toBeNull();
    runStats.clear('t-2');
    expect(runStats.attemptId('t-2')).toBeNull();
    expect(runStats.attemptId('t-2')).not.toBe(attempt);
  });
});
