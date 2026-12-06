import { availableParallelism } from 'node:os'
import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  // Each test starts its own sesh app with its own folders, so tests run side by side; half the cores, at most 4,
  // leaves the machine usable while they run.
  fullyParallel: true,
  workers: Math.max(1, Math.min(4, Math.floor(availableParallelism() / 2))),
  timeout: 30_000,
  expect: { timeout: 10_000 },
  // GitHub's machines are slow and busy: a test that fails there runs once more, and is reported as flaky if it passes.
  retries: process.env.GITHUB_ACTIONS ? 1 : 0,
  reporter: 'list',
  use: { trace: 'retain-on-failure' },
  projects: [
    { name: 'e2e', grepInvert: /@clipboard/ },
    // The system clipboard is shared, so the tests that use it run one at a time.
    { name: 'clipboard', grep: /@clipboard/, workers: 1 },
  ],
})
