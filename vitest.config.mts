import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    alias: {
      // The package's CommonJS entry hides its named exports from Node's ESM loader; its ESM build has them.
      '@xterm/headless': fileURLToPath(
        new URL('./node_modules/@xterm/headless/lib-headless/xterm-headless.mjs', import.meta.url),
      ),
    },
  },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
})
