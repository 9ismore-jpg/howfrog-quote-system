import { AlertTriangle, CheckCircle2 } from 'lucide-react'
import type { QuoteAllocation, QuoteDocument, QuotePhase } from '../domain/types'
import { formatCurrency } from '../lib/format'

const phaseLabels: Record<QuotePhase, string> = {
  early: '前期',
  middle: '中期',
  late: '后期',
}

export function QuoteTable({
  quote,
  allocation,
}: {
  quote: QuoteDocument
  allocation: QuoteAllocation
}) {
  const categoryMap = new Map(
    quote.categories.map((category) => [category.id, category]),
  )

  return (
    <section className="quote-detail">
      <header className="workspace-section-header">
        <div>
          <h2>报价明细</h2>
          <span>{quote.metadata.quoteNumber}</span>
        </div>
        <div
          className={`balance-state${allocation.issues.length ? ' has-error' : ''}`}
        >
          {allocation.issues.length ? (
            <AlertTriangle size={15} />
          ) : (
            <CheckCircle2 size={15} />
          )}
          {allocation.issues.length ? `${allocation.issues.length} 项待处理` : '金额已闭合'}
        </div>
      </header>

      {allocation.issues.length > 0 && (
        <div className="issue-list" role="alert">
          {allocation.issues.map((issue, index) => (
            <div key={`${issue.code}-${issue.categoryId ?? index}`}>
              <AlertTriangle size={14} />
              <span>{issue.message}</span>
            </div>
          ))}
        </div>
      )}

      <div className="quote-table-wrap">
        <table className="quote-table">
          <thead>
            <tr>
              <th>序号</th>
              <th>制作工序 / 服务内容</th>
              <th>阶段</th>
              <th>比例</th>
              <th>不含税</th>
              <th>含税金额</th>
            </tr>
          </thead>
          <tbody>
            {allocation.categories.map((allocatedCategory, categoryIndex) => {
              const category = categoryMap.get(allocatedCategory.categoryId)
              if (!category) return null
              return (
                <FragmentRows
                  key={category.id}
                  categoryIndex={categoryIndex}
                  category={category}
                  allocatedCategory={allocatedCategory}
                />
              )
            })}
          </tbody>
          <tfoot>
            <tr>
              <th colSpan={4}>不含税小计</th>
              <td>{formatCurrency(allocation.preTaxTotalCents)}</td>
              <td />
            </tr>
            <tr>
              <th colSpan={4}>税额（{(quote.taxRateBps / 100).toFixed(2)}%）</th>
              <td>{formatCurrency(allocation.taxTotalCents)}</td>
              <td />
            </tr>
            <tr className="grand-total-row">
              <th colSpan={5}>含税总价</th>
              <td>{formatCurrency(allocation.inclusiveTotalCents)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  )
}

function FragmentRows({
  categoryIndex,
  category,
  allocatedCategory,
}: {
  categoryIndex: number
  category: QuoteDocument['categories'][number]
  allocatedCategory: QuoteAllocation['categories'][number]
}) {
  return (
    <>
      <tr className="category-table-row">
        <td>{String(categoryIndex + 1).padStart(2, '0')}</td>
        <td>
          <strong>{category.name}</strong>
          {allocatedCategory.locked && <span className="lock-tag">已锁定</span>}
        </td>
        <td>
          <span className={`phase-tag phase-${category.phase}`}>
            {phaseLabels[category.phase]}
          </span>
        </td>
        <td>{(allocatedCategory.percentageBps / 100).toFixed(1)}%</td>
        <td>{formatCurrency(allocatedCategory.preTaxCents)}</td>
        <td>{formatCurrency(allocatedCategory.inclusiveCents)}</td>
      </tr>
      {allocatedCategory.items.map((allocatedItem, itemIndex) => {
        const item = category.items.find((entry) => entry.id === allocatedItem.itemId)
        if (!item) return null
        return (
          <tr className="item-table-row" key={allocatedItem.itemId}>
            <td />
            <td>
              <span>{String(itemIndex + 1).padStart(2, '0')}</span>
              {item.name}
              {allocatedItem.balancingRemainder && (
                <span className="remainder-tag">尾差</span>
              )}
            </td>
            <td />
            <td />
            <td>{formatCurrency(allocatedItem.preTaxCents)}</td>
            <td>{formatCurrency(allocatedItem.inclusiveCents)}</td>
          </tr>
        )
      })}
    </>
  )
}
