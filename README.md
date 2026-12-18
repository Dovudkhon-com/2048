# 2048

A single-player, browser-based number puzzle built with React, TypeScript, Vite and Motion. The Space Grotesk font is bundled locally. No account, backend or API key is needed.

## Play

Use arrow keys, WASD, a mouse drag or a swipe on the board. Joining two equal tiles awards their combined value. Reach 2048 to win, then continue as far as you like. Undo reverses the last valid move, including its spawned tile, while preserving your best score.

The board, one undo, best score and preferences are saved in this browser's local storage. With storage blocked, play continues in memory. Sound starts off. Reduced motion can be enabled in Settings and is always used when requested by the operating system.

## Progress and statistics (v1.1)

The strip below the title lights up through the highest tile on the board, up to 2048. Time and moves appear together and can be hidden in Settings.

- The timer starts on the first valid move. It pauses while a dialog is open or the tab is hidden. Undo rolls back the move count and progress. Returning to the initial board resets the clock.
- Select the bar chart to see your statistics. A game counts after its first valid move, including the current game and games you restart early. Continuing after 2048 keeps the same game and first win time.
- The 12-week calendar counts valid moves on each local date, including moves later undone. Brighter cells mean more moves. A streak remains active through the day after your last play.
- Statistics stay in this browser. Existing boards keep their move count, saved undo and best score. A game already in progress at upgrade starts tracking time from the upgrade and cannot set a fastest-time record.

## Develop

Use Node.js 24 and npm. Run `npm ci` followed by `npm run dev`. Open the address Vite prints.

- `npm test` runs game engine tests.
- `npm run build` type-checks the project and outputs the static site to `dist/`.
- `npm run preview` serves that build locally.
- `npm run test:e2e` builds and serves the production app on port 4173 for Playwright. If Chromium is unavailable at `/usr/bin/chromium`, install the Playwright browser first with `npx playwright install chromium`.
