/**
 * Shared, framework-free types.
 *
 * Everything here is data only. Nothing in this file imports Phaser, which is
 * why the level validator and the unit tests can use it in plain Node.
 */

/** The kinds of tile the level loader understands. */
export type TileKind = 'solid' | 'oneway' | 'spike' | 'spring' | 'ice';

/** A point in **tile** units (fractional values are allowed). */
export interface TilePoint {
  x: number;
  y: number;
}

/**
 * One thing to place in a level. `type` is looked up in the entity registry,
 * so participants add new object types without touching the loader.
 */
export interface SpawnSpec {
  type: string;
  x: number;
  y: number;
  [key: string]: unknown;
}

/**
 * A level is plain JSON: a rectangular ASCII map plus a list of objects.
 * See docs/LEVEL_FORMAT.md for a guided tour.
 */
export interface LevelDef {
  id: string;
  world: number;
  name: string;
  /** Visual theme. Defaults to `meadow`. */
  theme?: ThemeName;
  /** Optional override; defaults to GAME.TILE_SIZE (32). */
  tileSize?: number;
  /** Where the player appears, in tile units. */
  playerStart: TilePoint;
  /** Maps single characters in `map` to a tile kind. Unlisted chars are empty. */
  legend: Record<string, TileKind>;
  /** Equal-length rows of characters. */
  map: string[];
  /** Enemies, coins, NPCs, the goal, platforms… */
  objects?: SpawnSpec[];
  /** Short line shown when the level starts. */
  hint?: string;
  /**
   * The fragment of the frozen transmission hidden in this level. One word is
   * decoded per Signal Shard collected (see ResultScene).
   */
  signal?: string;
}

export type ThemeName = 'meadow' | 'cave' | 'dusk' | 'snow' | 'frostcave' | 'aurora' | 'frostdusk';

/** Theme colours + which tile textures to draw. */
export interface Theme {
  sky: number;
  hillFar: number;
  hillNear: number;
  cloud: number;
  accent: number;
  /** Which top-of-ground texture solid tiles use. Defaults to `grass`. */
  ground?: 'grass' | 'snow' | 'stone';
  /** Drift snowflakes across the screen. */
  snowfall?: boolean;
  /** Draw shimmering aurora bands in the sky. */
  aurora?: boolean;
  /** Which procedural backdrop silhouettes to draw. Defaults to `hills`. */
  backdrop?: 'hills' | 'pines' | 'dusk-pines' | 'cave' | 'tower';
}

/** Payloads for the global event bus. Add your own events here. */
export interface GameEvents {
  'coins:changed': { coins: number };
  'lives:changed': { lives: number };
  'score:changed': { score: number };
  'level:started': {
    levelId: string;
    name: string;
    hint?: string;
    lives: number;
    coins: number;
    score: number;
  };
  'level:complete': { levelId: string; coins: number; score: number; lives: number };
  'game:over': { levelId: string; coins: number; score: number };
  toast: { text: string };
  'shards:changed': { shards: number; total: number };
  'lantern:used': { cooldownMs: number };
  'player:chilled': { ms: number };
  /** Where the Radio Operator's current lines came from. */
  'radio:status': { source: 'ai' | 'offline' | 'connecting' };
  'tuning:changed': { key: string; value: number };
}

/** Result handed to the ResultScene. */
export interface RunResult {
  outcome: 'complete' | 'gameover';
  levelId: string;
  coins: number;
  score: number;
  lives: number;
  /** Signal Shards found in this level, out of `shardTotal`. */
  shards?: number;
  shardTotal?: number;
  /** Completion time for this level, in ms. */
  timeMs?: number;
  /** True the first time this level is cleared (its chapter badge was just earned). */
  firstClear?: boolean;
  /** Set for generated bonus stages: whether the layout came from AI or offline fallback. */
  generatedSource?: 'ai' | 'offline';
}
