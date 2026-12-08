import { bus } from '@/core/EventBus';

export interface ActiveCheckpoint {
  levelId: string;
  tileX: number;
  tileY: number;
  /** World-coordinate keys (`"x,y"`) of shards collected before/at the checkpoint. */
  shardKeys: string[];
  shards: number;
}

/**
 * Run state that must survive a scene restart: lives, coins, score, and any
 * thawed Signal Relay checkpoint in the current level.
 *
 * Kept as a module singleton on purpose — restarting the GameScene (death,
 * retry) should not wipe the run.
 */
class GameState {
  lives = 3;
  /** Coins collected across the whole run (shown in the HUD). */
  coins = 0;
  score = 0;
  /** Coins collected in the current level (saved as the level best). */
  levelCoins = 0;
  /** Signal Shards found in the current level. */
  levelShards = 0;
  /** World keys of shards picked up during this attempt. */
  collectedShardKeys = new Set<string>();
  /** Active mid-level checkpoint, if thawed during this run. */
  checkpoint: ActiveCheckpoint | null = null;
  currentLevelId = '';

  startRun(levelId: string): void {
    this.lives = 3;
    this.coins = 0;
    this.score = 0;
    this.clearCheckpoint();
    this.startLevel(levelId);
  }

  /** Entering a new level keeps lives/score, resets per-level counters. */
  startLevel(levelId: string, preserveCheckpoint = false): void {
    if (!preserveCheckpoint || this.checkpoint?.levelId !== levelId) {
      this.clearCheckpoint();
    }
    this.currentLevelId = levelId;
    this.levelCoins = 0;
    if (this.checkpoint && this.checkpoint.levelId === levelId) {
      this.levelShards = this.checkpoint.shards;
      this.collectedShardKeys = new Set(this.checkpoint.shardKeys);
    } else {
      this.levelShards = 0;
      this.collectedShardKeys.clear();
    }
  }

  setCheckpoint(levelId: string, tileX: number, tileY: number): void {
    this.checkpoint = {
      levelId,
      tileX,
      tileY,
      shardKeys: [...this.collectedShardKeys],
      shards: this.levelShards,
    };
  }

  clearCheckpoint(): void {
    this.checkpoint = null;
  }

  addShard(total: number, key?: string): void {
    if (key) this.collectedShardKeys.add(key);
    this.levelShards += 1;
    // If a checkpoint is already active, keep its shard snapshot in sync so
    // dying after a later shard still keeps progress cleanly.
    if (this.checkpoint && this.checkpoint.levelId === this.currentLevelId) {
      this.checkpoint.shards = this.levelShards;
      this.checkpoint.shardKeys = [...this.collectedShardKeys];
    }
    this.addScore(250);
    bus.emit('shards:changed', { shards: this.levelShards, total });
  }

  addCoin(): void {
    this.coins += 1;
    this.levelCoins += 1;
    this.addScore(10);
    bus.emit('coins:changed', { coins: this.coins });
  }

  addScore(points: number): void {
    this.score += points;
    bus.emit('score:changed', { score: this.score });
  }

  /** Returns true when the player still has lives left. */
  loseLife(): boolean {
    this.lives = Math.max(0, this.lives - 1);
    bus.emit('lives:changed', { lives: this.lives });
    return this.lives > 0;
  }

  reset(): void {
    this.lives = 3;
    this.coins = 0;
    this.score = 0;
    this.levelCoins = 0;
    this.levelShards = 0;
    this.collectedShardKeys.clear();
    this.checkpoint = null;
    this.currentLevelId = '';
  }
}

export const gameState = new GameState();
