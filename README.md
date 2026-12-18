# 2048

A single-player, browser-based number puzzle built with React, TypeScript, Vite and Motion. The Space Grotesk font is bundled locally. No account, backend or API key is needed.

## Play

Use arrow keys, WASD, a mouse drag or a swipe on the board. Joining two equal tiles awards their combined value. In Classic, reach 2048 to win, then continue as far as you like. Undo reverses a move and its spawned tile while preserving your best score.

### Game modes

Select the mode name under the title to switch games. Each mode has its own board, undo history, timer, best score and statistics. Switching pauses the current game. New Game restarts only the selected mode.

| Mode | Board | Goal | Undo |
| --- | --- | --- | --- |
| Classic | 4×4 | Reach 2048 | One move |
| Daily | 4×4 | Reach 2048 in today's shared challenge | None |
| Mini | 3×3 | Reach 512 | One move |
| Zen | 5×5 | Reach 2048 and keep playing | Unlimited within a game |
| Blitz | 4×4 | Maximize your score in 120 seconds of active play | None |

Blitz ends at zero or when there are no legal moves. Its countdown stays visible even if move counters are hidden. You can continue after reaching the goal in Classic, Mini and Zen.

Existing saves keep their active mode and boards. Activity and preferences are shared across modes. Data stays in this browser's local storage. With storage blocked, play continues in memory. Sound starts off. Reduced motion can be enabled in Settings and is always used when requested by the operating system.

## What's new in v1.4

- **Themes** — Choose Grove (the original colors), Tide, Bloom or the light Paper theme in Settings. The board, progress strip and PNG scorecards use your palette in every mode.
- **Achievements** — Open the trophy to see personal records and progress toward 12 badges. Previous scores, game records and Daily streaks count where available. Badges and personal milestones survive undo, restart and reload. The individual mode statistics still follow the board.
- **Finishing a game** — The result shows a short sequence ending at your highest tile. Reduce motion in Settings or your device preferences to show it instantly.

## Install and play offline

Visit the game online over HTTPS and wait for **Ready to play offline** in Settings. Open **Install 2048** to use the browser prompt or see installation instructions. On iOS, open the game in Safari, tap Share and choose Add to Home Screen. Installation is optional.

The production build caches the game, icons, local fonts and all five modes, including the Daily shortcut. The daily puzzle uses your device's UTC date. Saves remain local to the browser or installed app. Clearing site data can remove both your progress and the offline files. To pick up a new download, close existing game windows and reopen the game.

## Daily challenge

Open [today's challenge](https://2048.dovudkhon.com/?mode=daily) or select Daily in the mode picker. Everyone gets the same starting tiles and sequence of tile values. New tile positions depend on which cells are free. Invalid moves leave the sequence unchanged.

You have one attempt per UTC day in this browser. Switching modes or reloading resumes it. Reach 2048 or run out of moves to finish. Each consecutive day you finish extends your Daily streak, tracked separately from the activity streak. A new board replaces the old one at midnight UTC. Daily statistics retain your best score and longest streak.

## Share a result

After a move, open Statistics and choose **Share result**. The same option appears on the Daily board and at the end of each game. Copy an emoji grid with the score, top tile, moves, time and game link, or download a PNG scorecard. Daily results include the date and streak, and the link opens the current challenge. Devices with Web Share can send the text directly through their share menu.

## Progress and statistics

The strip below the title lights up through the highest tile on the board, up to 512 in Mini and 2048 in other modes. Time and moves appear together and can be hidden in Settings.

- The timer starts on the first valid move. It pauses while a dialog is open or the tab is hidden. Undo rolls back the move count and progress. Returning to the initial board resets the clock.
- Select the bar chart to see your statistics. A game counts after its first valid move, including the current game and games you restart early. Continuing after reaching the goal keeps the same game and first win time.
- The 12-week calendar counts valid moves on each local date, including moves later undone. Brighter cells mean more moves. A streak remains active through the day after your last play.
- Statistics stay in this browser. Existing boards keep their move count, saved undo and best score. A game started before v1.1 starts tracking time from the upgrade and cannot set a fastest-time record.

## Develop

Use Node.js 24 and npm. Run `npm ci` followed by `npm run dev`. Open the address Vite prints.

- `npm test` runs game engine, statistics, Daily, scorecard, theme and achievement tests.
- `npm run build` type-checks the project and outputs the static site to `dist/`.
- `npm run preview` serves that build locally.
- `npm run test:e2e` builds and serves the production app on port 4173 for Playwright. If Chromium is unavailable at `/usr/bin/chromium`, install the Playwright browser first with `npx playwright install chromium`.

The offline worker is generated during the production build. Use `npm run preview` on localhost to test it. The development server does not register a worker.
