# Play With Me — Product Requirements

## 1. Overview & Static Constraints
- **Brand:** Play With Me — a fast, mobile-first web game hub launching with a complete, deterministic Ludo game.
- **Stack:** React, TypeScript, Vite, Tailwind CSS.
- **100% Client-Side Static SPA:** Zero Manus backend or server-side code. Local persistence uses `localStorage`/`sessionStorage`; optional real-time multiplayer connects directly from the browser to Firebase Realtime Database + Firebase Anonymous Authentication via `VITE_FIREBASE_*` environment variables.
- **Hosting & Export:** Builds cleanly via `npm run build` into `dist/` for Cloudflare Pages static hosting and clean GitHub export. No `public/_redirects` and no top-level `404.html` in `public/` or `dist/` so Cloudflare Pages native SPA routing works without redirect-loop warnings.
- **Base URL:** Stored in `VITE_SITE_URL` with a `window.location.origin` fallback in `src/core/config.ts`.
- **Graceful Unconfigured Fallback:** If `VITE_FIREBASE_*` variables are missing, Pass & Play and vs. Bots remain 100% functional while online screens show a clean setup notice without crashing.

## 2. Modular Architecture
- `src/core/`: Shared Hub layout, Guest Profile manager (editable nickname + selectable avatar saved in `localStorage`), Web Audio API Sound Manager (no external MP3s), and shared UI components.
- `src/core/multiplayer/`: Reusable multiplayer transport (`firebase.ts`, `auth.ts`, `roomService.ts`, `matchmakingService.ts`, `normalizer.ts`, `types.ts`) so future games in `registry.ts` share the exact same 6-digit room lobby, WhatsApp invites, presence, host failover, and bot backfill.
- `src/games/registry.ts`: Central game registry array (`id`, `name`, `route`, `icon`, `description`, `status: 'live' | 'coming_soon'`).
- `src/games/ludo/`: Self-contained Ludo module:
  - `types.ts`: All board, player, token, and match state interfaces. Entire `MatchState` is 100% plain JSON-serializable (plain objects, arrays, strings, numbers, booleans, null; no `Map`, `Set`, `Date`, or class instances) for Phase 3 Firebase Realtime Database sync. `lastDiceValue` starts at `1` and persists between turns. Each player stores a numeric `turnsWithoutSix` counter.
  - `engine.ts`: Pure, deterministic Ludo rules, geometry, move validation, secure unbiased dice sampling, and symmetric bad-luck protection. RNG can be injected for reliable tests.
  - `botAI.ts`: Smart 5-tier heuristic AI with realistic casual names and 0.8s–1.4s thinking delays.
  - `LudoModeSelector.tsx`: Mode & speed configuration screen.
  - `LudoBoard.tsx`: Responsive 15x15 SVG/grid board with safe stars, stacked token scaling, legal move glow rings, and absolutely-positioned GPU-transformed tokens.
  - `LudoGame.tsx`: 100dvh mobile-first gameplay screen, HUD, persistent dice face, timers, tile-by-tile hop/capture-return choreography, toast, victory modal, and confetti.
  - `Dice3D.tsx`: True six-face `preserve-3d` cube with cumulative X/Y orientations, smooth decelerating tumble, lift, and reactive ground shadow.

## 3. Hub Home Screen & Navigation
- **Top bar:** Play With Me brand logo, Guest Profile pill (opens edit modal), Sound Mute toggle.
- **Game Grid (from `registry.ts`):** Ludo (`live` — opens Ludo Mode Selector); Snakes & Ladders and Dots & Boxes (`coming_soon`).
- **Footer:** Links to How to Play Ludo, Privacy Policy, and Terms pages.
- **Bottom Ad Slot:** Subtle, fixed-height `50px` container with `data-ad-slot="bottom-banner"` reserved cleanly below controls.

