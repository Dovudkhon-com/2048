import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { motion, useReducedMotion } from 'motion/react'
import {
  ArrowRight,
  CircleHelp,
  ChartNoAxesColumn,
  Timer,
  Move,
  Plus,
  Settings,
  Trophy,
  Undo2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import '@fontsource-variable/space-grotesk'
import { slideMs, useSession } from './session'
import type { Direction } from './game'
import { duration, highestTile } from './stats'
import { Statistics } from './Statistics'
import './style.css'

const keys: Record<string, Direction> = {
  arrowleft: 'left',
  a: 'left',
  arrowright: 'right',
  d: 'right',
  arrowup: 'up',
  w: 'up',
  arrowdown: 'down',
  s: 'down',
}

type Session = ReturnType<typeof useSession>

function Board({ session }: { session: Session }) {
  const start = useRef<{ x: number; y: number } | null>(null)
  const { game, previous, sliding, reduced, enqueue } = session
  const tiles = sliding ?? game.tiles
  return (
    <section
      className="board"
      aria-label="Game board"
      onPointerDown={(e) => {
        if (e.button !== 0 || !e.isPrimary) return
        e.currentTarget.setPointerCapture(e.pointerId)
        start.current = { x: e.clientX, y: e.clientY }
      }}
      onPointerCancel={() => {
        start.current = null
      }}
      onPointerUp={(e) => {
        if (!start.current || !e.isPrimary) return
        const dx = e.clientX - start.current.x
        const dy = e.clientY - start.current.y
        start.current = null
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return
        enqueue(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up')
      }}
    >
      <div className="grid">
        {Array.from({ length: 16 }, (_, i) => (
          <div className="cell" key={i} />
        ))}
        {tiles.map(({ id, pos, value }) => {
          const merge = !!previous && id >= previous.nextId && id !== game.nextId - 1
          return (
            <motion.div
              className="slot"
              key={id}
              initial={false}
              animate={{ x: (pos % 4) * 100 + '%', y: Math.floor(pos / 4) * 100 + '%' }}
              transition={{ duration: reduced ? 0 : slideMs / 1000, ease: [0.22, 0.68, 0.35, 1] }}
            >
              <motion.div
                className="tile"
                data-digits={String(value).length}
                data-value={value}
                data-color={value}
                data-pos={pos}
                aria-label={`Row ${Math.floor(pos / 4) + 1}, column ${(pos % 4) + 1}, ${value}`}
                initial={
                  reduced
                    ? false
                    : merge
                      ? { scale: 1, filter: 'brightness(1)' }
                      : { scale: 0.9, opacity: 0 }
                }
                animate={
                  merge && !reduced
                    ? {
                        scale: [1, 1.04, 1],
                        filter: ['brightness(1)', 'brightness(1.1)', 'brightness(1)'],
                      }
                    : { scale: 1, opacity: 1 }
                }
                transition={{ duration: reduced ? 0 : merge ? 0.11 : 0.1, ease: 'easeOut' }}
              >
                {value}
              </motion.div>
            </motion.div>
          )
        })}
      </div>
    </section>
  )
}

function Modal({
  title,
  close,
  children,
}: {
  title: string
  close?: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby="title"
      onCancel={(e) => {
        e.preventDefault()
        close?.()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close?.()
      }}
    >
      <div className="panel">
        {close && (
          <button aria-label="Close" className="close" onClick={close}>
            <X />
          </button>
        )}
        <h2 id="title">{title}</h2>
        {children}
      </div>
    </dialog>
  )
}

function Score({ label, value }: { label: string; value: number }) {
  const size = value >= 1000000 ? 'long' : value >= 10000 ? 'compact' : ''
  return (
    <div>
      <span>{label}</span>
      <strong className={size} aria-live={label === 'Score' ? 'polite' : 'off'}>
        <span key={value}>{value.toLocaleString()}</span>
      </strong>
    </div>
  )
}

function App() {
  const systemReduced = !!useReducedMotion()
  const [panel, setPanel] = useState<'settings' | 'help' | 'restart' | 'stats' | null>(null)
  const session = useSession(systemReduced, !!panel)
  const highest = highestTile(session.game)
  const { previous, game, best, result, reduced, sound, toggleSound, reset, enqueue } = session
  const close = () => setPanel(null)
  const summary = session.tracking.showCounters && (
    <small>
      {session.moves.toLocaleString()} moves · {duration(session.elapsed)}
    </small>
  )
  const restart = () => {
    reset(false)
    close()
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (panel || result || e.altKey || e.ctrlKey || e.metaKey) return
      const direction = keys[e.key.toLowerCase()]
      if (direction) {
        e.preventDefault()
        if (!e.repeat) enqueue(direction)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [panel, result, enqueue])

  return (
    <div className={reduced ? 'app reduced' : 'app'}>
      <main>
        <div className="brand">
          <h1>2048</h1>
          <div
            className="spectrum"
            role="progressbar"
            aria-label="Progress to 2048"
            aria-valuemin={0}
            aria-valuemax={11}
            aria-valuenow={Math.min(11, Math.log2(highest))}
            aria-valuetext={`Highest tile ${highest} of 2048`}
            title={`Highest tile · ${highest}`}
          >
            {Array.from({ length: 11 }, (_, i) => (
              <i
                key={i}
                data-color={2 ** (i + 1)}
                className={2 ** (i + 1) <= highest ? 'reached' : ''}
              />
            ))}
          </div>
        </div>
        <div className="scores">
          <Score label="Score" value={game.score} />
          <Score label="Best" value={best} />
        </div>
        {session.tracking.showCounters && (
          <div className="counters">
            <span role="timer" aria-label="Elapsed time">
              <Timer aria-hidden="true" />
              {duration(session.elapsed)}
            </span>
            <span>
              <Move aria-hidden="true" />
              {session.moves.toLocaleString()} {session.moves === 1 ? 'move' : 'moves'}
            </span>
          </div>
        )}
        <Board session={session} key={session.round} />
        <div className="actions">
          <button disabled={!previous} onClick={() => reset(true)}>
            <Undo2 />
            Undo
          </button>
          <button
            className="primary"
            onClick={() => {
              session.pause()
              setPanel('restart')
            }}
          >
            <Plus />
            New Game
          </button>
        </div>
        <div className="tools">
          <button aria-label={sound ? 'Mute sound' : 'Enable sound'} onClick={toggleSound}>
            {sound ? <Volume2 /> : <VolumeX />}
          </button>
          <button
            aria-label="Statistics"
            title="Statistics"
            onClick={() => {
              session.pause()
              setPanel('stats')
            }}
          >
            <ChartNoAxesColumn />
          </button>
          <button
            aria-label="How to play"
            onClick={() => {
              session.pause()
              setPanel('help')
            }}
          >
            <CircleHelp />
          </button>
          <button
            aria-label="Settings"
            onClick={() => {
              session.pause()
              setPanel('settings')
            }}
          >
            <Settings />
          </button>
        </div>
      </main>
      {panel === 'stats' && (
        <Modal title="Statistics" close={close}>
          <Statistics game={game} tracking={session.tracking} best={best} />
        </Modal>
      )}
      {panel === 'help' && (
        <Modal title="How to play" close={close}>
          <p>Swipe, drag, or press the arrow keys or WASD to slide all tiles in one direction.</p>
          <div className="example">
            <span data-color="2">2</span> + <span data-color="2">2</span> <ArrowRight />{' '}
            <span data-color="4">4</span>
          </div>
          <p>
            Matching tiles merge once per move. Each move adds a new 2 or 4. Reach{' '}
            <strong>2048</strong> before you run out of moves!
          </p>
          <p>The strip under the title lights up as you reach each tile from 2 to 2048.</p>
          <button className="primary" onClick={close}>
            Got it
          </button>
        </Modal>
      )}
      {panel === 'settings' && (
        <Modal title="Settings" close={close}>
          <button role="switch" aria-checked={sound} onClick={toggleSound}>
            Merge sounds
            <i />
          </button>
          <button
            role="switch"
            aria-checked={reduced}
            disabled={systemReduced}
            onClick={session.toggleMotion}
          >
            Reduce motion
            <i />
          </button>
          <button
            role="switch"
            aria-checked={session.tracking.showCounters}
            onClick={session.toggleCounters}
          >
            Time and moves
            <i />
          </button>
          {systemReduced && <small>Motion is reduced by your device settings.</small>}
          <button className="primary" onClick={close}>
            Done
          </button>
        </Modal>
      )}
      {panel === 'restart' && (
        <Modal title="New game?" close={close}>
          <p>Your current board will be cleared. Your best score will stay.</p>
          <button className="primary" onClick={restart}>
            Start new game
          </button>
          <button onClick={close}>Cancel</button>
        </Modal>
      )}
      {!panel && result === 'win' && (
        <Modal title="You reached 2048!">
          <Trophy className="prize" />
          <p>Score · {game.score.toLocaleString()}</p>
          {summary}
          <button className="primary" onClick={session.keepPlaying}>
            Keep playing
          </button>
          <button onClick={restart}>New Game</button>
        </Modal>
      )}
      {!panel && result === 'loss' && (
        <Modal title="Game over">
          <p>
            No moves left. You scored <strong>{game.score.toLocaleString()}</strong> points.
          </p>
          {summary}
          <button className="primary" onClick={restart}>
            Try again
          </button>
          {previous && (
            <button onClick={() => reset(true)}>
              <Undo2 />
              Undo last move
            </button>
          )}
        </Modal>
      )}
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
