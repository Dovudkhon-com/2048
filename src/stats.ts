import type { Game } from './game'
import { modes, type Mode } from './modes'

export function highestTile(game: Game) {
  return Math.max(...game.tiles.map((t) => t.value))
}

// Each spawn adds one ID and one tile. Merges add an ID but remove a
// tile. This also recovers the move count from boards saved before v1.1.
export function moveCount(game: Game) {
  return Math.max(0, Math.floor((game.nextId + game.tiles.length - 5) / 2))
}

export type Records = {
  games: number
  wins: number
  moves: number
  points: number
  highest: number
  fastest: number | null
}

export const emptyRecords: Records = {
  games: 0,
  wins: 0,
  moves: 0,
  points: 0,
  highest: 0,
  fastest: null,
}

export type Activity = Record<number, number>
export type Tracking = {
  archived: Records
  days: Activity
  elapsedMs: number
  wonAt: number | null
  timed: boolean
  showCounters: boolean
}

function count(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}

export function restoreTracking(data: Tracking | undefined, game: Game): Tracking {
  const a = data?.archived
  if (
    data &&
    a &&
    [a.games, a.wins, a.moves, a.points, a.highest, data.elapsedMs].every(count) &&
    (a.fastest === null || count(a.fastest)) &&
    (data.wonAt === null || count(data.wonAt)) &&
    typeof data.timed === 'boolean' &&
    typeof data.showCounters === 'boolean' &&
    data.days &&
    typeof data.days === 'object' &&
    !Array.isArray(data.days) &&
    Object.entries(data.days).every(([day, moves]) => count(Number(day)) && count(moves))
  ) {
    return data
  }
  return {
    archived: emptyRecords,
    days: {},
    elapsedMs: 0,
    wonAt: null,
    timed: moveCount(game) === 0,
    showCounters: true,
  }
}

// Include the live board on demand. Only starting a new game archives it,
// so undo, reload and continuing after a win cannot double-count a game.
export function totals({ archived, wonAt }: Tracking, game: Game, mode: Mode = 'classic'): Records {
  const { target } = modes[mode]
  const moves = moveCount(game)
  if (!moves) return archived
  const highest = highestTile(game)
  return {
    games: archived.games + 1,
    wins: archived.wins + Number(target !== null && highest >= target),
    moves: archived.moves + moves,
    points: archived.points + game.score,
    highest: Math.max(archived.highest, highest),
    fastest: wonAt === null ? archived.fastest : Math.min(wonAt, archived.fastest ?? Infinity),
  }
}

export function trackMove(
  tracking: Tracking,
  next: Game,
  elapsedMs: number,
  day: number,
  mode: Mode = 'classic',
): Tracking {
  const { target } = modes[mode]
  const won = target !== null && tracking.timed && highestTile(next) >= target
  return {
    ...tracking,
    elapsedMs,
    wonAt: won ? (tracking.wonAt ?? elapsedMs) : null,
    days: { ...tracking.days, [day]: (tracking.days[day] ?? 0) + 1 },
  }
}

const dayMs = 86400000

// Index local calendar dates by day so daylight saving changes don't break streaks.
export function localDay(date = new Date()) {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / dayMs
}

export function activitySummary(days: Activity, today: number) {
  let last = -Infinity
  let streak = 0
  let longest = 0
  for (const day of Object.keys(days)
    .map(Number)
    .sort((a, b) => a - b)) {
    if (!days[day] || day > today) continue
    streak = day === last + 1 ? streak + 1 : 1
    last = day
    longest = Math.max(streak, longest)
  }
  const calendar = Array.from({ length: 84 }, (_, i) => {
    const day = today - 83 + i
    return { date: new Date(day * dayMs).toISOString().slice(0, 10), moves: days[day] ?? 0 }
  })
  return { current: last >= today - 1 ? streak : 0, longest, calendar }
}

export function duration(ms: number) {
  const seconds = Math.floor(ms / 1000)
  const hours = Math.floor(seconds / 3600)
  const digits = (n: number) => String(n).padStart(2, '0')
  return (
    (hours ? hours + ':' : '') + digits(Math.floor(seconds / 60) % 60) + ':' + digits(seconds % 60)
  )
}
