import path from 'node:path'
import { defineConfig } from '@playwright/test'

// Makes the pictures in docs/images, only when a run names this file with --config: the tests' own config takes
// *.spec.ts files alone, so it never runs readme-picture.ts.
export default defineConfig({
  testDir: __dirname,
  testMatch: 'readme-picture.ts',
  // Where the sandbox run looks for files to hand back.
  outputDir: path.join(__dirname, '..', '..', 'test-results'),
  workers: 1,
  timeout: 120_000,
  expect: { timeout: 10_000 },
  reporter: 'list',
})
