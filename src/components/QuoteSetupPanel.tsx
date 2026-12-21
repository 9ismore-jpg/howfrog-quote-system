import { FolderOpen } from 'lucide-react'
import { addWorkdays } from '../domain/lineItems'
import type {
  MoneyBasis,
  QuoteDocument,
  QuoteMode,
  QuotePhase,
  QuoteStatus,
} from '../domain/types'
import { addDays } from '../lib/date'
import { MoneyInput, PercentInput, Segmented } from './controls'

const phaseLabels: Record<QuotePhase, string> = {
  early: '前期',
  middle: '中期',
  late: '后期',
}

const statusLabels: Record<QuoteStatus, string> = {
  draft: '草稿',
  sent: '已发送',
  confirmed: '已确认',
  void: '已作废',
}

export function QuoteSetupPanel({
  quote,
  folderName,
  folderQuoteCount,
  preTaxCents,
  taxCents,
  inclusiveCents,
  issueCount,
  onOpenProjects,
  onUpdate,
  onPhaseWeight,
}: {
  quote: QuoteDocument
  folderName?: string
  folderQuoteCount?: number
  preTaxCents: number
  taxCents: number
  inclusiveCents: number
  issueCount: number
  onOpenProjects?: () => void
  onUpdate: (updater: (quote: QuoteDocument) => QuoteDocument) => void
  onPhaseWeight: (phase: QuotePhase, basisPoints: number) => void
}) {
  const setMode = (mode: QuoteMode) =>
    onUpdate((current) => ({ ...current, mode }))
  const setBasis = (moneyBasis: MoneyBasis) =>
    onUpdate((current) => ({ ...current, moneyBasis }))

  const isItemsMode = quote.mode === 'items'

  const applyValidPreset = (days: number, workdays: boolean) => {
    const validUntil = workdays
      ? addWorkdays(quote.metadata.quoteDate, days)
      : addDays(quote.metadata.quoteDate, days)
    const validLabel = workdays
      ? `${days} 个工作日（至 ${validUntil}）`
      : `${days} 天（至 ${validUntil}）`
    onUpdate((current) => ({
      ...current,
      metadata: {
        ...current.metadata,
        validUntil,
        validLabel,
      },
    }))
  }

  return (
    <div className="setup-sections">
      <section className="panel-card">
        <div className="panel-card-head">
          <h2>报价模式</h2>
          <span className="mono-sub">
            {isItemsMode
              ? '数量 × 单价 · 支持倒推'
              : quote.mode === 'quick'
                ? '原站基础总价比例'
                : '原站精细锁价与取整'}
          </span>
        </div>
        <Segmented
          label="报价模式"
          value={quote.mode}
          options={[
            { value: 'items', label: '清单单价' },
            { value: 'quick', label: '基础模式' },
            { value: 'precise', label: '精细模式' },
          ]}
          onChange={setMode}
        />
      </section>

      <section className="panel-card">
        <div className="panel-card-head">
          <h2>项目</h2>
          <select
            className="status-select"
            aria-label="报价状态"
            value={quote.status}
            onChange={(event) =>
              onUpdate((current) => ({
                ...current,
                status: event.target.value as QuoteStatus,
              }))
            }
          >
            {(Object.keys(statusLabels) as QuoteStatus[]).map((status) => (
              <option value={status} key={status}>
                {statusLabels[status]}
              </option>
            ))}
          </select>
        </div>

        <div className="folder-context-strip">
          <div className="folder-context-info">
            <FolderOpen size={13} />
            <span>
              所属项目：<strong>{folderName || '默认项目'}</strong>
              {typeof folderQuoteCount === 'number' && (
                <em>（共 {folderQuoteCount} 份报价）</em>
              )}
            </span>
          </div>
          {onOpenProjects && (
            <button
              type="button"
              className="folder-switch-link"
              onClick={onOpenProjects}
            >
              切换 / 迭代
            </button>
          )}
        </div>

        <div className="form-grid">
          <label className="field field-wide">
            <span>报价单命名（项目内版本区分，不打印在正文中）</span>
            <input
              value={quote.quoteTitle ?? ''}
              placeholder="如：初版报价 / 二轮加项版 / 最终确认版"
              onChange={(event) =>
                onUpdate((current) => ({
                  ...current,
                  quoteTitle: event.target.value,
                }))
              }
            />
          </label>
          <label className="field field-wide">
            <span>项目名称</span>
            <input
              value={quote.metadata.projectName}
              placeholder="未命名项目"
              onChange={(event) =>
                onUpdate((current) => ({
                  ...current,
                  metadata: {
                    ...current.metadata,
                    projectName: event.target.value,
                  },
                }))
              }
            />
          </label>
          <label className="field field-wide">
            <span>客户</span>
            <input
              value={quote.metadata.customerName}
              placeholder="客户名称"
              onChange={(event) =>
                onUpdate((current) => ({
                  ...current,
                  metadata: {
                    ...current.metadata,
                    customerName: event.target.value,
                  },
                }))
              }
            />
          </label>
          <label className="field">
            <span>报价编号</span>
            <input
              className="mono-input"
              value={quote.metadata.quoteNumber}
              onChange={(event) =>
                onUpdate((current) => ({
                  ...current,
                  metadata: {
                    ...current.metadata,
                    quoteNumber: event.target.value,
                  },
                }))
              }
            />
          </label>
          <label className="field">
            <span>报价日期</span>
            <input
              type="date"
              className="mono-input"
              value={quote.metadata.quoteDate}
              onChange={(event) => {
                const nextDate = event.target.value
                const nextUntil = addWorkdays(nextDate, 3)
                onUpdate((current) => ({
                  ...current,
                  metadata: {
                    ...current.metadata,
                    quoteDate: nextDate,
                    validUntil: nextUntil,
                    validLabel: current.metadata.validLabel?.includes(
                      '3 个工作日',
                    )
                      ? `3 个工作日（至 ${nextUntil}）`
                      : current.metadata.validLabel,
                  },
                }))
              }}
            />
          </label>
          <label className="field field-wide">
            <span>报价有效期说明</span>
            <input
              value={
                quote.metadata.validLabel ??
                (quote.metadata.validUntil
                  ? `至 ${quote.metadata.validUntil}`
                  : '')
              }
              placeholder="如：3 个工作日（至 2026-12-24）"
              onChange={(event) =>
                onUpdate((current) => ({
                  ...current,
                  metadata: {
                    ...current.metadata,
                    validLabel: event.target.value,
                  },
                }))
              }
            />
          </label>
        </div>
        <div className="tax-presets">
          <button type="button" onClick={() => applyValidPreset(3, true)}>
            3 个工作日
          </button>
          <button type="button" onClick={() => applyValidPreset(7, false)}>
            7 天
          </button>
          <button type="button" onClick={() => applyValidPreset(15, false)}>
            15 天
          </button>
          <button type="button" onClick={() => applyValidPreset(30, false)}>
            30 天
          </button>
        </div>
      </section>

      <section className="panel-card">
        <div className="panel-card-head">
          <h2>金额与税率</h2>
          <span
            className={`closure-pill${issueCount > 0 ? ' has-error' : ''}`}
          >
            {issueCount > 0 ? `${issueCount} 项待处理` : '● 金额已闭合'}
          </span>
        </div>

        {!isItemsMode && (
          <>
            <Segmented
              label="金额基准"
              value={quote.moneyBasis}
              options={[
                { value: 'tax-inclusive', label: '含税总价' },
                { value: 'pre-tax', label: '不含税总价' },
              ]}
              onChange={setBasis}
            />
            <div className="total-editor">
              <MoneyInput
                cents={quote.totalCents}
                ariaLabel={
                  quote.moneyBasis === 'tax-inclusive'
                    ? '含税总价'
                    : '不含税总价'
                }
                onCommit={(totalCents) =>
                  onUpdate((current) => ({ ...current, totalCents }))
                }
              />
            </div>
          </>
        )}

        <div className="tax-line">
          <span>专票税率</span>
          <PercentInput
            basisPoints={quote.taxRateBps}
            ariaLabel="税率"
            onCommit={(taxRateBps) =>
              onUpdate((current) => ({ ...current, taxRateBps }))
            }
          />
        </div>
        <div className="tax-presets">
          {[0, 100, 300, 600, 900, 1300].map((basisPoints) => (
            <button
              type="button"
              key={basisPoints}
              className={basisPoints === quote.taxRateBps ? 'is-active' : ''}
              onClick={() =>
                onUpdate((current) => ({ ...current, taxRateBps: basisPoints }))
              }
            >
              {basisPoints / 100}%
            </button>
          ))}
        </div>

        <dl className="amount-summary-grid">
          <div>
            <dt>未税小计</dt>
            <dd>
              ¥
              {(preTaxCents / 100).toLocaleString('en-US', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </dd>
          </div>
          <div>
            <dt>专票税费 ({quote.taxRateBps / 100}%)</dt>
            <dd>
              ¥
              {(taxCents / 100).toLocaleString('en-US', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </dd>
          </div>
          <div className="is-total">
            <dt>含税总价</dt>
            <dd>
              ¥
              {(inclusiveCents / 100).toLocaleString('en-US', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </dd>
          </div>
        </dl>
      </section>

      {!isItemsMode && (
        <section className="panel-card">
          <div className="panel-card-head">
            <h2>阶段比例</h2>
            <span className="mono-sub">
              {Object.values(quote.phaseWeights).reduce(
                (sum, value) => sum + value,
                0,
              ) / 100}
              %
            </span>
          </div>
          <div className="phase-controls">
            {(Object.keys(phaseLabels) as QuotePhase[]).map((phase) => (
              <div className="phase-control" key={phase}>
                <div>
                  <span className={`phase-dot phase-${phase}`} />
                  <label htmlFor={`phase-${phase}`}>{phaseLabels[phase]}</label>
                  <strong>{(quote.phaseWeights[phase] / 100).toFixed(0)}%</strong>
                </div>
                <input
                  id={`phase-${phase}`}
                  type="range"
                  min="0"
                  max="10000"
                  step="100"
                  value={quote.phaseWeights[phase]}
                  onChange={(event) =>
                    onPhaseWeight(phase, Number(event.target.value))
                  }
                />
              </div>
            ))}
          </div>
          <div className="bias-control">
            <div>
              <label htmlFor="creative-bias">执行倾向</label>
              <strong>
                {quote.creativeBias === 0
                  ? '均衡'
                  : quote.creativeBias > 0
                    ? `创意 +${Math.round(quote.creativeBias * 100)}`
                    : `执行 +${Math.round(Math.abs(quote.creativeBias) * 100)}`}
              </strong>
            </div>
            <input
              id="creative-bias"
              type="range"
              min="-1"
              max="1"
              step="0.05"
              value={quote.creativeBias}
              onChange={(event) =>
                onUpdate((current) => ({
                  ...current,
                  creativeBias: Number(event.target.value),
                }))
              }
            />
          </div>
        </section>
      )}

      {quote.mode === 'precise' && (
        <section className="panel-card">
          <div className="panel-card-head">
            <h2>精细设置</h2>
          </div>
          <div className="form-grid">
            <label className="field">
              <span>取整单位</span>
              <select
                value={quote.roundingUnitYuan}
                onChange={(event) =>
                  onUpdate((current) => ({
                    ...current,
                    roundingUnitYuan: Number(
                      event.target.value,
                    ) as QuoteDocument['roundingUnitYuan'],
                  }))
                }
              >
                <option value="0.01">分</option>
                <option value="1">元</option>
                <option value="10">十元</option>
                <option value="100">百元</option>
                <option value="1000">千元</option>
              </select>
            </label>
            <label className="field">
              <span>自动补齐范围</span>
              <select
                value={quote.compensationScope}
                onChange={(event) =>
                  onUpdate((current) => ({
                    ...current,
                    compensationScope: event.target
                      .value as QuoteDocument['compensationScope'],
                  }))
                }
              >
                <option value="category">仅本分类细项</option>
                <option value="phase">同阶段分类</option>
                <option value="all">全部未锁定项</option>
              </select>
            </label>
          </div>
        </section>
      )}
    </div>
  )
}
