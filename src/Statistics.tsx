import { activitySummary, duration, localDay, totals, type Tracking } from './stats'
import { modes, type Mode } from './modes'
import type { Game } from './game'

export function Statistics({
  mode,
  game,
  tracking,
  best,
}: {
  mode: Mode
  game: Game
  tracking: Tracking
  best: number
}) {
  const { games, wins, moves, points, highest, fastest } = totals(tracking, game, mode)
  const { current, longest, calendar } = activitySummary(tracking.days, localDay())
  const activeDays = calendar.filter((d) => d.moves).length
  const { target, name } = modes[mode]
  const metrics = [
    ['Games played', games],
    ...(target
      ? [
          ['Games won', wins],
          ['Win rate', games ? Math.round((100 * wins) / games) + '%' : '—'],
        ]
      : []),
    ['Total moves', moves],
    ['Highest tile', highest || '—'],
    ['Best score', best],
    ['Avg. score', games ? Math.round(points / games) : '—'],
    ...(target ? [[`Fastest ${target}`, fastest === null ? '—' : duration(fastest)]] : []),
  ] as const

  return (
    <>
      <dl className="records">
        {metrics.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value.toLocaleString()}</dd>
          </div>
        ))}
      </dl>
      <section className="activity" aria-label="Play activity">
        <h3>
          All modes · 12 weeks{' '}
          <span>
            {activeDays} active {activeDays === 1 ? 'day' : 'days'}
          </span>
        </h3>
        <div
          className="calendar"
          role="img"
          aria-label={'Daily moves, oldest to newest. Brighter colors indicate more moves.'}
        >
          {calendar.map(({ date, moves }) => (
            <i
              key={date}
              title={date + ' · ' + moves + ' moves'}
              data-level={moves >= 200 ? 4 : moves >= 100 ? 3 : moves >= 30 ? 2 : Number(moves > 0)}
            />
          ))}
        </div>
        <div className="streaks">
          <span>
            Streak{' '}
            <b>
              {current} {current === 1 ? 'day' : 'days'}
            </b>
          </span>
          <span>
            Longest{' '}
            <b>
              {longest} {longest === 1 ? 'day' : 'days'}
            </b>
          </span>
        </div>
      </section>
      <small>
        {name} records include the current game after its first move. Activity covers all modes.
      </small>
    </>
  )
}
