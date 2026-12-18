export const themes = {
  Grove: {
    canvas: '#111210',
    board: '#1c1d1a',
    cell: '#292a26',
    ink: '#f2f1eb',
    muted: '#a2a49a',
    line: '#383934',
    accent: '#d4ea79',
    tiles: [
      '#e7e5dc',
      '#d6d1b8',
      '#b7c59b',
      '#a5ba72',
      '#c5d96a',
      '#dce965',
      '#f0d65d',
      '#efba50',
      '#f19848',
      '#ed753e',
      '#f05235',
      '#d87968',
      '#e69774',
      '#ffc398',
      '#f5d7a6',
      '#efebb3',
      '#e3f5ad',
    ],
  },
  Tide: {
    canvas: '#0c1522',
    board: '#142337',
    cell: '#20334a',
    ink: '#edf8ff',
    muted: '#a2b8cf',
    line: '#354b66',
    accent: '#67ecdc',
    tiles: [
      '#dceaff',
      '#bbd8fa',
      '#9dc4ff',
      '#82afff',
      '#7dd6ff',
      '#60e8eb',
      '#60e2c0',
      '#8eeba6',
      '#c9ec91',
      '#ffe085',
      '#ffa778',
    ],
  },
  Bloom: {
    canvas: '#1a1121',
    board: '#281b32',
    cell: '#3b2947',
    ink: '#fff1f8',
    muted: '#c8aecf',
    line: '#52395e',
    accent: '#ffa7ce',
    tiles: [
      '#f9e5f3',
      '#eacbf1',
      '#d1b6ff',
      '#bc9cff',
      '#eea4f0',
      '#ff98ce',
      '#ff86a6',
      '#ff927d',
      '#ffac73',
      '#ffcf73',
      '#fff495',
    ],
  },
  Paper: {
    canvas: '#faf6ed',
    board: '#efe8da',
    cell: '#ded6c6',
    ink: '#32261e',
    muted: '#705e4d',
    line: '#c3b8a6',
    accent: '#974220',
    tiles: [
      '#fffcf6',
      '#f6e4bc',
      '#f7d693',
      '#ffc074',
      '#f79c64',
      '#ec8556',
      '#ed7970',
      '#eb8fac',
      '#d3a3da',
      '#b1a8f5',
      '#89c8e7',
    ],
  },
}

export type Theme = keyof typeof themes
export const themeNames = Object.keys(themes) as Theme[]

export function tileColor(value: number, theme: Theme) {
  const colors = themes[theme].tiles
  // Extend the scale for endless games without repeating the starting colors.
  const index = Math.log2(value) - 1
  return colors[index < colors.length ? index : 4 + ((index - colors.length) % 7)]
}

export function applyTheme(theme: Theme) {
  const root = document.documentElement
  const { tiles, ...palette } = themes[theme]
  for (const [key, color] of Object.entries(palette)) root.style.setProperty('--' + key, color)
  root.style.colorScheme = theme === 'Paper' ? 'light' : 'dark'
  root.dataset.theme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', palette.canvas)
}
