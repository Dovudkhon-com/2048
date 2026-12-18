import { useEffect, useRef, useState } from 'react'
import { Copy, Download, Share2 } from 'lucide-react'
import type { Game } from './game'
import { modes, type Mode } from './modes'
import { dateLabel, type Daily } from './daily'
import { duration, highestTile, moveCount } from './stats'
import { tileColor, themes, type Theme } from './palette'

type Result = {
  theme?: Theme
  game: Game
  mode: Mode
  elapsed: number
  daily: Daily
  result: 'win' | 'loss' | 'timeout' | null
}

export function scorecard({ theme = 'Grove', game, mode, elapsed, daily, result }: Result) {
  const { size, name } = modes[mode]
  const cells = Array<number>(size * size).fill(0)
  for (const tile of game.tiles) cells[tile.pos] = tile.value
  const emoji = cells.map((v) =>
    v === 0 ? '⬛' : v <= 4 ? '⬜' : v <= 64 ? '🟩' : v <= 256 ? '🟨' : v <= 1024 ? '🟧' : '🟥',
  )
  const rows = Array.from({ length: size }, (_, i) =>
    emoji.slice(i * size, (i + 1) * size).join(''),
  )
  const title = mode === 'daily' ? 'Daily · ' + dateLabel(daily.day) : name
  const status = result === 'win' ? 'Won' : result ? 'Finished' : 'In progress'
  const score = game.score.toLocaleString('en-US')
  const moves = moveCount(game)
  const time = duration(elapsed)
  const highest = highestTile(game)
  const streak = mode === 'daily' && daily.streak > 0 ? daily.streak : null
  const url = 'https://2048.dovudkhon.com/' + (mode === 'daily' ? '?mode=daily' : '')
  const text = [
    `2048 · ${title} · ${status}`,
    '',
    ...rows,
    '',
    `Score ${score} · Top tile ${highest}`,
    `${moves} ${moves === 1 ? 'move' : 'moves'} · ${time}`,
    ...(streak === null ? [] : [`Daily streak · ${streak} ${streak === 1 ? 'day' : 'days'}`]),
    url,
  ].join('\n')
  return { theme, title, status, cells, size, score, moves, time, highest, streak, text }
}

function draw(canvas: HTMLCanvasElement, card: ReturnType<typeof scorecard>) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return false
  const { title, status, cells, size, score, moves, time, highest, streak } = card
  const { canvas: background, ink, accent, cell } = themes[card.theme]
  ctx.fillStyle = background
  ctx.fillRect(0, 0, 900, 1160)
  ctx.textBaseline = 'middle'
  function label(
    text: string,
    x: number,
    y: number,
    font: number,
    color = ink,
    align: CanvasTextAlign = 'left',
    maxWidth = 780,
  ) {
    if (!ctx) return
    ctx.fillStyle = color
    ctx.textAlign = align
    ctx.font = `650 ${font}px "Space Grotesk Variable", sans-serif`
    ctx.fillText(text, x, y, maxWidth)
  }
  label('2048', 60, 86, 82)
  label(title, 840, 80, 38, accent, 'right')
  label('Score   ' + score, 60, 184, 46, ink, 'left', 530)
  label(status, 840, 184, 32, ink, 'right')
  const step = 792 / size
  cells.forEach((v, i) => {
    const x = 60 + (i % size) * step,
      y = 242 + Math.floor(i / size) * step,
      side = step - 12
    ctx.fillStyle = v ? tileColor(v, card.theme) : cell
    ctx.beginPath()
    ctx.roundRect(x, y, side, side, 16)
    ctx.fill()
    if (v)
      label(
        String(v),
        x + side / 2,
        y + side / 2 + 3,
        side * 0.52,
        '#151419',
        'center',
        side * 0.85,
      )
  })
  label(
    `Top tile ${highest}   ·   ${moves} ${moves === 1 ? 'move' : 'moves'}   ·   ${time}`,
    60,
    1068,
    32,
  )
  label('2048.dovudkhon.com', 60, 1120, 28, accent)
  if (streak !== null) label(`${streak}-day streak`, 840, 1120, 28, ink, 'right')
  return true
}

export function ShareResult({ data }: { data: Result }) {
  // Freeze the card if the UTC date changes while the share dialog is open.
  const [card] = useState(() => scorecard(data))
  const canvas = useRef<HTMLCanvasElement>(null)
  const [image, setImage] = useState('')
  const [copied, setCopied] = useState(false)
  const [manual, setManual] = useState(false)
  useEffect(() => {
    const target = canvas.current!
    document.fonts.ready
      .then(() => {
        if (!target.isConnected) return
        if (draw(target, card)) setImage(target.toDataURL('image/png'))
        else setManual(true)
      })
      .catch(() => setManual(true))
  }, [card])

  async function copy() {
    try {
      await navigator.clipboard.writeText(card.text)
      setCopied(true)
    } catch {
      setManual(true)
    }
  }
  async function share() {
    try {
      await navigator.share({ text: card.text })
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) setManual(true)
    }
  }
  return (
    <>
      <canvas
        className="share-card"
        style={manual && !image ? { display: 'none' } : undefined}
        width="900"
        height="1160"
        ref={canvas}
        aria-label={card.text}
        role="img"
      />
      {typeof navigator.share === 'function' && (
        <button className="primary" onClick={share}>
          <Share2 />
          Share
        </button>
      )}
      <div className="share-actions">
        <button onClick={copy}>
          <Copy />
          <span aria-live="polite">{copied ? 'Copied' : 'Copy text'}</span>
        </button>
        <a
          href={image || undefined}
          aria-disabled={!image}
          download={`2048-${card.title.replace(' · ', '-')}.png`}
        >
          <Download />
          Save PNG
        </a>
      </div>
      {manual && (
        <label className="manual-copy">
          Select the text below to copy your result.
          <textarea readOnly value={card.text} onFocus={(e) => e.target.select()} />
        </label>
      )}
    </>
  )
}
