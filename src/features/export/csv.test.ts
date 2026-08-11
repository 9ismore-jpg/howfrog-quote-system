import { describe, expect, it } from 'vitest'
import type {
  QuoteAllocation,
  QuoteDocument,
} from '../../domain/types'
import {
  createQuoteCsv,
  escapeCsvCell,
  serializeCsv,
} from './csv'

const quote: QuoteDocument = {
  schemaVersion: 1,
  id: 'quote_csv',
  mode: 'quick',
  status: 'draft',
  metadata: {
    projectName: '品牌,短片',
    customerName: '客户 "甲方"',
    quoteNumber: 'HF-20260811-CSV',
    quoteDate: '2026-08-11',
    validUntil: '2026-09-10',
    currency: 'CNY',
    notes: '第一行\n第二行',
  },
  totalCents: 10_600,
  moneyBasis: 'tax-inclusive',
  taxRateBps: 600,
  phaseWeights: {
    early: 10_000,
    middle: 0,
    late: 0,
  },
  creativeBias: 0,
  compensationScope: 'all',
  roundingUnitYuan: 1,
  categories: [
    {
      id: 'category_csv',
      name: '策划,方案',
      enabled: true,
      phase: 'early',
      baseWeight: 100,
      creativeScore: 1,
      percentageLockBps: null,
      amountLockCents: null,
      items: [
        {
          id: 'item_csv',
          name: '脚本 "精修"\n第二轮',
          weight: 100,
          amountLockCents: null,
        },
      ],
    },
  ],
  createdAt: '2026-08-11T00:00:00.000Z',
  updatedAt: '2026-08-11T00:00:00.000Z',
}

const allocation: QuoteAllocation = {
  inclusiveTotalCents: 10_600,
  preTaxTotalCents: 10_000,
  taxTotalCents: 600,
  categories: [
    {
      categoryId: 'category_csv',
      inclusiveCents: 10_600,
      preTaxCents: 10_000,
      taxCents: 600,
      percentageBps: 10_000,
      locked: false,
      items: [
        {
          itemId: 'item_csv',
          categoryId: 'category_csv',
          inclusiveCents: 10_600,
          preTaxCents: 10_000,
          taxCents: 600,
          locked: false,
          balancingRemainder: true,
        },
      ],
    },
  ],
  issues: [],
}

describe('CSV export', () => {
  it('escapes delimiters, quotes, line breaks and edge whitespace', () => {
    expect(escapeCsvCell('plain')).toBe('plain')
    expect(escapeCsvCell('a,b')).toBe('"a,b"')
    expect(escapeCsvCell('a"b')).toBe('"a""b"')
    expect(escapeCsvCell('a\nb')).toBe('"a\nb"')
    expect(escapeCsvCell(' padded ')).toBe('" padded "')
  })

  it('serializes with BOM and CRLF for spreadsheet compatibility', () => {
    expect(
      serializeCsv([
        ['名称', '金额'],
        ['策划,方案', 100],
      ]),
    ).toBe('\uFEFF名称,金额\r\n"策划,方案",100\r\n')
  })

  it('produces a quote CSV without breaking quoted user content', () => {
    const csv = createQuoteCsv(quote, allocation)

    expect(csv).toContain('"品牌,短片"')
    expect(csv).toContain('"客户 ""甲方"""')
    expect(csv).toContain('"策划,方案"')
    expect(csv).toContain('"脚本 ""精修""\n第二轮"')
    expect(csv).toContain('"第一行\n第二行"')
    expect(csv).toContain('100.00,6.00,106.00')
  })
})
