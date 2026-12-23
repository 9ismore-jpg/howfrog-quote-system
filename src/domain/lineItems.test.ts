import { describe, expect, it } from 'vitest'
import {
  addWorkdays,
  computeLineItemsSummary,
  computeRoundedPackageCents,
  createDefaultLineItems,
  resolveEffectiveTotal,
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

  it('支持对带角分零头的含税总价（如 ¥68,262.01 / ¥40,000.10）一键整包取整并计算差额', () => {
    expect(computeRoundedPackageCents(6_826_201, 'floor-yuan')).toBe(6_826_200)
    expect(computeRoundedPackageCents(6_826_201, 'floor-ten')).toBe(6_826_000)
    expect(computeRoundedPackageCents(6_826_201, 'floor-hundred')).toBe(6_820_000)
    expect(computeRoundedPackageCents(6_826_201, 'floor-thousand')).toBe(6_800_000)
    expect(computeRoundedPackageCents(6_826_201, 'round-hundred')).toBe(6_830_000)
    expect(computeRoundedPackageCents(4_000_010, 'floor-yuan')).toBe(4_000_000)

    const overridden = resolveEffectiveTotal(6_826_201, 6_800_000)
    expect(overridden).toEqual({
      isPackageOverride: true,
      calculatedInclusiveTotalCents: 6_826_201,
      inclusiveTotalCents: 6_800_000,
      packageAdjustmentCents: -26_201,
    })

    const natural = resolveEffectiveTotal(6_826_201, null)
    expect(natural).toEqual({
      isPackageOverride: false,
      calculatedInclusiveTotalCents: 6_826_201,
      inclusiveTotalCents: 6_826_201,
      packageAdjustmentCents: 0,
    })
  })
})
