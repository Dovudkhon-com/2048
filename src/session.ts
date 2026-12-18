import { useEffect, useState } from 'react'
import { move, newGame, outcome, type Game, type Direction, type Tile } from './game'

import { useClock } from './clock'
import {
  highestTile,
  localDay,
  moveCount,
  restoreTracking,
  totals,
  trackMove,
  type Tracking,
} from './stats'

type Save = {
  tracking: Tracking
  game: Game
  previous: Game | null
  best: number
  sound: boolean
  reduce: boolean
}

const key = 'meadow-2048-v1'
export const slideMs = 105

function validGame(game: Game) {
  const { tiles, nextId, score } = game
  return (
    Number.isSafeInteger(score) &&
    score >= 0 &&
    Number.isSafeInteger(nextId) &&
    typeof game.continued === 'boolean' &&
    Array.isArray(tiles) &&
    tiles.length >= 2 &&
    tiles.length <= 16 &&
    new Set(tiles.map((t) => t.pos)).size === tiles.length &&
    new Set(tiles.map((t) => t.id)).size === tiles.length &&
    tiles.every(
      (t) =>
        Number.isInteger(t.pos) &&
        t.pos >= 0 &&
        t.pos < 16 &&
        Number.isInteger(t.id) &&
        t.id > 0 &&
        t.id < nextId &&
        Number.isSafeInteger(t.value) &&
        t.value >= 2 &&
        Number.isInteger(Math.log2(t.value)),
    )
  )
}

function load(): Save {
  try {
    const data: Save = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (
      data &&
      validGame(data.game) &&
      (data.previous === null || validGame(data.previous)) &&
      Number.isSafeInteger(data.best) &&
      data.best >= data.game.score &&
      typeof data.reduce === 'boolean' &&
      typeof data.sound === 'boolean'
    )
      return { ...data, tracking: restoreTracking(data.tracking, data.game) }
  } catch {
    /* Start fresh if storage is unavailable or damaged. */
  }
  const game = newGame()
  return {
    game,
    tracking: restoreTracking(undefined, game),
    previous: null,
    best: 0,
    reduce: false,
    sound: false,
  }
}

let audio: AudioContext | undefined
function enableAudio() {
  if (!window.AudioContext) return
  audio ??= new AudioContext()
  if (audio.state === 'suspended') void audio.resume()
}

function chime(points: number) {
  if (!audio) return
  const tone = audio.createOscillator()
  const volume = audio.createGain()
  const now = audio.currentTime
  tone.frequency.value = 330 * 2 ** (Math.min(10, Math.log2(points) - 2) / 12)
  volume.gain.setValueAtTime(0, now)
  volume.gain.linearRampToValueAtTime(0.08, now + 0.01)
  volume.gain.exponentialRampToValueAtTime(0.0001, now + 0.2)
  tone.connect(volume).connect(audio.destination)
  tone.start()
  tone.stop(now + 0.21)
}

export function useSession(systemReduced: boolean, paused: boolean) {
  const [save, setSave] = useState(load)
  const [round, setRound] = useState(0)
  const [sliding, setSliding] = useState<Tile[] | null>(null)
  const [queue, setQueue] = useState<Direction[]>([])
  const [points, setPoints] = useState(0)
  const { game, previous, sound } = save
  const reduced = save.reduce || systemReduced
  const result = outcome(game)
  const moves = moveCount(game)
  const { elapsed, read, resetClock } = useClock(
    save.tracking.elapsedMs,
    moves > 0 && !paused && !result,
  )

  useEffect(() => {
    let lastWritten: string | undefined
    function persist() {
      try {
        // A timer checkpoint must never replace a newer board from another tab.
        if (lastWritten && localStorage.getItem(key) !== lastWritten) return
        lastWritten = JSON.stringify({ ...save, tracking: { ...save.tracking, elapsedMs: read() } })
        localStorage.setItem(key, lastWritten)
      } catch {
        /* Play can continue in memory. */
      }
    }
    function onVisibility() {
      if (document.hidden) persist()
    }
    persist()
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', persist)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', persist)
    }
  }, [save, read])

  // Persist the result immediately, but show both parent tiles until they meet.
  useEffect(() => {
    if (!sliding) return
    const timer = setTimeout(
      () => {
        setSliding(null)
        if (sound && points) chime(points)
      },
      reduced ? 0 : slideMs,
    )
    return () => clearTimeout(timer)
  }, [sliding, reduced, sound, points])

  useEffect(() => {
    if (sliding || !queue.length) return
    if (result) {
      setQueue([])
      return
    }
    const frame = requestAnimationFrame(() => {
      const turn = move(game, queue[0])
      setQueue((q) => q.slice(1))
      if (!turn) return
      if (reduced) {
        if (sound && turn.gain) chime(turn.gain)
      } else {
        setPoints(turn.gain)
        setSliding(turn.sliding)
      }
      const time = read()
      const day = localDay()
      setSave((s) => ({
        ...s,
        tracking: trackMove(s.tracking, turn.game, time, day),
        game: turn.game,
        previous: game,
        best: Math.max(s.best, turn.game.score),
      }))
    })
    return () => cancelAnimationFrame(frame)
  }, [sliding, game, queue, result, reduced, sound, read])

  function enqueue(direction: Direction) {
    if (result) return
    if (sound) enableAudio()
    setQueue((q) => [...q, direction])
  }

  function reset(undo: boolean) {
    if (undo && !previous) return
    const next = undo && previous ? previous : newGame()
    setQueue([])
    setSliding(null)
    setRound((n) => n + 1)
    setPoints(0)
    if (!moveCount(next)) resetClock()
    setSave((s) => ({
      ...s,
      game: next,
      previous: null,
      tracking: undo
        ? { ...s.tracking, wonAt: highestTile(next) >= 2048 ? s.tracking.wonAt : null }
        : {
            ...s.tracking,
            archived: totals(s.tracking, s.game),
            elapsedMs: 0,
            wonAt: null,
            timed: true,
          },
    }))
  }

  function toggleSound() {
    if (!sound) {
      enableAudio()
      chime(4)
    }
    setSave((s) => ({ ...s, sound: !s.sound }))
  }

  return {
    ...save,
    moves,
    elapsed,
    toggleCounters: () =>
      setSave((s) => ({
        ...s,
        tracking: { ...s.tracking, showCounters: !s.tracking.showCounters },
      })),
    round,
    enqueue,
    reset,
    toggleSound,
    reduced,
    sliding,
    result: sliding ? null : result,
    pause: () => setQueue([]),
    toggleMotion: () => setSave((s) => ({ ...s, reduce: !s.reduce })),
    keepPlaying: () => setSave((s) => ({ ...s, game: { ...s.game, continued: true } })),
  }
}
