import { Plus, RotateCcw, Trash2 } from 'lucide-react'
import type { QuoteTerm } from '../domain/types'
import { IconButton } from './controls'

interface TermsEditorProps {
  terms: QuoteTerm[]
  showClientSign: boolean
  onAddTerm: () => void
  onUpdateTerm: (termId: string, patch: Partial<QuoteTerm>) => void
  onRemoveTerm: (termId: string) => void
  onResetTerms: () => void
  onToggleClientSign: (show: boolean) => void
}

export function TermsEditor({
  terms,
  showClientSign,
  onAddTerm,
  onUpdateTerm,
  onRemoveTerm,
  onResetTerms,
  onToggleClientSign,
}: TermsEditorProps) {
  return (
    <section className="panel-card">
      <header className="panel-card-head">
        <div>
          <h2>报价声明与条款</h2>
          <span className="mono-sub">{terms.length} 条</span>
        </div>
        <div className="row-actions">
          <button
            type="button"
            className="button button-secondary button-sm"
            onClick={onResetTerms}
          >
            <RotateCcw size={12} />
            恢复默认
          </button>
          <button
            type="button"
            className="button button-secondary button-sm"
            onClick={onAddTerm}
          >
            <Plus size={13} />
            新增
          </button>
        </div>
      </header>

      <div className="terms-editor-list">
        {terms.map((term, idx) => (
          <div className="term-item-card" key={term.id}>
            <div className="term-item-top">
              <span className="line-index">
                {String(idx + 1).padStart(2, '0')}
              </span>
              <input
                className="term-title-input"
                value={term.title}
                placeholder="条款标题"
                aria-label={`条款 ${idx + 1} 标题`}
                onChange={(event) =>
                  onUpdateTerm(term.id, { title: event.target.value })
                }
              />
              <IconButton
                label="删除条款"
                danger
                onClick={() => onRemoveTerm(term.id)}
              >
                <Trash2 size={13} />
              </IconButton>
            </div>
            <textarea
              rows={2}
              className="term-body-input"
              value={term.body}
              placeholder="条款正文"
              aria-label={`条款 ${idx + 1} 内容`}
              onChange={(event) =>
                onUpdateTerm(term.id, { body: event.target.value })
              }
            />
          </div>
        ))}
      </div>

      <label className="sign-toggle-row">
        <input
          type="checkbox"
          checked={showClientSign}
          onChange={(event) => onToggleClientSign(event.target.checked)}
        />
        <span>显示底部「甲方确认签章」栏</span>
      </label>
    </section>
  )
}
