import type {
  ProjectFolder,
  ProjectFolderSummary,
  QuoteDocument,
  QuoteListRecord,
  QuoteVersion,
} from '../domain/types'
import type { QuoteBackupV1 } from '../infrastructure/backup'

export type UserRole = 'owner' | 'studio_member' | 'external'
export type BrandMode = 'howfrog' | 'text-only'

export interface AuthUser {
  id: string
  username: string
  displayName: string
  role: UserRole
  canUseHowfrogBrand: boolean
  defaultIssuerName: string
  createdAt: string
}

export interface AuthMeResponse {
  ownerInitialized: boolean
  user: AuthUser | null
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

export interface AdminOverviewResponse {
  invites: InviteCodeRecord[]
  users: AdminUserSummary[]
}

export interface CloudImportResult {
  projectCount: number
  quoteCount: number
  skippedQuoteCount: number
  versionCount: number
  skippedVersionCount: number
}

export class CloudApiError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function apiJson<T>(
  path: string,
  options: { method?: string; body?: unknown } = {},
): Promise<T> {
  const headers: Record<string, string> = {}
  let body: string | undefined
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(options.body)
  }

  const response = await fetch(path, {
    method: options.method ?? 'GET',
    credentials: 'same-origin',
    headers,
    body,
  })

  const contentType = response.headers.get('content-type') || ''
  if (!contentType.includes('application/json')) {
    throw new CloudApiError(
      response.status || 503,
      response.ok
        ? '未检测到云端 API 响应（当前可能处于离线静态模式）。'
        : `云端服务请求失败（HTTP ${response.status}）。`,
    )
  }

  const data = (await response.json()) as Record<string, unknown>
  if (!response.ok) {
    const message =
      typeof data.error === 'string' && data.error
        ? data.error
        : `请求失败（HTTP ${response.status}）`
    throw new CloudApiError(response.status, message)
  }
  return data as T
}

export function fetchAuthMe(): Promise<AuthMeResponse> {
  return apiJson<AuthMeResponse>('/api/auth/me')
}

export function bootstrapOwner(input: {
  setupKey: string
  username: string
  password: string
  displayName?: string
}): Promise<{ user: AuthUser }> {
  return apiJson<{ user: AuthUser }>('/api/auth/bootstrap-owner', {
    method: 'POST',
    body: input,
  })
}

export function registerAccount(input: {
  username: string
  password: string
  displayName?: string
  inviteCode?: string
  defaultIssuerName?: string
}): Promise<{ user: AuthUser }> {
  return apiJson<{ user: AuthUser }>('/api/auth/register', {
    method: 'POST',
    body: input,
  })
}

export function loginAccount(input: {
  username: string
  password: string
}): Promise<{ user: AuthUser }> {
  return apiJson<{ user: AuthUser }>('/api/auth/login', {
    method: 'POST',
    body: input,
  })
}

export function logoutAccount(): Promise<{ ok: boolean }> {
  return apiJson<{ ok: boolean }>('/api/auth/logout', { method: 'POST' })
}

export function redeemInviteCode(
  inviteCode: string,
): Promise<{ user: AuthUser }> {
  return apiJson<{ user: AuthUser }>('/api/auth/redeem-invite', {
    method: 'POST',
    body: { inviteCode },
  })
}

export function updateAccountProfile(input: {
  displayName?: string
  defaultIssuerName?: string
  currentPassword?: string
  newPassword?: string
}): Promise<{ user: AuthUser }> {
  return apiJson<{ user: AuthUser }>('/api/auth/profile', {
    method: 'PATCH',
    body: input,
  })
}

export function fetchAdminOverview(): Promise<AdminOverviewResponse> {
  return apiJson<AdminOverviewResponse>('/api/admin/overview')
}

export function createInviteCode(input: {
  code?: string
  label?: string
  maxUses?: number
}): Promise<{ invite: InviteCodeRecord }> {
  return apiJson<{ invite: InviteCodeRecord }>('/api/admin/invites', {
    method: 'POST',
    body: input,
  })
}

export function updateInviteCode(
  code: string,
  patch: { active?: boolean; label?: string; maxUses?: number },
): Promise<{ invite: InviteCodeRecord }> {
  return apiJson<{ invite: InviteCodeRecord }>(
    `/api/admin/invites/${encodeURIComponent(code)}`,
    { method: 'PATCH', body: patch },
  )
}

