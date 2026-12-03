// Reports how long the end-to-end tests took, from a Playwright JSON results file, so test time does not creep up.
// Usage: npm run test:e2e:timings [-- <results.json>] [--save-baseline]   (default: sandbox-results/results.json)
// Compares with e2e/timings-baseline.json, the last full run merged to main, so a change needs no extra run of main.
// --save-baseline writes this run as the new baseline; do it with a change's final full run, as it merges.
import { appendFileSync, existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const SLOWEST_SHOWN = 15
const SLOW_MS = 10_000
const ROOT = path.resolve(import.meta.dirname, '..')
const FIXED_WAIT = /waitForTimeout\(|\bsleep\b/

const args = process.argv.slice(2)
const saveBaseline = args.includes('--save-baseline')
const file = path.resolve(
  args.find((arg) => !arg.startsWith('--')) ?? path.join(ROOT, 'sandbox-results', 'results.json'),
)
const BASELINE = path.join(ROOT, 'e2e', 'timings-baseline.json')
/** Slower than the baseline by both this share and this much counts as slower. */
const SLOWER_SHARE = 0.5
const SLOWER_MS = 2_000
const results = JSON.parse(readFileSync(file, 'utf8'))

const tests = []
const walk = (suite) => {
  for (const spec of suite.specs ?? []) {
    for (const test of spec.tests) {
      for (const result of test.results) {
        tests.push({
          ms: result.duration,
          status: result.status,
          where: `e2e/${spec.file.replaceAll('\\', '/')}:${spec.line}`,
          key: `e2e/${spec.file.replaceAll('\\', '/')} › ${spec.title}`,
          title: spec.title,
        })
      }
    }
  }
  for (const child of suite.suites ?? []) walk(child)
}
for (const suite of results.suites) walk(suite)
tests.sort((a, b) => b.ms - a.ms)

const seconds = (ms) => `${(ms / 1000).toFixed(1)} s`
const { duration, expected, unexpected, flaky } = results.stats
console.log(`${file}`)
console.log(
  `Wall time ${seconds(duration)}, ${tests.length} test runs: ${expected} passed, ${unexpected} failed, ${flaky} flaky`,
)
console.log(`\nThe ${SLOWEST_SHOWN} slowest:`)
for (const test of tests.slice(0, SLOWEST_SHOWN)) {
  const flag = test.ms > SLOW_MS ? ' SLOW' : ''
  console.log(`${seconds(test.ms).padStart(8)}${flag.padEnd(5)}  ${test.where}  ${test.title}`)
}
const slow = tests.filter((test) => test.ms > SLOW_MS)
console.log(`\n${slow.length} test${slow.length === 1 ? '' : 's'} over ${seconds(SLOW_MS)}.`)

const e2e = path.join(ROOT, 'e2e')
const waits = readdirSync(e2e, { recursive: true })
  .filter((name) => /\.(ts|mjs)$/.test(name))
  .flatMap((name) =>
    readFileSync(path.join(e2e, name), 'utf8')
      .split('\n')
      .flatMap((line, index) =>
        FIXED_WAIT.test(line) && !line.trim().startsWith('//') ? [`  e2e/${name}:${index + 1}  ${line.trim()}`] : [],
      ),
  )
console.log(`${waits.length} fixed wait${waits.length === 1 ? '' : 's'} (waitForTimeout or sleep) in e2e/:`)
for (const wait of waits) console.log(wait.replaceAll('\\', '/'))

// Line numbers move as specs change, so tests are matched by file and title. A retried test keeps its slowest run.
const byKey = {}
for (const test of tests) byKey[test.key] = Math.max(byKey[test.key] ?? 0, test.ms)
const testCount = Object.keys(byKey).length
const HISTORY = path.join(ROOT, 'e2e', 'timings-history.md')

if (saveBaseline) {
  const baseline = { savedAt: new Date().toISOString(), wallMs: duration, tests: byKey }
  writeFileSync(BASELINE, `${JSON.stringify(baseline, null, 2)}\n`)
  // One line per merge, so slow creep and lost tests show over time.
  if (!existsSync(HISTORY)) {
    writeFileSync(HISTORY, '# End-to-end test time per merge\n\n| Date | Wall time | Tests |\n| --- | --- | --- |\n')
  }
  appendFileSync(
    HISTORY,
    `| ${baseline.savedAt.slice(0, 16).replace('T', ' ')} | ${seconds(duration)} | ${testCount} |\n`,
  )
  // Formatted as the lint check wants, so saving never leaves the repository failing it.
  await formatWithPrettier([BASELINE, HISTORY])
  console.log(`\nSaved this run as the baseline (${path.relative(ROOT, BASELINE)}) and added it to the history.`)
} else if (existsSync(BASELINE)) {
  const baseline = JSON.parse(readFileSync(BASELINE, 'utf8'))
  const change = duration - baseline.wallMs
  const before = Object.keys(baseline.tests).length
  console.log(
    `\nAgainst the baseline of ${baseline.savedAt.slice(0, 10)}: wall time ${seconds(baseline.wallMs)} -> ${seconds(duration)} (${change >= 0 ? '+' : ''}${seconds(change)}), tests ${before} -> ${testCount}`,
  )
  const added = Object.keys(byKey).filter((key) => !(key in baseline.tests))
  console.log(`${added.length} new test${added.length === 1 ? '' : 's'}:`)
  for (const key of added) console.log(`${seconds(byKey[key]).padStart(8)}  ${key}`)
  // A test renamed shows here and as new; one deleted or skipped needs the owner's yes.
  const gone = Object.keys(baseline.tests).filter((key) => !(key in byKey))
  console.log(`${gone.length} test${gone.length === 1 ? '' : 's'} no longer run:`)
  for (const key of gone) console.log(`          ${key}`)
  const slower = Object.keys(byKey).filter((key) => {
    const was = baseline.tests[key]
    return was !== undefined && byKey[key] - was > SLOWER_MS && byKey[key] > was * (1 + SLOWER_SHARE)
  })
  console.log(`${slower.length} test${slower.length === 1 ? '' : 's'} clearly slower than before:`)
  for (const key of slower) console.log(`${seconds(baseline.tests[key]).padStart(8)} -> ${seconds(byKey[key])}  ${key}`)
} else {
  console.log(`\nNo baseline yet at ${path.relative(ROOT, BASELINE)}; save one with --save-baseline.`)
}

/** Rewrites each file as Prettier formats it, with the repository's Prettier settings. */
async function formatWithPrettier(files) {
  const prettier = await import('prettier')
  for (const file of files) {
    const options = (await prettier.resolveConfig(file)) ?? {}
    writeFileSync(file, await prettier.format(readFileSync(file, 'utf8'), { ...options, filepath: file }))
  }
}
