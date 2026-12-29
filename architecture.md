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
- **Signature Elements:**
  - Four-quadrant tactile die mark for **Play With Me**
  - Glossy dome tokens with inner specular highlights and pulsing emerald/white legal-move halos
  - 3D CSS-transformed tactile cube dice with crisp pips and roll tumble physics
- **Interaction Philosophy:** Instant response on tap, generous touch targets, automatic turn skip when stuck, and optional smooth auto-move when only one distinct move is legal.
- **Animation:** Step-by-step tile hop transitions (~135ms per tile with slight arc scale bounce), 480ms 3D dice tumble, capture burst ring, and lightweight canvas confetti celebration on win.
- **Typography System:** `Plus Jakarta Sans` for friendly geometric headings and UI controls; `JetBrains Mono` with `tabular-nums` for countdown timer, scores, and dice stats.
- **Brand Essence:** Instant, zero-friction tabletop games you can play solo or pass around in seconds — *Playful, Crisp, Tactile*.
- **Brand Voice:** Warm, energetic, and concise. Examples: *"Roll the dice. Rule the board."* / *"Tap any glowing piece to hop."*
- **Wordmark & Logo:** Custom SVG 4-color isometric tile/die emblem paired with bold `Play With Me` wordmark.
- **Signature Brand Color:** Electric Amber (`#F59E0B`) for primary hub accents and victory highlights.

## 2. Technical Architecture
- **Frontend-Only SPA:** React 19 + TypeScript 5 + Vite 6 + Tailwind CSS v4 (`@tailwindcss/vite`) + `react-router-dom` v7 + `lucide-react` + `vitest`.
- **No Backend / No Server / No Database:** Zero server files, zero API proxies. Static output goes directly to `dist/` via `npm run build`.
- **Cloudflare Pages Native SPA Routing:** No `public/_redirects`, no `404.html` in `public/` or `dist/`.
- **Environment Config:** `src/core/config.ts` exports `SITE_URL = import.meta.env.VITE_SITE_URL || (typeof window !== 'undefined' ? window.location.origin : '')`.
- **Serializable Match State:** `MatchState` in `src/games/ludo/types.ts` uses exclusively JSON primitives, plain arrays, and plain objects (timestamps as epoch milliseconds `number`, no `Date`, `Map`, `Set`, or classes) so it drops directly into Firebase Realtime Database in Phase 3.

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
  - `51`: `(6,0)` (Red's home-column turn tile is `50` = `(7,0)`! Let's verify steps!)
- **Exact Token Progress Model (`progress: -1 | 0..56`):**
  - `-1`: In Home Yard
  - `0`: On color's own starting square (`startIndex` = Red `0`, Green `13`, Yellow `26`, Blue `39`)
  - `0..50`: On the 52-tile outer loop at global index `(startIndex + progress) % 52`. Notice at `progress = 50`:
    - Red is at `(0 + 50) % 52 = 50` = `(7, 0)` — right at the entrance to Red's home column `(7, 1)`!
    - Green is at `(13 + 50) % 52 = 11` = `(0, 7)` — right at the entrance to Green's home column `(1, 7)`!
    - Yellow is at `(26 + 50) % 52 = 24` = `(7, 14)` — right at the entrance to Yellow's home column `(7, 13)`!
    - Blue is at `(39 + 50) % 52 = 37` = `(14, 7)` — right at the entrance to Blue's home column `(13, 7)`!
  - `51..55`: The 5 colored Home Column squares (safe, private to that color).
  - `56`: Center Home triangle (finished!). Exact roll required (`progress + dice === 56`).
- **8 Safe Global Indices on Outer Track:**
  - 4 Colored Start Squares: `0` `(6,1)`, `13` `(1,8)`, `26` `(8,13)`, `39` `(13,6)`
  - 4 Star Safe Squares (8 steps ahead of each start, classic Ludo layout): `8` `(2,6)`, `21` `(6,12)`, `34` `(12,8)`, `47` `(8,2)`
  - Total = 8 safe squares on the 52-tile loop!
- **2-Player Opposite Corners:**
  - Red (`0`) pairs with Yellow (`26`), Green (`13`) pairs with Blue (`39`).
