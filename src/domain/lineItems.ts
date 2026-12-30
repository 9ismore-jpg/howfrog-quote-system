import { localDateString } from '../lib/date'
import { createId } from '../lib/id'
import type {
  AllocationIssue,
  ComputedLineRow,
  LineItemsSummary,
  LineQuoteItem,
  QuoteDocument,
  QuoteTerm,
} from './types'

export function addWorkdays(dateString: string, workdays: number): string {
  const [year, month, day] = dateString.split('-').map(Number)
  const date = new Date(year || 2026, (month || 1) - 1, day || 1)
  let added = 0
  while (added < workdays) {
    date.setDate(date.getDate() + 1)
    const weekday = date.getDay()
    if (weekday !== 0 && weekday !== 6) {
      added += 1
    }
  }
  return localDateString(date)
}

export function createDefaultLineItems(
  brandMode: 'howfrog' | 'text-only' = 'howfrog',
): LineQuoteItem[] {
  if (brandMode === 'text-only') {
    return [
      {
        id: createId('line'),
        titleZh: '项目制作与交付细则',
        titleEn: 'Project Deliverable Item',
        qty: 1,
        unit: '项',
        unitPriceCents: 1_000_000,
      },
    ]
  }
  return [
    {
      id: createId('line'),
      titleZh: '5 秒 Motion 动态影像',
      titleEn: '5s Motion Video',
      qty: 3,
      unit: '个',
      unitPriceCents: 920_132,
    },
    {
      id: createId('line'),
      titleZh: '海报 Layout（涉及 AIGC）',
      titleEn: 'Poster Layout · AIGC',
      qty: 3,
      unit: '个',
      unitPriceCents: 400_000,
    },
  ]
}

export function createDefaultTerms(
  brandMode: 'howfrog' | 'text-only' = 'howfrog',
): QuoteTerm[] {
  return [
    {
      id: createId('term'),
      title: '报价有效期',
      body: '本报价单自报价日期起 3 个工作日内有效；逾期须重新核定价格与排期。',
    },
    {
      id: createId('term'),
      title: '付款节点',
      body: '接受在交付终稿之前提前支付 50% 预付款，并在交付终稿后的 1 个月内支付剩余 50% 尾款。',
    },
    {
      id: createId('term'),
      title: '修改与增项',
      body: '基于既定 Brief 范围内修改不设次数限制；如有 Brief 以外的额外沟通与新增工作，按超额增项另行计费。',
    },
    {
      id: createId('term'),
      title: '源文件与版权',
      body:
        brandMode === 'text-only'
          ? '项目原文件与版权归属甲方，乙方保留项目署名权。'
          : '项目原文件与版权归属甲方，乙方（HOWFROG）保留项目署名权。',
    },
    {
      id: createId('term'),
      title: '制作周期',
      body: '具体制作周期以报价单与合同的文本形式确认为准。',
    },
  ]
}

export function computeLineItemsSummary(
  quote: Pick<QuoteDocument, 'lineItems' | 'taxRateBps'>,
): LineItemsSummary {
  const sourceItems = quote.lineItems ?? []
  const rate = Math.max(0, quote.taxRateBps) / 10_000
  const rows: ComputedLineRow[] = sourceItems.map((item) => {
    const qty = Math.max(0, Number.isFinite(item.qty) ? item.qty : 0)
    const unitPriceCents = Math.max(
      0,
      Math.round(Number.isFinite(item.unitPriceCents) ? item.unitPriceCents : 0),
    )
    const amountCents = Math.round(qty * unitPriceCents)
    return {
      ...item,
      qty,
      unitPriceCents,
      amountCents,
    }
  })

  const preTaxTotalCents = rows.reduce((sum, row) => sum + row.amountCents, 0)
  const taxTotalCents = Math.round(preTaxTotalCents * rate)
  const inclusiveTotalCents = preTaxTotalCents + taxTotalCents
  const issues: AllocationIssue[] =
    rows.length === 0
      ? [{ code: 'NO_LINE_ITEM', message: '请至少保留一个报价类目。' }]
      : []

  return {
    rows,
    preTaxTotalCents,
    taxTotalCents,
    inclusiveTotalCents,
    issues,
  }
}

export type PackageRoundingPreset =
  | 'floor-yuan'
  | 'floor-ten'
  | 'floor-hundred'
  | 'floor-thousand'
  | 'round-hundred'

