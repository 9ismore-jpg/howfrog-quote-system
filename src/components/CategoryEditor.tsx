import { useMemo, useState } from 'react'
import {
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Lock,
  Plus,
  Trash2,
  Unlock,
} from 'lucide-react'
import type {
  QuoteAllocation,
  QuoteCategory,
  QuoteDocument,
  QuoteItem,
  QuotePhase,
} from '../domain/types'
import { IconButton, MoneyInput, PercentInput } from './controls'

const phaseLabels: Record<QuotePhase, string> = {
  early: '前期',
  middle: '中期',
  late: '后期',
}

interface CategoryEditorProps {
  quote: QuoteDocument
  allocation: QuoteAllocation
  onAddCategory: () => void
  onUpdateCategory: (categoryId: string, patch: Partial<QuoteCategory>) => void
  onRemoveCategory: (categoryId: string) => void
  onMoveCategory: (categoryId: string, direction: -1 | 1) => void
  onAddItem: (categoryId: string) => void
  onUpdateItem: (
    categoryId: string,
    itemId: string,
    patch: Partial<QuoteItem>,
  ) => void
  onRemoveItem: (categoryId: string, itemId: string) => void
  onMoveItem: (categoryId: string, itemId: string, direction: -1 | 1) => void
}

export function CategoryEditor({
  quote,
  allocation,
  onAddCategory,
  onUpdateCategory,
  onRemoveCategory,
  onMoveCategory,
  onAddItem,
  onUpdateItem,
  onRemoveItem,
  onMoveItem,
}: CategoryEditorProps) {
  const [expanded, setExpanded] = useState<Set<string>>(
    () => new Set(quote.categories.slice(0, 2).map((category) => category.id)),
  )
  const allocationMap = useMemo(
    () => new Map(allocation.categories.map((category) => [category.categoryId, category])),
    [allocation.categories],
  )

  const toggleExpanded = (categoryId: string) => {
    setExpanded((current) => {
      const next = new Set(current)
      if (next.has(categoryId)) next.delete(categoryId)
      else next.add(categoryId)
      return next
    })
  }

  return (
    <section className="category-editor">
      <header className="workspace-section-header">
        <div>
          <h2>制作工序</h2>
          <span>{quote.categories.filter((category) => category.enabled).length} 项启用</span>
        </div>
        <button type="button" className="button button-secondary" onClick={onAddCategory}>
          <Plus size={15} />
          新增分类
        </button>
      </header>

      <div className="category-list">
        {quote.categories.map((category, categoryIndex) => {
          const categoryAllocation = allocationMap.get(category.id)
          const categoryBasisCents =
            quote.moneyBasis === 'tax-inclusive'
              ? categoryAllocation?.inclusiveCents
              : categoryAllocation?.preTaxCents
          const basisLabel =
            quote.moneyBasis === 'tax-inclusive' ? '含税金额' : '不含税金额'
          const isExpanded = expanded.has(category.id)
          const isLocked =
            quote.mode === 'quick'
              ? category.percentageLockBps !== null
              : category.amountLockCents !== null

          return (
            <article
              className={`category-block${category.enabled ? '' : ' is-disabled'}${isLocked ? ' is-locked' : ''}`}
              key={category.id}
            >
              <div className="category-main-row">
                <button
                  type="button"
                  className="disclosure"
                  aria-label={isExpanded ? '收起细项' : '展开细项'}
                  onClick={() => toggleExpanded(category.id)}
                >
                  {isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                </button>
                <input
                  type="checkbox"
                  checked={category.enabled}
                  aria-label={`启用 ${category.name}`}
                  onChange={(event) =>
                    onUpdateCategory(category.id, { enabled: event.target.checked })
                  }
                />
                <input
                  className="category-name"
                  value={category.name}
                  aria-label="分类名称"
                  onChange={(event) =>
                    onUpdateCategory(category.id, { name: event.target.value })
                  }
                />
                <select
                  className={`phase-select phase-${category.phase}`}
                  value={category.phase}
                  aria-label={`${category.name} 阶段`}
                  onChange={(event) =>
                    onUpdateCategory(category.id, {
                      phase: event.target.value as QuotePhase,
                    })
                  }
                >
                  {(Object.keys(phaseLabels) as QuotePhase[]).map((phase) => (
                    <option value={phase} key={phase}>
                      {phaseLabels[phase]}
                    </option>
                  ))}
                </select>

                {quote.mode === 'quick' ? (
                  <div className="category-value-editor">
                    <PercentInput
                      basisPoints={
                        category.percentageLockBps ??
                        categoryAllocation?.percentageBps ??
                        0
                      }
                      ariaLabel={`${category.name} 报价比例`}
                      disabled={!isLocked}
                      onCommit={(percentageLockBps) =>
                        onUpdateCategory(category.id, { percentageLockBps })
                      }
                    />
                    <IconButton
                      label={isLocked ? '解除比例锁定' : '锁定当前比例'}
                      active={isLocked}
                      onClick={() =>
                        onUpdateCategory(category.id, {
                          percentageLockBps: isLocked
                            ? null
                            : categoryAllocation?.percentageBps ?? 0,
                        })
                      }
                    >
                      {isLocked ? <Lock size={15} /> : <Unlock size={15} />}
                    </IconButton>
                  </div>
                ) : (
                  <div className="category-value-editor">
                    <MoneyInput
                      compact
                      cents={
                        category.amountLockCents ??
                        categoryBasisCents ??
                        0
                      }
                      ariaLabel={`${category.name} ${basisLabel}`}
                      disabled={!isLocked}
                      onCommit={(amountLockCents) =>
                        onUpdateCategory(category.id, { amountLockCents })
                      }
                    />
                    <IconButton
                      label={isLocked ? '解除金额锁定' : '锁定当前金额'}
                      active={isLocked}
                      onClick={() =>
                        onUpdateCategory(category.id, {
                          amountLockCents: isLocked
                            ? null
                            : categoryBasisCents ?? 0,
                        })
                      }
                    >
                      {isLocked ? <Lock size={15} /> : <Unlock size={15} />}
                    </IconButton>
                  </div>
                )}

                <div className="row-actions">
                  <IconButton
                    label="上移分类"
                    disabled={categoryIndex === 0}
                    onClick={() => onMoveCategory(category.id, -1)}
                  >
                    <ChevronUp size={15} />
                  </IconButton>
                  <IconButton
                    label="下移分类"
                    disabled={categoryIndex === quote.categories.length - 1}
                    onClick={() => onMoveCategory(category.id, 1)}
                  >
                    <ChevronDown size={15} />
                  </IconButton>
                  <IconButton
                    label="删除分类"
                    danger
                    onClick={() => {
                      if (window.confirm(`删除“${category.name}”及其全部细项？`)) {
                        onRemoveCategory(category.id)
                      }
                    }}
                  >
                    <Trash2 size={15} />
                  </IconButton>
                </div>
              </div>

              <div className="category-secondary-row">
                <label>
                  <span>分类权重</span>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={category.baseWeight}
                    onChange={(event) =>
                      onUpdateCategory(category.id, {
                        baseWeight: Math.max(1, Number(event.target.value) || 1),
                      })
                    }
                  />
                </label>
                <label>
                  <span>创意倾向</span>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={category.creativeScore}
                    onChange={(event) =>
                      onUpdateCategory(category.id, {
                        creativeScore: Number(event.target.value),
                      })
                    }
                  />
                </label>
                <span className="category-total">
                  {categoryAllocation
                    ? `¥${(categoryAllocation.inclusiveCents / 100).toLocaleString('zh-CN', { minimumFractionDigits: 2 })}`
                    : '未分配'}
                </span>
              </div>

              {isExpanded && (
                <div className="item-editor">
                  {category.items.map((item, itemIndex) => {
                    const itemAllocation = categoryAllocation?.items.find(
                      (entry) => entry.itemId === item.id,
                    )
                    const itemBasisCents =
                      quote.moneyBasis === 'tax-inclusive'
                        ? itemAllocation?.inclusiveCents
                        : itemAllocation?.preTaxCents
                    const itemLocked =
                      quote.mode === 'precise' && item.amountLockCents !== null
                    return (
                      <div className="item-row" key={item.id}>
                        <span className="item-index">
                          {String(itemIndex + 1).padStart(2, '0')}
                        </span>
                        <input
                          className="item-name"
                          value={item.name}
                          aria-label="细项名称"
                          onChange={(event) =>
                            onUpdateItem(category.id, item.id, {
                              name: event.target.value,
                            })
                          }
                        />
                        <label className="item-weight">
                          <span>权重</span>
                          <input
                            type="number"
                            min="1"
                            step="1"
                            value={item.weight}
                            onChange={(event) =>
                              onUpdateItem(category.id, item.id, {
                                weight: Math.max(1, Number(event.target.value) || 1),
                              })
                            }
                          />
                        </label>
                        <div className="item-amount">
                          {quote.mode === 'precise' ? (
                            <>
                              <MoneyInput
                                compact
                                cents={
                                  item.amountLockCents ??
                                  itemBasisCents ??
                                  0
                                }
                                ariaLabel={`${item.name} ${basisLabel}`}
                                disabled={!itemLocked}
                                onCommit={(amountLockCents) =>
                                  onUpdateItem(category.id, item.id, {
                                    amountLockCents,
                                  })
                                }
                              />
                              <IconButton
                                label={itemLocked ? '解除细项锁定' : '锁定细项金额'}
                                active={itemLocked}
                                onClick={() =>
                                  onUpdateItem(category.id, item.id, {
                                    amountLockCents: itemLocked
                                      ? null
                                      : itemBasisCents ?? 0,
                                  })
                                }
                              >
                                {itemLocked ? (
                                  <Lock size={14} />
                                ) : (
                                  <Unlock size={14} />
                                )}
                              </IconButton>
                            </>
                          ) : (
                            <strong>
                              ¥
                              {((itemAllocation?.inclusiveCents ?? 0) / 100).toLocaleString(
                                'zh-CN',
                                { minimumFractionDigits: 2 },
                              )}
                            </strong>
                          )}
                        </div>
                        <div className="row-actions">
                          <IconButton
                            label="上移细项"
                            disabled={itemIndex === 0}
                            onClick={() => onMoveItem(category.id, item.id, -1)}
                          >
                            <ChevronUp size={14} />
                          </IconButton>
                          <IconButton
                            label="下移细项"
                            disabled={itemIndex === category.items.length - 1}
                            onClick={() => onMoveItem(category.id, item.id, 1)}
                          >
                            <ChevronDown size={14} />
                          </IconButton>
                          <IconButton
                            label="删除细项"
                            danger
                            onClick={() => onRemoveItem(category.id, item.id)}
                          >
                            <Trash2 size={14} />
                          </IconButton>
                        </div>
                      </div>
                    )
                  })}
                  <button
                    type="button"
                    className="add-item-button"
                    onClick={() => onAddItem(category.id)}
                  >
                    <Plus size={14} />
                    新增细项
                  </button>
                </div>
              )}
            </article>
          )
        })}
      </div>
    </section>
  )
}
