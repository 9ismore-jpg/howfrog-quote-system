import { ArrowDown, ArrowUp, Plus, Sparkles, Trash2 } from 'lucide-react'
import { useState } from 'react'
import type { LineItemsSummary, LineQuoteItem } from '../domain/types'
import { formatCents } from '../lib/format'
import { IconButton, MoneyInput } from './controls'

interface LineItemsEditorProps {
  items: LineQuoteItem[]
  summary: LineItemsSummary
  onAdd: () => void
  onUpdate: (itemId: string, patch: Partial<LineQuoteItem>) => void
  onRemove: (itemId: string) => void
  onMove: (itemId: string, direction: -1 | 1) => void
  onReverseSolve: (targetInclusiveCents: number) => void
}

export function LineItemsEditor({
  items,
  summary,
  onAdd,
  onUpdate,
  onRemove,
  onMove,
  onReverseSolve,
}: LineItemsEditorProps) {
  const [reverseTargetYuan, setReverseTargetYuan] = useState(
    String(Math.round(summary.inclusiveTotalCents / 100) || 40000),
  )

  const runReverse = () => {
    const parsed = Number.parseFloat(reverseTargetYuan.replaceAll(',', ''))
    if (!Number.isFinite(parsed) || parsed <= 0) return
    onReverseSolve(Math.round(parsed * 100))
  }

  return (
    <section className="panel-card">
      <header className="panel-card-head">
        <div>
          <h2>报价类目明细</h2>
          <span className="mono-sub">共 {items.length} 项</span>
        </div>
        <button
          type="button"
          className="button button-secondary button-sm"
          onClick={onAdd}
        >
          <Plus size={14} />
          新增类目
        </button>
      </header>

      <div className="reverse-solve-box">
        <label className="field">
          <span>按目标含税总价一键反算单价（精确闭合无尾差）</span>
          <input
            type="number"
            className="mono-input"
            min="1"
            step="100"
            value={reverseTargetYuan}
            onChange={(event) => setReverseTargetYuan(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') runReverse()
            }}
          />
        </label>
        <button
          type="button"
          className="button button-lime button-sm"
          onClick={runReverse}
        >
          <Sparkles size={13} />
          倒推单价
        </button>
      </div>

      <div className="line-items-list">
        {items.map((item, idx) => {
          const row = summary.rows[idx]
          const amountCents = row?.amountCents ?? 0
          return (
            <article className="line-item-card" key={item.id}>
              <div className="line-item-top">
                <span className="line-index">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <strong className="line-subtotal">
                  ¥{formatCents(amountCents)}
                </strong>
                <div className="row-actions">
                  <IconButton
                    label="上移类目"
                    disabled={idx === 0}
                    onClick={() => onMove(item.id, -1)}
                  >
                    <ArrowUp size={13} />
                  </IconButton>
                  <IconButton
                    label="下移类目"
                    disabled={idx === items.length - 1}
                    onClick={() => onMove(item.id, 1)}
                  >
                    <ArrowDown size={13} />
                  </IconButton>
                  <IconButton
                    label="删除类目"
                    danger
                    onClick={() => onRemove(item.id)}
                  >
                    <Trash2 size={13} />
                  </IconButton>
                </div>
              </div>

              <div className="form-grid">
                <label className="field field-wide">
                  <span>类目名称（中文）</span>
                  <input
                    value={item.titleZh}
                    placeholder="如：5 秒 Motion 动态影像"
                    onChange={(event) =>
                      onUpdate(item.id, { titleZh: event.target.value })
                    }
                  />
                </label>
                <label className="field field-wide">
                  <span>英文副标（选填）</span>
                  <input
                    className="mono-input"
                    value={item.titleEn}
                    placeholder="留空则不显示"
                    onChange={(event) =>
                      onUpdate(item.id, { titleEn: event.target.value })
                    }
                  />
                </label>
              </div>

              <div className="line-item-metrics">
                <label className="field">
                  <span>数量</span>
                  <input
                    type="number"
                    className="mono-input"
                    min="0"
                    step="1"
                    value={item.qty}
                    onChange={(event) =>
                      onUpdate(item.id, {
                        qty: Math.max(0, Number(event.target.value) || 0),
                      })
                    }
                  />
                </label>
                <label className="field">
                  <span>单位</span>
                  <input
                    value={item.unit}
                    onChange={(event) =>
                      onUpdate(item.id, { unit: event.target.value })
                    }
                  />
                </label>
                <div className="field">
                  <span>未税单价</span>
                  <MoneyInput
                    compact
                    cents={item.unitPriceCents}
                    ariaLabel={`${item.titleZh || '类目'} 未税单价`}
                    onCommit={(unitPriceCents) =>
                      onUpdate(item.id, { unitPriceCents })
                    }
                  />
                </div>
              </div>
            </article>
          )
        })}
      </div>
    </section>
  )
}
