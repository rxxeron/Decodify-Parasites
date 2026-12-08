# Decodify: The Signal Thaw

**Team Parasites** · Decode December: Online Preliminary Hackathon

The night the storm came, the broadcast tower went silent. Its keeper, **Juno**, sent one last message, then the signal froze and shattered into green **Signal Shards** across the valley. His sister, **Operator Vee**, has been listening to static ever since.

You are the courier with a **Thaw Lantern**: melt ice, outwit frost spirits, dodge falling icicles, and climb the tower. Every shard thaws part of Juno's last broadcast. Vee talks you through it over the radio, reacting to how your run is going (AI-powered, with a full offline fallback), and her worry for her brother grows the higher you climb.

## Story: "The Last Broadcast"

- **Intro** (first time you press Play): four typed-out radio cards set up the storm, Juno and Vee. Space/click advances, Esc skips. It plays once per browser.
- **On the way up:** each level gives Vee a story beat (`STORY_BEATS` in `src/ai/radio.ts`), from "He went quiet the night it froze" in 1-1 to "Whatever he said, I'm ready" at the Tower. The AI prompt carries the same backstory, so live lines stay in the arc.
- **The broadcast:** the decoded signal on each World 2 Result screen is a piece of Juno's message, revealed word by word by the shards you found.
- **The Tower:** finishing it offers **Hear Juno's broadcast**. His recorded warning plays, then a live voice cuts through the static: Juno is alive, and the radio room has just thawed.
- **Homecoming (2-4):** the final level starts straight away. Juno walks behind you, retracing your steps (`Follower` in `src/entities/Follower.ts`), on the way down to Vee's radio hut.
- **Reunion:** reaching the hut plays the finale (`src/scenes/ReunionScene.ts`): the courier and Juno walk up at sunrise, Vee runs out to meet her brother, and all three stand together before THE END.
- **Chapter badges:** every level is a story chapter with its own medal (`src/content/chapters.ts`). Clearing a level the first time plays a "CHAPTER UNLOCKED!" animation on the Result screen. Earned medals show on the level-select cards, and THE END lines up all six.

The whole story is hand-written and works offline; the AI only adds variety.

Built on the Decodify starter (Phaser 3 + TypeScript + Vite). Every sprite and every sound is generated in code: no external assets.

## Quick start

Requires **Node 22.12+**.

```bash
npm install
npm run dev      # open the printed URL, press Enter
npm run check    # identity check, secret scan, validate, typecheck, tests, build
```

On Windows PowerShell use `npm.cmd` if scripts are blocked. On **Level Select press `U`** to unlock every level.

## Controls

| Action | Keys |
| :--- | :--- |
| Move | `A` / `D` or `←` / `→` |
| Jump (hold for higher) | `Space`, `W`, `Z`, or `↑` |
| **Thaw Lantern pulse** *(new)* | **`E`** (also `X` or `J`), or the ✹ touch button |
| **Mute / unmute sound & music** *(new)* | **`M`** (in a level) |
| **AI Bonus Stage** *(new)* | **`G`** (on Level Select, or click `⚡ AI BONUS STAGE`) |
| Pause / resume | `Esc` or `P` (then `Q` to quit to Level Select) |
| Restart level | `R` |
| Unlock all levels (Level Select) | `U` |
| Physics tuning panel | `~` (backtick) |
| Erase saved progress | `R` twice on the Title screen |

## Levels added: World 2 "Signal Thaw"

| Level | Theme | What it teaches |
| :--- | :--- | :--- |
| **2-1 Frozen Creek** | `snow` | Lantern basics: melt an ice gate, cross an ice bridge over spikes *without* melting it, crack open an ice cage for a shard, then the first icicle run. |
| **2-2 Icicle Hollow** | `frostcave` | Icicle corridors, a Frost Wisp guarding a climb, an ice bridge under falling icicles, a cage, and a spring launch to a wisp-guarded high shelf. |
| **2-3 The Tower** | `aurora` | A vertical climb. Each floor is sealed by an **ice hatch**: melt it from below, jump through, and land beside it before it refreezes. |
| **2-4 Homecoming** | `frostdusk` | The victory lap with Juno in tow: two pits, an ice bridge, a wisp guarding an ice gate (one pulse clears both), a spring to a high shard, and icicles before Vee's hut. |