export function updateAdminUser(
  userId: string,
  patch: { disabled?: boolean; role?: 'studio_member' | 'external' },
): Promise<{ ok: boolean }> {
  return apiJson<{ ok: boolean }>(
    `/api/admin/users/${encodeURIComponent(userId)}`,
    { method: 'PATCH', body: patch },
  )
}

export function resetAdminUserPassword(
  userId: string,
  newPassword: string,
): Promise<{ ok: boolean }> {
  return apiJson<{ ok: boolean }>(
    `/api/admin/users/${encodeURIComponent(userId)}/reset-password`,
    { method: 'POST', body: { newPassword } },
  )
}

export function exportCloudBackup(): Promise<QuoteBackupV1> {
  return apiJson<QuoteBackupV1>('/api/backup/export')
}

export function importCloudBackup(
  backup: QuoteBackupV1,
  mode: 'merge' | 'replace' = 'merge',
): Promise<CloudImportResult> {
  return apiJson<CloudImportResult>('/api/backup/import', {
    method: 'POST',
    body: { mode, backup },
  })
}

export async function uploadCloudPhoto(dataUrl: string): Promise<string> {
  const result = await apiJson<{ url: string }>('/api/media/photo', {
    method: 'POST',
    body: { dataUrl },
  })
  return result.url
}

export const cloudRawApi = {
  apiJson,
  listProjects: () =>
    apiJson<{ projects: ProjectFolderSummary[] }>('/api/projects'),
  getProject: (id: string) =>
    apiJson<{ project: ProjectFolder }>(
      `/api/projects/${encodeURIComponent(id)}`,
    ),
  createProject: (body: {
    name: string
    customerName?: string
    notes?: string
    createdAt?: string
  }) =>
    apiJson<{ project: ProjectFolder }>('/api/projects', {
      method: 'POST',
      body,
    }),
  updateProject: (
    id: string,
    body: { name?: string; customerName?: string; notes?: string },
  ) =>
    apiJson<{ project: ProjectFolder }>(
      `/api/projects/${encodeURIComponent(id)}`,
      { method: 'PATCH', body },
    ),
  deleteProject: (id: string) =>
    apiJson<{ deleted: boolean }>(`/api/projects/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  listQuotes: (folderId?: string) =>
    apiJson<{ documents: QuoteDocument[]; records: QuoteListRecord[] }>(
      folderId
        ? `/api/quotes?folderId=${encodeURIComponent(folderId)}`
        : '/api/quotes',
    ),
  getQuote: (id: string) =>
    apiJson<{ quote: QuoteDocument }>(`/api/quotes/${encodeURIComponent(id)}`),
  saveQuote: (quote: QuoteDocument) =>
    apiJson<{ quote: QuoteDocument }>(
      `/api/quotes/${encodeURIComponent(quote.id)}`,
      { method: 'PUT', body: quote },
    ),
  deleteQuote: (id: string) =>
    apiJson<{ deleted: boolean }>(`/api/quotes/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  renameQuote: (id: string, quoteTitle: string) =>
    apiJson<{ quote: QuoteDocument }>(
      `/api/quotes/${encodeURIComponent(id)}/rename`,
      { method: 'PATCH', body: { quoteTitle } },
    ),
  moveQuote: (id: string, targetFolderId: string) =>
    apiJson<{ quote: QuoteDocument }>(
      `/api/quotes/${encodeURIComponent(id)}/move`,
      { method: 'PATCH', body: { targetFolderId } },
    ),
  listVersions: (quoteId: string) =>
    apiJson<{ versions: QuoteVersion[] }>(
      `/api/quotes/${encodeURIComponent(quoteId)}/versions`,
    ),
  createVersion: (
    quote: QuoteDocument,
    options: {
      label?: string
      note?: string
      source?: QuoteVersion['source']
      createdAt?: string
    },
  ) =>
    apiJson<{ version: QuoteVersion }>(
      `/api/quotes/${encodeURIComponent(quote.id)}/versions`,
      { method: 'POST', body: { quote, ...options } },
    ),
  restoreVersion: (
    versionId: string,
    options?: {
      label?: string
      note?: string
      createHistoryEntry?: boolean
    },
  ) =>
    apiJson<{ quote: QuoteDocument; version: QuoteVersion | null }>(
      `/api/versions/${encodeURIComponent(versionId)}/restore`,
      { method: 'POST', body: options ?? {} },
    ),
}
