export const modes = {
  classic: { name: 'Classic', size: 4, target: 2048, description: 'Reach 2048 on a 4×4 board.' },
  daily: {
    name: 'Daily',
    size: 4,
    target: 2048,
    description: 'One shared puzzle each day. No undo or restart.',
  },
  mini: { name: 'Mini', size: 3, target: 512, description: 'Reach 512 in just 9 cells.' },
  zen: { name: 'Zen', size: 5, target: 2048, description: 'Relax with 5×5 and unlimited undo.' },
  blitz: {
    name: 'Blitz',
    size: 4,
    target: null,
    description: 'Score as much as you can in 2 minutes. No undo.',
  },
} as const

export type Mode = keyof typeof modes
export const modeIds = Object.keys(modes) as Mode[]
export const blitzMs = 120_000
