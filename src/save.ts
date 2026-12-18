import { milestones, type Milestones } from './achievements'
import { themeNames, type Theme } from './palette'
import { newGame, type Game, type Tile } from './game'
import { modes, modeIds, type Mode } from './modes'
import { dailyRandom, restoreDaily, utcDay, type Daily } from './daily'
import { restoreTracking, totals, type Tracking } from './stats'

export const key = 'meadow-2048-v1'

// Zen keeps every turn. Only the most recent undo needs tile IDs for animation.
// Older positions use one number per cell to keep long games small in storage.
type Snapshot = [score: number, nextId: number, continued: boolean, cells: number[]]
export function snapshot(game: Game): Snapshot {
  const cells = Array<number>(modes.zen.size ** 2).fill(0)
  for (const t of game.tiles) cells[t.pos] = t.value
  return [game.score, game.nextId, game.continued, cells]
}

export function unpack([score, nextId, continued, cells]: Snapshot): Game {
  const tiles: Tile[] = []
  cells.forEach((value, pos) => {
    if (value) tiles.push({ id: tiles.length + 1, pos, value })
  })
  return { score, nextId, continued, tiles }
}

type Run = {
  tracking: Tracking
  game: Game
  previous: Game | null
  history: Snapshot[]
  best: number
}

export type Save = Run & {
  milestones: Milestones
  theme: Theme
  daily: Daily
  mode: Mode
  parked: Partial<Record<Mode, Run>>
  sound: boolean
  reduce: boolean
}

function validGame(game: Game, size: number) {
  const { tiles, nextId, score } = game
  return (
    Number.isSafeInteger(score) &&
    score >= 0 &&
    Number.isSafeInteger(nextId) &&
    typeof game.continued === 'boolean' &&
    Array.isArray(tiles) &&
    tiles.length >= 2 &&
    tiles.length <= size ** 2 &&
    new Set(tiles.map((t) => t.pos)).size === tiles.length &&
    new Set(tiles.map((t) => t.id)).size === tiles.length &&
    tiles.every(
      (t) =>
        Number.isInteger(t.pos) &&
        t.pos >= 0 &&
        t.pos < size ** 2 &&
        Number.isInteger(t.id) &&
        t.id > 0 &&
        t.id < nextId &&
        Number.isSafeInteger(t.value) &&
        t.value >= 2 &&
        Number.isInteger(Math.log2(t.value)),
    )
  )
}

function fresh(mode: Mode, day = utcDay()): Run {
  const game = newGame(mode === 'daily' ? dailyRandom(day) : Math.random, mode)
  return { game, previous: null, history: [], tracking: restoreTracking(undefined, game), best: 0 }
}

function restoreRun(data: Run, mode: Mode): Run | null {
  const { size } = modes[mode]
  try {
    const { game, previous, best, tracking } = data
    if (
      !validGame(game, size) ||
      (previous !== null && !validGame(previous, size)) ||
      !Number.isSafeInteger(best) ||
      best < game.score
    )
      return null
    const history =
      mode === 'zen' &&
      previous &&
      Array.isArray(data.history) &&
      data.history.every((entry) => entry[3].length === size ** 2 && validGame(unpack(entry), size))
        ? data.history
        : []
    return {
      game,
      previous: mode === 'blitz' || mode === 'daily' ? null : previous,
      best,
      history,
      tracking: restoreTracking(tracking, game),
    }
  } catch {
    return null
  }
}

// Archive yesterday once, even when Daily is parked behind another game.
export function refreshDaily(save: Save, today: number): Save {
  const { daily } = save
  if (today <= daily.day) return save
  const updated = {
    ...save,
    daily: { ...daily, day: today, streak: daily.lastFinished === today - 1 ? daily.streak : 0 },
  }
  const old = save.mode === 'daily' ? save : save.parked.daily
  if (!old) return updated
  const next = fresh('daily', today)
  next.best = old.best
  next.tracking = {
    ...old.tracking,
    archived: totals(old.tracking, old.game, 'daily'),
    elapsedMs: 0,
    wonAt: null,
    timed: true,
  }
  return save.mode === 'daily'
    ? { ...updated, ...next }
    : { ...updated, parked: { ...save.parked, daily: next } }
}

function loadSave(): Save {
  try {
    const data: Save = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (data && typeof data.sound === 'boolean' && typeof data.reduce === 'boolean') {
      const mode = modeIds.includes(data.mode) ? data.mode : 'classic'
      const parked: Save['parked'] = {}
      for (const id of modeIds) {
        const saved = data.parked?.[id]
        if (id !== mode && saved) {
          const run = restoreRun(saved, id)
          if (run) parked[id] = run
        }
      }
      const restored = {
        theme: themeNames.includes(data.theme) ? data.theme : themeNames[0],
        daily: restoreDaily(data.daily, utcDay()),
        ...(restoreRun(data, mode) ?? fresh(mode)),
        mode,
        parked,
        sound: data.sound,
        reduce: data.reduce,
      }
      return { ...restored, milestones: milestones(restored, data.milestones) }
    }
  } catch {
    /* Storage can be unavailable or damaged. */
  }
  const initial = {
    theme: themeNames[0],
    daily: restoreDaily(undefined, utcDay()),
    ...fresh('classic'),
    mode: 'classic' as const,
    parked: {},
    sound: false,
    reduce: false,
  }
  return { ...initial, milestones: milestones(initial) }
}

export function load(): Save {
  const save = refreshDaily(loadSave(), utcDay())
  if (new URLSearchParams(location.search).get('mode') === 'daily' && save.mode !== 'daily') {
    return changeMode(save, 'daily', save.tracking.elapsedMs)
  }
  return save
}

export function changeMode(save: Save, mode: Mode, elapsedMs: number): Save {
  const { game, previous, history, best, tracking, sound, reduce } = save
  const parked = { ...save.parked }
  const next = parked[mode] ?? fresh(mode, save.daily.day)
  delete parked[mode]
  // Activity and display preferences follow the player, not the board.
  parked[save.mode] = {
    game,
    previous,
    history,
    best,
    tracking: { ...tracking, elapsedMs, days: {} },
  }
  return {
    ...next,
    daily: save.daily,
    theme: save.theme,
    milestones: save.milestones,
    mode,
    parked,
    sound,
    reduce,
    tracking: { ...next.tracking, days: tracking.days, showCounters: tracking.showCounters },
  }
}
