import { describe, expect, it } from 'vitest'
import {
  addWorkdays,
  computeLineItemsSummary,
  createDefaultLineItems,
  reverseSolveLineItemPrices,
} from './lineItems'

describe('lineItems domain engine', () => {
  it('默认 2 项 × 3 个加 1% 专票精确闭合为 ¥40,000.00', () => {
    const items = createDefaultLineItems()
    const summary = computeLineItemsSummary({
      lineItems: items,
      taxRateBps: 100,
    })

    expect(summary.issues).toEqual([])
    expect(summary.preTaxTotalCents).toBe(3_960_396)
    expect(summary.taxTotalCents).toBe(39_604)
    expect(summary.inclusiveTotalCents).toBe(4_000_000)
    expect(summary.rows[0].unitPriceCents).toBeGreaterThan(
      summary.rows[1].unitPriceCents,
    )
  })

  it('按目标含税总价反算单价可精确闭合到分且保持相对权重顺序', () => {
    const items = createDefaultLineItems()
    const solved = reverseSolveLineItemPrices(items, 5_000_000, 100)
    const summary = computeLineItemsSummary({
      lineItems: solved,
      taxRateBps: 100,
    })

    expect(summary.inclusiveTotalCents).toBe(5_000_000)
    expect(solved[0].unitPriceCents).toBeGreaterThan(solved[1].unitPriceCents)
  })

  it('支持非等量类目（如 4 个 + 3 个）精确反算含税总价', () => {
    const items = createDefaultLineItems()
    items[0].qty = 4
    const solved = reverseSolveLineItemPrices(items, 5_000_000, 100)
    const summary = computeLineItemsSummary({
      lineItems: solved,
      taxRateBps: 100,
    })

    expect(summary.inclusiveTotalCents).toBe(5_000_000)
  })

  it('工作日计算正确跳过周末', () => {
    // 2026-12-18 is Friday -> +3 workdays = 2026-12-23 (Wednesday)
    expect(addWorkdays('2026-12-18', 3)).toBe('2026-12-23')
    // 2026-12-21 is Monday -> +3 workdays = 2026-12-24 (Thursday)
    expect(addWorkdays('2026-12-21', 3)).toBe('2026-12-24')
  })

  it('类目为空时返回 NO_LINE_ITEM 提示', () => {
    const summary = computeLineItemsSummary({
      lineItems: [],
      taxRateBps: 100,
    })
    expect(summary.issues.map((i) => i.code)).toContain('NO_LINE_ITEM')
  })
})