Each new level hides **3 Signal Shards**. The Result screen shows that level's hidden message, decoded in proportion to the shards you found (`"THE TOWER ▒▒▒▒▒ ▒▒▒▒▒ ▒▒▒"` at 1/3).
**World 1 "Valley Outskirts"** (1-1 *First Frost* in `snow`, 1-2 *Thaw Road* in `frostdusk`) introduces the story and Operator Vee, and now previews the Thaw Lantern early with an optional ice coin vault in 1-1 and an ice bridge in 1-2.

## Custom mechanics and entities

| Thing | Where | How it works |
| :--- | :--- | :--- |
| **Thaw Lantern** | `GameScene.pulseLantern` | A heat pulse with a radius of about 3 tiles and a 1.1 s cooldown (a ring in the HUD shows the cooldown). It melts ice and dispels Frost Wisps for points. |
| **Ice block** (tile kind `ice`) | `entities/IceBlock.ts` | A solid block that the lantern melts. It refreezes after 4 s, flickering as a warning first, and **never refreezes on top of the player**. |
| **Frost Wisp** (`enemy.wisp`) | `entities/enemies/FrostWisp.ts` | Floats in a figure-eight through walls. It **cannot be stomped**: touching it **chills** you (half run speed, lower jump) instead of costing a life. The lantern dispels it. |
| **Icicle** (`hazard.icicle`) | `entities/Icicle.ts` | Shakes when you pass underneath, drops, shatters, then grows back after a few seconds. Getting hit costs a life. |
| **Signal Shard** (`shard`) | `entities/SignalShard.ts` | A collectible (+250) that decodes one part of the level's `signal` message. |
| **Signal Relay** (`checkpoint`) | `entities/Checkpoint.ts` | Mid-level checkpoint in 2-2, 2-3, and bonus stages. Walk past or pulse `E` to thaw the beacon; respawns you there on death while keeping collected shards. |
| **Courier hero** | `core/textures.ts` (`drawHero`) | The starter robot is redrawn as a hooded courier with a fur-rimmed parka, a trailing green scarf and a glowing Thaw Lantern, across all 8 animation frames. |
| **Winter themes** | `config/theme.ts`, `core/background.ts` | `snow`, `frostdusk`, `frostcave`, `aurora`: snow-capped and stone ground tiles, drifting snowfall, and aurora bands. |
| **Synth audio & music** | `systems/Sfx.ts` | All sound effects (jump, coin, shard, checkpoint, lantern, melt, refreeze, shatter, chill, stomp, spring, hurt, die, blip, win) **and** a procedural WebAudio ambient winter soundtrack (plus a warm sunrise motif for `ReunionScene`). |
| **Game feel & HUD** | `GameScene`, `HudScene`, `SaveManager` | Hitstop on stomps, screen shake on hits, particle bursts, frost-chill HUD alert, live speedrun timer (`MM:SS.t`), persistent fastest time & shard pips (`✦✦✦`) on Level Select, and springs that always launch at full power. |

New level JSON fields: tile kind `"ice"` in the legend, and an optional `"signal": "WORDS TO DECODE"` per level.

## AI features (bonus track): Operator Vee + Procedural Bonus Stages

Files: `src/ai/radio.ts`, `src/ai/generator.ts`, `src/systems/RunStats.ts`, wired up in `GameScene.startRadio()` and `LevelSelectScene.launchBonusStage()`.

