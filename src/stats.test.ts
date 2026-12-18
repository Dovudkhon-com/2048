import { expect, test } from 'vitest'
import { move, newGame } from './game'
import {
  activitySummary,
  duration,
  localDay,
  moveCount,
  restoreTracking,
  totals,
  trackMove,
} from './stats'

test('counts each valid move once regardless of how many pairs merge', () => {
  const initial = newGame(() => 0)
  const first = move(initial, 'right', () => 0)!
  const second = move(first.game, 'down', () => 0)!
  const third = move(second.game, 'down', () => 0)!
  expect([initial, first.game, second.game, third.game].map(moveCount)).toEqual([0, 1, 2, 3])
  expect(
    moveCount({ ...initial, nextId: 9, tiles: [...initial.tiles, { id: 8, pos: 5, value: 2 }] }),
  ).toBe(3)
})

test('keeps a single win and its first time when continuing and archiving', () => {
  const game = newGame(() => 0)
  game.tiles.forEach((t) => (t.value = 1024))
  const start = restoreTracking(undefined, game)
  expect(totals(start, game).games).toBe(0)
  const won = move(game, 'left', () => 0)!.game
  const win = trackMove(start, won, 61500, 100)
  const continued = move({ ...won, continued: true }, 'down', () => 0)!.game
  const next = trackMove(win, continued, 90000, 100)
  const archived = totals(next, continued)
  expect(archived).toEqual({
    games: 1,
    wins: 1,
    moves: 2,
    points: 2048,
    highest: 2048,
    fastest: 61500,
  })
  expect(totals({ ...start, archived }, newGame())).toEqual(archived)
  expect(next.days[100]).toBe(2)
})

test('pre-upgrade games keep their moves but cannot set a fastest time', () => {
  const game = move(
    newGame(() => 0),
    'right',
  )!.game
  const tracking = restoreTracking(undefined, game)
  game.tiles[0].value = 2048
  expect(totals(trackMove(tracking, game, 1000, 10), game)).toMatchObject({
    wins: 1,
    moves: 1,
    fastest: null,
  })
})

test('groups local days across year boundaries and allows today to remain unplayed', () => {
  const today = localDay(new Date(2026, 0, 1, 0, 0))
  expect(localDay(new Date(2025, 11, 31, 23, 59))).toBe(today - 1)
  const days = { [today - 7]: 10, [today - 6]: 1, [today - 5]: 1, [today - 2]: 1, [today - 1]: 1 }
  const summary = activitySummary(days, today)
  expect(summary).toMatchObject({ longest: 3, current: 2 })
  expect(summary.calendar).toHaveLength(84)
  expect(summary.calendar.at(-1)).toEqual({ date: '2026-01-01', moves: 0 })
  expect(activitySummary(days, today + 1).current).toBe(0)
})

test('displays hours only when needed', () => {
  expect([0, 59999, 60000, 3661000].map(duration)).toEqual(['00:00', '00:59', '01:00', '1:01:01'])
})
