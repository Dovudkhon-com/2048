import { useLayoutEffect, useEffect, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { motion, useReducedMotion } from 'motion/react'
import {
  ArrowRight,
  CalendarDays,
  Share2,
  Flame,
  Check,
  ChevronDown,
  Grid2X2,
  Grid3X3,
  Leaf,
  Zap,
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
import { modes, modeIds, blitzMs } from './modes'
import { dateLabel } from './daily'
import { ShareResult } from './ShareResult'
import { tileColor, applyTheme } from './palette'
import { Achievements, BadgeNotice } from './BadgeCollection'
import { ThemePicker, FinishTiles } from './Personalize'
import { Install, useInstall } from './Install'
import './style.css'

const modeIcons = { classic: Grid2X2, daily: CalendarDays, mini: Grid3X3, zen: Leaf, blitz: Zap }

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
  const { size } = modes[session.mode]
  return (
    <section
      className="board"
      data-size={size}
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
        {Array.from({ length: size ** 2 }, (_, i) => (
          <div className="cell" key={i} />
        ))}
        {tiles.map(({ id, pos, value }) => {
          const merge = !!previous && id >= previous.nextId && id !== game.nextId - 1
          return (
            <motion.div
              className="slot"
              key={id}
              initial={false}
              animate={{ x: (pos % size) * 100 + '%', y: Math.floor(pos / size) * 100 + '%' }}
              transition={{ duration: reduced ? 0 : slideMs / 1000, ease: [0.22, 0.68, 0.35, 1] }}
            >
              <motion.div
                className="tile"
                data-digits={String(value).length}
                data-value={value}
                style={{ backgroundColor: tileColor(value, session.theme) }}
                data-pos={pos}
                aria-label={`Row ${Math.floor(pos / size) + 1}, column ${(pos % size) + 1}, ${value}`}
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
  const [panel, setPanel] = useState<
    'settings' | 'help' | 'restart' | 'stats' | 'modes' | 'share' | 'achievements' | null
  >(null)
  const session = useSession(systemReduced, !!panel)
  const { mode, theme } = session
  const installation = useInstall()
  useLayoutEffect(() => applyTheme(theme), [theme])
  const { name, size, target } = modes[mode]
  const steps = Math.log2(target ?? 2048)
  const blitz = mode === 'blitz'
  const isDaily = mode === 'daily'
  const daily = session.daily
  const ModeIcon = modeIcons[mode]
  const highest = highestTile(session.game)
  function openModes() {
    session.pause()
    setPanel('modes')
  }
  const { previous, game, best, result, reduced, sound, toggleSound, reset, enqueue } = session
  const close = () => setPanel(null)
  const shareButton = (
    <button
      disabled={!session.moves}
      onClick={() => {
        session.pause()
        setPanel('share')
      }}
    >
      <Share2 />
      Share result
    </button>
  )
  const dailyInfo = (
    <div className="daily-info">
      <span>{dateLabel(daily.day)} UTC</span>
      <b>
        <Flame />
        {daily.streak ? daily.streak + '-day streak' : 'Start a streak'}
      </b>
    </div>
  )
  const openAchievements = () => {
    session.pause()
    setPanel('achievements')
  }
  const viewBadges = (
    <button className="view-badges" onClick={openAchievements}>
      <Trophy />
      View achievements
    </button>
  )
  const finish = <FinishTiles theme={theme} highest={highest} />
  const summary = session.tracking.showCounters && (
    <small>
      {session.moves.toLocaleString()} {session.moves === 1 ? 'move' : 'moves'} ·{' '}
      {duration(session.elapsed)}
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
            aria-label={target ? `Progress to ${target}` : 'Tile milestones'}
            style={{ gridTemplateColumns: `repeat(${steps},1fr)` }}
            aria-valuemin={0}
            aria-valuemax={steps}
            aria-valuenow={Math.min(steps, Math.log2(highest))}
            aria-valuetext={`Highest tile ${highest}`}
            title={`Highest tile · ${highest}`}
          >
            {Array.from({ length: steps }, (_, i) => (
              <i
                key={i}
                style={{ backgroundColor: tileColor(2 ** (i + 1), theme) }}
                className={2 ** (i + 1) <= highest ? 'reached' : ''}
              />
            ))}
          </div>
        </div>
        <button
          className="mode-button"
          aria-label={`Game mode: ${name}`}
          aria-haspopup="dialog"
          onClick={openModes}
        >
          <ModeIcon />
          <span>{name}</span>
          <small>
            {size}×{size}
          </small>
          <ChevronDown />
        </button>
        <div className="scores">
          <Score label="Score" value={game.score} />
          <Score label="Best" value={best} />
        </div>
        {(blitz || session.tracking.showCounters) && (
          <div className="counters">
            <span
              role="timer"
              aria-label={blitz ? 'Time remaining' : 'Elapsed time'}
              className={blitz ? (session.elapsed >= blitzMs - 10000 ? 'urgent' : 'countdown') : ''}
            >
              <Timer aria-hidden="true" />
              {duration(
                blitz
                  ? Math.ceil(Math.max(0, blitzMs - session.elapsed) / 1000) * 1000
                  : session.elapsed,
              )}
            </span>
            {session.tracking.showCounters && (
              <span>
                <Move aria-hidden="true" />
                {session.moves.toLocaleString()} {session.moves === 1 ? 'move' : 'moves'}
              </span>
            )}
          </div>
        )}
        <Board session={session} key={session.round} />
        {isDaily ? (
          <div className="actions daily-actions">
            {dailyInfo}
            {shareButton}
          </div>
        ) : (
          <div className="actions">
            {!blitz && (
              <button disabled={!previous} onClick={() => reset(true)}>
                <Undo2 />
                Undo
              </button>
            )}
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
        )}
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
          <button aria-label="Achievements" title="Achievements" onClick={openAchievements}>
            <Trophy />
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
      <BadgeNotice stats={session.milestones} hidden={!!panel || !!result} />
      {panel === 'achievements' && (
        <Modal title="Achievements" close={close}>
          <Achievements stats={session.milestones} />
        </Modal>
      )}
      {panel === 'share' && (
        <Modal title="Share result" close={close}>
          <ShareResult data={session} />
        </Modal>
      )}
      {panel === 'modes' && (
        <Modal title="Game mode" close={close}>
          <div className="mode-options">
            {modeIds.map((id) => {
              const Icon = modeIcons[id]
              return (
                <button
                  key={id}
                  aria-pressed={id === mode}
                  onClick={() => {
                    session.selectMode(id)
                    close()
                  }}
                >
                  <Icon />
                  <span>
                    {modes[id].name}
                    <small>
                      {id === 'daily' && daily.lastFinished === daily.day
                        ? 'Completed today · ' + daily.streak + '-day streak'
                        : modes[id].description}
                    </small>
                  </span>
                  {id === mode && <Check />}
                </button>
              )
            })}
          </div>
          <small>Switch anytime. Each mode saves its own board and records.</small>
        </Modal>
      )}
      {panel === 'stats' && (
        <Modal title={`${name} statistics`} close={close}>
          {isDaily && (
            <small>
              Daily streak · {daily.streak} {daily.streak === 1 ? 'day' : 'days'} · Longest{' '}
              {daily.longest} {daily.longest === 1 ? 'day' : 'days'}
            </small>
          )}
          <Statistics mode={mode} game={game} tracking={session.tracking} best={best} />
          {session.moves > 0 && shareButton}
        </Modal>
      )}
      {panel === 'help' && (
        <Modal title="How to play" close={close}>
          <p>Swipe, drag, or press the arrow keys or WASD to slide all tiles in one direction.</p>
          <div className="example">
            <span style={{ backgroundColor: tileColor(2, theme) }}>2</span> +{' '}
            <span style={{ backgroundColor: tileColor(2, theme) }}>2</span> <ArrowRight />{' '}
            <span style={{ backgroundColor: tileColor(4, theme) }}>4</span>
          </div>
          <p>Matching tiles merge once per move. Each valid move adds a 2 or 4.</p>
          <p>
            <strong>{name}</strong> · {modes[mode].description}{' '}
            {mode === 'zen' && 'Reach 2048 or keep playing as long as you like.'}
            {blitz && ' The clock starts on your first move and pauses in menus or hidden tabs.'}
          </p>
          {isDaily && (
            <p>
              Reach 2048 or run out of moves before midnight UTC to extend your Daily streak.
              Everyone starts with the same tiles.
            </p>
          )}
          <p>The strip under the title shows your highest tile up to {target ?? 2048}.</p>
          <button className="primary" onClick={close}>
            Got it
          </button>
        </Modal>
      )}
      {panel === 'settings' && (
        <Modal title="Settings" close={close}>
          <ThemePicker selected={theme} onChange={session.setTheme} />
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
          {blitz && <small>The Blitz countdown is always visible.</small>}
          {systemReduced && <small>Motion is reduced by your device settings.</small>}
          <Install {...installation} />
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
      {!panel && isDaily && result && (
        <Modal title={result === 'win' ? 'You reached 2048!' : 'Daily complete'}>
          {finish}
          {dailyInfo}
          <p>
            Score · <strong>{game.score.toLocaleString()}</strong> · Top tile {highest}
          </p>
          {summary}
          {viewBadges}
          <small>Next challenge at midnight UTC.</small>
          {shareButton}
          <button className="primary" onClick={openModes}>
            Switch mode
          </button>
          <button onClick={() => setPanel('stats')}>Daily statistics</button>
        </Modal>
      )}
      {!panel && !isDaily && result === 'win' && (
        <Modal title={`You reached ${target}!`}>
          {finish}
          <p>Score · {game.score.toLocaleString()}</p>
          {summary}
          {viewBadges}
          <button className="primary" onClick={session.keepPlaying}>
            Keep playing
          </button>
          {shareButton}
          <button onClick={restart}>New Game</button>
          <button onClick={openModes}>Switch mode</button>
        </Modal>
      )}
      {!panel && !isDaily && (result === 'loss' || result === 'timeout') && (
        <Modal title={result === 'timeout' ? 'Time’s up' : 'Game over'}>
          {finish}
          <p>
            {result === 'loss' ? 'No moves left. ' : 'Blitz complete. '}You scored{' '}
            <strong>{game.score.toLocaleString()}</strong> points.
          </p>
          {summary}
          {viewBadges}
          <button className="primary" onClick={restart}>
            Try again
          </button>
          <button onClick={openModes}>Switch mode</button>
          {shareButton}
          {previous && !blitz && (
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
