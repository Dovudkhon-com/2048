import { expect, test } from 'vitest'
import { dailyRandom, dateLabel, finishDaily, restoreDaily, utcDay } from './daily'
import { move, newGame } from './game'
import { moveCount } from './stats'
import { scorecard } from './ShareResult'
import { modes, modeIds } from './modes'

const day = utcDay(Date.parse('2026-04-04T23:59:59Z'))

test('Daily uses the UTC date and starts a new stream at midnight', () => {
  expect(dateLabel(day)).toBe('2026-04-04')
  expect(utcDay(Date.parse('2026-04-05T05:00:00+05:00'))).toBe(day + 1)
  expect(newGame(dailyRandom(day))).not.toEqual(newGame(dailyRandom(day + 1)))
})

test('resuming by move count matches an uninterrupted stream, including blocked inputs', () => {
  const stream = dailyRandom(day)
  let game = newGame(stream, 'daily')
  let blocked = 0
  for (let i = 0; i < 10; i++) {
    for (const direction of ['left', 'left', 'down', 'right', 'up'] as const) {
      const resumed = dailyRandom(day, moveCount(game) + 2)
      const turn = move(game, direction, stream, 'daily')
      expect(move(game, direction, resumed, 'daily')).toEqual(turn)
      if (turn) game = turn.game
      else blocked++
    }
  }
  expect(blocked).toBeGreaterThan(0)
  expect(moveCount(game)).toBe(50 - blocked)
})

test('finishing counts once per day, consecutive dates extend the streak and gaps preserve the record', () => {
  const first = finishDaily(restoreDaily(undefined, day))
  expect(first.streak).toBe(1)
  expect(finishDaily(first)).toEqual(first)
  const second = finishDaily({ ...first, day: day + 1 })
  expect(second.streak).toBe(2)
  expect(finishDaily({ ...second, day: day + 3 })).toMatchObject({ streak: 1, longest: 2 })
})

test.each(modeIds)('%s scorecards match the board dimensions and link to the game', (mode) => {
  const game = newGame(dailyRandom(day), mode)
  const card = scorecard({
    game,
    mode,
    result: null,
    daily: restoreDaily(undefined, day),
    elapsed: 0,
  })
  const grid = card.text.split('\n\n')[1].split('\n')
  expect(grid).toHaveLength(modes[mode].size)
  for (const row of grid) expect([...row]).toHaveLength(modes[mode].size)
  expect(card.text.split('\n').at(-1)).toBe(
    'https://2048.dovudkhon.com/' + (mode === 'daily' ? '?mode=daily' : ''),
  )
})
