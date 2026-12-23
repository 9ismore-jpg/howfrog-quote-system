import {
  computeLineItemsSummary,
  resolveEffectiveTotal,
} from '../../domain/lineItems'
import type {
  QuoteAllocation,
  QuoteDocument,
  QuotePhase,
} from '../../domain/types'
import { downloadBlob, sanitizeFileName } from './download'

export type CsvCell = string | number | boolean | null | undefined

export interface CsvSerializeOptions {
  delimiter?: string
  includeBom?: boolean
  lineEnding?: '\n' | '\r\n'
}

export interface QuoteCsvOptions extends CsvSerializeOptions {
  locale?: 'zh-CN' | 'en'
}

const phaseLabels: Record<
  'zh-CN' | 'en',
  Record<QuotePhase, string>
> = {
  'zh-CN': {
    early: '前期',
    middle: '中期',
    late: '后期',
  },
  en: {
    early: 'Early',
    middle: 'Middle',
    late: 'Late',
  },
}

export function escapeCsvCell(
  value: CsvCell,
  delimiter = ',',
): string {
  if (value == null) return ''
  const text = String(value)
  const needsQuotes =
    text.includes(delimiter) ||
    text.includes('"') ||
    text.includes('\r') ||
    text.includes('\n') ||
    /^\s|\s$/.test(text)
  return needsQuotes ? `"${text.replaceAll('"', '""')}"` : text
}

export function serializeCsv(
  rows: CsvCell[][],
  options: CsvSerializeOptions = {},
): string {
  const delimiter = options.delimiter ?? ','
  if (!delimiter) {
    throw new Error('CSV 分隔符不能为空。')
  }
  const lineEnding = options.lineEnding ?? '\r\n'
  const body = rows
    .map((row) =>
      row.map((cell) => escapeCsvCell(cell, delimiter)).join(delimiter),
    )
    .join(lineEnding)
  return `${options.includeBom === false ? '' : '\uFEFF'}${body}${lineEnding}`
}

function yuan(cents: number): string {
  return (cents / 100).toFixed(2)
}

function percent(basisPoints: number): string {
  return `${(basisPoints / 100).toFixed(2)}%`
}

