import { defineConfig, devices } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'

function findAvailablePort(): number {
  const script = [
    "const net = require('node:net')",
    'const server = net.createServer()',
    "server.listen(0, '127.0.0.1', () => {",
    '  process.stdout.write(String(server.address().port))',
    '  server.close()',
    '})',
  ].join(';')
  return Number(
    execFileSync(process.execPath, ['-e', script], { encoding: 'utf8' }),
  )
}

const port = Number(
  process.env.CLOUD_E2E_PORT ??
    process.env.CLOUD_E2E_RESOLVED_PORT ??
    findAvailablePort(),
)
process.env.CLOUD_E2E_RESOLVED_PORT = String(port)
const baseURL = `http://127.0.0.1:${port}`
const browserChannel =
  process.env.PLAYWRIGHT_BROWSER_CHANNEL ??
  (process.platform === 'darwin' &&
  existsSync('/Applications/Google Chrome.app')
    ? 'chrome'
    : undefined)

export default defineConfig({
  testDir: './tests/e2e-cloud',
  fullyParallel: false,
  retries: 0,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL,
    locale: 'zh-CN',
    timezoneId: 'Asia/Shanghai',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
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
    command: `PORT=${port} OWNER_SETUP_KEY=E2E-OWNER-KEY-2026 node scripts/local-cloud-server.mjs`,
    url: `${baseURL}/api/health`,
    reuseExistingServer: false,
    timeout: 30_000,
  },
})