## 4. Ludo Mode Selector
- **Play vs. Bots:** 1 human vs. 1, 2, or 3 AI bots; human picks their color.
- **Pass & Play:** 2, 3, or 4 local players on the same device.
- **Play with Friends (Private Rooms):** Two tabs (**Create Room** and **Join Room**). Host selects 2, 3, or 4 players and Classic or Quick 5-Minute speed to generate a unique 6-digit numeric room code under `/rooms/{roomCode}` (`gameId: "ludo"`). Waiting lobby shows big 6-digit code, Copy Code, Copy Invite Link (`${SITE_URL}/ludo?room=XXXXXX`), Share on WhatsApp (`https://wa.me/?text=...`), inline nickname editing, live green presence dots, optional fill-remaining-seats-with-bots toggle, host Kick, and Start Now once 2+ players have joined. Opening `/ludo?room=XXXXXX` auto-authenticates anonymously and joins transactionally (idempotent rejoin if `auth.uid` is already seated).
- **Play Online (Quick Matchmaking):** Player selects 2 or 4 players and Classic or Quick 5-Minute speed. Transactionally joins or creates an open room under `/matchmaking/ludo/{speed}_{maxPlayers}`. Shows a "Finding Players..." screen with a server-synced 10-second countdown; starts immediately when full or backfills remaining seats with realistic Bots at 0s.
- **2-Player Corner Placement:** For 2-player matches (1v1 vs. Bot, 2P Pass & Play, or 2P Online/Private Room), place players in diagonally opposite corners (Red & Yellow, or Green & Blue).
- **Game Speed Toggle:**
  - **Classic Mode:** 4 tokens per player; first to bring all 4 tokens Home wins.
  - **Quick 5-Minute Mode:** 2 tokens per player + 5:00 countdown timer. Points: `+1` per tile moved, `+20` per capture, `+50` per token reaching Home. Highest score wins when time expires (or immediately when a player gets all tokens Home); ties break by most tokens Home, then most captures, else Draw.

## 5. Exact Ludo Rules & Edge Cases (`engine.ts`)
- Standard 15x15 Ludo board: 52-tile main outer loop, 4 colored 5-tile home columns, 4 corner Home Yards, central Home triangle.
- Need a **6** to exit Home Yard onto the player's starting square.
- **Bonus Roll:** Rolling a 6, capturing an opponent token, or bringing a token into the Home triangle grants one bonus roll.
- **Three Consecutive 6s:** Rolling a third 6 in a row forfeits only that 3rd roll without moving any token and ends the turn (moves made on the first two 6s remain).
- **8 Safe Squares:** 4 colored starting squares and 4 star-marked safe tiles cannot be captured. Multiple tokens of any color sharing a tile render cleanly.
- **Capturing:** Landing on a non-safe tile occupied by opponent token(s) sends those opponent token(s) back to their Home Yard and grants a bonus roll.
- **Exact Home Entry:** Reaching the center Home triangle requires an exact roll; overshooting is illegal.
- **Smart Turn Flow:** Zero legal moves shows "No valid moves" toast and auto-advances after 1 second. Highlight all legal tokens with glowing pulse rings. Single legal move (or identically stacked movable tokens) supports single-tap or smooth auto-move.
- **Win Screen:** Winner banner (or Draw banner on exact Quick Mode tie), match stats (captures, 6s rolled, score), "Play Again", and "Back to Hub".

## 6. Smart Bot AI (`botAI.ts`)
- Casual realistic names, 0.8s–1.4s thinking delay before rolling and moving.
- Strict priority order: exact Home entry; capturing; escaping immediate danger or landing on a Safe Star; unlocking a token from Home Yard on a 6; advancing the furthest token.