1. **Reactive radio chatter, in every level (Demo A).** A few seconds into each level, Vee comes through on the radio as an on-screen message; you don't need to find her. In World 2 you can also walk into her character to hear more. When a level starts, Vee's lines are rebuilt from the run so far: deaths on this level, pace, and shard count. The model (any OpenAI-compatible `/v1` endpoint, through `askLines` in `src/ai/client.ts`) rewrites them as short radio chatter in character.
2. **Shard reactions.** Picking up a Signal Shard gets a cached radio line within a second. If the model answers within 4 s, Vee follows up with a live line about that pickup; a late reply is dropped, never queued.
3. **Adaptive hints (Demo C).** Deaths are bucketed by position: tile column, or tile row in the vertical Tower. After **3 deaths in the same zone**, Vee radios in a hint for exactly that spot. The model rephrases a hand-written solution, so the hint is always correct.
4. **Schema-validated AI Bonus Stages (Demo B).** Press **`G`** (or click `⚡ AI BONUS STAGE`) on Level Select. Calls `askJson()` with a strict runtime guard (`isBlueprint`) to invent a winter puzzle blueprint (name, theme, hidden signal, and 4 challenge segments), compiles it into a guaranteed-solvable level with 3 shards and a checkpoint, validates it through `validateLevel()`, registers it via `registerLevel()`, and launches it immediately. Offline, slow, or invalid replies fall back transparently to a deterministic seeded generator (`tests/unit/generator.test.ts`).

The HUD shows `📻 RADIO LIVE` when the lines came from the model and `📻 RADIO CACHED` when the offline fallback is in use.

### Offline behaviour (judges: no setup needed)

- Hand-written, context-aware fallback lines appear **immediately**. The model's reply only replaces them if it arrives and passes validation.
- Every call has a **15 s deadline** (on top of the client's 25 s timeout) and never blocks the game loop.
- Replies are capped with `max_tokens` (120 for dialogue, 60 for single lines) and prompts are kept short, so calls stay fast and cheap.
- Model output is cleaned before use: name prefixes are stripped, lines are kept short, and at most 3 are kept.
- After a failure, the radio **stops calling the gateway for 60 s**, so a dead server is never hammered. A slow shard reply does not trigger this cooldown.
- With no `.env.local`, no gateway, or a production build, the game is fully playable and shows `RADIO CACHED`. This is covered by `tests/unit/radio.test.ts` (null replies, thrown errors, cooldown, cleaning).

To enable live AI, copy `.env.example` to `.env.local` and point it at your gateway (see `docs/AI.md`). Keys are never committed.

## Asset credits

- All graphics are **procedurally drawn** with the Canvas API (`src/core/textures.ts`), extending the starter's generators.
- All audio is **synthesized at runtime** with WebAudio (`src/systems/Sfx.ts`).
- No third-party art, audio, or fonts are used.
- Base project: the Decodify starter by the Decode December organizers (Forkship/Decodify_Starter).

## Project map (changes)

```text
src/ai/radio.ts                 Operator Vee: prompts, story beats, fallbacks, cleaning, deadlines
src/ai/generator.ts             Demo B: askJson() procedural bonus stage + validateLevel() + offline fallback
src/scenes/StoryScene.ts        "The Last Broadcast" intro and Tower story cards
src/scenes/ReunionScene.ts      Finale: the three of them together, THE END, all chapter badges
src/content/chapters.ts         Chapter badges, one per level
src/entities/Checkpoint.ts      Thaw-activated Signal Relay mid-level checkpoint
src/entities/Follower.ts        Juno, retracing the courier's steps in 2-4
src/systems/RunStats.ts         deaths per level and per zone, for hints
src/systems/Sfx.ts              WebAudio sound effects + procedural ambient winter soundtrack
src/entities/IceBlock.ts        meltable ice tile
src/entities/Icicle.ts          falling hazard
src/entities/SignalShard.ts     story collectible
src/entities/enemies/FrostWisp.ts
src/levels/world2/2-1.json, 2-2.json, 2-3.json, 2-4.json
tests/unit/radio.test.ts        offline fallback tests (Demo A + C)
tests/unit/generator.test.ts    procedural bonus stage & validateLevel() tests (Demo B)
```

## Scripts

| Command | What it does |
| :--- | :--- |
| `npm run dev` | Dev server with hot reload (and the `/llm` AI proxy) |
| `npm run check` | Full pre-submission gate |
| `npm run validate` | Validate every level JSON |
| `npm test` | Vitest unit tests |
| `npm run build` | Production build into `dist/` |
