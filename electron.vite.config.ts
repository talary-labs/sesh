import react from '@vitejs/plugin-react'
import { defineConfig } from 'electron-vite'
import { resolve } from 'node:path'

export default defineConfig({
  main: {
    build: {
      rollupOptions: {
        // sesh-open.js is the `sesh-open` command, host.js the sesh host and tabs-host.js the browser extension's host
        // outside Windows, all run by sesh's executable in Node mode.
        input: {
          index: resolve(__dirname, 'src/main/index.ts'),
          'sesh-open': resolve(__dirname, 'src/main/agent-open/sesh-open.ts'),
          host: resolve(__dirname, 'src/main/host/main.ts'),
          'tabs-host': resolve(__dirname, 'src/main/web/extension/tabs-host.ts'),
        },
      },
    },
  },
  preload: {},
  renderer: {
    plugins: [react()],
  },
})
