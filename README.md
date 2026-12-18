# 2048 · Meadow

A single-player, browser-based number puzzle built with React, TypeScript, Vite and Motion. The illustrated landscape and fonts load locally. No account, backend or API key is needed.

## Play

Use arrow keys, WASD, a mouse drag or a swipe on the board. Joining two equal tiles awards their combined value. Reach 2048 to win, then continue as far as you like. Undo reverses the last valid move, including its spawned tile, while preserving your best score.

The board, one undo, best score and preferences are saved in this browser's local storage. With storage blocked, play continues in memory. Sound starts off. Reduced motion can be enabled in Settings and is always used when requested by the operating system.

## Develop

Use Node.js 24 and npm. Run `npm ci` followed by `npm run dev`. Open the address Vite prints.

- `npm test` runs game engine tests.
- `npm run build` type-checks the project and outputs the static site to `dist/`.
- `npm run preview` serves that build locally.
- `npm run test:e2e` builds and serves the production app on port 4173 for Playwright. If Chromium is unavailable at `/usr/bin/chromium`, install the Playwright browser first with `npx playwright install chromium`.