export function createQuoteCsv(
  quote: QuoteDocument,
  allocation: QuoteAllocation,
  options: QuoteCsvOptions = {},
): string {
  const locale = options.locale ?? 'zh-CN'
  const zh = locale === 'zh-CN'

  if (quote.mode === 'items') {
    const summary = computeLineItemsSummary(quote)
    const rows: CsvCell[][] = [
      [zh ? '报价编号' : 'Quote number', quote.metadata.quoteNumber],
      [zh ? '项目名称' : 'Project', quote.metadata.projectName],
      [zh ? '客户名称' : 'Customer', quote.metadata.customerName],
      [zh ? '报价日期' : 'Quote date', quote.metadata.quoteDate],
      [
        zh ? '有效期' : 'Valid until',
        quote.metadata.validLabel || quote.metadata.validUntil,
      ],
      [],
      [
        zh ? '序号' : 'No.',
        zh ? '项目细则' : 'Item',
        zh ? '英文副标' : 'Subtitle',
        zh ? '数量' : 'Qty',
        zh ? '单位' : 'Unit',
        zh ? '未税单价(RMB)' : 'Unit price',
        zh ? '未税小计(RMB)' : 'Subtotal',
      ],
    ]
    summary.rows.forEach((row, index) => {
      rows.push([
        String(index + 1).padStart(2, '0'),
        row.titleZh,
        row.titleEn,
        row.qty,
        row.unit,
        yuan(row.unitPriceCents),
        yuan(row.amountCents),
      ])
    })
    const effective = resolveEffectiveTotal(
      summary.inclusiveTotalCents,
      quote.packageTotalCents,
    )
    rows.push(
      [],
      ['', zh ? '未税小计' : 'Subtotal', '', '', '', '', yuan(summary.preTaxTotalCents)],
      [
        '',
        zh
          ? `增值税专票税费（${(quote.taxRateBps / 100).toFixed(2).replace(/\.00$/, '')}%）`
          : `VAT (${(quote.taxRateBps / 100).toFixed(2)}%)`,
        '',
        '',
        '',
        '',
        yuan(summary.taxTotalCents),
      ],
    )
    if (effective.isPackageOverride && effective.packageAdjustmentCents !== 0) {
      rows.push([
        '',
        zh
          ? effective.packageAdjustmentCents < 0
            ? '整包取整优惠'
            : '整包取整调整'
          : 'Package adjustment',
        '',
        '',
        '',
        '',
        yuan(effective.packageAdjustmentCents),
      ])
    }
    rows.push([
      '',
      effective.isPackageOverride
        ? zh
          ? '整包打包价（含税 RMB）'
          : 'Package total'
        : zh
          ? '含税总价（RMB）'
          : 'Grand total',
      '',
      '',
      '',
      '',
      yuan(effective.inclusiveTotalCents),
    ])
    if (quote.terms?.length) {
      rows.push([])
      quote.terms.forEach((term, index) => {
        rows.push([
          `${String(index + 1).padStart(2, '0')}.`,
          term.title,
          term.body,
        ])
      })
    }
    return serializeCsv(rows, options)
  }

  const categoriesById = new Map(
    quote.categories.map((category) => [category.id, category]),
  )
  const rows: CsvCell[][] = [
    [zh ? '报价编号' : 'Quote number', quote.metadata.quoteNumber],
    [zh ? '项目名称' : 'Project', quote.metadata.projectName],
    [zh ? '客户名称' : 'Customer', quote.metadata.customerName],
    [zh ? '报价日期' : 'Quote date', quote.metadata.quoteDate],
    [zh ? '有效期至' : 'Valid until', quote.metadata.validUntil],
    [],
    [
      zh ? '序号' : 'No.',
      zh ? '阶段' : 'Phase',
      zh ? '分类' : 'Category',
      zh ? '细项' : 'Item',
      zh ? '分类占比' : 'Category share',
      zh ? '不含税金额' : 'Pre-tax',
      zh ? '税额' : 'Tax',
      zh ? '含税金额' : 'Tax inclusive',
      zh ? '锁定' : 'Locked',
      zh ? '尾差补齐' : 'Balanced',
    ],
  ]

  let sequence = 1
  allocation.categories.forEach((allocatedCategory) => {
    const category = categoriesById.get(allocatedCategory.categoryId)
    if (!category) return

    rows.push([
      '',
      phaseLabels[locale][category.phase],
      category.name,
      '',
      percent(allocatedCategory.percentageBps),
      yuan(allocatedCategory.preTaxCents),
      yuan(allocatedCategory.taxCents),
      yuan(allocatedCategory.inclusiveCents),
      allocatedCategory.locked ? (zh ? '是' : 'Yes') : '',
      '',
    ])

    const itemsById = new Map(
      category.items.map((item) => [item.id, item]),
    )
    allocatedCategory.items.forEach((allocatedItem) => {
      rows.push([
        sequence,
        phaseLabels[locale][category.phase],
        category.name,
        itemsById.get(allocatedItem.itemId)?.name ?? allocatedItem.itemId,
        '',
        yuan(allocatedItem.preTaxCents),
        yuan(allocatedItem.taxCents),
        yuan(allocatedItem.inclusiveCents),
        allocatedItem.locked ? (zh ? '是' : 'Yes') : '',
        allocatedItem.balancingRemainder ? (zh ? '是' : 'Yes') : '',
      ])
      sequence += 1
    })
  })

  const effective = resolveEffectiveTotal(
    allocation.inclusiveTotalCents,
    quote.packageTotalCents,
  )
  rows.push(
    [],
    [
      '',
      '',
      '',
      effective.isPackageOverride
        ? zh
          ? '整包打包价（含税）'
          : 'Package total'
        : zh
          ? '合计'
          : 'Total',
      '',
      yuan(allocation.preTaxTotalCents),
      yuan(allocation.taxTotalCents),
      yuan(effective.inclusiveTotalCents),
      '',
      '',
    ],
  )

  if (quote.metadata.notes) {
    rows.push([], [zh ? '备注' : 'Notes', quote.metadata.notes])
  }

  return serializeCsv(rows, options)
}

export function createQuoteCsvBlob(
  quote: QuoteDocument,
  allocation: QuoteAllocation,
  options?: QuoteCsvOptions,
): Blob {
  return new Blob([createQuoteCsv(quote, allocation, options)], {
    type: 'text/csv;charset=utf-8',
  })
}

export function downloadQuoteCsv(
  quote: QuoteDocument,
  allocation: QuoteAllocation,
  options?: QuoteCsvOptions,
): void {
  const project =
    quote.metadata.projectName || quote.metadata.quoteNumber || 'quote'
  downloadBlob(
    createQuoteCsvBlob(quote, allocation, options),
    `${sanitizeFileName(project)}_${quote.metadata.quoteDate}.csv`,
  )
}

