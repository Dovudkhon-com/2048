import { useEffect, useRef, useState } from 'react'
import { Award, Check, Gem } from 'lucide-react'
import { badges, earned, type Milestones } from './achievements'

export function Achievements({ stats }: { stats: Milestones }) {
  const count = earned(stats).length
  return (
    <>
      <div className="badge-summary">
        <span>
          <Gem /> {count} of {badges.length} badges
        </span>
        <small>All modes</small>
      </div>
      <div className="personal">
        <div>
          Best score<strong>{stats.score.toLocaleString()}</strong>
        </div>
        <div>
          Best tile<strong>{stats.tile || '—'}</strong>
        </div>
        <div>
          Games<strong>{stats.games.toLocaleString()}</strong>
        </div>
      </div>
      <ul className="badges">
        {badges.map(({ name, hint, stat, target, icon: Icon }) => {
          const value = stats[stat]
          const done = value >= target
          return (
            <li key={name} className={done ? 'earned' : ''}>
              <div>
                <Icon aria-hidden="true" />
                {done ? (
                  <span>
                    <Check />
                    Earned
                  </span>
                ) : (
                  <small>
                    {value.toLocaleString()} / {target.toLocaleString()}
                  </small>
                )}
              </div>
              <strong>{name}</strong>
              <small>{hint}</small>
              <i aria-hidden="true">
                <i style={{ width: Math.min(100, (value / target) * 100) + '%' }} />
              </i>
            </li>
          )
        })}
      </ul>
      <small>
        Badges and personal bests stay earned after an undo. Progress is saved in this browser.
      </small>
    </>
  )
}

// Only notify for newly earned badges. Backfilled records are already in the collection.
export function BadgeNotice({ stats, hidden }: { stats: Milestones; hidden: boolean }) {
  const last = useRef(stats)
  const [notice, setNotice] = useState('')
  useEffect(() => {
    const unlocked = earned(stats).filter((b) => last.current[b.stat] < b.target)
    last.current = stats
    if (unlocked.length)
      setNotice(unlocked.length === 1 ? unlocked[0].name : unlocked.length + ' new badges')
  }, [stats])
  useEffect(() => {
    if (!notice) return
    const id = window.setTimeout(() => setNotice(''), 2600)
    return () => clearTimeout(id)
  }, [notice])
  return (
    <div role="status" className="badge-notice">
      {!hidden && notice && (
        <span key={notice}>
          <Award />
          Badge unlocked · {notice}
        </span>
      )}
    </div>
  )
}
