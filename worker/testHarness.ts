import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import type {
  D1Database,
  D1PreparedStatement,
  D1Result,
  R2Bucket,
  R2HttpMetadata,
  R2ObjectBody,
  WorkerEnv,
  WorkerExecutionContext,
} from './types'

const SCHEMA_SQL = readFileSync(
  fileURLToPath(new URL('./schema.sql', import.meta.url)),
  'utf8',
)

type SqliteParam = string | number | bigint | Uint8Array | null

function normalizeParams(values: unknown[]): SqliteParam[] {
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

export class LocalSqliteD1 implements D1Database {
  readonly sqlite: DatabaseSync

  constructor(filename = ':memory:') {
    this.sqlite = new DatabaseSync(filename)
    this.sqlite.exec(SCHEMA_SQL)
  }

  prepare(query: string): D1PreparedStatement {
    const sqlite = this.sqlite
    let bound: SqliteParam[] = []

    const stmt: D1PreparedStatement = {
      bind(...values: unknown[]) {
        bound = normalizeParams(values)
        return stmt
      },
      async first<T = Record<string, unknown>>(colName?: string): Promise<T | null> {
        const prepared = sqlite.prepare(query)
        const row = prepared.get(...bound) as Record<string, unknown> | undefined
        if (!row) return null
        if (colName) {
          return (row[colName] as T) ?? null
        }
        return row as T
      },
      async all<T = Record<string, unknown>>(): Promise<D1Result<T>> {
        const prepared = sqlite.prepare(query)
        const rows = prepared.all(...bound) as T[]
        return {
          results: rows,
          success: true,
          meta: {},
        }
      },
      async run(): Promise<D1Result> {
        const prepared = sqlite.prepare(query)
        const info = prepared.run(...bound)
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
  }

  async batch<T = unknown>(
    statements: D1PreparedStatement[],
  ): Promise<D1Result<T>[]> {
    const results: D1Result<T>[] = []
    for (const statement of statements) {
      results.push((await statement.all()) as D1Result<T>)
    }
    return results
  }

  async exec(query: string): Promise<{ count: number; duration: number }> {
    const start = Date.now()
    this.sqlite.exec(query)
    return { count: 1, duration: Date.now() - start }
  }

  close(): void {
    this.sqlite.close()
  }
}

export class LocalMemoryR2 implements R2Bucket {
  private readonly store = new Map<
    string,
    { bytes: Uint8Array; httpMetadata?: R2HttpMetadata; etag: string }
  >()

  async get(key: string): Promise<R2ObjectBody | null> {
    const entry = this.store.get(key)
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
  }

  async put(
    key: string,
    value: ArrayBuffer | Uint8Array | ReadableStream | string,
    options?: {
      httpMetadata?: R2HttpMetadata
      customMetadata?: Record<string, string>
    },
  ): Promise<unknown> {
    let bytes: Uint8Array
    if (value instanceof Uint8Array) {
      bytes = new Uint8Array(value)
    } else if (value instanceof ArrayBuffer) {
      bytes = new Uint8Array(value)
    } else if (typeof value === 'string') {
      bytes = new TextEncoder().encode(value)
    } else {
      const reader = value.getReader()
      const chunks: Uint8Array[] = []
      let total = 0
      while (true) {
        const { done, value: chunk } = await reader.read()
        if (done) break
        const u8 = chunk instanceof Uint8Array ? chunk : new Uint8Array(chunk)
        chunks.push(u8)
        total += u8.byteLength
      }
      bytes = new Uint8Array(total)
      let offset = 0
      for (const c of chunks) {
        bytes.set(c, offset)
        offset += c.byteLength
      }
    }
    const etag = `"local-${crypto.randomUUID()}"`
    this.store.set(key, { bytes, httpMetadata: options?.httpMetadata, etag })
    return { key, size: bytes.byteLength, etag }
  }

  async delete(key: string): Promise<void> {
    this.store.delete(key)
  }
}

export function createTestWorkerEnv(
  options: { sqlitePath?: string; ownerSetupKey?: string } = {},
): {
  env: WorkerEnv
  db: LocalSqliteD1
  r2: LocalMemoryR2
  ctx: WorkerExecutionContext
} {
  const db = new LocalSqliteD1(options.sqlitePath ?? ':memory:')
  const r2 = new LocalMemoryR2()
  const env: WorkerEnv = {
    DB: db,
    MEDIA_BUCKET: r2,
    OWNER_SETUP_KEY: options.ownerSetupKey ?? 'TEST-OWNER-KEY-999',
    APP_ENV: 'test',
  }
  const ctx: WorkerExecutionContext = {
    waitUntil() {},
    passThroughOnException() {},
  }
  return { env, db, r2, ctx }
}
