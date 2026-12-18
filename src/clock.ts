import { useCallback, useEffect, useRef, useState } from 'react'

// The timeout only refreshes the display. Sample the monotonic clock for
// moves and saves so throttled ticks never determine a player's time.
export function useClock(initialMs: number, running: boolean) {
  const base = useRef(initialMs)
  const since = useRef<number | null>(null)
  const [elapsed, setElapsed] = useState(initialMs)
  const read = useCallback(
    () =>
      Math.floor(base.current + (since.current === null ? 0 : performance.now() - since.current)),
    [],
  )

  useEffect(() => {
    if (!running) return
    let timer: number | undefined
    function pause() {
      base.current = read()
      since.current = null
      clearTimeout(timer)
      setElapsed(base.current)
    }
    function tick() {
      const now = read()
      setElapsed(now)
      timer = window.setTimeout(tick, 1000 - (now % 1000))
    }
    function sync() {
      if (document.hidden) return pause()
      if (since.current !== null) return
      since.current = performance.now()
      tick()
    }
    sync()
    document.addEventListener('visibilitychange', sync)
    window.addEventListener('pagehide', pause)
    window.addEventListener('pageshow', sync)
    return () => {
      pause()
      document.removeEventListener('visibilitychange', sync)
      window.removeEventListener('pagehide', pause)
      window.removeEventListener('pageshow', sync)
    }
  }, [running, read])

  function resetClock() {
    base.current = 0
    since.current = null
    setElapsed(0)
  }
  return { elapsed, read, resetClock }
}