export function computeRoundedPackageCents(
  calculatedInclusiveCents: number,
  preset: PackageRoundingPreset,
): number {
  const safe = Math.max(0, Math.round(calculatedInclusiveCents))
  switch (preset) {
    case 'floor-yuan':
      return Math.floor(safe / 100) * 100
    case 'floor-ten':
      return Math.floor(safe / 1_000) * 1_000
    case 'floor-hundred':
      return Math.floor(safe / 10_000) * 10_000
    case 'floor-thousand':
      return Math.floor(safe / 100_000) * 100_000
    case 'round-hundred':
      return Math.round(safe / 10_000) * 10_000
  }
}

export interface EffectiveTotalSummary {
  isPackageOverride: boolean
  calculatedInclusiveTotalCents: number
  inclusiveTotalCents: number
  packageAdjustmentCents: number
}

export function resolveEffectiveTotal(
  calculatedInclusiveCents: number,
  packageTotalCents?: number | null,
): EffectiveTotalSummary {
  const calc = Math.max(0, Math.round(calculatedInclusiveCents))
  if (
    typeof packageTotalCents === 'number' &&
    Number.isFinite(packageTotalCents) &&
    packageTotalCents >= 0
  ) {
    const override = Math.round(packageTotalCents)
    return {
      isPackageOverride: true,
      calculatedInclusiveTotalCents: calc,
      inclusiveTotalCents: override,
      packageAdjustmentCents: override - calc,
    }
  }
  return {
    isPackageOverride: false,
    calculatedInclusiveTotalCents: calc,
    inclusiveTotalCents: calc,
    packageAdjustmentCents: 0,
  }
}

export function reverseSolveLineItemPrices(
  items: LineQuoteItem[],
  targetInclusiveCents: number,
  taxRateBps: number,
): LineQuoteItem[] {
  if (items.length === 0) return []
  const safeTarget = Math.max(0, Math.round(targetInclusiveCents))
  const rate = Math.max(0, taxRateBps) / 10_000

  let targetPreTaxCents = Math.round(safeTarget / (1 + rate))
  for (let delta = -2; delta <= 2; delta += 1) {
    const candidate = Math.max(0, targetPreTaxCents + delta)
    if (candidate + Math.round(candidate * rate) === safeTarget) {
      targetPreTaxCents = candidate
      break
    }
  }

  const qtys = items.map((item) => Math.max(1, Math.round(item.qty || 1)))
  const weights = items.map((item, idx) =>
    Math.max(1, qtys[idx] * Math.max(100, item.unitPriceCents || 100_000)),
  )
  const weightSum = weights.reduce((sum, weight) => sum + weight, 0)

  const unitCents = items.map((_, idx) => {
    const share = (targetPreTaxCents * weights[idx]) / weightSum
    return Math.max(1, Math.round(share / qtys[idx]))
  })

  let diff =
    targetPreTaxCents -
    unitCents.reduce((sum, unit, idx) => sum + unit * qtys[idx], 0)

  if (diff !== 0) {
    const singleIdx = qtys.findIndex((qty) => qty === 1)
    if (singleIdx >= 0) {
      unitCents[singleIdx] = Math.max(1, unitCents[singleIdx] + diff)
      diff = 0
    } else {
      let bestIdx = 0
      for (let i = 1; i < weights.length; i += 1) {
        if (weights[i] > weights[bestIdx]) bestIdx = i
      }
      const stepAdj = Math.trunc(diff / qtys[bestIdx])
      unitCents[bestIdx] = Math.max(1, unitCents[bestIdx] + stepAdj)
      diff -= stepAdj * qtys[bestIdx]

      if (diff !== 0) {
        outer: for (let i = 0; i < qtys.length; i += 1) {
          for (let j = 0; j < qtys.length; j += 1) {
            if (i === j) continue
            for (let a = -8; a <= 8; a += 1) {
              const rem = diff - a * qtys[i]
              if (rem % qtys[j] === 0 && Math.abs(rem / qtys[j]) <= 12) {
                if (
                  unitCents[i] + a >= 1 &&
                  unitCents[j] + rem / qtys[j] >= 1
                ) {
                  unitCents[i] += a
                  unitCents[j] += rem / qtys[j]
                  diff = 0
                  break outer
                }
              }
            }
          }
        }
      }
    }
  }

  return items.map((item, idx) => ({
    ...item,
    qty: qtys[idx],
    unitPriceCents: unitCents[idx],
  }))
}
