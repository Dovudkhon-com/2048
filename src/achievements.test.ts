import { test, expect } from 'vitest'
import { badges, milestones, earned } from './achievements'
import { newGame } from './game'
import { changeMode, type Save } from './save'
import { restoreTracking } from './stats'
import { modeIds } from './modes'
import { restoreDaily } from './daily'
import { themeNames, tileColor } from './palette'

function player(): Save {
  const game = newGame()
  const initial = {
    game,
    tracking: restoreTracking(undefined, game),
    daily: restoreDaily(undefined, 20000),
    mode: 'classic' as const,
    parked: {},
    sound: false,
    reduce: false,
    history: [],
    best: 0,
    previous: null,
    theme: 'Grove' as const,
  }
  return { ...initial, milestones: milestones(initial) }
}

test('unplayed boards do not count toward badges, moves or games', () => {
  let save = player()
  for (const mode of modeIds.slice(1)) save = changeMode(save, mode, 0)
  expect(milestones(save)).toMatchObject({ games: 0, moves: 0, modes: 0 })
  expect(earned(milestones(save))).toEqual([])
})

test('archived and live records from five modes count exactly once, including an old Daily streak', () => {
  let save = player()
  for (const mode of modeIds) {
    if (mode !== save.mode) save = changeMode(save, mode, 0)
    save.tracking.archived = {
      games: 10,
      wins: 1,
      points: 50000,
      moves: 200,
      highest: 2048,
      fastest: null,
    }
    save.best = 12000
  }
  save.daily.longest = 3
  save.game = {
    tiles: [
      { id: 3, value: 4096, pos: 0 },
      { id: 4, value: 2, pos: 1 },
    ],
    nextId: 5,
    continued: false,
    score: 4096,
  }
  const stats = milestones(save)
  expect(stats).toMatchObject({ games: 51, tile: 4096, score: 12000, modes: 5, moves: 1001 })
  expect(earned(stats)).toHaveLength(badges.length)
  expect(milestones(changeMode(save, 'classic', 0))).toEqual(stats)
})

test('records survive undo, without awarding a mode-specific badge for another mode', () => {
  const save = player()
  const stats = milestones({
    ...save,
    best: 10000,
    tracking: { ...save.tracking, archived: { ...save.tracking.archived, highest: 2048 } },
  })
  expect(earned(milestones(save, stats)).map((b) => b.name)).toEqual([
    'First merge',
    'Building up',
    'High scorer',
    'The classic',
  ])
  expect(milestones(save, { ...stats, games: Infinity, tile: NaN })).toMatchObject({
    games: 0,
    tile: 0,
  })
})

test.each(themeNames)(
  '%s defines distinct colors through 2048 and supports endless play',
  (theme) => {
    const colors = Array.from({ length: 20 }, (_, i) => tileColor(2 ** (i + 1), theme))
    expect(new Set(colors.slice(0, 11)).size).toBe(11)
    for (const color of colors) expect(color).toMatch(/^#[a-f0-9]{6}$/)
  },
)
