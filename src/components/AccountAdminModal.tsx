import {
  Check,
  CloudDownload,
  CloudUpload,
  Copy,
  Database,
  KeyRound,
  LogOut,
  Plus,
  RefreshCw,
  Shield,
  Ticket,
  UserCheck,
  UserX,
  Users,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import {
  exportDatabaseBackup,
  serializeBackup,
  type QuoteBackupV1,
} from '../infrastructure/backup'
import {
  createInviteCode,
  exportCloudBackup,
  fetchAdminOverview,
  importCloudBackup,
  redeemInviteCode,
  resetAdminUserPassword,
  updateAccountProfile,
  updateAdminUser,
  updateInviteCode,
  type AdminUserSummary,
  type AuthUser,
  type InviteCodeRecord,
} from '../lib/cloudApi'
import { localDateString } from '../lib/date'
import { formatDateTime } from '../lib/format'

type ModalTab = 'account' | 'admin'

function roleLabel(role: AuthUser['role']): string {
  switch (role) {
    case 'owner':
      return '站长 · HOWFROG'
    case 'studio_member':
      return '好蛙成员 · 含好蛙 Logo'
    case 'external':
      return '外部用户 · 纯文字版式'
  }
}

function downloadJsonFile(filename: string, data: QuoteBackupV1) {
  const blob = new Blob([serializeBackup(data)], {
    type: 'application/json;charset=utf-8',
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

export function AccountAdminModal({
  open,
  user,
  onClose,
  onUserUpdated,
  onDataImported,
  onLogout,
  onNotify,
}: {
  open: boolean
  user: AuthUser
  onClose: () => void
  onUserUpdated: (next: AuthUser) => void
  onDataImported: () => Promise<void>
  onLogout: () => void
  onNotify: (message: string, error?: boolean) => void
}) {
  const isOwner = user.role === 'owner'
  const [tab, setTab] = useState<ModalTab>('account')

  // Profile state
  const [displayName, setDisplayName] = useState(user.displayName)
  const [defaultIssuerName, setDefaultIssuerName] = useState(
    user.defaultIssuerName,
  )
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [redeemCode, setRedeemCode] = useState('')
  const [savingProfile, setSavingProfile] = useState(false)

  // Local 3001 IndexedDB migration state
  const [localStats, setLocalStats] = useState<{
    projects: number
    quotes: number
    versions: number
  } | null>(null)
  const [migrating, setMigrating] = useState(false)
  const [exportingCloud, setExportingCloud] = useState(false)

  // Owner Admin state
  const [invites, setInvites] = useState<InviteCodeRecord[]>([])
  const [users, setUsers] = useState<AdminUserSummary[]>([])
  const [loadingAdmin, setLoadingAdmin] = useState(false)
  const [newInviteLabel, setNewInviteLabel] = useState('')
  const [newInviteMaxUses, setNewInviteMaxUses] = useState('1')
  const [copiedCode, setCopiedCode] = useState<string | null>(null)
  const [resettingUserId, setResettingUserId] = useState<string | null>(null)
  const [resetPwdValue, setResetPwdValue] = useState('')

  useEffect(() => {
    setDisplayName(user.displayName)
    setDefaultIssuerName(user.defaultIssuerName)
  }, [user.displayName, user.defaultIssuerName])

  const loadLocalLegacyStats = useCallback(async () => {
    try {
      const backup = await exportDatabaseBackup()
      if (backup.quotes.length > 0 || (backup.projects?.length ?? 0) > 0) {
        setLocalStats({
          projects: backup.projects?.length ?? 0,
          quotes: backup.quotes.length,
          versions: backup.versions.length,
        })
      } else {
        setLocalStats(null)
      }
    } catch {
      setLocalStats(null)
    }
  }, [])

  const loadAdminData = useCallback(async () => {
    if (!isOwner) return
    setLoadingAdmin(true)
    try {
      const data = await fetchAdminOverview()
      setInvites(data.invites)
      setUsers(data.users)
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : '读取管理后台数据失败。',
        true,
      )
    } finally {
      setLoadingAdmin(false)
    }
  }, [isOwner, onNotify])

  useEffect(() => {
    if (!open) return
    void loadLocalLegacyStats()
    if (isOwner && tab === 'admin') {
      void loadAdminData()
    }
  }, [open, isOwner, tab, loadLocalLegacyStats, loadAdminData])

  if (!open) return null

  const handleSaveProfile = async (event: React.FormEvent) => {
    event.preventDefault()
    setSavingProfile(true)
    try {
      const res = await updateAccountProfile({
        displayName: displayName.trim() || user.username,
        defaultIssuerName: defaultIssuerName.trim(),
        ...(newPassword
          ? { currentPassword, newPassword }
          : {}),
      })
      onUserUpdated(res.user)
      setCurrentPassword('')
      setNewPassword('')
      onNotify(newPassword ? '账号资料与密码已更新。' : '账号资料已保存。')
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '更新资料失败。', true)
    } finally {
      setSavingProfile(false)
    }
  }

  const handleRedeemInvite = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!redeemCode.trim()) return
    try {
      const res = await redeemInviteCode(redeemCode.trim())
      onUserUpdated(res.user)
      setRedeemCode('')
      onNotify('邀请码验证成功，已解锁 HOWFROG 品牌 Logo 权限！')
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '邀请码验证失败。', true)
    }
  }

  const handleDownloadLocalBackup = async () => {
    try {
      const backup = await exportDatabaseBackup()
      downloadJsonFile(
        `HOWFROG_local_3001_backup_${localDateString(new Date())}.json`,
        backup,
      )
      onNotify(`已下载本机离线库全量备份（${backup.quotes.length} 份报价）。`)
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '导出本地备份失败。', true)
    }
  }

  const handleMigrateLocalToCloud = async () => {
    setMigrating(true)
    try {
      const backup = await exportDatabaseBackup()
      if (backup.quotes.length === 0) {
        onNotify('未在本机检测到旧版离线报价数据。', true)
        return
      }
      // Always download a safety JSON backup first before cloud import
      downloadJsonFile(
        `HOWFROG_local_3001_backup_${localDateString(new Date())}.json`,
        backup,
      )
      const result = await importCloudBackup(backup, 'merge')
      await onDataImported()
      onNotify(
        `已自动下载本地备份并导入云端：${result.projectCount} 个项目、${result.quoteCount} 份报价、${result.versionCount} 条快照。`,
      )
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '一键上云迁移失败。', true)
    } finally {
      setMigrating(false)
    }
  }

  const handleDownloadCloudBackup = async () => {
    setExportingCloud(true)
    try {
      const backup = await exportCloudBackup()
      downloadJsonFile(
        `QUOTE_CLOUD_${user.username}_${localDateString(new Date())}.json`,
        backup,
      )
      onNotify(`已导出云端全量备份（${backup.quotes.length} 份报价）。`)
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '导出云端备份失败。', true)
    } finally {
      setExportingCloud(false)
    }
  }

  const handleCreateInvite = async (event: React.FormEvent) => {
    event.preventDefault()
    try {
      const maxUses = Math.max(0, Number.parseInt(newInviteMaxUses, 10) || 0)
      const res = await createInviteCode({
        label: newInviteLabel.trim(),
        maxUses,
      })
      setInvites((prev) => [res.invite, ...prev])
      setNewInviteLabel('')
      onNotify(`已生成新邀请码：${res.invite.code}`)
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '生成邀请码失败。', true)
    }
  }

  const handleToggleInvite = async (invite: InviteCodeRecord) => {
    try {
      const res = await updateInviteCode(invite.code, {
        active: !invite.active,
      })
      setInvites((prev) =>
        prev.map((item) => (item.code === invite.code ? res.invite : item)),
      )
      onNotify(
        res.invite.active
          ? `邀请码 ${invite.code} 已启用。`
          : `邀请码 ${invite.code} 已停用。`,
      )
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '更新邀请码失败。', true)
    }
  }

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code)
      setCopiedCode(code)
      window.setTimeout(() => setCopiedCode(null), 1600)
    } catch {
      onNotify(`邀请码：${code}`)
    }
  }

  const handleSwitchUserRole = async (target: AdminUserSummary) => {
    const nextRole =
      target.role === 'studio_member' ? 'external' : 'studio_member'
    try {
      await updateAdminUser(target.id, { role: nextRole })
      await loadAdminData()
      onNotify(
        `已将「${target.username}」切换为${nextRole === 'studio_member' ? '好蛙成员（含好蛙 Logo）' : '外部用户（无 Logo）'}。`,
      )
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '切换角色失败。', true)
    }
  }

  const handleToggleUserDisabled = async (target: AdminUserSummary) => {
    try {
      await updateAdminUser(target.id, { disabled: !target.disabled })
      await loadAdminData()
      onNotify(
        target.disabled
          ? `已恢复账号「${target.username}」。`
          : `已停用账号「${target.username}」。`,
      )
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '更新账号状态失败。', true)
    }
  }

  const handleResetUserPassword = async (target: AdminUserSummary) => {
    if (resetPwdValue.length < 6) {
      onNotify('新密码至少需要 6 位字符。', true)
      return
    }
    try {
      await resetAdminUserPassword(target.id, resetPwdValue)
      setResettingUserId(null)
      setResetPwdValue('')
      onNotify(`已重置「${target.username}」的登录密码。`)
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '重置密码失败。', true)
    }
  }

  return (
    <>
      <button
        type="button"
        className="drawer-backdrop is-open"
        aria-label="关闭账号与后台面板"
        onClick={onClose}
      />
      <aside
        className="side-drawer account-drawer is-open"
        aria-label="账号与云端管理"
      >
        <div className="drawer-head">
          <div>
            <h2>{isOwner ? '站长账号与邀请码后台' : '我的云端账号'}</h2>
            <p className="drawer-sub">
              @{user.username} · {roleLabel(user.role)}
            </p>
          </div>
          <button
            type="button"
            className="icon-btn"
            aria-label="关闭面板"
            onClick={onClose}
          >
            <X size={16} />
          </button>
        </div>

        {isOwner && (
          <div className="account-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'account'}
              className={`account-tab${tab === 'account' ? ' is-active' : ''}`}
              onClick={() => setTab('account')}
            >
              <Database size={13} />
              我的账号与迁移
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'admin'}
              className={`account-tab${tab === 'admin' ? ' is-active' : ''}`}
              onClick={() => setTab('admin')}
            >
              <Shield size={13} />
              邀请码与用户管理
            </button>
          </div>
        )}

        <div className="drawer-body account-drawer-body">
          {tab === 'account' ? (
            <>
              {/* Legacy 3001 IndexedDB Migration Card (shown when browser holds local quotes) */}
              {localStats && (
                <section
                  className="migration-card"
                  data-testid="legacy-migration-card"
                >
                  <div className="migration-card-head">
                    <Database size={15} />
                    <strong>检测到本机旧版（3001）离线报价库</strong>
                  </div>
                  <p>
                    当前浏览器内保存有{' '}
                    <strong>{localStats.projects}</strong> 个项目文件夹、
                    <strong>{localStats.quotes}</strong> 份报价单、
                    <strong>{localStats.versions}</strong> 条历史快照。
                    建议先备份并一键导入到当前云端账号，实现跨设备同步。
                  </p>
                  <div className="migration-actions">
                    <button
                      type="button"
                      className="button button-secondary button-sm"
                      onClick={() => void handleDownloadLocalBackup()}
                    >
                      <CloudDownload size={13} />
                      下载本机旧库备份
                    </button>
                    <button
                      type="button"
                      className="button button-lime button-sm"
                      disabled={migrating}
                      onClick={() => void handleMigrateLocalToCloud()}
                    >
                      <CloudUpload size={13} />
                      {migrating ? '正在导入…' : '备份并一键导入云端'}
                    </button>
                  </div>
                </section>
              )}

              {/* Upgrade external -> studio_member via invite code */}
              {user.role === 'external' && (
                <form
                  className="account-section"
                  onSubmit={handleRedeemInvite}
                >
                  <h3>
                    <Ticket size={14} />
                    输入好蛙邀请码解锁品牌 Logo
                  </h3>
                  <p className="account-hint">
                    如果你拿到了好蛙发放的邀请码，可在此升级为好蛙成员以使用 HOWFROG Logo（你现有的报价数据会完整保留）。
                  </p>
                  <div className="inline-action-row">
                    <input
                      value={redeemCode}
                      placeholder="例如：HF-XXXX-XXXX"
                      aria-label="升级邀请码"
                      onChange={(event) => setRedeemCode(event.target.value)}
                    />
                    <button
                      type="submit"
                      className="button button-lime button-sm"
                    >
                      验证升级
                    </button>
                  </div>
                </form>
              )}

              {/* Profile & Password */}
              <form className="account-section" onSubmit={handleSaveProfile}>
                <h3>
                  <KeyRound size={14} />
                  个人资料与密码
                </h3>
                <label className="field">
                  <span>显示昵称</span>
                  <input
                    value={displayName}
                    onChange={(event) => setDisplayName(event.target.value)}
                  />
                </label>
                <label className="field">
                  <span>新建报价单时的默认公司抬头</span>
                  <input
                    value={defaultIssuerName}
                    placeholder={
                      user.canUseHowfrogBrand
                        ? '上海万得好蛙信息技术发展有限公司'
                        : '留空或填写您的公司全称'
                    }
                    onChange={(event) =>
                      setDefaultIssuerName(event.target.value)
                    }
                  />
                </label>
                <div className="form-grid">
                  <label className="field">
                    <span>当前密码（改密时填写）</span>
                    <input
                      type="password"
                      value={currentPassword}
                      placeholder="不改密码请留空"
                      onChange={(event) =>
                        setCurrentPassword(event.target.value)
                      }
                    />
                  </label>
                  <label className="field">
                    <span>新密码（至少 6 位）</span>
                    <input
                      type="password"
                      value={newPassword}
                      placeholder="不改密码请留空"
                      onChange={(event) => setNewPassword(event.target.value)}
                    />
                  </label>
                </div>
                <button
                  type="submit"
                  className="button button-secondary button-sm"
                  disabled={savingProfile}
                >
                  {savingProfile ? '保存中…' : '保存账号设置'}
                </button>
              </form>

              {/* Full Cloud Backup */}
              <section className="account-section">
                <h3>
                  <CloudDownload size={14} />
                  云端数据全量备份
                </h3>
                <p className="account-hint">
                  随时将你在云端的全部项目文件夹、报价单与历史快照打包下载为 JSON 备份文件。
                </p>
                <div className="account-footer-actions">
                  <button
                    type="button"
                    className="button button-secondary button-sm"
                    disabled={exportingCloud}
                    onClick={() => void handleDownloadCloudBackup()}
                  >
                    <CloudDownload size={13} />
                    {exportingCloud ? '打包中…' : '导出我的云端全量 JSON'}
                  </button>
                  <button
                    type="button"
                    className="button button-danger button-sm"
                    onClick={onLogout}
                  >
                    <LogOut size={13} />
                    退出登录
                  </button>
                </div>
              </section>
            </>
          ) : (
            <>
              {/* Admin: Create Invite Code */}
              <form className="account-section" onSubmit={handleCreateInvite}>
                <div className="admin-sec-head">
                  <h3>
                    <Ticket size={14} />
                    发放好蛙邀请码（可用 HOWFROG Logo）
                  </h3>
                  <button
                    type="button"
                    className="icon-btn"
                    title="刷新后台列表"
                    onClick={() => void loadAdminData()}
                  >
                    <RefreshCw size={13} />
                  </button>
                </div>
                <p className="account-hint">
                  使用邀请码注册的成员可使用 HOWFROG 品牌 Logo，且拥有完全独立干净的云端报价库（看不到你的报价）。无邀请码自主注册者为外部纯文字账号。
                </p>
                <div className="invite-create-row">
                  <input
                    value={newInviteLabel}
                    placeholder="备注，如：合作制片小王"
                    aria-label="邀请码备注"
                    onChange={(event) => setNewInviteLabel(event.target.value)}
                  />
                  <select
                    aria-label="邀请码可用次数"
                    value={newInviteMaxUses}
                    onChange={(event) =>
                      setNewInviteMaxUses(event.target.value)
                    }
                  >
                    <option value="1">可用 1 次</option>
                    <option value="3">可用 3 次</option>
                    <option value="10">可用 10 次</option>
                    <option value="0">不限次数</option>
                  </select>
                  <button
                    type="submit"
                    className="button button-lime button-sm"
                  >
                    <Plus size={13} />
                    生成
                  </button>
                </div>

                <div className="admin-list">
                  {invites.length === 0 ? (
                    <div className="admin-empty">
                      {loadingAdmin ? '读取中…' : '暂无邀请码，点击上方「生成」创建。'}
                    </div>
                  ) : (
                    invites.map((inv) => (
                      <div
                        key={inv.code}
                        className={`invite-row${!inv.active ? ' is-inactive' : ''}`}
                      >
                        <div className="invite-main">
                          <code className="invite-code">{inv.code}</code>
                          <span className="invite-meta">
                            {inv.label || '未备注'} · 已用 {inv.usedCount}/
                            {inv.maxUses === 0 ? '∞' : inv.maxUses}
                          </span>
                        </div>
                        <div className="invite-ops">
                          <button
                            type="button"
                            className="mini-pill-btn"
                            onClick={() => void handleCopyCode(inv.code)}
                          >
                            {copiedCode === inv.code ? (
                              <>
                                <Check size={11} /> 已复制
                              </>
                            ) : (
                              <>
                                <Copy size={11} /> 复制
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            className="mini-pill-btn"
                            onClick={() => void handleToggleInvite(inv)}
                          >
                            {inv.active ? '停用' : '启用'}
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </form>

              {/* Admin: Registered Users */}
              <section className="account-section">
                <h3>
                  <Users size={14} />
                  已注册用户（{users.length}）
                </h3>
                <p className="account-hint">
                  仅展示账号元数据与报价计数，保护各用户的私密报价内容。
                </p>
                <div className="admin-list">
                  {users.map((u) => (
                    <div
                      key={u.id}
                      className={`admin-user-row${u.disabled ? ' is-inactive' : ''}`}
                    >
                      <div className="admin-user-head">
                        <div>
                          <strong>@{u.username}</strong>
                          <span className={`role-chip role-${u.role}`}>
                            {u.role === 'owner'
                              ? '站长'
                              : u.role === 'studio_member'
                                ? '好蛙成员'
                                : '外部用户'}
                          </span>
                          {u.disabled && (
                            <span className="role-chip role-disabled">
                              已停用
                            </span>
                          )}
                        </div>
                        <span className="admin-user-stats">
                          {u.projectCount} 项目 · {u.quoteCount} 报价
                        </span>
                      </div>
                      <div className="admin-user-sub">
                        注册于 {formatDateTime(u.createdAt)}
                        {u.invitedByCode ? ` · 邀请码 ${u.invitedByCode}` : ''}
                      </div>

                      {u.role !== 'owner' && (
                        <div className="admin-user-ops">
                          <button
                            type="button"
                            className="mini-pill-btn"
                            onClick={() => void handleSwitchUserRole(u)}
                          >
                            {u.role === 'studio_member'
                              ? '改为外部无Logo'
                              : '授好蛙Logo权'}
                          </button>
                          <button
                            type="button"
                            className="mini-pill-btn"
                            onClick={() => {
                              setResettingUserId(
                                resettingUserId === u.id ? null : u.id,
                              )
                              setResetPwdValue('')
                            }}
                          >
                            重置密码
                          </button>
                          <button
                            type="button"
                            className="mini-pill-btn"
                            onClick={() => void handleToggleUserDisabled(u)}
                          >
                            {u.disabled ? (
                              <>
                                <UserCheck size={11} /> 恢复
                              </>
                            ) : (
                              <>
                                <UserX size={11} /> 停用
                              </>
                            )}
                          </button>
                        </div>
                      )}

                      {resettingUserId === u.id && (
                        <div className="inline-action-row" style={{ marginTop: 8 }}>
                          <input
                            type="password"
                            placeholder="输入新密码（至少6位）"
                            value={resetPwdValue}
                            onChange={(event) =>
                              setResetPwdValue(event.target.value)
                            }
                          />
                          <button
                            type="button"
                            className="button button-lime button-sm"
                            onClick={() => void handleResetUserPassword(u)}
                          >
                            确认重置
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            </>
          )}
        </div>
      </aside>
    </>
  )
}
