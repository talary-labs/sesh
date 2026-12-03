/**
 * What to close for a page, given the names of its browser window's tabs and the window's title: the whole window when
 * the page is alone in it, else the index of the one tab the title names, else nothing.
 */
export function choosePageTab(names: readonly string[], title: string): 'window' | number | undefined {
  if (names.length === 1) return 'window'
  const wanted = title.trim().toLowerCase()
  if (!wanted) return undefined
  const pages = names.map(pageTitles)
  const exact = indexesWhere(pages, (page) => page === wanted)
  if (exact.length > 0) return exact.length === 1 ? exact[0] : undefined
  // Edge titles a window with several tabs "Boards and 3 more pages", in the user's language.
  const named = indexesWhere(pages, (page) => wanted.startsWith(`${page} `))
  return named.length === 1 ? named[0] : undefined
}

/**
 * The titles a tab's name may stand for, lower case: the whole name, and the name cut before each " - ", as browsers
 * add to it, such as " - Audio playing" or Edge's " - Memory usage - 20 MB".
 */
function pageTitles(name: string): string[] {
  const whole = name.trim().toLowerCase()
  const cuts = [...whole.matchAll(/ - /g)].map(({ index }) => whole.slice(0, index).trim())
  return [whole, ...cuts].filter(Boolean)
}

function indexesWhere(pages: string[][], matches: (page: string) => boolean): number[] {
  return pages.flatMap((titles, index) => (titles.some(matches) ? [index] : []))
}