## 7. Mobile-First UI, Polish & Audio
- Gameplay fits cleanly inside `100dvh` on mobile portrait without vertical scrolling.
- Vibrant Red, Green, Yellow, Blue board on a dark slate background.
- Dice shows **1** at match start and keeps the previous player's exact last result between turns. A new roll tumbles from its current resting face; the displayed face is not reset to 6 or snapped at the end.
- Die is a true six-face CSS `preserve-3d` cube with standard opposite faces summing to 7: 1↔6, 2↔5, 3↔4. State tracks cumulative `rotateX`/`rotateY`; each roll adds at least two full 360° turns per axis plus the exact target-face delta. Roll duration is ~650–750ms with `cubic-bezier(0.15, 0.75, 0.3, 1)`, vertical lift/bounce, and a soft ground shadow that contracts aloft and expands on landing.
- Tokens render in an absolute overlay centered at exact percentage positions of the 15×15 board cells. Movement updates one tile at a time (~150ms/step) using GPU-accelerated `translate3d` transitions, a gentle up-and-down hop/scale arc, and one subtle synthesized hop sound per step. Leaving the Yard follows the same arc.
- Captures briefly pop/flash on the destination tile, then glide the captured token back to its own Yard slot in ~350ms. Stacked tokens smoothly reflow into tidy mini-positions without overlap.
- Web Audio API synthesized sound effects (dice roll, token hop, capture pop, home chime, win fanfare) are governed by the Mute toggle.

## 8. Fair Dice Probability & Bad-Luck Protection (`engine.ts`)
- Use unbiased `crypto.getRandomValues` sampling for base 1–6 rolls, with a safe fallback. Never underweight a six due to modulo bias. Keep the logic pure and pass an optional RNG to deterministic tests.
- Every human and bot player has a plain numeric `turnsWithoutSix` field inside `MatchState.players[color]`; increment it on a non-six roll and reset it to `0` on any six.
- With at least one token out of the Yard, base odds are 1/6; after at least 4 missed sixes, increase the six chance by 5 percentage points per additional missed turn, capped at 40%. The remaining probability is divided equally among 1–5.
- If all tokens are still in the Yard, give the active player 25% odds on missed-six counts 0–1 (turns 1–2), 35% at count 2 (turn 3), 50% at count 3 (turn 4), and guarantee a six at count 4 (turn 5).
- Do not apply a bad-luck boost if the player rolled a six on the immediately preceding roll in the same turn. The regular three-consecutive-sixes forfeiture rule remains unchanged.

## 9. Real-Time Multiplayer Sync, Presence, Failover & Security
- **Zero-Login Auth:** Automatically runs `signInAnonymously()` when entering Play with Friends, Play Online, or a `?room=` invite link and attaches the saved Guest Profile.
- **Server Clock Sync:** Subscribes to `.info/serverTimeOffset` and uses `serverNow()` (and `serverTimestamp()`) for `turnDeadlineMs`, `disconnectedAtMs`, the 10-second matchmaking countdown, and the Quick 5-Minute match timer across phones.
- **Synchronized Local Animations:** Broadcasts each turn action (roll value, chosen token move, skip, or auto-play) with a monotonic `actionSeq` plus the updated plain-JSON `MatchState` so all connected clients replay the exact same 3D dice tumble and tile-by-tile hops locally.
- **Host Authority & Failover:** Current `hostUid` drives bot turns and AFK timeouts. Uses `.info/connected` and `onDisconnect()` for presence; cancels `onDisconnect()` before voluntary leave or room deletion to prevent ghost nodes. If the host disconnects, promotes the next connected human via `runTransaction`.
- **15s AFK & >6s Disconnect Auto-Play:** Shows a countdown bar on the active player's badge. If a human misses 15s (or stays disconnected >6s on their turn), the active host auto-plays using `botAI.ts` and shows an "Auto-played turn" toast.
- **Refresh Reconnect:** Persists `{ roomCode, gameId }` in `sessionStorage` during active online matches and reconnects the player straight back to their existing seat.
- **Quick Emoji Reactions:** Floating 6-emoji bar (`😂 🔥 😱 👏 😭 🎲`) synced via RTDB with a 2-second cooldown, popping above the sender's player badge.
- **Free-Tier Auto-Cleanup & Rematch:** Deletes finished rooms 60s after completion (or when the last human leaves), opportunistically cleans stale rooms (>30m old) scanned strictly through `/matchmaking/{gameId}/{bucketKey}`, and offers a Private Room **Rematch** button on the Victory screen.
- **Security Rules:** `firebase.database.rules.json` requires `auth != null`, blocks `.read`/`.write` on `/rooms` and `/matchmaking` roots, restricts `/rooms/$roomCode` writes to creation, waiting-room joins, room members, or stale (>30m) deletions, and indexes matchmaking buckets.
