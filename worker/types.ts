export type UserRole = 'owner' | 'studio_member' | 'external'

export interface AuthUser {
  id: string
  username: string
  displayName: string
  role: UserRole
  canUseHowfrogBrand: boolean
  defaultIssuerName: string
  createdAt: string
}

export interface InviteCodeRecord {
  code: string
  label: string
  maxUses: number
  usedCount: number
  active: boolean
  createdBy: string
  createdAt: string
}

export interface AdminUserSummary {
  id: string
  username: string
  displayName: string
  role: UserRole
  canUseHowfrogBrand: boolean
  defaultIssuerName: string
  disabled: boolean
  invitedByCode: string | null
  projectCount: number
  quoteCount: number
  createdAt: string
}

/* Minimal Cloudflare Workers runtime binding interfaces (zero external @types dependency) */

export interface D1ResultMeta {
  changes?: number
  duration?: number
  last_row_id?: number
}

export interface D1Result<T = Record<string, unknown>> {
  results: T[]
  success: boolean
  meta: D1ResultMeta
}

export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>
  run(): Promise<D1Result>
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement
  batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]>
  exec(query: string): Promise<{ count: number; duration: number }>
}

export interface R2HttpMetadata {
  contentType?: string
  cacheControl?: string
}

export interface R2ObjectBody {
  body: ReadableStream | Uint8Array | ArrayBuffer
  httpMetadata?: R2HttpMetadata
  size: number
  etag: string
  arrayBuffer(): Promise<ArrayBuffer>
}

export interface R2Bucket {
  get(key: string): Promise<R2ObjectBody | null>
  put(
    key: string,
    value: ArrayBuffer | Uint8Array | ReadableStream | string,
    options?: {
      httpMetadata?: R2HttpMetadata
      customMetadata?: Record<string, string>
    },
  ): Promise<unknown>
  delete(key: string): Promise<void>
}

export interface AssetsFetcher {
  fetch(request: Request | string): Promise<Response>
}

export interface WorkerExecutionContext {
  waitUntil(promise: Promise<unknown>): void
  passThroughOnException(): void
}

export interface WorkerEnv {
  DB: D1Database
  MEDIA_BUCKET: R2Bucket
  ASSETS?: AssetsFetcher
  OWNER_SETUP_KEY?: string
  APP_ENV?: string
}
