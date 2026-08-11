import { describe, expect, it } from 'vitest'
import { allocateQuote } from './engine'
import type {
  QuoteCategory,
  QuoteDocument,
  QuoteItem,
  QuotePhase,
} from './types'

function item(
  id: string,
  weight: number,
  amountLockCents: number | null = null,
): QuoteItem {
  return {
    id,
    name: id,
    weight,
    amountLockCents,
  }
}

function category(
  id: string,
  phase: QuotePhase,
  baseWeight: number,
  items: QuoteItem[],
  overrides: Partial<QuoteCategory> = {},
): QuoteCategory {
  return {
    id,
    name: id,
    enabled: true,
    phase,
    baseWeight,
    creativeScore: 0.5,
    percentageLockBps: null,
    amountLockCents: null,
    items,
    ...overrides,
  }
}

function quote(overrides: Partial<QuoteDocument> = {}): QuoteDocument {
  return {
    schemaVersion: 1,
    id: 'quote-1',
    mode: 'quick',
    status: 'draft',
    metadata: {
      projectName: '测试项目',
      customerName: '测试客户',
      quoteNumber: 'HF-TEST-001',
      quoteDate: '2026-08-11',
      validUntil: '2026-09-10',
      currency: 'CNY',
      notes: '',
    },
    totalCents: 100_000,
    moneyBasis: 'tax-inclusive',
    taxRateBps: 600,
    phaseWeights: {
      early: 2000,
      middle: 5000,
      late: 3000,
    },
    creativeBias: 0,
    compensationScope: 'all',
    roundingUnitYuan: 0.01,
    categories: [
      category('early', 'early', 100, [item('early-a', 1), item('early-b', 1)]),
      category('middle', 'middle', 100, [item('middle-a', 1), item('middle-b', 1)]),
      category('late', 'late', 100, [item('late-a', 1), item('late-b', 1)]),
    ],
    createdAt: '2026-08-11T00:00:00.000Z',
    updatedAt: '2026-08-11T00:00:00.000Z',
    ...overrides,
  }
}

function categoryBasisAmount(
  allocation: ReturnType<typeof allocateQuote>,
  categoryId: string,
  basis: QuoteDocument['moneyBasis'],
): number {
  const found = allocation.categories.find(
    (categoryAllocation) => categoryAllocation.categoryId === categoryId,
  )
  if (!found) {
    throw new Error(`Missing category ${categoryId}`)
  }

  return basis === 'tax-inclusive'
    ? found.inclusiveCents
    : found.preTaxCents
}

function expectStrictClosure(allocation: ReturnType<typeof allocateQuote>): void {
  expect(
    allocation.categories.reduce(
      (sum, categoryAllocation) => sum + categoryAllocation.inclusiveCents,
      0,
    ),
  ).toBe(allocation.inclusiveTotalCents)
  expect(
    allocation.categories.reduce(
      (sum, categoryAllocation) => sum + categoryAllocation.preTaxCents,
      0,
    ),
  ).toBe(allocation.preTaxTotalCents)
  expect(
    allocation.categories.reduce(
      (sum, categoryAllocation) => sum + categoryAllocation.taxCents,
      0,
    ),
  ).toBe(allocation.taxTotalCents)
  expect(
    allocation.categories.flatMap((categoryAllocation) => categoryAllocation.items)
      .every(
        (itemAllocation) =>
          itemAllocation.inclusiveCents ===
          itemAllocation.preTaxCents + itemAllocation.taxCents,
      ),
  ).toBe(true)

  for (const categoryAllocation of allocation.categories) {
    expect(
      categoryAllocation.items.reduce(
        (sum, itemAllocation) => sum + itemAllocation.inclusiveCents,
        0,
      ),
    ).toBe(categoryAllocation.inclusiveCents)
    expect(
      categoryAllocation.items.reduce(
        (sum, itemAllocation) => sum + itemAllocation.preTaxCents,
        0,
      ),
    ).toBe(categoryAllocation.preTaxCents)
  }
}

