# Play With Me — Architecture & Design

## 1. Visual Design System
- **Design Movement:** Tactile Tabletop Arcade — modern lacquered board-game vibrancy set against a deep slate tabletop so every token, star tile, and dice pip pops effortlessly on mobile screens.
- **Core Principles:**
  1. **Zero-Scroll Gameplay:** On mobile portrait (`100dvh`), HUD, square 15x15 Ludo board, tactile dice tray, and the 50px bottom banner slot fit cleanly without vertical scroll.
  2. **High-Contrast Color Clarity:** Saturated Red (`#EF4444`), Green (`#22C55E`), Yellow (`#FACC15`), and Blue (`#3B82F6`) sit against deep slate surfaces (`#0B1120`, `#111827`, `#1E293B`) so active turns and movable tokens are legible at a glance.
  3. **Tactile Feedback:** Every roll, tile hop, capture, and victory delivers synchronized visual and synthesized Web Audio feedback.
  4. **Modular Hub Shell:** Clean separation between shared platform shell (`src/core/`) and plug-and-play game modules (`src/games/`).
- **Color Philosophy:** Dark slate (`#0B1120` canvas, `#131C31` panels, `#24324E` subtle borders) absorbs glare and lets the four joyful Ludo primary hues shine like glossy physical game pieces. Yellow badges and tokens pair with deep slate ink (`#0F172A`) for crisp accessibility.
- **Layout Paradigm:** Hub views use an asymmetric featured-hero + modular game-shelf layout; the Ludo play screen uses a locked `100dvh` flex column with proportional board sizing (`min(100vw - 16px, availableHeight)`).
- **Signature Elements:** Four-quadrant tactile die mark for **Play With Me**; glossy dome tokens with inner specular highlights and pulsing legal-move halos; a six-face CSS `preserve-3d` cube with crisp pips, opposite faces summing to seven, and tactile roll physics.
- **Interaction Philosophy:** Instant response on tap, generous touch targets, automatic turn skip when stuck, and optional smooth auto-move when only one distinct move is legal.
- **Animation:** Token hops occur tile-by-tile at ~150ms each, driven by absolute overlay positions and GPU-accelerated `translate3d` transitions with a slight vertical/scale arc. A captured piece briefly pops at its destination and glides to its yard slot in ~350ms. The die adds ≥720° to each cumulative rotation axis and lands on its resolved face over ~700ms with a decelerating curve, subtle lift, and reactive shadow; no angle reset or visual snap.
- **Typography System:** `Plus Jakarta Sans` for friendly geometric headings and UI controls; `JetBrains Mono` with `tabular-nums` for countdown timer, scores, and dice stats.
- **Brand Essence:** Instant, zero-friction tabletop games you can play solo or pass around in seconds — *Playful, Crisp, Tactile*.
- **Brand Voice:** Warm, energetic, and concise. Examples: *"Roll the dice. Rule the board."* / *"Tap any glowing piece to hop."*
- **Wordmark & Logo:** Custom SVG 4-color isometric tile/die emblem paired with bold `Play With Me` wordmark.
- **Signature Brand Color:** Electric Amber (`#F59E0B`) for primary hub accents and victory highlights.

