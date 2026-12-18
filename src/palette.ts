const colors: Record<number, string> = {
  2: '#e7e5dc',
  4: '#d6d1b8',
  8: '#b7c59b',
  16: '#a5ba72',
  32: '#c5d96a',
  64: '#dce965',
  128: '#f0d65d',
  256: '#efba50',
  512: '#f19848',
  1024: '#ed753e',
  2048: '#f05235',
  4096: '#d87968',
  8192: '#e69774',
  16384: '#ffc398',
  32768: '#f5d7a6',
  65536: '#efebb3',
  131072: '#e3f5ad',
}

export function tileColor(value: number) {
  return colors[value] ?? '#d8b6a4'
}
