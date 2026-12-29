# Play With Me — Product Requirements

## 1. Overview & Static Constraints
- **Brand:** Play With Me — a fast, mobile-first web game hub launching with a complete, deterministic Ludo game.
- **Stack:** React, TypeScript, Vite, Tailwind CSS.
- **100% Client-Side Static SPA:** Zero backend, zero server-side code, zero database. All persistence uses browser `localStorage`.
- **Hosting & Export:** Builds cleanly via `npm run build` into `dist/` for Cloudflare Pages static hosting and clean GitHub export. No `public/_redirects` and no top-level `404.html` in `public/` or `dist/` so Cloudflare Pages native SPA routing works without redirect-loop warnings.
- **Base URL:** Stored in `VITE_SITE_URL` with a `window.location.origin` fallback in `src/core/config.ts`.

## 2. Modular Architecture
- `src/core/`: Shared Hub layout, Guest Profile manager (editable nickname + selectable avatar saved in `localStorage`), Web Audio API Sound Manager (no external MP3s), and shared UI components.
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
- **2-Player Corner Placement:** For 2-player matches (1v1 vs. Bot or 2P Pass & Play), place players in diagonally opposite corners (Red & Yellow, or Green & Blue).
- **Coming Next Update:** Visible buttons for **Play with Friends (Room Code)** and **Play Online** with clean "Coming Next Update" badges.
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