## 2. Technical Architecture
- **Frontend-Only SPA:** React 19 + TypeScript 5 + Vite 6 + Tailwind CSS v4 (`@tailwindcss/vite`) + `react-router-dom` v7 + `lucide-react` + modular `firebase` (`firebase/app`, `firebase/auth`, `firebase/database`) + `vitest`.
- **No Manus Backend / No Server Code:** Zero server files, zero API proxies. Static output goes directly to `dist/` via `npm run build`. Optional online play connects directly from the client to Firebase Realtime Database using `VITE_FIREBASE_*` environment variables.
- **Cloudflare Pages Native SPA Routing:** No `public/_redirects`, no `404.html` in `public/` or `dist/`.
- **Ludo Routes:** Both `/games/ludo` and `/ludo` render `LudoGame` so short invite links (`${SITE_URL}/ludo?room=482910`) open directly into the room join flow.
- **Environment Config:** `src/core/config.ts` exports `SITE_URL = import.meta.env.VITE_SITE_URL || (typeof window !== 'undefined' ? window.location.origin : '')`.
- **Serializable Match State:** `MatchState` in `src/games/ludo/types.ts` uses exclusively JSON primitives, plain arrays, and plain objects (timestamps as epoch milliseconds `number`, no `Date`, `Map`, `Set`, or classes) so it drops directly into Firebase Realtime Database in Phase 3.
- **Persistent Dice Face:** `lastDiceValue` is numeric, starts at `1`, updates on every roll, and is never cleared when turns advance. `diceValue` may remain nullable as transient move state. `Dice3D` tracks cumulative numeric X/Y orientation locally and animates from its current face to the next outcome.
- **Fair Dice:** Pure engine functions derive the current player's six probability from board state and their numeric `turnsWithoutSix` counter. Base sampling uses rejection-sampled `crypto.getRandomValues` to avoid modulo bias, with a safe fallback. The same math applies to all players, and tests inject an RNG.
- **Reusable Multiplayer Layer (`src/core/multiplayer/`):**
  - `firebase.ts`: Lazy Firebase initialization from `VITE_FIREBASE_*`, `.info/serverTimeOffset` listener, and `serverNow()`.
  - `auth.ts`: Deduplicated `signInAnonymously()`.
  - `roomService.ts`: `/rooms/{roomCode}` creation, idempotent transactional join, presence with clean `onDisconnect().cancel()` teardown, `hostUid` failover transaction, monotonic `actionSeq` broadcast, reactions, rematch, `sessionStorage` reconnect, and 60s/last-human cleanup.
  - `matchmakingService.ts`: `/matchmaking/{gameId}/{bucketKey}/{roomCode}` transactional search/join/create and opportunistic >30m stale-room cleanup.
  - `normalizer.ts`: Pure RTDB snapshot normalization restoring omitted `null` fields and empty arrays in `MatchState`, plus testable host-failover and cleanup helpers.
  - `firebase.database.rules.json`: Production RTDB rules blocking root `/rooms` and `/matchmaking` reads/writes while enforcing member-scoped room writes.

## 3. Ludo 15x15 Board Coordinate Geometry
- Standard 15×15 grid (`row: 0..14`, `col: 0..14`):
  - **Red Yard (Top-Left):** rows 0–5, cols 0–5. Start tile index `0` at `(6, 1)`. Home column `(7, 1..5)` -> Home `(7, 6)`.
  - **Green Yard (Top-Right):** rows 0–5, cols 9–14. Start tile index `13` at `(1, 8)`. Home column `(1..5, 7)` -> Home `(6, 7)`.
  - **Yellow Yard (Bottom-Right):** rows 9–14, cols 9–14. Start tile index `26` at `(8, 13)`. Home column `(7, 13..9)` -> Home `(7, 8)`.
  - **Blue Yard (Bottom-Left):** rows 9–14, cols 0–5. Start tile index `39` at `(13, 6)`. Home column `(13..9, 7)` -> Home `(8, 7)`.
- **52-Tile Main Outer Track** (clockwise from Red start `(6, 1)` = index 0):
  - `0..4`: `(6,1),(6,2),(6,3),(6,4),(6,5)`
  - `5..10`: `(5,6),(4,6),(3,6),(2,6),(1,6),(0,6)`
  - `11`: `(0,7)`
  - `12..17`: `(0,8),(1,8),(2,8),(3,8),(4,8),(5,8)` (Green start at `13` = `(1,8)`)
  - `18..23`: `(6,9),(6,10),(6,11),(6,12),(6,13),(6,14)`
  - `24`: `(7,14)`
  - `25..30`: `(8,14),(8,13),(8,12),(8,11),(8,10),(8,9)` (Yellow start at `26` = `(8,13)`)
  - `31..36`: `(9,8),(10,8),(11,8),(12,8),(13,8),(14,8)`
  - `37`: `(14,7)`
  - `38..43`: `(14,6),(13,6),(12,6),(11,6),(10,6),(9,6)` (Blue start at `39` = `(13,6)`)
  - `44..49`: `(8,5),(8,4),(8,3),(8,2),(8,1),(8,0)`
  - `50`: `(7,0)`
  - `51`: `(6,0)`.
- **Exact Token Progress Model (`progress: -1 | 0..56`):** `-1` = in Home Yard; `0..50` = outer track at `(startIndex + progress) % 52`; `51..55` = the player's 5-tile Home Column; `56` = central Home triangle. Entering the triangle requires an exact roll.
- **8 Safe Global Indices on Outer Track:** 4 colored start squares `0,13,26,39`, plus 4 star squares `8,21,34,47`.
- **2-Player Opposite Corners:** Red (`0`) pairs with Yellow (`26`), Green (`13`) pairs with Blue (`39`).
