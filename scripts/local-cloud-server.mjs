import { createServer } from 'node:http'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { extname, join, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath, pathToFileURL } from 'node:url'

const rootDir = resolve(fileURLToPath(new URL('..', import.meta.url)))
const distDir = join(rootDir, 'dist')
const workerEntry = join(rootDir, 'dist-worker', 'worker.js')
const schemaSql = readFileSync(join(rootDir, 'worker', 'schema.sql'), 'utf8')

const port = Number(process.env.PORT || '4188')
const sqlitePath = process.env.SQLITE_PATH || ':memory:'
const ownerSetupKey = process.env.OWNER_SETUP_KEY || 'LOCAL-TEST-OWNER-KEY'

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.webmanifest': 'application/manifest+json',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
}

function normalizeParams(values) {
  return values.map((v) => {
    if (v === undefined || v === null) return null
    if (typeof v === 'boolean') return v ? 1 : 0
    if (
      typeof v === 'string' ||
      typeof v === 'number' ||
      typeof v === 'bigint' ||
      v instanceof Uint8Array
    ) {
      return v
    }
    return String(v)
  })
}

const sqlite = new DatabaseSync(sqlitePath)
sqlite.exec(schemaSql)

const d1 = {
  prepare(query) {
    let bound = []
    const stmt = {
      bind(...values) {
        bound = normalizeParams(values)
        return stmt
      },
      async first(colName) {
        const row = sqlite.prepare(query).get(...bound)
        if (!row) return null
        return colName ? (row[colName] ?? null) : row
      },
      async all() {
        return {
          results: sqlite.prepare(query).all(...bound),
          success: true,
          meta: {},
        }
      },
      async run() {
        const info = sqlite.prepare(query).run(...bound)
        return {
          results: [],
          success: true,
          meta: {
            changes: Number(info.changes ?? 0),
            last_row_id: Number(info.lastInsertRowid ?? 0),
          },
        }
      },
    }
    return stmt
  },
  async batch(stmts) {
    const out = []
    for (const s of stmts) out.push(await s.all())
    return out
  },
  async exec(query) {
    sqlite.exec(query)
    return { count: 1, duration: 1 }
  },
}

const r2Store = new Map()
const r2 = {
  async get(key) {
    const entry = r2Store.get(key)
    if (!entry) return null
    const copy = new Uint8Array(entry.bytes)
    return {
      body: copy,
      httpMetadata: entry.httpMetadata,
      size: copy.byteLength,
      etag: entry.etag,
      async arrayBuffer() {
        return copy.buffer
      },
    }
  },
  async put(key, value, options) {
    const bytes =
      value instanceof Uint8Array
        ? new Uint8Array(value)
        : value instanceof ArrayBuffer
          ? new Uint8Array(value)
          : new TextEncoder().encode(String(value))
    const etag = `"local-${crypto.randomUUID()}"`
    r2Store.set(key, { bytes, httpMetadata: options?.httpMetadata, etag })
    return { key, size: bytes.byteLength, etag }
  },
  async delete(key) {
    r2Store.delete(key)
  },
}

const assets = {
  async fetch(request) {
    const url = new URL(typeof request === 'string' ? request : request.url)
    const cleanPath = decodeURIComponent(url.pathname).replace(/^\/+/, '')
    let filePath = join(distDir, cleanPath || 'index.html')
    if (!filePath.startsWith(distDir) || !existsSync(filePath) || statSync(filePath).isDirectory()) {
      filePath = join(distDir, 'index.html')
    }
    const content = readFileSync(filePath)
    const mime = MIME_TYPES[extname(filePath).toLowerCase()] || 'application/octet-stream'
    return new Response(content, {
      status: 200,
      headers: { 'Content-Type': mime },
    })
  },
}

const workerMod = await import(pathToFileURL(workerEntry).href)
const worker = workerMod.default

const env = {
  DB: d1,
  MEDIA_BUCKET: r2,
  ASSETS: assets,
  OWNER_SETUP_KEY: ownerSetupKey,
  APP_ENV: 'local-e2e',
}

const ctx = {
  waitUntil() {},
  passThroughOnException() {},
}

const server = createServer(async (req, res) => {
  try {
    const url = `http://${req.headers.host || `127.0.0.1:${port}`}${req.url || '/'}`
    const chunks = []
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      for await (const chunk of req) chunks.push(chunk)
    }
    const body = chunks.length > 0 ? Buffer.concat(chunks) : undefined
    const headers = new Headers()
    for (const [k, v] of Object.entries(req.headers)) {
      if (Array.isArray(v)) {
        for (const item of v) headers.append(k, item)
      } else if (v !== undefined) {
        headers.set(k, v)
      }
    }
    const webReq = new Request(url, {
      method: req.method,
      headers,
      body,
    })
    const webRes = await worker.fetch(webReq, env, ctx)
    res.statusCode = webRes.status
    const setCookies =
      typeof webRes.headers.getSetCookie === 'function'
        ? webRes.headers.getSetCookie()
        : []
    webRes.headers.forEach((value, key) => {
      if (key.toLowerCase() === 'set-cookie') return
      res.setHeader(key, value)
    })
    if (setCookies.length > 0) {
      res.setHeader('set-cookie', setCookies)
    }
    const buf = Buffer.from(await webRes.arrayBuffer())
    res.end(buf)
  } catch (err) {
    res.statusCode = 500
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify({ error: String(err) }))
  }
})

server.listen(port, '127.0.0.1', () => {
  console.log(`LOCAL_CLOUD_READY http://127.0.0.1:${port}`)
})
