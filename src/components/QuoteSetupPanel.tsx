import type { MoneyBasis, QuoteDocument, QuoteMode, QuotePhase } from '../domain/types'
import { MoneyInput, PercentInput, Segmented } from './controls'

const phaseLabels: Record<QuotePhase, string> = {
  early: '前期',
  middle: '中期',
  late: '后期',
}

export function QuoteSetupPanel({
  quote,
  preTaxCents,
  taxCents,
  onUpdate,
  onPhaseWeight,
}: {
  quote: QuoteDocument
  preTaxCents: number
  taxCents: number
  onUpdate: (updater: (quote: QuoteDocument) => QuoteDocument) => void
  onPhaseWeight: (phase: QuotePhase, basisPoints: number) => void
}) {
  const setMode = (mode: QuoteMode) =>
    onUpdate((current) => ({ ...current, mode }))
  const setBasis = (moneyBasis: MoneyBasis) =>
    onUpdate((current) => ({ ...current, moneyBasis }))

  return (
    <aside className="setup-panel">
      <section className="panel-section mode-section">
        <div className="section-heading">
          <h2>报价模式</h2>
        </div>
        <Segmented
          label="报价模式"
          value={quote.mode}
          options={[
            { value: 'quick', label: '基础模式' },
            { value: 'precise', label: '精细模式' },
          ]}
          onChange={setMode}
        />
      </section>

      <section className="panel-section">
        <div className="section-heading">
          <h2>项目</h2>
        </div>
        <div className="form-grid">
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
              value={quote.metadata.quoteDate}
              onChange={(event) =>
                onUpdate((current) => ({
                  ...current,
                  metadata: {
                    ...current.metadata,
                    quoteDate: event.target.value,
                  },
                }))
              }
            />
          </label>
          <label className="field">
            <span>有效期至</span>
            <input
              type="date"
              value={quote.metadata.validUntil}
              onChange={(event) =>
                onUpdate((current) => ({
                  ...current,
                  metadata: {
                    ...current.metadata,
                    validUntil: event.target.value,
                  },
                }))
              }
            />
          </label>
        </div>
      </section>

      <section className="panel-section">
        <div className="section-heading">
          <h2>金额</h2>
        </div>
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
            ariaLabel={quote.moneyBasis === 'tax-inclusive' ? '含税总价' : '不含税总价'}
            onCommit={(totalCents) =>
              onUpdate((current) => ({ ...current, totalCents }))
            }
          />
        </div>
        <div className="tax-line">
          <span>税率</span>
          <PercentInput
            basisPoints={quote.taxRateBps}
            ariaLabel="税率"
            onCommit={(taxRateBps) =>
              onUpdate((current) => ({ ...current, taxRateBps }))
            }
          />
        </div>
        <div className="tax-presets">
          {[100, 300, 600, 900, 1300].map((basisPoints) => (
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
        <dl className="amount-summary">
          <div>
            <dt>不含税</dt>
            <dd>¥{(preTaxCents / 100).toLocaleString('zh-CN', { minimumFractionDigits: 2 })}</dd>
          </div>
          <div>
            <dt>税额</dt>
            <dd>¥{(taxCents / 100).toLocaleString('zh-CN', { minimumFractionDigits: 2 })}</dd>
          </div>
        </dl>
      </section>

      <section className="panel-section">
        <div className="section-heading">
          <h2>阶段比例</h2>
          <span>{Object.values(quote.phaseWeights).reduce((sum, value) => sum + value, 0) / 100}%</span>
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
                onChange={(event) => onPhaseWeight(phase, Number(event.target.value))}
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

      {quote.mode === 'precise' && (
        <section className="panel-section">
          <div className="section-heading">
            <h2>精细设置</h2>
          </div>
          <label className="field">
            <span>取整单位</span>
            <select
              value={quote.roundingUnitYuan}
              onChange={(event) =>
                onUpdate((current) => ({
                  ...current,
                  roundingUnitYuan: Number(event.target.value) as QuoteDocument['roundingUnitYuan'],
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
        </section>
      )}
    </aside>
  )
}
