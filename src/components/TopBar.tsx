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
  Redo2,
  Save,
  Undo2,
  Upload,
} from 'lucide-react'
import type { RefObject } from 'react'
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
}) {
  const assets = resolveBrandAssets(import.meta.env.BASE_URL)
  const saveLabel =
    saveState === 'saving'
      ? '正在保存'
      : saveState === 'saved' && lastSavedAt
        ? `已保存 ${formatDateTime(lastSavedAt)}`
        : saveState === 'error'
          ? '保存失败'
          : '尚未保存'

  return (
    <header className="top-bar">
      <div className="brand-lockup">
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
          <IconButton
            label="锁定系统（需重新输入密码）"
            onClick={onLock}
          >
            <Lock size={14} />
          </IconButton>
        </div>
      </nav>
    </header>
  )
}