describe('allocateQuote', () => {
  it('按阶段权重正常分配含税总价，并让税前、税额与细项严格闭合', () => {
    const allocation = allocateQuote(quote())

    expect(allocation.issues).toEqual([])
    expect(categoryBasisAmount(allocation, 'early', 'tax-inclusive')).toBe(20_000)
    expect(categoryBasisAmount(allocation, 'middle', 'tax-inclusive')).toBe(50_000)
    expect(categoryBasisAmount(allocation, 'late', 'tax-inclusive')).toBe(30_000)
    expect(allocation.inclusiveTotalCents).toBe(100_000)
    expect(allocation.preTaxTotalCents).toBe(94_340)
    expect(allocation.taxTotalCents).toBe(5_660)
    expectStrictClosure(allocation)
  })

  it('支持不含税基准、快速模式百分比锁与创意偏向', () => {
    const allocation = allocateQuote(
      quote({
        totalCents: 100_000,
        moneyBasis: 'pre-tax',
        taxRateBps: 600,
        creativeBias: 1,
        categories: [
          category(
            'locked',
            'early',
            100,
            [item('locked-item', 1)],
            { percentageLockBps: 2500 },
          ),
          category(
            'creative',
            'middle',
            100,
            [item('creative-item', 1)],
            { creativeScore: 1 },
          ),
          category(
            'execution',
            'middle',
            100,
            [item('execution-item', 1)],
            { creativeScore: 0 },
          ),
        ],
      }),
    )

    expect(allocation.issues).toEqual([])
    expect(categoryBasisAmount(allocation, 'locked', 'pre-tax')).toBe(25_000)
    expect(categoryBasisAmount(allocation, 'creative', 'pre-tax')).toBeGreaterThan(
      categoryBasisAmount(allocation, 'execution', 'pre-tax'),
    )
    expect(allocation.preTaxTotalCents).toBe(100_000)
    expect(allocation.taxTotalCents).toBe(6_000)
    expect(allocation.inclusiveTotalCents).toBe(106_000)
    expectStrictClosure(allocation)
  })

  it('分类百分比锁超过总价时返回冲突，且不制造负数', () => {
    const allocation = allocateQuote(
      quote({
        categories: [
          category(
            'a',
            'early',
            1,
            [item('a-item', 1)],
            { percentageLockBps: 7000 },
          ),
          category(
            'b',
            'late',
            1,
            [item('b-item', 1)],
            { percentageLockBps: 5000 },
          ),
          category('free', 'middle', 1, [item('free-item', 1)]),
        ],
      }),
    )

    expect(allocation.issues.map((issue) => issue.code)).toContain(
      'LOCKS_EXCEED_TOTAL',
    )
    expect(
      allocation.categories.flatMap((categoryAllocation) => categoryAllocation.items)
        .every(
          (itemAllocation) =>
            itemAllocation.inclusiveCents >= 0 &&
            itemAllocation.preTaxCents >= 0 &&
            itemAllocation.taxCents >= 0,
        ),
    ).toBe(true)
    expectStrictClosure(allocation)
  })

  it('精细模式分类金额锁超过总价时返回冲突并保持闭合', () => {
    const allocation = allocateQuote(
      quote({
        mode: 'precise',
        categories: [
          category(
            'a',
            'early',
            1,
            [item('a-item', 1)],
            { amountLockCents: 70_000 },
          ),
          category(
            'b',
            'late',
            1,
            [item('b-item', 1)],
            { amountLockCents: 50_000 },
          ),
        ],
      }),
    )

    expect(allocation.issues.map((issue) => issue.code)).toContain(
      'LOCKS_EXCEED_TOTAL',
    )
    expect(
      allocation.categories.every(
        (categoryAllocation) =>
          categoryAllocation.inclusiveCents >= 0 &&
          categoryAllocation.preTaxCents >= 0,
      ),
    ).toBe(true)
    expectStrictClosure(allocation)
  })

  it('排除禁用及空分类；没有可分配分类时返回 NO_ACTIVE_CATEGORY', () => {
    const allocation = allocateQuote(
      quote({
        categories: [
          category('disabled', 'early', 1, [item('hidden', 1)], {
            enabled: false,
          }),
          category('empty', 'middle', 1, []),
        ],
      }),
    )

    expect(allocation.categories).toEqual([])
    expect(allocation.issues.map((issue) => issue.code)).toContain(
      'NO_ACTIVE_CATEGORY',
    )
    expect(allocation.inclusiveTotalCents).toBe(100_000)
    expect(allocation.preTaxTotalCents).toBe(94_340)
  })

  it('精细模式全部分类金额锁不等于总价时返回 LOCKED_SUM_MISMATCH 并安全闭合', () => {
    const allocation = allocateQuote(
      quote({
        mode: 'precise',
        categories: [
          category(
            'a',
            'early',
            1,
            [item('a-item', 1)],
            { amountLockCents: 30_000 },
          ),
          category(
            'b',
            'late',
            1,
            [item('b-item', 1)],
            { amountLockCents: 50_000 },
          ),
        ],
      }),
    )

    expect(allocation.issues.map((issue) => issue.code)).toContain(
      'LOCKED_SUM_MISMATCH',
    )
    expectStrictClosure(allocation)
  })

  it('精细模式细项锁超过分类金额时返回 ITEM_LOCKS_EXCEED_CATEGORY', () => {
    const allocation = allocateQuote(
      quote({
        mode: 'precise',
        categories: [
          category(
            'locked-category',
            'early',
            1,
            [
              item('locked-a', 1, 30_000),
              item('locked-b', 1, 25_000),
              item('free-item', 1),
            ],
            { amountLockCents: 50_000 },
          ),
          category('balance', 'late', 1, [item('balance-item', 1)]),
        ],
      }),
    )

    expect(
      allocation.issues.some(
        (issue) =>
          issue.code === 'ITEM_LOCKS_EXCEED_CATEGORY' &&
          issue.categoryId === 'locked-category',
      ),
    ).toBe(true)
    expect(categoryBasisAmount(allocation, 'locked-category', 'tax-inclusive')).toBe(
      50_000,
    )
    expectStrictClosure(allocation)
  })

  it('精细模式保留合法分类与细项锁，并由其他项补齐余额', () => {
    const allocation = allocateQuote(
      quote({
        mode: 'precise',
        moneyBasis: 'pre-tax',
        categories: [
          category(
            'fixed-category',
            'early',
            1,
            [item('fixed-a', 1, 20_000), item('fixed-b', 1)],
            { amountLockCents: 40_000 },
          ),
          category(
            'flex-category',
            'late',
            1,
            [item('flex-locked', 1, 10_000), item('flex-free', 1)],
          ),
        ],
      }),
    )

    expect(allocation.issues).toEqual([])
    expect(categoryBasisAmount(allocation, 'fixed-category', 'pre-tax')).toBe(40_000)
    expect(categoryBasisAmount(allocation, 'flex-category', 'pre-tax')).toBe(60_000)
    const fixedItems = allocation.categories.find(
      (entry) => entry.categoryId === 'fixed-category',
    )?.items
    const flexItems = allocation.categories.find(
      (entry) => entry.categoryId === 'flex-category',
    )?.items
    expect(fixedItems?.find((entry) => entry.itemId === 'fixed-a')?.preTaxCents).toBe(
      20_000,
    )
    expect(flexItems?.find((entry) => entry.itemId === 'flex-locked')?.preTaxCents).toBe(
      10_000,
    )
    expect(flexItems?.find((entry) => entry.itemId === 'flex-free')?.preTaxCents).toBe(
      50_000,
    )
    expectStrictClosure(allocation)
  })

  it('本分类补齐不会为满足细项锁而挪动其他分类金额', () => {
    const allocation = allocateQuote(
      quote({
        mode: 'precise',
        compensationScope: 'category',
        taxRateBps: 0,
        phaseWeights: {
          early: 5000,
          middle: 0,
          late: 5000,
        },
        categories: [
          category('early-a', 'early', 1, [
            item('early-a-locked', 1, 30_000),
            item('early-a-free', 1),
          ]),
          category('early-b', 'early', 1, [item('early-b-free', 1)]),
          category('late', 'late', 1, [item('late-free', 1)]),
        ],
      }),
    )

    expect(categoryBasisAmount(allocation, 'early-a', 'tax-inclusive')).toBe(25_000)
    expect(categoryBasisAmount(allocation, 'early-b', 'tax-inclusive')).toBe(25_000)
    expect(categoryBasisAmount(allocation, 'late', 'tax-inclusive')).toBe(50_000)
    expect(allocation.issues.map((issue) => issue.code)).toContain(
      'ITEM_LOCKS_EXCEED_CATEGORY',
    )
    expectStrictClosure(allocation)
  })

  it('同阶段补齐只调整所在阶段，保持其他阶段总额不变', () => {
    const allocation = allocateQuote(
      quote({
        mode: 'precise',
        compensationScope: 'phase',
        taxRateBps: 0,
        phaseWeights: {
          early: 5000,
          middle: 0,
          late: 5000,
        },
        categories: [
          category('early-a', 'early', 1, [
            item('early-a-locked', 1, 30_000),
            item('early-a-free', 1),
          ]),
          category('early-b', 'early', 1, [item('early-b-free', 1)]),
          category('late', 'late', 1, [item('late-free', 1)]),
        ],
      }),
    )

    expect(allocation.issues).toEqual([])
    expect(categoryBasisAmount(allocation, 'early-a', 'tax-inclusive')).toBe(40_000)
    expect(categoryBasisAmount(allocation, 'early-b', 'tax-inclusive')).toBe(10_000)
    expect(categoryBasisAmount(allocation, 'late', 'tax-inclusive')).toBe(50_000)
    expectStrictClosure(allocation)
  })

  it('全局补齐允许全部未锁分类共同吸收细项锁带来的差额', () => {
    const allocation = allocateQuote(
      quote({
        mode: 'precise',
        compensationScope: 'all',
        taxRateBps: 0,
        phaseWeights: {
          early: 5000,
          middle: 0,
          late: 5000,
        },
        categories: [
          category('early-a', 'early', 1, [
            item('early-a-locked', 1, 30_000),
            item('early-a-free', 1),
          ]),
          category('early-b', 'early', 1, [item('early-b-free', 1)]),
          category('late', 'late', 1, [item('late-free', 1)]),
        ],
      }),
    )

    expect(allocation.issues).toEqual([])
    expect(categoryBasisAmount(allocation, 'early-a', 'tax-inclusive')).toBe(47_500)
    expect(categoryBasisAmount(allocation, 'early-b', 'tax-inclusive')).toBe(17_500)
    expect(categoryBasisAmount(allocation, 'late', 'tax-inclusive')).toBe(35_000)
    expectStrictClosure(allocation)
  })

  it('按百元取整时只留下一个平衡余数项，并保持总额闭合', () => {
    const allocation = allocateQuote(
      quote({
        totalCents: 100_050,
        taxRateBps: 0,
        roundingUnitYuan: 100,
        phaseWeights: {
          early: 10_000,
          middle: 0,
          late: 0,
        },
        categories: [
          category('rounded', 'early', 1, [
            item('one', 1),
            item('two', 1),
            item('three', 1),
          ]),
        ],
      }),
    )
    const items = allocation.categories[0].items
    const balancingItems = items.filter((entry) => entry.balancingRemainder)

    expect(allocation.issues).toEqual([])
    expect(balancingItems).toHaveLength(1)
    expect(items.filter((entry) => !entry.balancingRemainder)).toSatisfy(
      (entries: typeof items) =>
        entries.every((entry) => entry.inclusiveCents % 10_000 === 0),
    )
    expect(
      items.reduce((sum, entry) => sum + entry.inclusiveCents, 0),
    ).toBe(100_050)
    expectStrictClosure(allocation)
  })
})
