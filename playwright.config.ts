import { defineConfig } from '@playwright/test'

const baseURL = process.env.PLAYCODE_URL ?? `http://127.0.0.1:4182${process.env.GH_PAGES ? '/playcode/' : '/'}`

export default defineConfig({
  testDir: './tests',
  workers: 1,
  timeout: 90_000,
  use: { baseURL, browserName: 'chromium' },
  webServer: process.env.PLAYCODE_URL
    ? undefined
    : {
        command: 'vite preview --host 127.0.0.1 --port 4182 --strictPort',
        url: baseURL,
      },
})
