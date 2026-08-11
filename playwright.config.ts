import { defineConfig, devices } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'

function findAvailablePort(): number {
  const script = [
    "const net = require('node:net')",
    "const server = net.createServer()",
    "server.listen(0, '127.0.0.1', () => {",
    "  process.stdout.write(String(server.address().port))",
    '  server.close()',
    '})',
  ].join(';')

  return Number(execFileSync(process.execPath, ['-e', script], { encoding: 'utf8' }))
}

const port = Number(
  process.env.PLAYWRIGHT_PORT ??
    process.env.PLAYWRIGHT_RESOLVED_PORT ??
    findAvailablePort(),
)
process.env.PLAYWRIGHT_RESOLVED_PORT = String(port)
const baseURL = `http://127.0.0.1:${port}`
const browserChannel =
  process.env.PLAYWRIGHT_BROWSER_CHANNEL ??
  (process.platform === 'darwin' &&
  existsSync('/Applications/Google Chrome.app')
    ? 'chrome'
    : undefined)

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'list',
  use: {
    baseURL,
    locale: 'zh-CN',
    timezoneId: 'Asia/Shanghai',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        ...(browserChannel ? { channel: browserChannel } : {}),
      },
    },
  ],
  webServer: {
    command: `npm run dev -- --host 127.0.0.1 --port ${port} --strictPort`,
    url: baseURL,
    reuseExistingServer: process.env.PLAYWRIGHT_REUSE_SERVER === '1',
    timeout: 120_000,
  },
})
