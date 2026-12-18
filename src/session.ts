import { milestones } from './achievements'
import type { Theme } from './palette'
import { useEffect, useState } from 'react'
import { move, newGame, outcome, type Direction, type Tile } from './game'
import { key, load, changeMode, snapshot, unpack, refreshDaily } from './save'
import { modes, blitzMs, type Mode } from './modes'
import { dailyRandom, dayMs, utcDay, finishDaily } from './daily'
import { useClock } from './clock'
import { highestTile, localDay, moveCount, totals, trackMove } from './stats'

export const slideMs = 105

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
  const { game, previous, sound, mode } = save
  const { target } = modes[mode]
  const limit = mode === 'blitz' ? blitzMs : Infinity
  const reduced = save.reduce || systemReduced
  const boardResult = outcome(game, mode)
  const moves = moveCount(game)
  const dailyDay = save.daily.day
  const { elapsed, read, resetClock } = useClock(
    save.tracking.elapsedMs,
    moves > 0 && !paused && !boardResult,
    limit,
  )
  const result = elapsed >= limit ? 'timeout' : boardResult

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

  useEffect(() => {
    const url = new URL(location.href)
    if (url.searchParams.get('mode') === 'daily') {
      url.searchParams.delete('mode')
      history.replaceState(history.state, '', url)
    }
  }, [])

  useEffect(() => {
    function checkDate() {
      const today = utcDay()
      if (document.hidden || today <= dailyDay) return
      if (mode === 'daily') {
        clearMotion()
        resetClock()
      }
      setSave((s) => refreshDaily(s, today))
    }
    const alarm = window.setTimeout(checkDate, Math.max(0, (dailyDay + 1) * dayMs - Date.now()))
    document.addEventListener('visibilitychange', checkDate)
    window.addEventListener('pageshow', checkDate)
    window.addEventListener('focus', checkDate)
    return () => {
      clearTimeout(alarm)
      document.removeEventListener('visibilitychange', checkDate)
      window.removeEventListener('pageshow', checkDate)
      window.removeEventListener('focus', checkDate)
    }
  }, [dailyDay, mode])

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
      const time = read()
      if (time >= limit || (mode === 'daily' && dailyDay !== utcDay())) {
        setQueue([])
        return
      }
      const random = mode === 'daily' ? dailyRandom(dailyDay, moves + 2) : Math.random
      const turn = move(game, queue[0], random, mode)
      setQueue((q) => q.slice(1))
      if (!turn) return
      if (reduced) {
        if (sound && turn.gain) chime(turn.gain)
      } else {
        setPoints(turn.gain)
        setSliding(turn.sliding)
      }
      const day = localDay()
      setSave((s) => {
        const next = {
          ...s,
          daily: mode === 'daily' && outcome(turn.game, mode) ? finishDaily(s.daily) : s.daily,
          tracking: trackMove(s.tracking, turn.game, time, day, mode),
          game: turn.game,
          previous: game,
          history: mode === 'zen' && s.previous ? [...s.history, snapshot(s.previous)] : s.history,
          best: Math.max(s.best, turn.game.score),
        }
        next.milestones = milestones(next, s.milestones)
        return next
      })
    })
    return () => cancelAnimationFrame(frame)
  }, [sliding, game, queue, result, reduced, sound, read, mode, limit, dailyDay, moves])

  function enqueue(direction: Direction) {
    if (result) return
    if (sound) enableAudio()
    setQueue((q) => [...q, direction])
  }

  function clearMotion() {
    setQueue([])
    setSliding(null)
    setRound((n) => n + 1)
    setPoints(0)
  }

  function selectMode(nextMode: Mode) {
    if (mode === nextMode) return
    const next = changeMode(refreshDaily(save, utcDay()), nextMode, read())
    clearMotion()
    resetClock(next.tracking.elapsedMs)
    setSave(next)
  }

  function reset(undo: boolean) {
    if (mode === 'daily') return
    if (undo && (!previous || mode === 'blitz')) return
    const next = undo && previous ? previous : newGame(Math.random, mode)
    clearMotion()
    if (!moveCount(next)) resetClock()
    setSave((s) => ({
      ...s,
      game: next,
      previous: undo && s.history.length ? unpack(s.history[s.history.length - 1]) : null,
      history: undo ? s.history.slice(0, -1) : [],
      tracking: undo
        ? { ...s.tracking, wonAt: target && highestTile(next) >= target ? s.tracking.wonAt : null }
        : {
            ...s.tracking,
            archived: totals(s.tracking, s.game, mode),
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
    selectMode,
    elapsed,
    setTheme: (theme: Theme) => setSave((s) => ({ ...s, theme })),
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
  } as const
}
