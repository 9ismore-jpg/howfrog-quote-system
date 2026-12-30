import {
  generateInviteCode,
  generateSessionToken,
  hashPassword,
  sha256Hex,
  timingSafeStringEqual,
  verifyPassword,
} from './crypto'
import type {
  AdminUserSummary,
  AuthUser,
  D1Database,
  InviteCodeRecord,
  UserRole,
  WorkerEnv,
  WorkerExecutionContext,
} from './types'

const SESSION_COOKIE_NAME = 'hf_session'
const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60 // 30 days
const DEFAULT_HOWFROG_ISSUER = '上海万得好蛙信息技术发展有限公司'
const USERNAME_PATTERN = /^[\p{L}\p{N}._-]{2,32}$/u
const MAX_JSON_BODY_BYTES = 2 * 1024 * 1024
const MAX_IMPORT_BODY_BYTES = 10 * 1024 * 1024
const MAX_PHOTO_BYTES = 2 * 1024 * 1024

interface UserRow {
  id: string
  username: string
  display_name: string
  role: UserRole
  password_hash: string
  default_issuer_name: string
  disabled: number
  invited_by_code: string | null
  created_at: string
  updated_at: string
}

interface ProjectRow {
  id: string
  user_id: string
  name: string
  customer_name: string
  notes: string
  created_at: string
  updated_at: string
}

interface QuoteRow {
  id: string
  user_id: string
  folder_id: string | null
  quote_title: string
  project_name: string
  customer_name: string
  quote_number: string
  status: string
  total_cents: number
  payload_json: string
  created_at: string
  updated_at: string
}

interface VersionRow {
  id: string
  user_id: string
  quote_id: string
  version_number: number
  label: string
  note: string
  source: string
  snapshot_json: string
  created_at: string
}

interface InviteRow {
  code: string
  label: string
  max_uses: number
  used_count: number
  active: number
  created_by: string
  created_at: string
}

function jsonResponse(
  body: unknown,
  status = 200,
  extraHeaders?: Record<string, string>,
): Response {
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  })
  return new Response(JSON.stringify(body), { status, headers })
}

function errorResponse(message: string, status = 400): Response {
  return jsonResponse({ error: message }, status)
}

function toAuthUser(row: UserRow): AuthUser {
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name || row.username,
    role: row.role,
    canUseHowfrogBrand: row.role === 'owner' || row.role === 'studio_member',
    defaultIssuerName: row.default_issuer_name,
    createdAt: row.created_at,
  }
}

function parseCookies(cookieHeader: string | null): Map<string, string> {
  const map = new Map<string, string>()
  if (!cookieHeader) return map
  for (const part of cookieHeader.split(';')) {
    const eq = part.indexOf('=')
    if (eq <= 0) continue
    const key = part.slice(0, eq).trim()
    const val = part.slice(eq + 1).trim()
    map.set(key, decodeURIComponent(val))
  }
  return map
}

