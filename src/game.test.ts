import { expect, test } from 'vitest'
import { move, newGame, outcome, type Game } from './game'

function board(...values: number[]): Game {
  const tiles = values.map((value, pos) => ({ id: pos + 1, pos, value })).filter((t) => t.value)
  return { tiles, score: 0, nextId: values.length + 1, continued: false }
}

test('starts with two distinct cells and spawns 4 at the 90% boundary', () => {
  const game = newGame(() => 0.9)
  expect(game.tiles.map((t) => t.value)).toEqual([4, 4])
  expect(game.tiles[0].pos).not.toBe(game.tiles[1].pos)
  expect(newGame(() => 0.89).tiles[0].value).toBe(2)
})

test.each([
  ['left', [0, 1]],
  ['right', [3, 2]],
  ['up', [0, 4]],
  ['down', [12, 8]],
] as const)('moves %s, combining two separate pairs', (direction, positions) => {
  const vertical = direction === 'up' || direction === 'down'
  const input = vertical ? board(2, 0, 0, 0, 2, 0, 0, 0, 2, 0, 0, 0, 2) : board(2, 2, 2, 2)
  const snapshot = structuredClone(input)
  const { game, sliding, gain } = move(input, direction)!
  expect(input).toEqual(snapshot)
  expect(gain).toBe(8)
  expect(game.score).toBe(8)
  expect(sliding.map((t) => t.pos)).toEqual(positions.flatMap((p) => [p, p]))
  expect(game.tiles.slice(0, 2).map((t) => t.pos)).toEqual(positions)
  expect(game.tiles).toHaveLength(3)
})

test('merges once per tile even across gaps', () => {
  const { game, gain } = move(board(2, 0, 2, 4), 'left')!
  expect(game.tiles.slice(0, 2).map((t) => t.value)).toEqual([4, 4])
  expect(gain).toBe(4)
  expect(move(board(2, 2, 2), 'right')!.game.tiles[0]).toMatchObject({ value: 4, pos: 3 })
})

test('invalid moves never spawn tiles', () => {
  expect(
    move(board(2, 4), 'left', () => {
      throw Error('spawn')
    }),
  ).toBeNull()
})

test('only blocks on a full board with no adjacent matches', () => {
  expect(outcome(board(2, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4, 4, 2, 4, 2))).toBe('loss')
  expect(outcome(board(2, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4, 4, 2, 4, 4))).toBeNull()
  expect(outcome(board(2, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4, 4, 2, 8, 4))).toBeNull()
})

test('announces 2048 once', () => {
  const { game } = move(board(1024, 1024), 'right')!
  expect(outcome(game)).toBe('win')
  expect(outcome({ ...game, continued: true })).toBeNull()
})

test.each([
  ['mini', 3],
  ['zen', 5],
] as const)('%s uses every row and column for moves, spawns and losses', (mode, size) => {
  const last = size ** 2 - 1
  expect(newGame(() => 0.999, mode).tiles.map((tile) => tile.pos)).toEqual([last, last - 1])
  const cells = Array<number>(size ** 2).fill(0)
  cells[size - 1] = cells[last] = 2
  const rightEdge = board(...cells)
  expect(move(rightEdge, 'down', () => 0, mode)!.game.tiles[0]).toMatchObject({
    pos: last,
    value: 4,
  })
  expect(move(rightEdge, 'up', () => 0, mode)!.game.tiles[0]).toMatchObject({
    pos: size - 1,
    value: 4,
  })
  cells[size - 1] = 0
  cells[last - size + 1] = 2
  expect(move(board(...cells), 'left', () => 0, mode)!.game.tiles[0]).toMatchObject({
    pos: last - size + 1,
    value: 4,
  })
  expect(move(board(...cells), 'right', () => 0, mode)!.game.tiles[0]).toMatchObject({
    pos: last,
    value: 4,
  })
  const full: number[] = cells.map((_, i) => (i % 2 ? 4 : 2))
  // Equal values across row boundaries are not neighbors.
  full[size] = 16
  full[size - 1] = 16
  expect(outcome(board(...full), mode)).toBe('loss')
  full[last] = full[last - 1]
  expect(outcome(board(...full), mode)).toBeNull()
})

test('Mini wins at 512, Zen at 2048, and Blitz continues past 2048', () => {
  const mini = move(board(256, 256), 'right', () => 0, 'mini')!.game
  expect(outcome(mini, 'mini')).toBe('win')
  expect(outcome({ ...mini, continued: true }, 'mini')).toBeNull()
  expect(outcome(mini, 'zen')).toBeNull()
  expect(outcome(board(2048, 4), 'zen')).toBe('win')
  expect(outcome(board(2048, 4), 'blitz')).toBeNull()
})
