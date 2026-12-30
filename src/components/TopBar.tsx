import {
  Clock3,
  Download,
  FileDown,
  FileJson,
  FilePlus2,
  Folder,
  FolderOpen,
  FolderPlus,
  History,
  Lock,
  LogOut,
  Redo2,
  Save,
  Shield,
  Undo2,
  Upload,
  UserCircle2,
} from 'lucide-react'
import type { RefObject } from 'react'
import type { AuthUser } from '../lib/cloudApi'
import { formatDateTime } from '../lib/format'
import {
  QUOTE_TEMPLATES,
  resolveBrandAssets,
} from '../templates/registry'
import { IconButton } from './controls'

export function TopBar({
  folderName,
  folderQuoteCount,
  quoteTitle,
  quoteNumber,
  templateId,
  saveState,
  lastSavedAt,
  canUndo,
  canRedo,
  importRef,
  onSelectTemplate,
  onUndo,
  onRedo,
  onNewIteration,
  onOpenProjects,
  onCreateProject,
  onOpenHistory,
  onSaveVersion,
  onImport,
  onExportJson,
  onExportCsv,
  onExportPdf,
  onLock,
  exportDisabled,
  user,
  onOpenAccount,
}: {
  folderName: string
  folderQuoteCount: number
  quoteTitle: string
  quoteNumber: string
  templateId: string
  saveState: 'idle' | 'saving' | 'saved' | 'error'
  lastSavedAt: string | null
  canUndo: boolean
  canRedo: boolean
  importRef: RefObject<HTMLInputElement | null>
  onSelectTemplate: (templateId: string) => void
  onUndo: () => void
  onRedo: () => void
  onNewIteration: () => void
  onOpenProjects: () => void
  onCreateProject: () => void
  onOpenHistory: () => void
  onSaveVersion: () => void
  onImport: (file: File) => void
  onExportJson: () => void
  onExportCsv: () => void
  onExportPdf: () => void
  onLock: () => void
  exportDisabled: boolean
  user?: AuthUser | null
  onOpenAccount?: () => void
}) {
  const assets = resolveBrandAssets(import.meta.env.BASE_URL)
  const showHowfrogBrand = !user || user.canUseHowfrogBrand
  const saveLabel =
    saveState === 'saving'
      ? user
        ? '同步云端中'
        : '正在保存'
      : saveState === 'saved' && lastSavedAt
        ? `${user ? '已同步' : '已保存'} ${formatDateTime(lastSavedAt)}`
        : saveState === 'error'
          ? '保存失败'
          : '尚未保存'

  return (
    <header className="top-bar">
      <div className="brand-lockup">
        {showHowfrogBrand ? (
          <div className="brand-logos">
            <img
              src={assets.markLime}
              alt="HOWFROG"
              className="brand-mark-img"
            />
            <img
              src={assets.wordmarkWhite}
              alt="HOWFROG"
              className="brand-wm-img"
            />
          </div>
        ) : (
          <div className="brand-neutral-badge" data-testid="neutral-topbar-brand">
            QUOTE STUDIO
          </div>
        )}
        <button
          type="button"
          className="brand-text brand-context-btn"
          title="点击切换项目文件夹或管理报价迭代"
          onClick={onOpenProjects}
        >
          <span className="brand-folder-line">
            <Folder size={11} />
            <strong>{folderName || '未分类项目'}</strong>
            <em className="brand-count-badge">{folderQuoteCount} 份</em>
          </span>
          <span className="brand-quote-line">
            {quoteTitle || '初版报价'} · {quoteNumber}
          </span>
        </button>
      </div>

      <div
        className="template-switcher"
        role="group"
        aria-label="视觉版式切换"
      >
        {QUOTE_TEMPLATES.map((tpl) => (
          <button
            key={tpl.id}
            type="button"
            className={`template-pill${tpl.id === templateId ? ' is-active' : ''}`}
            aria-pressed={tpl.id === templateId}
            onClick={() => onSelectTemplate(tpl.id)}
          >
            <span
              className="template-swatch"
              style={{ background: tpl.swatch }}
              aria-hidden="true"
            />
            {tpl.label}
          </button>
        ))}
      </div>

      <nav className="top-actions" aria-label="报价工具">
        <div className={`save-indicator state-${saveState}`}>
          <Clock3 size={12} />
          <span>{saveLabel}</span>
        </div>
        <div className="action-group">
          <IconButton label="撤销" disabled={!canUndo} onClick={onUndo}>
            <Undo2 size={15} />
          </IconButton>
          <IconButton label="重做" disabled={!canRedo} onClick={onRedo}>
            <Redo2 size={15} />
          </IconButton>
        </div>
        <div className="action-group">
          <IconButton
            label="项目文件夹（查看/切换项目与报价迭代）"
            active
            onClick={onOpenProjects}
          >
            <FolderOpen size={15} />
          </IconButton>
          <IconButton label="新建项目文件夹" onClick={onCreateProject}>
            <FolderPlus size={15} />
          </IconButton>
          <IconButton
            label="在当前项目迭代新报价"
            onClick={onNewIteration}
          >
            <FilePlus2 size={15} />
          </IconButton>
          <IconButton label="当前报价快照" onClick={onOpenHistory}>
            <History size={15} />
          </IconButton>
          <IconButton label="保存快照" onClick={onSaveVersion}>
            <Save size={15} />
          </IconButton>
        </div>
        <div className="action-group export-actions">
          <input
            ref={importRef}
            type="file"
            accept=".json,application/json"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0]
              if (file) onImport(file)
              event.currentTarget.value = ''
            }}
          />
          <IconButton
            label="导入 JSON"
            onClick={() => importRef.current?.click()}
          >
            <Upload size={15} />
          </IconButton>
          <IconButton label="导出 JSON" onClick={onExportJson}>
            <FileJson size={15} />
          </IconButton>
          <button
            type="button"
            className="button button-secondary button-sm"
            disabled={exportDisabled}
            onClick={onExportCsv}
          >
            <Download size={14} />
            CSV
          </button>
          <button
            type="button"
            className="button button-lime button-sm"
            disabled={exportDisabled}
            onClick={onExportPdf}
          >
            <FileDown size={14} />
            导出 PDF
          </button>
          {user && onOpenAccount && (
            <button
              type="button"
              className="button button-secondary button-sm account-pill-btn"
              data-testid="open-account-btn"
              title="账号设置、备份迁移与邀请码管理"
              onClick={onOpenAccount}
            >
              {user.role === 'owner' ? (
                <Shield size={13} />
              ) : (
                <UserCircle2 size={13} />
              )}
              <span>{user.role === 'owner' ? '后台 / 账号' : user.displayName}</span>
            </button>
          )}
          <IconButton
            label={user ? '退出登录' : '锁定系统（需重新输入密码）'}
            onClick={onLock}
          >
            {user ? <LogOut size={14} /> : <Lock size={14} />}
          </IconButton>
        </div>
      </nav>
    </header>
  )
}
