import { CopyPlus, RotateCcw, Save, X } from 'lucide-react'
import { useState } from 'react'
import type { QuoteVersion } from '../domain/types'
import { formatCurrency, formatDateTime } from '../lib/format'
import { IconButton } from './controls'

export function HistoryPanel({
  open,
  folderName,
  quoteTitle,
  versions,
  onClose,
  onCreateVersion,
  onRestoreVersion,
  onPromoteToFolderQuote,
}: {
  open: boolean
  folderName?: string
  quoteTitle?: string
  versions: QuoteVersion[]
  onClose: () => void
  onCreateVersion: (label: string, note: string) => Promise<void>
  onRestoreVersion: (version: QuoteVersion) => Promise<void>
  onPromoteToFolderQuote?: (version: QuoteVersion) => Promise<void>
}) {
  const [label, setLabel] = useState('')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)

  const submit = async () => {
    setSaving(true)
    try {
      await onCreateVersion(label.trim() || `版本 ${versions.length + 1}`, note.trim())
      setLabel('')
      setNote('')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <button
        type="button"
        aria-label="关闭版本历史"
        className={`drawer-backdrop${open ? ' is-open' : ''}`}
        onClick={onClose}
      />
      <aside className={`side-drawer${open ? ' is-open' : ''}`} aria-hidden={!open}>
        <header>
          <div>
            <h2>当前报价快照</h2>
            <span>
              {folderName ? `${folderName} / ` : ''}
              {quoteTitle || '当前报价'} · {versions.length} 个快照
            </span>
          </div>
          <IconButton label="关闭" onClick={onClose}>
            <X size={18} />
          </IconButton>
        </header>

        <section className="version-form">
          <label className="field">
            <span>版本名称</span>
            <input
              value={label}
              placeholder={`版本 ${versions.length + 1}`}
              onChange={(event) => setLabel(event.target.value)}
            />
          </label>
          <label className="field">
            <span>修改说明</span>
            <textarea
              value={note}
              rows={3}
              placeholder="本次调整内容"
              onChange={(event) => setNote(event.target.value)}
            />
          </label>
          <button
            type="button"
            className="button button-primary button-wide"
            disabled={saving}
            onClick={submit}
          >
            <Save size={15} />
            {saving ? '保存中' : '保存当前版本'}
          </button>
        </section>

        <div className="version-list">
          {versions.map((version) => (
            <article className="version-entry" key={version.id}>
              <div className="version-number">V{version.versionNumber}</div>
              <div className="version-content">
                <div>
                  <strong>{version.label}</strong>
                  <span>{formatDateTime(version.createdAt)}</span>
                </div>
                <p>{version.note || '无修改说明'}</p>
                <footer>
                  <span>{formatCurrency(version.snapshot.totalCents)}</span>
                  <div className="row-actions">
                    {onPromoteToFolderQuote && (
                      <button
                        type="button"
                        onClick={() => void onPromoteToFolderQuote(version)}
                      >
                        <CopyPlus size={13} />
                        存为项目内报价
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void onRestoreVersion(version)}
                    >
                      <RotateCcw size={13} />
                      恢复为新版本
                    </button>
                  </div>
                </footer>
              </div>
            </article>
          ))}
          {versions.length === 0 && <div className="empty-state">暂无固定版本</div>}
        </div>
      </aside>
    </>
  )
}
