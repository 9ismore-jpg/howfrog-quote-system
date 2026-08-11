import {
  Clock3,
  Download,
  FileDown,
  FileJson,
  FolderOpen,
  History,
  Plus,
  Redo2,
  Save,
  Undo2,
  Upload,
} from 'lucide-react'
import type { RefObject } from 'react'
import { formatDateTime } from '../lib/format'
import { IconButton } from './controls'

export function TopBar({
  projectName,
  quoteNumber,
  saveState,
  lastSavedAt,
  canUndo,
  canRedo,
  importRef,
  onUndo,
  onRedo,
  onNew,
  onOpenProjects,
  onOpenHistory,
  onSaveVersion,
  onImport,
  onExportJson,
  onExportCsv,
  onExportPdf,
  exportDisabled,
}: {
  projectName: string
  quoteNumber: string
  saveState: 'idle' | 'saving' | 'saved' | 'error'
  lastSavedAt: string | null
  canUndo: boolean
  canRedo: boolean
  importRef: RefObject<HTMLInputElement | null>
  onUndo: () => void
  onRedo: () => void
  onNew: () => void
  onOpenProjects: () => void
  onOpenHistory: () => void
  onSaveVersion: () => void
  onImport: (file: File) => void
  onExportJson: () => void
  onExportCsv: () => void
  onExportPdf: () => void
  exportDisabled: boolean
}) {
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
        <div className="brand-mark" aria-hidden="true">
          HF
        </div>
        <div>
          <strong>好蛙报价</strong>
          <span>
            {projectName || '未命名项目'} · {quoteNumber}
          </span>
        </div>
      </div>

      <div className={`save-indicator state-${saveState}`}>
        <Clock3 size={13} />
        {saveLabel}
      </div>

      <nav className="top-actions" aria-label="报价工具">
        <div className="action-group">
          <IconButton label="撤销" disabled={!canUndo} onClick={onUndo}>
            <Undo2 size={17} />
          </IconButton>
          <IconButton label="重做" disabled={!canRedo} onClick={onRedo}>
            <Redo2 size={17} />
          </IconButton>
        </div>
        <div className="action-group">
          <IconButton label="新建报价" onClick={onNew}>
            <Plus size={17} />
          </IconButton>
          <IconButton label="项目库" onClick={onOpenProjects}>
            <FolderOpen size={17} />
          </IconButton>
          <IconButton label="版本历史" onClick={onOpenHistory}>
            <History size={17} />
          </IconButton>
          <button type="button" className="button button-primary" onClick={onSaveVersion}>
            <Save size={15} />
            保存版本
          </button>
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
            <Upload size={17} />
          </IconButton>
          <IconButton label="导出 JSON" onClick={onExportJson}>
            <FileJson size={17} />
          </IconButton>
          <button
            type="button"
            className="button button-secondary"
            disabled={exportDisabled}
            onClick={onExportCsv}
          >
            <Download size={15} />
            CSV
          </button>
          <button
            type="button"
            className="button button-secondary"
            disabled={exportDisabled}
            onClick={onExportPdf}
          >
            <FileDown size={15} />
            PDF
          </button>
        </div>
      </nav>
    </header>
  )
}
