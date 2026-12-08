/**
 * Per-session telemetry the Radio Operator reacts to: deaths per level, where
 * they happened, and how long the current attempt has taken.
 *
 * Survives scene restarts (module singleton) but is never persisted.
 */

/** Deaths are bucketed into zones this many tiles wide. */
export const ZONE_TILES = 8;

interface LevelStats {
  deaths: number;
  /** zone index -> deaths in that zone */
  zones: Map<number, number>;
  /** zones we already gave a hint for */
  hinted: Set<number>;
  startedAt: number;
}

class RunStats {
  private levels = new Map<string, LevelStats>();

  private get(levelId: string): LevelStats {
    let s = this.levels.get(levelId);
    if (!s) {
      s = { deaths: 0, zones: new Map(), hinted: new Set(), startedAt: Date.now() };
      this.levels.set(levelId, s);
    }
    return s;
  }

  /** Call when an attempt starts (first entry, not on restarts). */
  begin(levelId: string): void {
    this.get(levelId);
  }

  /**
   * Identifies the current attempt at a level without creating one. It changes
   * when the level is cleared, so late async results can tell they are stale.
   */
  attemptId(levelId: string): number | null {
    return this.levels.get(levelId)?.startedAt ?? null;
  }

  deaths(levelId: string): number {
    return this.get(levelId).deaths;
  }

  seconds(levelId: string): number {
    return Math.round((Date.now() - this.get(levelId).startedAt) / 1000);
  }

  /**
   * Record a death at position `key` (a tile column, or a tile row in
   * vertical levels). Returns `key` when the player is now "stuck" in that
   * zone (3+ deaths, not hinted yet), else null.
   */
  recordDeath(levelId: string, key: number): number | null {
    const s = this.get(levelId);
    s.deaths += 1;
    const zone = Math.max(0, Math.floor(key / ZONE_TILES));
    const count = (s.zones.get(zone) ?? 0) + 1;
    s.zones.set(zone, count);
    if (count >= 3 && !s.hinted.has(zone)) {
      s.hinted.add(zone);
      return key;
    }
    return null;
  }

  /** Forget a level (e.g. after it is completed). */
  clear(levelId: string): void {
    this.levels.delete(levelId);
  }
}

export const runStats = new RunStats();
