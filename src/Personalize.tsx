import { Check } from 'lucide-react'
import { themes, themeNames, tileColor, type Theme } from './palette'

export function ThemePicker({
  selected,
  onChange,
}: {
  selected: Theme
  onChange: (name: Theme) => void
}) {
  return (
    <div className="theme-picker" role="group" aria-label="Color theme">
      {themeNames.map((name) => (
        <button
          key={name}
          aria-pressed={name === selected}
          onClick={() => onChange(name)}
          style={{ backgroundColor: themes[name].canvas, color: themes[name].ink }}
        >
          <span aria-hidden="true">
            {[4, 32, 256, 2048].map((v) => (
              <i key={v} style={{ backgroundColor: tileColor(v, name) }} />
            ))}
          </span>
          {name}
          {name === selected && <Check />}
        </button>
      ))}
    </div>
  )
}

export function FinishTiles({ highest, theme }: { highest: number; theme: Theme }) {
  const length = Math.min(5, Math.log2(highest))
  return (
    <div className="finish-tiles" aria-label={'Highest tile ' + highest} role="img">
      {Array.from({ length }, (_, i) => {
        const value = highest / 2 ** (length - i - 1)
        return (
          <span
            key={value}
            data-long={value >= 10000}
            style={{ backgroundColor: tileColor(value, theme), animationDelay: i * 50 + 'ms' }}
          >
            {value}
          </span>
        )
      })}
    </div>
  )
}
