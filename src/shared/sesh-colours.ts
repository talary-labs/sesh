/** A sesh's colour: the background of its tag and marks, and the text colour that reads on it. */
export interface SeshColour {
  name: string
  background: string
  text: string
}

/** Ten colours that are told apart from each other and read on both light and dark backgrounds. */
export const SESH_COLOURS: readonly SeshColour[] = [
  { name: 'blue', background: '#4c8bf5', text: '#0b1a33' },
  { name: 'orange', background: '#f28c38', text: '#2b1400' },
  { name: 'green', background: '#3fb56b', text: '#06210f' },
  { name: 'pink', background: '#e5609b', text: '#2e0517' },
  { name: 'yellow', background: '#e8c33a', text: '#2a2100' },
  { name: 'purple', background: '#9a6df0', text: '#16083a' },
  { name: 'teal', background: '#2fb8b0', text: '#022421' },
  { name: 'red', background: '#e0524a', text: '#2d0503' },
  { name: 'lime', background: '#9ccf3a', text: '#1a2600' },
  { name: 'brown', background: '#b88350', text: '#211103' },
]

/** The first colour no open sesh has, or the least used one when every colour is taken. */
export function pickColour(inUse: readonly number[]): number {
  const counts = SESH_COLOURS.map((_, index) => inUse.filter((used) => used === index).length)
  const least = Math.min(...counts)
  return counts.indexOf(least)
}

/** The sesh's colour, or the first one for a sesh that has none yet. */
export function seshColour(colour: number | undefined): SeshColour {
  return SESH_COLOURS[colour ?? 0] ?? (SESH_COLOURS[0] as SeshColour)
}
