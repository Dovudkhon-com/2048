import {
  Sparkles,
  Layers,
  Waypoints,
  Grid3X3,
  Zap,
  Leaf,
  Flame,
  Footprints,
  Medal,
  Trophy,
  Award,
  Crown,
} from 'lucide-react'
import type { Save } from './save'
import { modeIds } from './modes'
import { totals } from './stats'

export const badges = [
  {
    icon: Sparkles,
    name: 'First merge',
    hint: 'Score your first points',
    stat: 'score',
    target: 4,
  },
  { icon: Layers, name: 'Building up', hint: 'Make a 128 tile', stat: 'tile', target: 128 },
  { icon: Waypoints, name: 'Explorer', hint: 'Play all five modes', stat: 'modes', target: 5 },
  { icon: Grid3X3, name: 'Small wonder', hint: 'Reach 512 in Mini', stat: 'mini', target: 512 },
  { icon: Zap, name: 'Quick thinking', hint: 'Score 1,000 in Blitz', stat: 'blitz', target: 1000 },
  { icon: Leaf, name: 'Room to grow', hint: 'Reach 1024 in Zen', stat: 'zen', target: 1024 },
  { icon: Flame, name: 'On a roll', hint: 'Finish 3 Dailies in a row', stat: 'daily', target: 3 },
  { icon: Footprints, name: 'Four digits', hint: 'Make 1,000 moves', stat: 'moves', target: 1000 },
  {
    icon: Medal,
    name: 'High scorer',
    hint: 'Score 10,000 in a game',
    stat: 'score',
    target: 10000,
  },
  {
    icon: Trophy,
    name: 'The classic',
    hint: 'Reach 2048 in Classic',
    stat: 'classic',
    target: 2048,
  },
  { icon: Award, name: 'Regular', hint: 'Play 50 games', stat: 'games', target: 50 },
  { icon: Crown, name: 'Beyond', hint: 'Make a 4096 tile', stat: 'tile', target: 4096 },
] as const

export type Milestones = Record<(typeof badges)[number]['stat'], number>

export const earned = (stats: Milestones) => badges.filter((b) => stats[b.stat] >= b.target)

// Use the existing records for backfill. Keep personal milestones through undo
// without changing the per-mode statistics that follow the current board.
export function milestones(save: Omit<Save, 'milestones'>, previous?: Milestones): Milestones {
  const stats: Milestones = {
    score: 0,
    tile: 0,
    modes: 0,
    mini: 0,
    blitz: 0,
    zen: 0,
    daily: save.daily.longest,
    moves: 0,
    classic: 0,
    games: 0,
  }
  for (const mode of modeIds) {
    const run = mode === save.mode ? save : save.parked[mode]
    if (!run) continue
    const records = totals(run.tracking, run.game, mode)
    stats.score = Math.max(stats.score, run.best)
    stats.tile = Math.max(stats.tile, records.highest)
    stats.games += records.games
    stats.moves += records.moves
    if (records.games) stats.modes++
    if (mode === 'blitz') stats.blitz = run.best
    else if (mode !== 'daily') stats[mode] = records.highest
  }
  for (const stat of Object.keys(stats) as (keyof Milestones)[]) {
    const best = previous?.[stat]
    if (best !== undefined && Number.isSafeInteger(best) && best > stats[stat]) stats[stat] = best
  }
  return stats
}
