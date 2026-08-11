import { FolderOpen, Plus, Trash2, X } from 'lucide-react'
import type { QuoteListRecord } from '../domain/types'
import { formatCurrency, formatDateTime } from '../lib/format'
import { IconButton } from './controls'

const statusLabels: Record<QuoteListRecord['status'], string> = {
  draft: '草稿',
  sent: '已发送',
  confirmed: '已确认',
  void: '已作废',
}

export function ProjectPanel({
  open,
  currentQuoteId,
  records,
  onClose,
  onNew,
  onOpen,
  onDelete,
}: {
  open: boolean
  currentQuoteId: string
  records: QuoteListRecord[]
  onClose: () => void
  onNew: () => void
  onOpen: (quoteId: string) => void
  onDelete: (quoteId: string) => void
}) {
  return (
    <>
      <button
        type="button"
        aria-label="关闭项目库"
        className={`drawer-backdrop${open ? ' is-open' : ''}`}
        onClick={onClose}
      />
      <aside className={`side-drawer project-drawer${open ? ' is-open' : ''}`}>
        <header>
          <div>
            <h2>项目库</h2>
            <span>{records.length} 份本地报价</span>
          </div>
          <IconButton label="关闭" onClick={onClose}>
            <X size={18} />
          </IconButton>
        </header>
        <button type="button" className="button button-primary button-wide" onClick={onNew}>
          <Plus size={15} />
          新建报价
        </button>
        <div className="project-list">
          {records.map((record) => (
            <article
              className={`project-entry${record.id === currentQuoteId ? ' is-current' : ''}`}
              key={record.id}
            >
              <button type="button" className="project-open" onClick={() => onOpen(record.id)}>
                <FolderOpen size={17} />
                <div>
                  <strong>{record.projectName || '未命名项目'}</strong>
                  <span>
                    {record.customerName || '未填写客户'} · {record.quoteNumber}
                  </span>
                </div>
              </button>
              <div className="project-meta">
                <span className={`status status-${record.status}`}>
                  {statusLabels[record.status]}
                </span>
                <strong>{formatCurrency(record.totalCents)}</strong>
                <span>{formatDateTime(record.updatedAt)}</span>
                <IconButton
                  label="删除本地报价"
                  danger
                  onClick={() => {
                    if (window.confirm('删除这份本地报价及其全部历史版本？')) {
                      onDelete(record.id)
                    }
                  }}
                >
                  <Trash2 size={14} />
                </IconButton>
              </div>
            </article>
          ))}
          {records.length === 0 && <div className="empty-state">暂无本地报价</div>}
        </div>
      </aside>
    </>
  )
}
