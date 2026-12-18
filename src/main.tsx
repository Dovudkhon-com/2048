import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { motion, useReducedMotion } from 'motion/react'
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CircleHelp,
  RotateCw,
  Settings,
  Star,
  Trophy,
  Undo2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import '@fontsource-variable/plus-jakarta-sans'
import '@fontsource-variable/fredoka'
import { slideMs, useSession } from './session'
import type { Direction } from './game'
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
        {tiles.map(({ id, pos, value }, i) => {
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
                data-value={value}
                data-pos={pos}
                aria-label={`Row ${Math.floor(pos / 4) + 1}, column ${(pos % 4) + 1}, ${value}`}
                initial={reduced ? false : { scale: merge ? 1 : 0.15 }}
                animate={{ scale: merge && !reduced ? [1, 1.12, 1] : 1 }}
                transition={{
                  duration: reduced ? 0 : merge ? 0.16 : 0.14,
                  ease: 'easeOut',
                  delay: !reduced && !previous && tiles.length === 2 ? i * 0.1 : 0,
                }}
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

function Confetti() {
  return (
    <div className="confetti" aria-hidden="true">
      {Array.from({ length: 36 }, (_, i) => (
        <motion.i
          key={i}
          style={{
            left: ((i * 37) % 100) + '%',
            backgroundColor: ['#eb8551', '#ffca48', '#a8b575'][i % 3],
          }}
          initial={{ y: -20, rotate: 0 }}
          animate={{ y: 365, rotate: i * 52, opacity: [1, 1, 0] }}
          transition={{ duration: 1.2, delay: (i % 7) * 0.05, ease: 'easeIn' }}
        />
      ))}
    </div>
  )
}

function scoreSize(value: number) {
  return value >= 1000000 ? 'long' : value >= 10000 ? 'compact' : ''
}

function App() {
  const systemReduced = !!useReducedMotion()
  const session = useSession(systemReduced)
  const { previous, game, best, gain, result, reduced, sound, toggleSound, reset, enqueue } =
    session
  const [panel, setPanel] = useState<'settings' | 'help' | 'restart' | null>(null)
  const close = () => setPanel(null)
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
      <div className="scenery" aria-hidden="true" />
      <main>
        <div className="tools">
          <button aria-label={sound ? 'Mute sound' : 'Enable sound'} onClick={toggleSound}>
            {sound ? <Volume2 /> : <VolumeX />}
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
        <h1>2048</h1>
        <div className="scores">
          <div>
            <Star aria-hidden="true" />
            <span>Score</span>
            <strong className={scoreSize(game.score)} aria-live="polite">
              {game.score.toLocaleString()}
            </strong>
            {gain > 0 && !reduced && <b key={game.score}>+{gain}</b>}
          </div>
          <div>
            <Trophy aria-hidden="true" />
            <span>Best</span>
            <strong className={scoreSize(best)}>{best.toLocaleString()}</strong>
          </div>
        </div>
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
            <RotateCw />
            New Game
          </button>
        </div>
        <div className="instructions">
          <span aria-label="Arrow keys" className="keycaps">
            {[ArrowLeft, ArrowUp, ArrowDown, ArrowRight].map((Icon, i) => (
              <kbd key={i}>
                <Icon />
              </kbd>
            ))}
          </span>
          or swipe to move
        </div>
      </main>
      {panel === 'help' && (
        <Modal title="How to play" close={close}>
          <p>Swipe, drag, or press the arrow keys or WASD to slide all tiles in one direction.</p>
          <div className="example">
            <span>2</span> + <span>2</span> <ArrowRight /> <span>4</span>
          </div>
          <p>
            Matching tiles merge once per move. Each move adds a new 2 or 4. Reach{' '}
            <strong>2048</strong> before you run out of moves!
          </p>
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
          {!reduced && <Confetti />}
          <Trophy className="prize" />
          <p>Score · {game.score.toLocaleString()}</p>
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