function buildSessionCookie(
  token: string,
  isHttps: boolean,
  maxAge = SESSION_TTL_SECONDS,
): string {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAge}`,
  ]
  if (isHttps) parts.push('Secure')
  return parts.join('; ')
}

function buildClearSessionCookie(isHttps: boolean): string {
  return buildSessionCookie('', isHttps, 0)
}

async function readJsonBody<T>(
  request: Request,
  maxBytes = MAX_JSON_BODY_BYTES,
): Promise<T> {
  const contentLength = Number(request.headers.get('content-length') || '0')
  if (contentLength > maxBytes) {
    throw new HttpError(413, '请求数据体积超过限制。')
  }
  const text = await request.text()
  if (new TextEncoder().encode(text).byteLength > maxBytes) {
    throw new HttpError(413, '请求数据体积超过限制。')
  }
  if (!text.trim()) {
    return {} as T
  }
  try {
    return JSON.parse(text) as T
  } catch {
    throw new HttpError(400, '请求体不是有效的 JSON。')
  }
}

class HttpError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

function validateUsername(raw: unknown): string {
  const username = typeof raw === 'string' ? raw.trim() : ''
  if (!USERNAME_PATTERN.test(username)) {
    throw new HttpError(
      400,
      '用户名须为 2–32 位字符（支持中英文、数字、下划线、点或连字符，不能含空格）。',
    )
  }
  return username
}

function validatePassword(raw: unknown): string {
  const password = typeof raw === 'string' ? raw : ''
  if (password.length < 6 || password.length > 128) {
    throw new HttpError(400, '密码长度须为 6–128 位字符。')
  }
  return password
}

async function isOwnerInitialized(db: D1Database): Promise<boolean> {
  const row = await db
    .prepare("SELECT COUNT(*) AS cnt FROM users WHERE role = 'owner'")
    .first<{ cnt: number }>()
  return Number(row?.cnt ?? 0) > 0
}

async function createSession(db: D1Database, userId: string): Promise<string> {
  const token = generateSessionToken()
  const tokenHash = await sha256Hex(token)
  const now = new Date()
  const expiresAt = new Date(
    now.getTime() + SESSION_TTL_SECONDS * 1000,
  ).toISOString()

  await db
    .prepare(
      'INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)',
    )
    .bind(tokenHash, userId, expiresAt, now.toISOString())
    .run()

  return token
}

async function authenticateRequest(
  request: Request,
  db: D1Database,
): Promise<{ user: UserRow; tokenHash: string } | null> {
  const cookies = parseCookies(request.headers.get('cookie'))
  const rawToken = cookies.get(SESSION_COOKIE_NAME)
  if (!rawToken) return null

  const tokenHash = await sha256Hex(rawToken)
  const session = await db
    .prepare('SELECT token_hash, user_id, expires_at FROM sessions WHERE token_hash = ?')
    .bind(tokenHash)
    .first<{ token_hash: string; user_id: string; expires_at: string }>()

  if (!session) return null

  if (session.expires_at <= new Date().toISOString()) {
    await db
      .prepare('DELETE FROM sessions WHERE token_hash = ?')
      .bind(tokenHash)
      .run()
    return null
  }

  const user = await db
    .prepare('SELECT * FROM users WHERE id = ?')
    .bind(session.user_id)
    .first<UserRow>()

  if (!user || user.disabled !== 0) {
    return null
  }

  return { user, tokenHash }
}

async function requireUser(
  request: Request,
  db: D1Database,
): Promise<{ user: UserRow; tokenHash: string }> {
  const auth = await authenticateRequest(request, db)
  if (!auth) {
    throw new HttpError(401, '未登录或登录态已失效，请重新登录。')
  }
  return auth
}

async function requireOwner(
  request: Request,
  db: D1Database,
): Promise<{ user: UserRow; tokenHash: string }> {
  const auth = await requireUser(request, db)
  if (auth.user.role !== 'owner') {
    throw new HttpError(403, '仅站长（管理员）可执行此操作。')
  }
  return auth
}

function normalizeInviteCodeInput(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim().toUpperCase() : ''
}

async function consumeInviteCode(
  db: D1Database,
  codeInput: string,
): Promise<string> {
  const code = normalizeInviteCodeInput(codeInput)
  const existing = await db
    .prepare('SELECT * FROM invite_codes WHERE code = ?')
    .bind(code)
    .first<InviteRow>()

  if (!existing) {
    throw new HttpError(400, '邀请码无效，请核对后重试（若无邀请码请留空直接注册外部账号）。')
  }
  if (existing.active !== 1) {
    throw new HttpError(400, '该邀请码已停用。')
  }
  if (existing.max_uses > 0 && existing.used_count >= existing.max_uses) {
    throw new HttpError(400, '该邀请码已达到使用次数上限。')
  }

  const updated = await db
    .prepare(
      'UPDATE invite_codes SET used_count = used_count + 1 WHERE code = ? AND active = 1 AND (max_uses = 0 OR used_count < max_uses)',
    )
    .bind(existing.code)
    .run()

  if ((updated.meta.changes ?? 0) !== 1) {
    throw new HttpError(400, '邀请码不可用或已被领完。')
  }

  return existing.code
}

function mapProjectRow(row: ProjectRow) {
  return {
    id: row.id,
    name: row.name,
    customerName: row.customer_name,
    ...(row.notes ? { notes: row.notes } : {}),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function parseStoredQuote(row: QuoteRow): Record<string, unknown> {
  const parsed = JSON.parse(row.payload_json) as Record<string, unknown>
  return {
    ...parsed,
    id: row.id,
    ...(row.folder_id ? { folderId: row.folder_id } : {}),
    quoteTitle: row.quote_title || (parsed.quoteTitle as string | undefined) || '初版报价',
    updatedAt: row.updated_at,
    createdAt: row.created_at,
  }
}

function parseStoredVersion(row: VersionRow) {
  return {
    id: row.id,
    quoteId: row.quote_id,
    versionNumber: row.version_number,
    label: row.label,
    note: row.note,
    source: row.source,
    snapshot: JSON.parse(row.snapshot_json) as Record<string, unknown>,
    createdAt: row.created_at,
  }
}

function extractQuoteColumns(
  quoteId: string,
  payload: Record<string, unknown>,
  nowIso: string,
) {
  const meta =
    payload.metadata && typeof payload.metadata === 'object'
      ? (payload.metadata as Record<string, unknown>)
      : {}
  const folderId =
    typeof payload.folderId === 'string' && payload.folderId.trim()
      ? payload.folderId.trim()
      : null
  const quoteTitle =
    typeof payload.quoteTitle === 'string' && payload.quoteTitle.trim()
      ? payload.quoteTitle.trim()
      : '初版报价'
  const projectName =
    typeof meta.projectName === 'string' ? meta.projectName : ''
  const customerName =
    typeof meta.customerName === 'string' ? meta.customerName : ''
  const quoteNumber =
    typeof meta.quoteNumber === 'string' ? meta.quoteNumber : ''
  const status = typeof payload.status === 'string' ? payload.status : 'draft'
  const totalCents =
    typeof payload.totalCents === 'number' && Number.isFinite(payload.totalCents)
      ? Math.round(payload.totalCents)
      : 0
  const createdAt =
    typeof payload.createdAt === 'string' && payload.createdAt
      ? payload.createdAt
      : nowIso
  const updatedAt =
    typeof payload.updatedAt === 'string' && payload.updatedAt
      ? payload.updatedAt
      : nowIso

  const normalizedPayload = {
    ...payload,
    id: quoteId,
    ...(folderId ? { folderId } : {}),
    quoteTitle,
    createdAt,
    updatedAt,
  }

  return {
    folderId,
    quoteTitle,
    projectName,
    customerName,
    quoteNumber,
    status,
    totalCents,
    createdAt,
    updatedAt,
    payloadJson: JSON.stringify(normalizedPayload),
    normalizedPayload,
  }
}

async function listUserProjectsWithSummary(db: D1Database, userId: string) {
  const [projectsRes, quotesRes] = await Promise.all([
    db
      .prepare('SELECT * FROM projects WHERE user_id = ? ORDER BY updated_at DESC')
      .bind(userId)
      .all<ProjectRow>(),
    db
      .prepare(
        'SELECT id, folder_id, total_cents, updated_at FROM quotes WHERE user_id = ?',
      )
      .bind(userId)
      .all<{
        id: string
        folder_id: string | null
        total_cents: number
        updated_at: string
      }>(),
  ])

  const byFolder = new Map<
    string,
    Array<{ total_cents: number; updated_at: string }>
  >()
  for (const q of quotesRes.results) {
    if (!q.folder_id) continue
    const bucket = byFolder.get(q.folder_id)
    if (bucket) bucket.push(q)
    else byFolder.set(q.folder_id, [q])
  }

  const summaries = projectsRes.results.map((folder) => {
    const folderQuotes = (byFolder.get(folder.id) ?? []).sort((a, b) =>
      b.updated_at.localeCompare(a.updated_at),
    )
    const latest = folderQuotes[0]
    const latestQuoteUpdatedAt =
      latest && latest.updated_at > folder.updated_at
        ? latest.updated_at
        : folder.updated_at
    return {
      ...mapProjectRow(folder),
      quoteCount: folderQuotes.length,
      latestTotalCents: latest ? latest.total_cents : null,
      latestQuoteUpdatedAt,
    }
  })

  return summaries.sort((a, b) =>
    b.latestQuoteUpdatedAt.localeCompare(a.latestQuoteUpdatedAt),
  )
}

async function listUserQuotesPayload(db: D1Database, userId: string) {
  const [quotesRes, countsRes] = await Promise.all([
    db
      .prepare('SELECT * FROM quotes WHERE user_id = ? ORDER BY updated_at DESC')
      .bind(userId)
      .all<QuoteRow>(),
    db
      .prepare(
        'SELECT quote_id, COUNT(*) AS cnt FROM versions WHERE user_id = ? GROUP BY quote_id',
      )
      .bind(userId)
      .all<{ quote_id: string; cnt: number }>(),
  ])

  const versionCounts = new Map<string, number>()
  for (const row of countsRes.results) {
    versionCounts.set(row.quote_id, Number(row.cnt))
  }

  const documents = quotesRes.results.map((row) => parseStoredQuote(row))
  const records = quotesRes.results.map((row) => ({
    id: row.id,
    ...(row.folder_id ? { folderId: row.folder_id } : {}),
    quoteTitle: row.quote_title || '初版报价',
    projectName: row.project_name,
    customerName: row.customer_name,
    quoteNumber: row.quote_number,
    status: row.status,
    totalCents: row.total_cents,
    updatedAt: row.updated_at,
    versionCount: versionCounts.get(row.id) ?? 0,
  }))

  return { documents, records }
}

async function handleApi(
  request: Request,
  env: WorkerEnv,
  url: URL,
): Promise<Response> {
  const method = request.method.toUpperCase()
  const pathname = url.pathname
  const isHttps = url.protocol === 'https:'
  const db = env.DB

  // Health check
  if (pathname === '/api/health' && method === 'GET') {
    const initialized = await isOwnerInitialized(db)
    return jsonResponse({ ok: true, ownerInitialized: initialized })
  }

  // ===== AUTH =====
  if (pathname === '/api/auth/me' && method === 'GET') {
    const [initialized, auth] = await Promise.all([
      isOwnerInitialized(db),
      authenticateRequest(request, db),
    ])
    return jsonResponse({
      ownerInitialized: initialized,
      user: auth ? toAuthUser(auth.user) : null,
    })
  }

  if (pathname === '/api/auth/bootstrap-owner' && method === 'POST') {
    const initialized = await isOwnerInitialized(db)
    if (initialized) {
      return errorResponse('站长账号已完成初始化，不能重复创建。', 409)
    }
    const expectedKey = (env.OWNER_SETUP_KEY ?? '').trim()
    if (!expectedKey) {
      return errorResponse('服务端尚未配置站长初始化口令（OWNER_SETUP_KEY）。', 503)
    }
    const body = await readJsonBody<{
      setupKey?: string
      username?: string
      password?: string
      displayName?: string
    }>(request)
    const providedKey = typeof body.setupKey === 'string' ? body.setupKey.trim() : ''
    if (!providedKey || !(await timingSafeStringEqual(providedKey, expectedKey))) {
      return errorResponse('站长初始化口令不正确。', 403)
    }
    const username = validateUsername(body.username)
    const password = validatePassword(body.password)
    const displayName =
      typeof body.displayName === 'string' && body.displayName.trim()
        ? body.displayName.trim().slice(0, 40)
        : username

    const existingUser = await db
      .prepare('SELECT id FROM users WHERE username = ?')
      .bind(username)
      .first()
    if (existingUser) {
      return errorResponse('该用户名已被占用。', 409)
    }

    const now = new Date().toISOString()
    const userId = `user_${crypto.randomUUID()}`
    const passwordHash = await hashPassword(password)
    await db
      .prepare(
        `INSERT INTO users (id, username, display_name, role, password_hash, default_issuer_name, disabled, invited_by_code, created_at, updated_at)
         VALUES (?, ?, ?, 'owner', ?, ?, 0, NULL, ?, ?)`,
      )
      .bind(
        userId,
        username,
        displayName,
        passwordHash,
        DEFAULT_HOWFROG_ISSUER,
        now,
        now,
      )
      .run()

    const token = await createSession(db, userId)
    const created = await db
      .prepare('SELECT * FROM users WHERE id = ?')
      .bind(userId)
      .first<UserRow>()

    return jsonResponse(
      { user: created ? toAuthUser(created) : null },
      201,
      { 'Set-Cookie': buildSessionCookie(token, isHttps) },
    )
  }

  if (pathname === '/api/auth/register' && method === 'POST') {
    const body = await readJsonBody<{
      username?: string
      password?: string
      displayName?: string
      inviteCode?: string
      defaultIssuerName?: string
    }>(request)

    const username = validateUsername(body.username)
    const password = validatePassword(body.password)
    const displayName =
      typeof body.displayName === 'string' && body.displayName.trim()
        ? body.displayName.trim().slice(0, 40)
        : username

    const existing = await db
      .prepare('SELECT id FROM users WHERE username = ?')
      .bind(username)
      .first()
    if (existing) {
      return errorResponse('该用户名已被注册，请换一个用户名或直接登录。', 409)
    }

    const inviteInput = normalizeInviteCodeInput(body.inviteCode)
    let role: UserRole = 'external'
    let usedInviteCode: string | null = null
    let defaultIssuerName =
      typeof body.defaultIssuerName === 'string'
        ? body.defaultIssuerName.trim().slice(0, 80)
        : ''

    if (inviteInput) {
      usedInviteCode = await consumeInviteCode(db, inviteInput)
      role = 'studio_member'
      if (!defaultIssuerName) {
        defaultIssuerName = DEFAULT_HOWFROG_ISSUER
      }
    }

    const now = new Date().toISOString()
    const userId = `user_${crypto.randomUUID()}`
    const passwordHash = await hashPassword(password)
    await db
      .prepare(
        `INSERT INTO users (id, username, display_name, role, password_hash, default_issuer_name, disabled, invited_by_code, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`,
      )
      .bind(
        userId,
        username,
        displayName,
        role,
        passwordHash,
        defaultIssuerName,
        usedInviteCode,
        now,
        now,
      )
      .run()

    const token = await createSession(db, userId)
    const created = await db
      .prepare('SELECT * FROM users WHERE id = ?')
      .bind(userId)
      .first<UserRow>()

    return jsonResponse(
      { user: created ? toAuthUser(created) : null },
      201,
      { 'Set-Cookie': buildSessionCookie(token, isHttps) },
    )
  }

  if (pathname === '/api/auth/login' && method === 'POST') {
    const body = await readJsonBody<{ username?: string; password?: string }>(
      request,
    )
    const username = typeof body.username === 'string' ? body.username.trim() : ''
    const password = typeof body.password === 'string' ? body.password : ''
    if (!username || !password) {
      return errorResponse('请输入用户名和密码。', 400)
    }

    const user = await db
      .prepare('SELECT * FROM users WHERE username = ?')
      .bind(username)
      .first<UserRow>()

    if (!user || !(await verifyPassword(password, user.password_hash))) {
      return errorResponse('用户名或密码不正确。', 401)
    }
    if (user.disabled !== 0) {
      return errorResponse('该账号已被管理员停用，请联系站长。', 403)
    }

    const token = await createSession(db, user.id)
    return jsonResponse(
      { user: toAuthUser(user) },
      200,
      { 'Set-Cookie': buildSessionCookie(token, isHttps) },
    )
  }

  if (pathname === '/api/auth/logout' && method === 'POST') {
    const auth = await authenticateRequest(request, db)
    if (auth) {
      await db
        .prepare('DELETE FROM sessions WHERE token_hash = ?')
        .bind(auth.tokenHash)
        .run()
    }
    return jsonResponse(
      { ok: true },
      200,
      { 'Set-Cookie': buildClearSessionCookie(isHttps) },
    )
  }

  if (pathname === '/api/auth/redeem-invite' && method === 'POST') {
    const { user } = await requireUser(request, db)
    if (user.role === 'owner' || user.role === 'studio_member') {
      return jsonResponse({ user: toAuthUser(user) })
    }
    const body = await readJsonBody<{ inviteCode?: string }>(request)
    const inviteInput = normalizeInviteCodeInput(body.inviteCode)
    if (!inviteInput) {
      return errorResponse('请输入邀请码。', 400)
    }
    const usedCode = await consumeInviteCode(db, inviteInput)
    const now = new Date().toISOString()
    const nextIssuer = user.default_issuer_name || DEFAULT_HOWFROG_ISSUER
    await db
      .prepare(
        "UPDATE users SET role = 'studio_member', invited_by_code = ?, default_issuer_name = ?, updated_at = ? WHERE id = ?",
      )
      .bind(usedCode, nextIssuer, now, user.id)
      .run()

    const refreshed = await db
      .prepare('SELECT * FROM users WHERE id = ?')
      .bind(user.id)
      .first<UserRow>()
    return jsonResponse({ user: refreshed ? toAuthUser(refreshed) : null })
  }

  if (pathname === '/api/auth/profile' && method === 'PATCH') {
    const { user } = await requireUser(request, db)
    const body = await readJsonBody<{
      displayName?: string
      defaultIssuerName?: string
      currentPassword?: string
      newPassword?: string
    }>(request)

    const now = new Date().toISOString()
    let nextDisplayName = user.display_name
    let nextDefaultIssuer = user.default_issuer_name
    let nextPasswordHash = user.password_hash

    if (typeof body.displayName === 'string' && body.displayName.trim()) {
      nextDisplayName = body.displayName.trim().slice(0, 40)
    }
    if (typeof body.defaultIssuerName === 'string') {
      nextDefaultIssuer = body.defaultIssuerName.trim().slice(0, 80)
    }
    if (body.newPassword) {
      if (!body.currentPassword) {
        return errorResponse('修改密码需填写当前密码。', 400)
      }
      if (!(await verifyPassword(body.currentPassword, user.password_hash))) {
        return errorResponse('当前密码不正确。', 401)
      }
      nextPasswordHash = await hashPassword(validatePassword(body.newPassword))
    }

    await db
      .prepare(
        'UPDATE users SET display_name = ?, default_issuer_name = ?, password_hash = ?, updated_at = ? WHERE id = ?',
      )
      .bind(nextDisplayName, nextDefaultIssuer, nextPasswordHash, now, user.id)
      .run()

    const refreshed = await db
      .prepare('SELECT * FROM users WHERE id = ?')
      .bind(user.id)
      .first<UserRow>()
    return jsonResponse({ user: refreshed ? toAuthUser(refreshed) : null })
  }

  // ===== ADMIN (OWNER ONLY) =====
  if (pathname === '/api/admin/overview' && method === 'GET') {
    await requireOwner(request, db)
    const [invitesRes, usersRes, projCounts, quoteCounts] = await Promise.all([
      db
        .prepare('SELECT * FROM invite_codes ORDER BY created_at DESC')
        .all<InviteRow>(),
      db
        .prepare('SELECT * FROM users ORDER BY created_at ASC')
        .all<UserRow>(),
      db
        .prepare('SELECT user_id, COUNT(*) AS cnt FROM projects GROUP BY user_id')
        .all<{ user_id: string; cnt: number }>(),
      db
        .prepare('SELECT user_id, COUNT(*) AS cnt FROM quotes GROUP BY user_id')
        .all<{ user_id: string; cnt: number }>(),
    ])

    const projMap = new Map(projCounts.results.map((r) => [r.user_id, Number(r.cnt)]))
    const quoteMap = new Map(quoteCounts.results.map((r) => [r.user_id, Number(r.cnt)]))

    const invites: InviteCodeRecord[] = invitesRes.results.map((r) => ({
      code: r.code,
      label: r.label,
      maxUses: r.max_uses,
      usedCount: r.used_count,
      active: r.active === 1,
      createdBy: r.created_by,
      createdAt: r.created_at,
    }))

    const users: AdminUserSummary[] = usersRes.results.map((u) => ({
      id: u.id,
      username: u.username,
      displayName: u.display_name || u.username,
      role: u.role,
      canUseHowfrogBrand: u.role === 'owner' || u.role === 'studio_member',
      defaultIssuerName: u.default_issuer_name,
      disabled: u.disabled !== 0,
      invitedByCode: u.invited_by_code,
      projectCount: projMap.get(u.id) ?? 0,
      quoteCount: quoteMap.get(u.id) ?? 0,
      createdAt: u.created_at,
    }))

    return jsonResponse({ invites, users })
  }

  if (pathname === '/api/admin/invites' && method === 'POST') {
    const { user } = await requireOwner(request, db)
    const body = await readJsonBody<{
      code?: string
      label?: string
      maxUses?: number
    }>(request)

    const code = body.code?.trim()
      ? normalizeInviteCodeInput(body.code)
      : generateInviteCode()
    if (!/^[A-Z0-9-]{4,32}$/.test(code)) {
      return errorResponse('邀请码仅支持 4–32 位大写字母、数字或连字符。', 400)
    }

    const existing = await db
      .prepare('SELECT code FROM invite_codes WHERE code = ?')
      .bind(code)
      .first()
    if (existing) {
      return errorResponse('该邀请码已存在，请换一个或自动生成。', 409)
    }

    const label =
      typeof body.label === 'string' ? body.label.trim().slice(0, 60) : ''
    const maxUses =
      typeof body.maxUses === 'number' && Number.isFinite(body.maxUses)
        ? Math.max(0, Math.min(1000, Math.round(body.maxUses)))
        : 1
    const now = new Date().toISOString()

    await db
      .prepare(
        'INSERT INTO invite_codes (code, label, max_uses, used_count, active, created_by, created_at) VALUES (?, ?, ?, 0, 1, ?, ?)',
      )
      .bind(code, label, maxUses, user.id, now)
      .run()

    const invite: InviteCodeRecord = {
      code,
      label,
      maxUses,
      usedCount: 0,
      active: true,
      createdBy: user.id,
      createdAt: now,
    }
    return jsonResponse({ invite }, 201)
  }

  const inviteMatch = pathname.match(/^\/api\/admin\/invites\/([^/]+)$/)
  if (inviteMatch && method === 'PATCH') {
    await requireOwner(request, db)
    const code = decodeURIComponent(inviteMatch[1]).toUpperCase()
    const body = await readJsonBody<{
      active?: boolean
      label?: string
      maxUses?: number
    }>(request)

    const existing = await db
      .prepare('SELECT * FROM invite_codes WHERE code = ?')
      .bind(code)
      .first<InviteRow>()
    if (!existing) return errorResponse('未找到该邀请码。', 404)

    const nextActive =
      typeof body.active === 'boolean' ? (body.active ? 1 : 0) : existing.active
    const nextLabel =
      typeof body.label === 'string' ? body.label.trim().slice(0, 60) : existing.label
    const nextMaxUses =
      typeof body.maxUses === 'number' && Number.isFinite(body.maxUses)
        ? Math.max(0, Math.min(1000, Math.round(body.maxUses)))
        : existing.max_uses

    await db
      .prepare(
        'UPDATE invite_codes SET active = ?, label = ?, max_uses = ? WHERE code = ?',
      )
      .bind(nextActive, nextLabel, nextMaxUses, existing.code)
      .run()

    return jsonResponse({
      invite: {
        code: existing.code,
        label: nextLabel,
        maxUses: nextMaxUses,
        usedCount: existing.used_count,
        active: nextActive === 1,
        createdBy: existing.created_by,
        createdAt: existing.created_at,
      } satisfies InviteCodeRecord,
    })
  }

  const adminUserResetMatch = pathname.match(
    /^\/api\/admin\/users\/([^/]+)\/reset-password$/,
  )
  if (adminUserResetMatch && method === 'POST') {
    await requireOwner(request, db)
    const targetId = decodeURIComponent(adminUserResetMatch[1])
    const target = await db
      .prepare('SELECT * FROM users WHERE id = ?')
      .bind(targetId)
      .first<UserRow>()
    if (!target) return errorResponse('未找到该用户。', 404)

    const body = await readJsonBody<{ newPassword?: string }>(request)
    const newHash = await hashPassword(validatePassword(body.newPassword))
    const now = new Date().toISOString()

    await db
      .prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?')
      .bind(newHash, now, target.id)
      .run()
    await db
      .prepare('DELETE FROM sessions WHERE user_id = ?')
      .bind(target.id)
      .run()

    return jsonResponse({ ok: true })
  }

  const adminUserMatch = pathname.match(/^\/api\/admin\/users\/([^/]+)$/)
  if (adminUserMatch && method === 'PATCH') {
    const { user: owner } = await requireOwner(request, db)
    const targetId = decodeURIComponent(adminUserMatch[1])
    if (targetId === owner.id) {
      return errorResponse('不能禁用或降级当前站长账号。', 400)
    }

    const target = await db
      .prepare('SELECT * FROM users WHERE id = ?')
      .bind(targetId)
      .first<UserRow>()
    if (!target) return errorResponse('未找到该用户。', 404)

    const body = await readJsonBody<{
      disabled?: boolean
      role?: 'studio_member' | 'external'
    }>(request)

    const nextDisabled =
      typeof body.disabled === 'boolean'
        ? body.disabled
          ? 1
          : 0
        : target.disabled
    const nextRole: UserRole =
      body.role === 'studio_member' || body.role === 'external'
        ? body.role
        : target.role
    const now = new Date().toISOString()

    await db
      .prepare('UPDATE users SET disabled = ?, role = ?, updated_at = ? WHERE id = ?')
      .bind(nextDisabled, nextRole, now, target.id)
      .run()

    if (nextDisabled === 1) {
      await db
        .prepare('DELETE FROM sessions WHERE user_id = ?')
        .bind(target.id)
        .run()
    }

    return jsonResponse({ ok: true })
  }

  // ===== USER-SCOPED PROJECTS =====
  if (pathname === '/api/projects' && method === 'GET') {
    const { user } = await requireUser(request, db)
    const projects = await listUserProjectsWithSummary(db, user.id)
    return jsonResponse({ projects })
  }

  if (pathname === '/api/projects' && method === 'POST') {
    const { user } = await requireUser(request, db)
    const body = await readJsonBody<{
      id?: string
      name?: string
      customerName?: string
      notes?: string
      createdAt?: string
    }>(request)
    const now = body.createdAt || new Date().toISOString()
    const id =
      typeof body.id === 'string' && body.id.trim()
        ? body.id.trim()
        : `project_${crypto.randomUUID()}`
    const name = (body.name ?? '').trim() || '未命名项目'
    const customerName = (body.customerName ?? '').trim()
    const notes = (body.notes ?? '').trim()

    await db
      .prepare(
        `INSERT INTO projects (id, user_id, name, customer_name, notes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(user_id, id) DO UPDATE SET
           name = excluded.name,
           customer_name = excluded.customer_name,
           notes = excluded.notes,
           updated_at = excluded.updated_at`,
      )
      .bind(id, user.id, name, customerName, notes, now, now)
      .run()

    return jsonResponse(
      {
        project: {
          id,
          name,
          customerName,
          ...(notes ? { notes } : {}),
          createdAt: now,
          updatedAt: now,
        },
      },
      201,
    )
  }

  const projectMatch = pathname.match(/^\/api\/projects\/([^/]+)$/)
  if (projectMatch) {
    const { user } = await requireUser(request, db)
    const projectId = decodeURIComponent(projectMatch[1])

    if (method === 'GET') {
      const row = await db
        .prepare('SELECT * FROM projects WHERE user_id = ? AND id = ?')
        .bind(user.id, projectId)
        .first<ProjectRow>()
      if (!row) return errorResponse('未找到项目文件夹。', 404)
      return jsonResponse({ project: mapProjectRow(row) })
    }

    if (method === 'PATCH') {
      const existing = await db
        .prepare('SELECT * FROM projects WHERE user_id = ? AND id = ?')
        .bind(user.id, projectId)
        .first<ProjectRow>()
      if (!existing) return errorResponse('未找到项目文件夹。', 404)

      const body = await readJsonBody<{
        name?: string
        customerName?: string
        notes?: string
      }>(request)
      const nextName =
        body.name !== undefined ? body.name.trim() || existing.name : existing.name
      const nextCustomer =
        body.customerName !== undefined
          ? body.customerName.trim()
          : existing.customer_name
      const nextNotes =
        body.notes !== undefined ? body.notes.trim() : existing.notes
      const now = new Date().toISOString()

      await db
        .prepare(
          'UPDATE projects SET name = ?, customer_name = ?, notes = ?, updated_at = ? WHERE user_id = ? AND id = ?',
        )
        .bind(nextName, nextCustomer, nextNotes, now, user.id, projectId)
        .run()

      return jsonResponse({
        project: {
          id: existing.id,
          name: nextName,
          customerName: nextCustomer,
          ...(nextNotes ? { notes: nextNotes } : {}),
          createdAt: existing.created_at,
          updatedAt: now,
        },
      })
    }

    if (method === 'DELETE') {
      const existing = await db
        .prepare('SELECT id FROM projects WHERE user_id = ? AND id = ?')
        .bind(user.id, projectId)
        .first()
      const folderQuotes = await db
        .prepare('SELECT id FROM quotes WHERE user_id = ? AND folder_id = ?')
        .bind(user.id, projectId)
        .all<{ id: string }>()

      for (const q of folderQuotes.results) {
        await db
          .prepare('DELETE FROM versions WHERE user_id = ? AND quote_id = ?')
          .bind(user.id, q.id)
          .run()
      }
      await db
        .prepare('DELETE FROM quotes WHERE user_id = ? AND folder_id = ?')
        .bind(user.id, projectId)
        .run()
      await db
        .prepare('DELETE FROM projects WHERE user_id = ? AND id = ?')
        .bind(user.id, projectId)
        .run()

      return jsonResponse({ deleted: Boolean(existing) })
    }
  }

  // ===== USER-SCOPED QUOTES =====
  if (pathname === '/api/quotes' && method === 'GET') {
    const { user } = await requireUser(request, db)
    const folderId = url.searchParams.get('folderId')
    if (folderId) {
      const [quotesRes, countsRes] = await Promise.all([
        db
          .prepare(
            'SELECT * FROM quotes WHERE user_id = ? AND folder_id = ? ORDER BY updated_at DESC',
          )
          .bind(user.id, folderId)
          .all<QuoteRow>(),
        db
          .prepare(
            'SELECT quote_id, COUNT(*) AS cnt FROM versions WHERE user_id = ? GROUP BY quote_id',
          )
          .bind(user.id)
          .all<{ quote_id: string; cnt: number }>(),
      ])
      const versionCounts = new Map(
        countsRes.results.map((r) => [r.quote_id, Number(r.cnt)]),
      )
      return jsonResponse({
        documents: quotesRes.results.map((r) => parseStoredQuote(r)),
        records: quotesRes.results.map((row) => ({
          id: row.id,
          ...(row.folder_id ? { folderId: row.folder_id } : {}),
          quoteTitle: row.quote_title || '初版报价',
          projectName: row.project_name,
          customerName: row.customer_name,
          quoteNumber: row.quote_number,
          status: row.status,
          totalCents: row.total_cents,
          updatedAt: row.updated_at,
          versionCount: versionCounts.get(row.id) ?? 0,
        })),
      })
    }
    return jsonResponse(await listUserQuotesPayload(db, user.id))
  }

  const quoteVersionsMatch = pathname.match(/^\/api\/quotes\/([^/]+)\/versions$/)
  if (quoteVersionsMatch) {
    const { user } = await requireUser(request, db)
    const quoteId = decodeURIComponent(quoteVersionsMatch[1])

    if (method === 'GET') {
      const rows = await db
        .prepare(
          'SELECT * FROM versions WHERE user_id = ? AND quote_id = ? ORDER BY version_number DESC',
        )
        .bind(user.id, quoteId)
        .all<VersionRow>()
      return jsonResponse({ versions: rows.results.map(parseStoredVersion) })
    }

    if (method === 'POST') {
      const body = await readJsonBody<{
        quote?: Record<string, unknown>
        label?: string
        note?: string
        source?: 'manual' | 'export' | 'restore'
        createdAt?: string
      }>(request)
      const now = body.createdAt || new Date().toISOString()

      let quotePayload = body.quote
      if (!quotePayload) {
        const stored = await db
          .prepare('SELECT * FROM quotes WHERE user_id = ? AND id = ?')
          .bind(user.id, quoteId)
          .first<QuoteRow>()
        if (!stored) return errorResponse('未找到该报价单。', 404)
        quotePayload = parseStoredQuote(stored)
      }

      const cols = extractQuoteColumns(quoteId, quotePayload, now)
      await db
        .prepare(
          `INSERT INTO quotes (id, user_id, folder_id, quote_title, project_name, customer_name, quote_number, status, total_cents, payload_json, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(user_id, id) DO UPDATE SET
             folder_id = excluded.folder_id,
             quote_title = excluded.quote_title,
             project_name = excluded.project_name,
             customer_name = excluded.customer_name,
             quote_number = excluded.quote_number,
             status = excluded.status,
             total_cents = excluded.total_cents,
             payload_json = excluded.payload_json,
             updated_at = excluded.updated_at`,
        )
        .bind(
          quoteId,
          user.id,
          cols.folderId,
          cols.quoteTitle,
          cols.projectName,
          cols.customerName,
          cols.quoteNumber,
          cols.status,
          cols.totalCents,
          cols.payloadJson,
          cols.createdAt,
          cols.updatedAt,
        )
        .run()

      const maxRow = await db
        .prepare(
          'SELECT COALESCE(MAX(version_number), 0) AS max_ver FROM versions WHERE user_id = ? AND quote_id = ?',
        )
        .bind(user.id, quoteId)
        .first<{ max_ver: number }>()
      const versionNumber = Number(maxRow?.max_ver ?? 0) + 1
      const versionId = `version_${crypto.randomUUID()}`
      const label = body.label?.trim() || `V${versionNumber}`
      const note = body.note?.trim() || ''
      const source = body.source ?? 'manual'

      await db
        .prepare(
          `INSERT INTO versions (id, user_id, quote_id, version_number, label, note, source, snapshot_json, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          versionId,
          user.id,
          quoteId,
          versionNumber,
          label,
          note,
          source,
          cols.payloadJson,
          now,
        )
        .run()

      return jsonResponse(
        {
          version: {
            id: versionId,
            quoteId,
            versionNumber,
            label,
            note,
            source,
            snapshot: cols.normalizedPayload,
            createdAt: now,
          },
        },
        201,
      )
    }
  }

  const quoteRenameMatch = pathname.match(/^\/api\/quotes\/([^/]+)\/rename$/)
  if (quoteRenameMatch && method === 'PATCH') {
    const { user } = await requireUser(request, db)
    const quoteId = decodeURIComponent(quoteRenameMatch[1])
    const existing = await db
      .prepare('SELECT * FROM quotes WHERE user_id = ? AND id = ?')
      .bind(user.id, quoteId)
      .first<QuoteRow>()
    if (!existing) return errorResponse('未找到该报价单。', 404)

    const body = await readJsonBody<{ quoteTitle?: string }>(request)
    const nextTitle = (body.quoteTitle ?? '').trim() || '未命名报价单'
    const now = new Date().toISOString()
    const payload = parseStoredQuote(existing)
    payload.quoteTitle = nextTitle
    payload.updatedAt = now

    await db
      .prepare(
        'UPDATE quotes SET quote_title = ?, payload_json = ?, updated_at = ? WHERE user_id = ? AND id = ?',
      )
      .bind(nextTitle, JSON.stringify(payload), now, user.id, quoteId)
      .run()

    return jsonResponse({ quote: payload })
  }

  const quoteMoveMatch = pathname.match(/^\/api\/quotes\/([^/]+)\/move$/)
  if (quoteMoveMatch && method === 'PATCH') {
    const { user } = await requireUser(request, db)
    const quoteId = decodeURIComponent(quoteMoveMatch[1])
    const body = await readJsonBody<{ targetFolderId?: string }>(request)
    const targetFolderId = (body.targetFolderId ?? '').trim()
    if (!targetFolderId) return errorResponse('请指定目标项目文件夹。', 400)

    const [existing, targetFolder] = await Promise.all([
      db
        .prepare('SELECT * FROM quotes WHERE user_id = ? AND id = ?')
        .bind(user.id, quoteId)
        .first<QuoteRow>(),
      db
        .prepare('SELECT id FROM projects WHERE user_id = ? AND id = ?')
        .bind(user.id, targetFolderId)
        .first(),
    ])
    if (!existing || !targetFolder) {
      return errorResponse('未找到报价单或目标项目文件夹。', 404)
    }

    const now = new Date().toISOString()
    const payload = parseStoredQuote(existing)
    payload.folderId = targetFolderId
    payload.updatedAt = now

    await db
      .prepare(
        'UPDATE quotes SET folder_id = ?, payload_json = ?, updated_at = ? WHERE user_id = ? AND id = ?',
      )
      .bind(targetFolderId, JSON.stringify(payload), now, user.id, quoteId)
      .run()
    await db
      .prepare('UPDATE projects SET updated_at = ? WHERE user_id = ? AND id = ?')
      .bind(now, user.id, targetFolderId)
      .run()

    return jsonResponse({ quote: payload })
  }

  const quoteMatch = pathname.match(/^\/api\/quotes\/([^/]+)$/)
  if (quoteMatch) {
    const { user } = await requireUser(request, db)
    const quoteId = decodeURIComponent(quoteMatch[1])

    if (method === 'GET') {
      const row = await db
        .prepare('SELECT * FROM quotes WHERE user_id = ? AND id = ?')
        .bind(user.id, quoteId)
        .first<QuoteRow>()
      if (!row) return errorResponse('未找到该报价单。', 404)
      return jsonResponse({ quote: parseStoredQuote(row) })
    }

    if (method === 'PUT') {
      const payload = await readJsonBody<Record<string, unknown>>(request)
      const now = new Date().toISOString()
      const cols = extractQuoteColumns(quoteId, payload, now)

      await db
        .prepare(
          `INSERT INTO quotes (id, user_id, folder_id, quote_title, project_name, customer_name, quote_number, status, total_cents, payload_json, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(user_id, id) DO UPDATE SET
             folder_id = excluded.folder_id,
             quote_title = excluded.quote_title,
             project_name = excluded.project_name,
             customer_name = excluded.customer_name,
             quote_number = excluded.quote_number,
             status = excluded.status,
             total_cents = excluded.total_cents,
             payload_json = excluded.payload_json,
             updated_at = excluded.updated_at`,
        )
        .bind(
          quoteId,
          user.id,
          cols.folderId,
          cols.quoteTitle,
          cols.projectName,
          cols.customerName,
          cols.quoteNumber,
          cols.status,
          cols.totalCents,
          cols.payloadJson,
          cols.createdAt,
          cols.updatedAt,
        )
        .run()

      if (cols.folderId) {
        await db
          .prepare('UPDATE projects SET updated_at = ? WHERE user_id = ? AND id = ?')
          .bind(cols.updatedAt, user.id, cols.folderId)
          .run()
      }

      return jsonResponse({ quote: cols.normalizedPayload })
    }

    if (method === 'DELETE') {
      const existing = await db
        .prepare('SELECT id FROM quotes WHERE user_id = ? AND id = ?')
        .bind(user.id, quoteId)
        .first()
      await db
        .prepare('DELETE FROM versions WHERE user_id = ? AND quote_id = ?')
        .bind(user.id, quoteId)
        .run()
      await db
        .prepare('DELETE FROM quotes WHERE user_id = ? AND id = ?')
        .bind(user.id, quoteId)
        .run()
      return jsonResponse({ deleted: Boolean(existing) })
    }
  }

  // ===== RESTORE VERSION =====
  const restoreMatch = pathname.match(/^\/api\/versions\/([^/]+)\/restore$/)
  if (restoreMatch && method === 'POST') {
    const { user } = await requireUser(request, db)
    const versionId = decodeURIComponent(restoreMatch[1])
    const target = await db
      .prepare('SELECT * FROM versions WHERE user_id = ? AND id = ?')
      .bind(user.id, versionId)
      .first<VersionRow>()
    if (!target) return errorResponse('未找到历史快照。', 404)

    const body = await readJsonBody<{
      label?: string
      note?: string
      createHistoryEntry?: boolean
    }>(request)

    const existingQuote = await db
      .prepare('SELECT created_at FROM quotes WHERE user_id = ? AND id = ?')
      .bind(user.id, target.quote_id)
      .first<{ created_at: string }>()

    const restoredAt = new Date().toISOString()
    const snapshot = JSON.parse(target.snapshot_json) as Record<string, unknown>
    const restoredPayload: Record<string, unknown> = {
      ...snapshot,
      id: target.quote_id,
      createdAt:
        existingQuote?.created_at ??
        (typeof snapshot.createdAt === 'string' ? snapshot.createdAt : restoredAt),
      updatedAt: restoredAt,
    }

    const cols = extractQuoteColumns(target.quote_id, restoredPayload, restoredAt)
    await db
      .prepare(
        `INSERT INTO quotes (id, user_id, folder_id, quote_title, project_name, customer_name, quote_number, status, total_cents, payload_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(user_id, id) DO UPDATE SET
           folder_id = excluded.folder_id,
           quote_title = excluded.quote_title,
           project_name = excluded.project_name,
           customer_name = excluded.customer_name,
           quote_number = excluded.quote_number,
           status = excluded.status,
           total_cents = excluded.total_cents,
           payload_json = excluded.payload_json,
           updated_at = excluded.updated_at`,
      )
      .bind(
        target.quote_id,
        user.id,
        cols.folderId,
        cols.quoteTitle,
        cols.projectName,
        cols.customerName,
        cols.quoteNumber,
        cols.status,
        cols.totalCents,
        cols.payloadJson,
        cols.createdAt,
        cols.updatedAt,
      )
      .run()

    let createdVersion = null
    if (body.createHistoryEntry !== false) {
      const maxRow = await db
        .prepare(
          'SELECT COALESCE(MAX(version_number), 0) AS max_ver FROM versions WHERE user_id = ? AND quote_id = ?',
        )
        .bind(user.id, target.quote_id)
        .first<{ max_ver: number }>()
      const versionNumber = Number(maxRow?.max_ver ?? 0) + 1
      const newVersionId = `version_${crypto.randomUUID()}`
      const label = body.label?.trim() || `恢复至 V${target.version_number}`
      const note =
        body.note?.trim() || `由历史版本 V${target.version_number} 恢复`

      await db
        .prepare(
          `INSERT INTO versions (id, user_id, quote_id, version_number, label, note, source, snapshot_json, created_at)
           VALUES (?, ?, ?, ?, ?, ?, 'restore', ?, ?)`,
        )
        .bind(
          newVersionId,
          user.id,
          target.quote_id,
          versionNumber,
          label,
          note,
          cols.payloadJson,
          restoredAt,
        )
        .run()

      createdVersion = {
        id: newVersionId,
        quoteId: target.quote_id,
        versionNumber,
        label,
        note,
        source: 'restore',
        snapshot: cols.normalizedPayload,
        createdAt: restoredAt,
      }
    }

    return jsonResponse({
      quote: cols.normalizedPayload,
      version: createdVersion,
    })
  }

  // ===== BACKUP EXPORT & IMPORT (INCLUDING 3001 LOCAL MIGRATION) =====
  if (pathname === '/api/backup/export' && method === 'GET') {
    const { user } = await requireUser(request, db)
    const [projectsRes, quotesRes, versionsRes] = await Promise.all([
      db
        .prepare('SELECT * FROM projects WHERE user_id = ? ORDER BY updated_at DESC')
        .bind(user.id)
        .all<ProjectRow>(),
      db
        .prepare('SELECT * FROM quotes WHERE user_id = ? ORDER BY updated_at DESC')
        .bind(user.id)
        .all<QuoteRow>(),
      db
        .prepare(
          'SELECT * FROM versions WHERE user_id = ? ORDER BY quote_id ASC, version_number ASC',
        )
        .bind(user.id)
        .all<VersionRow>(),
    ])

    return jsonResponse({
      format: 'frog-quote-backup',
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      projects: projectsRes.results.map(mapProjectRow),
      quotes: quotesRes.results.map(parseStoredQuote),
      versions: versionsRes.results.map(parseStoredVersion),
    })
  }

  if (pathname === '/api/backup/import' && method === 'POST') {
    const { user } = await requireUser(request, db)
    const body = await readJsonBody<{
      mode?: 'merge' | 'replace'
      backup?: {
        projects?: Array<{
          id: string
          name: string
          customerName?: string
          notes?: string
          createdAt?: string
          updatedAt?: string
        }>
        quotes?: Array<Record<string, unknown>>
        versions?: Array<{
          id: string
          quoteId: string
          versionNumber: number
          label: string
          note?: string
          source?: string
          snapshot: Record<string, unknown>
          createdAt?: string
        }>
      }
    }>(request, MAX_IMPORT_BODY_BYTES)

    const backup = body.backup
    if (!backup || !Array.isArray(backup.quotes)) {
      return errorResponse('备份格式缺少 quotes 数组。', 400)
    }
    const mode = body.mode === 'replace' ? 'replace' : 'merge'
    const now = new Date().toISOString()

    if (mode === 'replace') {
      await db.prepare('DELETE FROM versions WHERE user_id = ?').bind(user.id).run()
      await db.prepare('DELETE FROM quotes WHERE user_id = ?').bind(user.id).run()
      await db.prepare('DELETE FROM projects WHERE user_id = ?').bind(user.id).run()
    }

    let projectCount = 0
    for (const p of backup.projects ?? []) {
      if (!p?.id || !p?.name) continue
      const existing = await db
        .prepare('SELECT updated_at FROM projects WHERE user_id = ? AND id = ?')
        .bind(user.id, p.id)
        .first<{ updated_at: string }>()
      const updatedAt = p.updatedAt || now
      if (mode === 'merge' && existing && existing.updated_at > updatedAt) {
        continue
      }
      await db
        .prepare(
          `INSERT INTO projects (id, user_id, name, customer_name, notes, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(user_id, id) DO UPDATE SET
             name = excluded.name,
             customer_name = excluded.customer_name,
             notes = excluded.notes,
             updated_at = excluded.updated_at`,
        )
        .bind(
          p.id,
          user.id,
          p.name.trim() || '未命名项目',
          (p.customerName ?? '').trim(),
          (p.notes ?? '').trim(),
          p.createdAt || updatedAt,
          updatedAt,
        )
        .run()
      projectCount += 1
    }

    let quoteCount = 0
    let skippedQuoteCount = 0
    for (const q of backup.quotes) {
      const qId = typeof q?.id === 'string' && q.id.trim() ? q.id.trim() : `quote_${crypto.randomUUID()}`
      const cols = extractQuoteColumns(qId, q, now)
      const existing = await db
        .prepare('SELECT updated_at FROM quotes WHERE user_id = ? AND id = ?')
        .bind(user.id, qId)
        .first<{ updated_at: string }>()
      if (mode === 'merge' && existing && existing.updated_at > cols.updatedAt) {
        skippedQuoteCount += 1
        continue
      }

      // Ensure orphan quote belongs to a valid project folder in this user's cloud space
      let folderId = cols.folderId
      if (folderId) {
        const folderExists = await db
          .prepare('SELECT id FROM projects WHERE user_id = ? AND id = ?')
          .bind(user.id, folderId)
          .first()
        if (!folderExists) {
          await db
            .prepare(
              `INSERT INTO projects (id, user_id, name, customer_name, notes, created_at, updated_at)
               VALUES (?, ?, ?, ?, '', ?, ?)`,
            )
            .bind(
              folderId,
              user.id,
              cols.projectName || '导入项目',
              cols.customerName === '待填写客户名称' ? '' : cols.customerName,
              cols.createdAt,
              cols.updatedAt,
            )
            .run()
        }
      } else {
        folderId = `project_${crypto.randomUUID()}`
        await db
          .prepare(
            `INSERT INTO projects (id, user_id, name, customer_name, notes, created_at, updated_at)
             VALUES (?, ?, ?, ?, '', ?, ?)`,
          )
          .bind(
            folderId,
            user.id,
            cols.projectName || '默认项目',
            cols.customerName === '待填写客户名称' ? '' : cols.customerName,
            cols.createdAt,
            cols.updatedAt,
          )
          .run()
        cols.normalizedPayload.folderId = folderId
      }

      await db
        .prepare(
          `INSERT INTO quotes (id, user_id, folder_id, quote_title, project_name, customer_name, quote_number, status, total_cents, payload_json, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(user_id, id) DO UPDATE SET
             folder_id = excluded.folder_id,
             quote_title = excluded.quote_title,
             project_name = excluded.project_name,
             customer_name = excluded.customer_name,
             quote_number = excluded.quote_number,
             status = excluded.status,
             total_cents = excluded.total_cents,
             payload_json = excluded.payload_json,
             updated_at = excluded.updated_at`,
        )
        .bind(
          qId,
          user.id,
          folderId,
          cols.quoteTitle,
          cols.projectName,
          cols.customerName,
          cols.quoteNumber,
          cols.status,
          cols.totalCents,
          JSON.stringify(cols.normalizedPayload),
          cols.createdAt,
          cols.updatedAt,
        )
        .run()
      quoteCount += 1
    }

    let versionCount = 0
    let skippedVersionCount = 0
    for (const v of backup.versions ?? []) {
      if (!v?.id || !v?.quoteId || !v?.snapshot) continue
      const conflict = await db
        .prepare(
          'SELECT id FROM versions WHERE user_id = ? AND quote_id = ? AND version_number = ?',
        )
        .bind(user.id, v.quoteId, v.versionNumber)
        .first<{ id: string }>()
      if (conflict && conflict.id !== v.id) {
        skippedVersionCount += 1
        continue
      }
      await db
        .prepare(
          `INSERT INTO versions (id, user_id, quote_id, version_number, label, note, source, snapshot_json, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(user_id, id) DO UPDATE SET
             label = excluded.label,
             note = excluded.note,
             snapshot_json = excluded.snapshot_json`,
        )
        .bind(
          v.id,
          user.id,
          v.quoteId,
          v.versionNumber,
          v.label || `V${v.versionNumber}`,
          v.note || '',
          v.source || 'manual',
          JSON.stringify(v.snapshot),
          v.createdAt || now,
        )
        .run()
      versionCount += 1
    }

    return jsonResponse({
      projectCount,
      quoteCount,
      skippedQuoteCount,
      versionCount,
      skippedVersionCount,
    })
  }

  // ===== USER-SCOPED R2 PHOTO MEDIA (FOR LAYOUT C REFERENCE PHOTOS ONLY; NO LOGO UPLOAD) =====
  if (pathname === '/api/media/photo' && method === 'POST') {
    const { user } = await requireUser(request, db)
    const contentType = (request.headers.get('content-type') || '').toLowerCase()
    let bytes: Uint8Array
    let mimeType = 'image/jpeg'

    if (contentType.includes('multipart/form-data')) {
      const form = await request.formData()
      const file = form.get('file')
      if (!file || typeof file === 'string') {
        return errorResponse('请选择图片文件。', 400)
      }
      const blob = file as File
      mimeType = blob.type || 'image/jpeg'
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(mimeType)) {
        return errorResponse('仅支持 JPG / PNG / WebP 格式照片。', 400)
      }
      if (blob.size > MAX_PHOTO_BYTES) {
        return errorResponse('照片文件过大（上限 2MB）。', 413)
      }
      bytes = new Uint8Array(await blob.arrayBuffer())
    } else {
      const body = await readJsonBody<{ dataUrl?: string }>(
        request,
        MAX_PHOTO_BYTES * 2,
      )
      const match =
        typeof body.dataUrl === 'string'
          ? body.dataUrl.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/)
          : null
      if (!match) {
        return errorResponse('仅支持 JPG / PNG / WebP 图片上传。', 400)
      }
      mimeType = match[1]
      const binary = atob(match[2])
      if (binary.length > MAX_PHOTO_BYTES) {
        return errorResponse('照片体积超过 2MB 上限。', 413)
      }
      bytes = new Uint8Array(binary.length)
      for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i)
      }
    }

    const ext = mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg'
    const fileName = `${crypto.randomUUID()}.${ext}`
    const r2Key = `users/${user.id}/photos/${fileName}`
    await env.MEDIA_BUCKET.put(r2Key, bytes, {
      httpMetadata: {
        contentType: mimeType,
        cacheControl: 'private, max-age=31536000, immutable',
      },
      customMetadata: { userId: user.id },
    })

    return jsonResponse({ url: `/api/media/photo/${fileName}` }, 201)
  }

  const photoMatch = pathname.match(/^\/api\/media\/photo\/([a-zA-Z0-9._-]+)$/)
  if (photoMatch && method === 'GET') {
    const { user } = await requireUser(request, db)
    const fileName = photoMatch[1]
    const obj = await env.MEDIA_BUCKET.get(`users/${user.id}/photos/${fileName}`)
    if (!obj) {
      return errorResponse('未找到该照片。', 404)
    }
    return new Response(obj.body as BodyInit, {
      status: 200,
      headers: {
        'Content-Type': obj.httpMetadata?.contentType || 'image/jpeg',
        'Cache-Control': 'private, max-age=31536000, immutable',
      },
    })
  }

  return errorResponse('API 路由不存在。', 404)
}

export default {
  async fetch(
    request: Request,
    env: WorkerEnv,
    _ctx: WorkerExecutionContext,
  ): Promise<Response> {
    const url = new URL(request.url)

    if (url.pathname.startsWith('/api/')) {
      try {
        return await handleApi(request, env, url)
      } catch (error) {
        if (error instanceof HttpError) {
          return errorResponse(error.message, error.status)
        }
        console.error(
          JSON.stringify({
            message: 'worker_api_error',
            method: request.method,
            path: url.pathname,
            error: error instanceof Error ? error.message : String(error),
          }),
        )
        return errorResponse('服务器内部错误，请稍后重试。', 500)
      }
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request)
    }

    return new Response('HOWFROG Quote Cloud API Worker', {
      status: 200,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    })
  },
}
