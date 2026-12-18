import { modes, type Mode } from './modes'

export type Direction = 'left' | 'right' | 'up' | 'down'
export type Tile = { id: number; pos: number; value: number }
export type Game = { tiles: Tile[]; score: number; nextId: number; continued: boolean }
export type Turn = { game: Game; sliding: Tile[]; gain: number }

function spawn(game: Game, random: () => number, size: number): Game {
  const occupied = new Set(game.tiles.map((t) => t.pos))
  const empty = Array.from({ length: size * size }, (_, i) => i).filter((i) => !occupied.has(i))
  const pos = empty[Math.floor(random() * empty.length)]
  const tile = { id: game.nextId, pos, value: random() < 0.9 ? 2 : 4 }
  return { ...game, nextId: tile.id + 1, tiles: [...game.tiles, tile] }
}

export function newGame(random = Math.random, mode: Mode = 'classic'): Game {
  const { size } = modes[mode]
  const empty = { tiles: [], score: 0, nextId: 1, continued: false }
  return spawn(spawn(empty, random, size), random, size)
}

export function outcome(game: Game, mode: Mode = 'classic') {
  const { size, target } = modes[mode]
  if (target && !game.continued && game.tiles.some((t) => t.value >= target)) return 'win'
  if (game.tiles.length < size * size) return null
  const cells = new Map(game.tiles.map((t) => [t.pos, t.value]))
  for (const { pos, value } of game.tiles) {
    if (
      (pos % size !== size - 1 && cells.get(pos + 1) === value) ||
      cells.get(pos + size) === value
    )
      return null
  }
  return 'loss'
}

// Read each line from its leading edge. Consuming pairs here prevents
// a freshly merged tile from combining again during the same move.
export function move(
  game: Game,
  direction: Direction,
  random = Math.random,
  mode: Mode = 'classic',
): Turn | null {
  const { size } = modes[mode]
  const cells = new Map(game.tiles.map((t) => [t.pos, t]))
  const sliding: Tile[] = []
  const tiles: Tile[] = []
  let { nextId } = game
  let gain = 0
  const vertical = direction === 'up' || direction === 'down'
  const reverse = direction === 'right' || direction === 'down'
  for (let line = 0; line < size; line++) {
    const positions = Array.from({ length: size }, (_, i) =>
      vertical ? i * size + line : line * size + i,
    )
    if (reverse) positions.reverse()
    const row = positions.map((p) => cells.get(p)).filter((t): t is Tile => !!t)
    let output = 0
    for (let i = 0; i < row.length; i++) {
      const pos = positions[output++]
      const tile = { ...row[i], pos }
      sliding.push(tile)
      if (tile.value === row[i + 1]?.value) {
        sliding.push({ ...row[++i], pos })
        const value = tile.value * 2
        gain += value
        tiles.push({ id: nextId++, value, pos })
      } else {
        tiles.push(tile)
      }
    }
  }
  if (!gain && tiles.every((t) => cells.get(t.pos)?.id === t.id)) return null
  const updated = { ...game, tiles, nextId, score: game.score + gain }
  return { game: spawn(updated, random, size), sliding, gain }
}
