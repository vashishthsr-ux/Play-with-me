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
  - `types.ts`: All board, player, token, and match state interfaces. Entire `MatchState` is 100% plain JSON-serializable (plain objects, arrays, strings, numbers, booleans, null; no `Map`, `Set`, `Date`, or class instances) for Phase 3 Firebase Realtime Database sync.
  - `engine.ts`: Pure, deterministic Ludo rules, geometry, and move validation.
  - `botAI.ts`: Smart 5-tier heuristic AI with realistic casual names and 0.8s–1.4s thinking delays.
  - `LudoModeSelector.tsx`: Mode & speed configuration screen.
  - `LudoBoard.tsx`: Responsive 15x15 SVG/grid board with safe stars, stacked token scaling, legal move glow rings, and step-by-step tile hop animation.
  - `LudoGame.tsx`: 100dvh mobile-first gameplay screen, HUD, dice tray, timers, toast, victory modal, and confetti.

## 3. Hub Home Screen & Navigation
- **Top bar:** Play With Me brand logo, Guest Profile pill (opens edit modal), Sound Mute toggle.
- **Game Grid (from `registry.ts`):**
  - **Ludo** (`live` — opens Ludo Mode Selector)
  - **Snakes & Ladders** (`coming_soon`)
  - **Dots & Boxes** (`coming_soon`)
- **Footer:** Links to How to Play Ludo, Privacy Policy, and Terms pages.
- **Bottom Ad Slot:** Subtle, fixed-height `50px` container with `data-ad-slot="bottom-banner"` reserved cleanly below controls.

## 4. Ludo Mode Selector
- **Play vs. Bots:** 1 human vs. 1, 2, or 3 AI bots; human picks their color.
- **Pass & Play:** 2, 3, or 4 local players on the same device.
- **2-Player Corner Placement:** For 2-player matches (1v1 vs. Bot or 2P Pass & Play), place players in diagonally opposite corners (Red & Yellow, or Green & Blue).
- **Coming Next Update:** Visible buttons for **Play with Friends (Room Code)** and **Play Online** with clean "Coming Next Update" badges.
- **Game Speed Toggle:**
  - **Classic Mode:** 4 tokens per player; first to bring all 4 tokens Home wins.
  - **Quick 5-Minute Mode:** 2 tokens per player + 5:00 countdown timer. Points: `+1` per tile moved, `+20` per capture, `+50` per token reaching Home. Highest score wins when time expires (or immediately when a player gets all tokens Home); ties broken by most tokens Home, then most captures, else Draw.

## 5. Exact Ludo Rules & Edge Cases (`engine.ts`)
- Standard 15x15 Ludo board: 52-tile main outer loop, 4 colored 5-tile home columns, 4 corner Home Yards, central Home triangle.
- Need a **6** to exit Home Yard onto that color's starting square.
- **Bonus Roll:** Rolling a 6, capturing an opponent token, or bringing a token into the Home triangle grants one bonus roll.
- **Three Consecutive 6s:** Rolling a third 6 in a row forfeits only that 3rd roll without moving any token and ends the turn (moves made on the first two 6s remain).
- **8 Safe Squares:** 4 colored starting squares and 4 star-marked safe tiles cannot be captured. Multiple tokens of any color sharing a tile render cleanly (scaled/grouped).
- **Capturing:** Landing on a non-safe tile occupied by opponent token(s) sends those opponent token(s) back to their Home Yard and grants a bonus roll.
- **Exact Home Entry:** Reaching the center Home triangle requires an exact roll; overshooting is illegal.
- **Smart Turn Flow:** Zero legal moves shows "No valid moves" toast and auto-advances after 1 second. Highlight all legal tokens with glowing pulse rings. Single legal move (or identically stacked movable tokens) supports single-tap or smooth auto-move.
- **Win Screen:** Winner banner (or Draw banner on exact Quick Mode tie), match stats (captures, 6s rolled, score), "Play Again", and "Back to Hub".

## 6. Smart Bot AI (`botAI.ts`)
- Casual realistic names, 0.8s–1.4s thinking delay before rolling and moving.
- Strict priority order:
  1. Exact move into Home triangle
  2. Capturing an opponent's token
  3. Escaping immediate danger or landing on a Safe Star tile
  4. Unlocking a token from Home Yard on a 6
  5. Advancing the token furthest along the track

## 7. Mobile-First UI, Polish & Audio
- Fits cleanly within `100dvh` on mobile portrait during gameplay without vertical scrolling.
- Vibrant Red, Green, Yellow, Blue board on a dark slate background.
- Smooth animated tactile 3D dice roll, step-by-step tile hop token animation, and win confetti.
- Web Audio API synthesized sound effects (dice roll, token hop, capture pop, home chime, win fanfare) governed by Mute toggle.
