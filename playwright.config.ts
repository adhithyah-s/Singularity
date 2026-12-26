import { defineConfig } from '@playwright/test'

const baseURL = 'http://localhost:4173'
export default defineConfig({
  testDir: './tests/e2e',
  workers: 1,
  timeout: 60000,
  use: { baseURL, permissions: [] },
  projects: ['chrome', 'msedge'].map(channel => ({ name: channel, use: { channel } })),
  globalSetup: './tests/preview.ts'
})
