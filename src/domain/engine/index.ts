import type {
  AllocatedCategory,
  AllocationIssue,
  PhaseWeights,
  QuoteAllocation,
  QuoteCategory,
  QuoteDocument,
  QuoteItem,
  QuotePhase,
} from '../types'

const BASIS_POINTS = 10_000
const CREATIVE_BIAS_SCALE = 1.2
const MIN_CREATIVE_FACTOR = 0.12
const PHASES: QuotePhase[] = ['early', 'middle', 'late']

interface WeightedEntry {
  id: string
  weight: number
}

interface WeightedAllocation {
  amounts: Map<string, number>
  balancingIds: Set<string>
}

interface BasisItemAllocation {
  item: QuoteItem
  amountCents: number
  locked: boolean
  balancingRemainder: boolean
}

interface BasisCategoryAllocation {
  category: QuoteCategory
  amountCents: number
  locked: boolean
  items: BasisItemAllocation[]
}

interface LeafTaxAllocation {
  inclusiveCents: number
  preTaxCents: number
  taxCents: number
}

function addIssue(issues: AllocationIssue[], issue: AllocationIssue): void {
  const duplicate = issues.some(
    (candidate) =>
      candidate.code === issue.code &&
      candidate.categoryId === issue.categoryId &&
      candidate.message === issue.message,
  )

  if (!duplicate) {
    issues.push(issue)
  }
}

function sanitizeInteger(
  value: number,
  label: string,
  issues: AllocationIssue[],
  categoryId?: string,
): number {
  if (!Number.isFinite(value) || value < 0) {
    addIssue(issues, {
      code: 'INVALID_WEIGHT',
      message: `${label}必须是非负有限数值。`,
      categoryId,
    })
    return 0
  }

  return Math.min(Math.round(value), Number.MAX_SAFE_INTEGER)
}

function sanitizeWeight(
  value: number,
  label: string,
  issues: AllocationIssue[],
  categoryId?: string,
): number {
  if (!Number.isFinite(value) || value < 0) {
    addIssue(issues, {
      code: 'INVALID_WEIGHT',
      message: `${label}必须是非负有限数值。`,
      categoryId,
    })
    return 0
  }

  return value
}

function sanitizeCreativeScore(
  value: number,
  issues: AllocationIssue[],
  categoryId: string,
): number {
  if (!Number.isFinite(value)) {
    addIssue(issues, {
      code: 'INVALID_WEIGHT',
      message: '创意倾向分值必须是有限数值。',
      categoryId,
    })
    return 0.5
  }

  return Math.min(1, Math.max(0, value))
}

function sanitizeCreativeBias(value: number, issues: AllocationIssue[]): number {
  if (!Number.isFinite(value)) {
    addIssue(issues, {
      code: 'INVALID_WEIGHT',
      message: '创意偏向必须是有限数值。',
    })
    return 0
  }

  return Math.min(1, Math.max(-1, value))
}

function sanitizeRoundingUnit(roundingUnitYuan: number, issues: AllocationIssue[]): number {
  const cents = roundingUnitYuan * 100

  if (!Number.isFinite(cents) || cents < 1) {
    addIssue(issues, {
      code: 'INVALID_WEIGHT',
      message: '取整单位必须至少为一分。',
    })
    return 1
  }

  return Math.max(1, Math.round(cents))
}

function multiplyDivideRound(value: number, multiplier: number, divisor: number): number {
  if (value === 0 || multiplier === 0) {
    return 0
  }

  const numerator = BigInt(value) * BigInt(multiplier)
  const denominator = BigInt(divisor)
  const quotient = numerator / denominator
  const remainder = numerator % denominator
  const rounded = remainder * 2n >= denominator ? quotient + 1n : quotient

  return Number(rounded)
}

function normalizedWeights(entries: WeightedEntry[]): WeightedEntry[] {
  const positiveWeightSum = entries.reduce(
    (sum, entry) => sum + (Number.isFinite(entry.weight) && entry.weight > 0 ? entry.weight : 0),
    0,
  )

  if (positiveWeightSum > 0) {
    return entries.map((entry) => ({
      id: entry.id,
      weight: Number.isFinite(entry.weight) && entry.weight > 0 ? entry.weight : 0,
    }))
  }

  return entries.map((entry) => ({ id: entry.id, weight: 1 }))
}

function allocateWeighted(
  totalCents: number,
  sourceEntries: WeightedEntry[],
  unitCents: number,
): WeightedAllocation {
  const amounts = new Map<string, number>()
  const balancingIds = new Set<string>()

  for (const entry of sourceEntries) {
    amounts.set(entry.id, 0)
  }

  if (sourceEntries.length === 0 || totalCents <= 0) {
    return { amounts, balancingIds }
  }

  const entries = normalizedWeights(sourceEntries)
  const weightSum = entries.reduce((sum, entry) => sum + entry.weight, 0)
  const safeUnitCents = Math.max(1, Math.round(unitCents))
  const wholeUnitCount = Math.floor(totalCents / safeUnitCents)
  const trailingCents = totalCents - wholeUnitCount * safeUnitCents

  const shares = entries.map((entry, index) => {
    const idealUnitCount = (wholeUnitCount * entry.weight) / weightSum
    const floorUnitCount = Math.floor(idealUnitCount)

    return {
      ...entry,
      index,
      idealCents: (totalCents * entry.weight) / weightSum,
      floorUnitCount,
      fractionalUnit: idealUnitCount - floorUnitCount,
    }
  })

  let assignedUnitCount = shares.reduce((sum, share) => sum + share.floorUnitCount, 0)
  const unitRemainderOrder = [...shares].sort(
    (left, right) =>
      right.fractionalUnit - left.fractionalUnit || left.index - right.index,
  )

  for (let index = 0; assignedUnitCount < wholeUnitCount; index += 1) {
    unitRemainderOrder[index % unitRemainderOrder.length].floorUnitCount += 1
    assignedUnitCount += 1
  }

  for (const share of shares) {
    amounts.set(share.id, share.floorUnitCount * safeUnitCents)
  }

  if (trailingCents > 0) {
    const balancingTarget = [...shares].sort((left, right) => {
      const leftDeficit = left.idealCents - (amounts.get(left.id) ?? 0)
      const rightDeficit = right.idealCents - (amounts.get(right.id) ?? 0)
      return rightDeficit - leftDeficit || left.index - right.index
    })[0]

    amounts.set(
      balancingTarget.id,
      (amounts.get(balancingTarget.id) ?? 0) + trailingCents,
    )
    balancingIds.add(balancingTarget.id)
  }

  return { amounts, balancingIds }
}

function buildEffectiveCategoryWeights(
  categories: QuoteCategory[],
  phaseWeights: PhaseWeights,
  creativeBiasValue: number,
  issues: AllocationIssue[],
): Map<string, number> {
  const weights = new Map<string, number>()
  const creativeBias = sanitizeCreativeBias(creativeBiasValue, issues)
  const categoriesByPhase = new Map<QuotePhase, QuoteCategory[]>()

  for (const phase of PHASES) {
    categoriesByPhase.set(
      phase,
      categories.filter((category) => category.phase === phase),
    )
  }

  const activePhases = PHASES.filter((phase) => (categoriesByPhase.get(phase)?.length ?? 0) > 0)
  const sanitizedPhaseWeights = new Map<QuotePhase, number>()

  for (const phase of activePhases) {
    sanitizedPhaseWeights.set(
      phase,
      sanitizeWeight(phaseWeights[phase], `${phase} 阶段权重`, issues),
    )
  }

  let activePhaseWeightSum = activePhases.reduce(
    (sum, phase) => sum + (sanitizedPhaseWeights.get(phase) ?? 0),
    0,
  )

  if (activePhaseWeightSum <= 0) {
    addIssue(issues, {
      code: 'INVALID_WEIGHT',
      message: '启用分类所在阶段的权重合计必须大于零，已按阶段平均分配。',
    })
    for (const phase of activePhases) {
      sanitizedPhaseWeights.set(phase, 1)
    }
    activePhaseWeightSum = activePhases.length
  }

  for (const phase of activePhases) {
    const phaseCategories = categoriesByPhase.get(phase) ?? []
    const adjustedCategoryWeights = phaseCategories.map((category) => {
      const baseWeight = sanitizeWeight(
        category.baseWeight,
        '分类基础权重',
        issues,
        category.id,
      )
      const creativeScore = sanitizeCreativeScore(
        category.creativeScore,
        issues,
        category.id,
      )
      const creativeFactor = Math.max(
        MIN_CREATIVE_FACTOR,
        1 + creativeBias * (creativeScore - 0.5) * CREATIVE_BIAS_SCALE,
      )

      return {
        category,
        weight: baseWeight * creativeFactor,
      }
    })

    let categoryWeightSum = adjustedCategoryWeights.reduce(
      (sum, entry) => sum + entry.weight,
      0,
    )

    if (categoryWeightSum <= 0) {
      addIssue(issues, {
        code: 'INVALID_WEIGHT',
        message: `${phase} 阶段的分类权重合计必须大于零，已按分类平均分配。`,
      })
      for (const entry of adjustedCategoryWeights) {
        entry.weight = 1
      }
      categoryWeightSum = adjustedCategoryWeights.length
    }

    const phaseWeight = (sanitizedPhaseWeights.get(phase) ?? 0) / activePhaseWeightSum
    for (const entry of adjustedCategoryWeights) {
      weights.set(entry.category.id, phaseWeight * (entry.weight / categoryWeightSum))
    }
  }

  return weights
}

function allocateQuickCategories(
  categories: QuoteCategory[],
  basisTotalCents: number,
  unitCents: number,
  effectiveWeights: Map<string, number>,
  issues: AllocationIssue[],
): Map<string, number> {
  const result = new Map(categories.map((category) => [category.id, 0]))
  const locked = categories.filter((category) => category.percentageLockBps !== null)
  const unlocked = categories.filter((category) => category.percentageLockBps === null)
  const lockWeights = locked.map((category) => ({
    id: category.id,
    weight: sanitizeInteger(
      category.percentageLockBps ?? 0,
      '分类百分比锁',
      issues,
      category.id,
    ),
  }))
  const lockSumBps = lockWeights.reduce((sum, entry) => sum + entry.weight, 0)

  if (lockSumBps > BASIS_POINTS) {
    addIssue(issues, {
      code: 'LOCKS_EXCEED_TOTAL',
      message: '分类百分比锁合计超过 100%。',
    })
    const safeAllocation = allocateWeighted(basisTotalCents, lockWeights, unitCents)
    for (const [categoryId, amountCents] of safeAllocation.amounts) {
      result.set(categoryId, amountCents)
    }
    return result
  }

  if (unlocked.length === 0) {
    if (lockSumBps !== BASIS_POINTS) {
      addIssue(issues, {
        code: 'LOCKED_SUM_MISMATCH',
        message: '全部分类均已锁定，但百分比锁合计不等于 100%。',
      })
    }

    const fallbackWeights =
      lockSumBps > 0
        ? lockWeights
        : categories.map((category) => ({
            id: category.id,
            weight: effectiveWeights.get(category.id) ?? 0,
          }))
    const safeAllocation = allocateWeighted(basisTotalCents, fallbackWeights, unitCents)
    for (const [categoryId, amountCents] of safeAllocation.amounts) {
      result.set(categoryId, amountCents)
    }
    return result
  }

  const lockedTotalCents = multiplyDivideRound(
    basisTotalCents,
    lockSumBps,
    BASIS_POINTS,
  )
  const lockedAllocation = allocateWeighted(lockedTotalCents, lockWeights, 1)
  const unlockedAllocation = allocateWeighted(
    basisTotalCents - lockedTotalCents,
    unlocked.map((category) => ({
      id: category.id,
      weight: effectiveWeights.get(category.id) ?? 0,
    })),
    unitCents,
  )

  for (const [categoryId, amountCents] of lockedAllocation.amounts) {
    result.set(categoryId, amountCents)
  }
  for (const [categoryId, amountCents] of unlockedAllocation.amounts) {
    result.set(categoryId, amountCents)
  }

  return result
}

function itemLockTotal(
  category: QuoteCategory,
  issues: AllocationIssue[],
): number {
  return category.items.reduce((sum, item) => {
    if (item.amountLockCents === null) {
      return sum
    }

    return (
      sum +
      sanitizeInteger(
        item.amountLockCents,
        '细项金额锁',
        issues,
        category.id,
      )
    )
  }, 0)
}

function allocatePreciseCategoryGroup(
  categories: QuoteCategory[],
  basisTotalCents: number,
  unitCents: number,
  effectiveWeights: Map<string, number>,
  issues: AllocationIssue[],
  includeItemMinimums: boolean,
  totalLabel = '报价总额',
): Map<string, number> {
  const result = new Map(categories.map((category) => [category.id, 0]))
  const locked = categories.filter((category) => category.amountLockCents !== null)
  const unlocked = categories.filter((category) => category.amountLockCents === null)
  const categoryLocks = new Map(
    locked.map((category) => [
      category.id,
      sanitizeInteger(
        category.amountLockCents ?? 0,
        '分类金额锁',
        issues,
        category.id,
      ),
    ]),
  )
  const itemMinimums = new Map(
    unlocked.map((category) => [
      category.id,
      includeItemMinimums ? itemLockTotal(category, issues) : 0,
    ]),
  )
  const categoryLockTotal = [...categoryLocks.values()].reduce(
    (sum, amountCents) => sum + amountCents,
    0,
  )
  const itemMinimumTotal = [...itemMinimums.values()].reduce(
    (sum, amountCents) => sum + amountCents,
    0,
  )
  const requiredTotal = categoryLockTotal + itemMinimumTotal

  if (requiredTotal > basisTotalCents) {
    addIssue(issues, {
      code: 'LOCKS_EXCEED_TOTAL',
      message: includeItemMinimums
        ? `分类金额锁与未锁分类中的细项金额锁合计超过${totalLabel}。`
        : `分类金额锁合计超过${totalLabel}。`,
    })

    const safeAllocation = allocateWeighted(
      basisTotalCents,
      categories.map((category) => ({
        id: category.id,
        weight:
          categoryLocks.get(category.id) ??
          itemMinimums.get(category.id) ??
          0,
      })),
      1,
    )
    for (const [categoryId, amountCents] of safeAllocation.amounts) {
      result.set(categoryId, amountCents)
    }
    return result
  }

  if (unlocked.length === 0) {
    if (categoryLockTotal !== basisTotalCents) {
      addIssue(issues, {
        code: 'LOCKED_SUM_MISMATCH',
        message: '全部分类均已锁定，但分类金额锁合计不等于报价总额。',
      })
      const safeAllocation = allocateWeighted(
        basisTotalCents,
        categories.map((category) => ({
          id: category.id,
          weight:
            (categoryLocks.get(category.id) ?? 0) ||
            (effectiveWeights.get(category.id) ?? 0),
        })),
        unitCents,
      )
      for (const [categoryId, amountCents] of safeAllocation.amounts) {
        result.set(categoryId, amountCents)
      }
      return result
    }

    for (const [categoryId, amountCents] of categoryLocks) {
      result.set(categoryId, amountCents)
    }
    return result
  }

  for (const [categoryId, amountCents] of categoryLocks) {
    result.set(categoryId, amountCents)
  }
  for (const [categoryId, amountCents] of itemMinimums) {
    result.set(categoryId, amountCents)
  }

  const surplusCents = basisTotalCents - requiredTotal
  const surplusAllocation = allocateWeighted(
    surplusCents,
    unlocked.map((category) => ({
      id: category.id,
      weight: effectiveWeights.get(category.id) ?? 0,
    })),
    unitCents,
  )

  for (const [categoryId, amountCents] of surplusAllocation.amounts) {
    result.set(categoryId, (result.get(categoryId) ?? 0) + amountCents)
  }

  return result
}

function allocatePreciseCategories(
  quote: QuoteDocument,
  categories: QuoteCategory[],
  basisTotalCents: number,
  unitCents: number,
  effectiveWeights: Map<string, number>,
  issues: AllocationIssue[],
): Map<string, number> {
  if (quote.compensationScope !== 'phase') {
    return allocatePreciseCategoryGroup(
      categories,
      basisTotalCents,
      unitCents,
      effectiveWeights,
      issues,
      quote.compensationScope === 'all',
    )
  }

  const result = new Map(categories.map((category) => [category.id, 0]))
  const activePhases = PHASES.filter((phase) =>
    categories.some((category) => category.phase === phase),
  )
  const phaseAllocation = allocateWeighted(
    basisTotalCents,
    activePhases.map((phase) => ({
      id: phase,
      weight: categories
        .filter((category) => category.phase === phase)
        .reduce(
          (sum, category) => sum + (effectiveWeights.get(category.id) ?? 0),
          0,
        ),
    })),
    unitCents,
  )

  for (const phase of activePhases) {
    const phaseCategories = categories.filter(
      (category) => category.phase === phase,
    )
    const phaseAmounts = allocatePreciseCategoryGroup(
      phaseCategories,
      phaseAllocation.amounts.get(phase) ?? 0,
      unitCents,
      effectiveWeights,
      issues,
      true,
      '当前阶段可分配金额',
    )

    for (const [categoryId, amountCents] of phaseAmounts) {
      result.set(categoryId, amountCents)
    }
  }

  return result
}

function sanitizedItemWeights(
  category: QuoteCategory,
  items: QuoteItem[],
  issues: AllocationIssue[],
): WeightedEntry[] {
  const weights = items.map((item) => ({
    id: item.id,
    weight: sanitizeWeight(
      item.weight,
      '细项权重',
      issues,
      category.id,
    ),
  }))

  if (weights.length > 0 && weights.every((entry) => entry.weight <= 0)) {
    addIssue(issues, {
      code: 'INVALID_WEIGHT',
      message: '分类中的细项权重合计必须大于零，已按细项平均分配。',
      categoryId: category.id,
    })
  }

  return weights
}

function allocateItems(
  quote: QuoteDocument,
  category: QuoteCategory,
  categoryAmountCents: number,
  unitCents: number,
  issues: AllocationIssue[],
): BasisItemAllocation[] {
  const result = new Map(category.items.map((item) => [item.id, 0]))
  const balancingIds = new Set<string>()

  if (quote.mode === 'quick') {
    const allocation = allocateWeighted(
      categoryAmountCents,
      sanitizedItemWeights(category, category.items, issues),
      unitCents,
    )
    for (const [itemId, amountCents] of allocation.amounts) {
      result.set(itemId, amountCents)
    }
    for (const itemId of allocation.balancingIds) {
      balancingIds.add(itemId)
    }
  } else {
    const locked = category.items.filter((item) => item.amountLockCents !== null)
    const unlocked = category.items.filter((item) => item.amountLockCents === null)
    const lockAmounts = new Map(
      locked.map((item) => [
        item.id,
        sanitizeInteger(
          item.amountLockCents ?? 0,
          '细项金额锁',
          issues,
          category.id,
        ),
      ]),
    )
    const lockTotal = [...lockAmounts.values()].reduce(
      (sum, amountCents) => sum + amountCents,
      0,
    )

    if (lockTotal > categoryAmountCents) {
      addIssue(issues, {
        code: 'ITEM_LOCKS_EXCEED_CATEGORY',
        message: '细项金额锁合计超过所属分类金额。',
        categoryId: category.id,
      })
      const safeAllocation = allocateWeighted(
        categoryAmountCents,
        locked.map((item) => ({
          id: item.id,
          weight: lockAmounts.get(item.id) ?? 0,
        })),
        1,
      )
      for (const [itemId, amountCents] of safeAllocation.amounts) {
        result.set(itemId, amountCents)
      }
    } else if (unlocked.length === 0) {
      if (lockTotal !== categoryAmountCents) {
        addIssue(issues, {
          code: 'LOCKED_SUM_MISMATCH',
          message: '分类内全部细项均已锁定，但细项金额锁合计不等于分类金额。',
          categoryId: category.id,
        })
        const safeAllocation = allocateWeighted(
          categoryAmountCents,
          category.items.map((item) => ({
            id: item.id,
            weight:
              (lockAmounts.get(item.id) ?? 0) ||
              sanitizeWeight(item.weight, '细项权重', issues, category.id),
          })),
          unitCents,
        )
        for (const [itemId, amountCents] of safeAllocation.amounts) {
          result.set(itemId, amountCents)
        }
        for (const itemId of safeAllocation.balancingIds) {
          balancingIds.add(itemId)
        }
      } else {
        for (const [itemId, amountCents] of lockAmounts) {
          result.set(itemId, amountCents)
        }
      }
    } else {
      for (const [itemId, amountCents] of lockAmounts) {
        result.set(itemId, amountCents)
      }

      const unlockedAllocation = allocateWeighted(
        categoryAmountCents - lockTotal,
        sanitizedItemWeights(category, unlocked, issues),
        unitCents,
      )
      for (const [itemId, amountCents] of unlockedAllocation.amounts) {
        result.set(itemId, amountCents)
      }
      for (const itemId of unlockedAllocation.balancingIds) {
        balancingIds.add(itemId)
      }
    }
  }

  return category.items.map((item) => ({
    item,
    amountCents: result.get(item.id) ?? 0,
    locked: quote.mode === 'precise' && item.amountLockCents !== null,
    balancingRemainder: balancingIds.has(item.id),
  }))
}

function allocateTaxByLeaf(
  basisItems: BasisItemAllocation[],
  basisTotalCents: number,
  moneyBasis: QuoteDocument['moneyBasis'],
  taxRateBps: number,
): {
  inclusiveTotalCents: number
  preTaxTotalCents: number
  taxTotalCents: number
  leafAmounts: Map<string, LeafTaxAllocation>
} {
  const leafAmounts = new Map<string, LeafTaxAllocation>()

  if (moneyBasis === 'tax-inclusive') {
    const inclusiveTotalCents = basisTotalCents
    const preTaxTotalCents = multiplyDivideRound(
      inclusiveTotalCents,
      BASIS_POINTS,
      BASIS_POINTS + taxRateBps,
    )
    const preTaxAllocation = allocateWeighted(
      preTaxTotalCents,
      basisItems.map((entry) => ({
        id: entry.item.id,
        weight: entry.amountCents,
      })),
      1,
    )

    for (const entry of basisItems) {
      const preTaxCents = preTaxAllocation.amounts.get(entry.item.id) ?? 0
      leafAmounts.set(entry.item.id, {
        inclusiveCents: entry.amountCents,
        preTaxCents,
        taxCents: entry.amountCents - preTaxCents,
      })
    }

    return {
      inclusiveTotalCents,
      preTaxTotalCents,
      taxTotalCents: inclusiveTotalCents - preTaxTotalCents,
      leafAmounts,
    }
  }

  const preTaxTotalCents = basisTotalCents
  const taxTotalCents = multiplyDivideRound(
    preTaxTotalCents,
    taxRateBps,
    BASIS_POINTS,
  )
  const taxAllocation = allocateWeighted(
    taxTotalCents,
    basisItems.map((entry) => ({
      id: entry.item.id,
      weight: entry.amountCents,
    })),
    1,
  )

  for (const entry of basisItems) {
    const taxCents = taxAllocation.amounts.get(entry.item.id) ?? 0
    leafAmounts.set(entry.item.id, {
      inclusiveCents: entry.amountCents + taxCents,
      preTaxCents: entry.amountCents,
      taxCents,
    })
  }

  return {
    inclusiveTotalCents: preTaxTotalCents + taxTotalCents,
    preTaxTotalCents,
    taxTotalCents,
    leafAmounts,
  }
}

function percentageAllocations(
  categories: BasisCategoryAllocation[],
  basisTotalCents: number,
): Map<string, number> {
  if (basisTotalCents <= 0) {
    return new Map(categories.map((category) => [category.category.id, 0]))
  }

  return allocateWeighted(
    BASIS_POINTS,
    categories.map((category) => ({
      id: category.category.id,
      weight: category.amountCents,
    })),
    1,
  ).amounts
}

export function allocateQuote(quote: QuoteDocument): QuoteAllocation {
  const issues: AllocationIssue[] = []
  const basisTotalCents = sanitizeInteger(
    quote.totalCents,
    '报价总额',
    issues,
  )
  const taxRateBps = sanitizeInteger(quote.taxRateBps, '税率', issues)
  const unitCents = sanitizeRoundingUnit(quote.roundingUnitYuan, issues)
  const activeCategories = quote.categories.filter(
    (category) => category.enabled && category.items.length > 0,
  )

  const emptyTaxAllocation = allocateTaxByLeaf(
    [],
    basisTotalCents,
    quote.moneyBasis,
    taxRateBps,
  )

  if (activeCategories.length === 0) {
    addIssue(issues, {
      code: 'NO_ACTIVE_CATEGORY',
      message: '没有启用且包含细项的分类，无法分配报价。',
    })
    return {
      inclusiveTotalCents: emptyTaxAllocation.inclusiveTotalCents,
      preTaxTotalCents: emptyTaxAllocation.preTaxTotalCents,
      taxTotalCents: emptyTaxAllocation.taxTotalCents,
      categories: [],
      issues,
    }
  }

  const effectiveWeights = buildEffectiveCategoryWeights(
    activeCategories,
    quote.phaseWeights,
    quote.creativeBias,
    issues,
  )
  const categoryAmounts =
    quote.mode === 'quick'
      ? allocateQuickCategories(
          activeCategories,
          basisTotalCents,
          unitCents,
          effectiveWeights,
          issues,
        )
      : allocatePreciseCategories(
          quote,
          activeCategories,
          basisTotalCents,
          unitCents,
          effectiveWeights,
          issues,
        )

  const basisCategories = activeCategories.map((category): BasisCategoryAllocation => {
    const amountCents = categoryAmounts.get(category.id) ?? 0
    return {
      category,
      amountCents,
      locked:
        quote.mode === 'quick'
          ? category.percentageLockBps !== null
          : category.amountLockCents !== null,
      items: allocateItems(
        quote,
        category,
        amountCents,
        unitCents,
        issues,
      ),
    }
  })
  const basisItems = basisCategories.flatMap((category) => category.items)
  const taxAllocation = allocateTaxByLeaf(
    basisItems,
    basisTotalCents,
    quote.moneyBasis,
    taxRateBps,
  )
  const categoryPercentages = percentageAllocations(
    basisCategories,
    basisTotalCents,
  )

  const categories: AllocatedCategory[] = basisCategories.map((category) => {
    const items = category.items.map((entry) => {
      const amounts = taxAllocation.leafAmounts.get(entry.item.id) ?? {
        inclusiveCents: 0,
        preTaxCents: 0,
        taxCents: 0,
      }

      return {
        itemId: entry.item.id,
        categoryId: category.category.id,
        inclusiveCents: amounts.inclusiveCents,
        preTaxCents: amounts.preTaxCents,
        taxCents: amounts.taxCents,
        locked: entry.locked,
        balancingRemainder: entry.balancingRemainder,
      }
    })

    return {
      categoryId: category.category.id,
      inclusiveCents: items.reduce((sum, item) => sum + item.inclusiveCents, 0),
      preTaxCents: items.reduce((sum, item) => sum + item.preTaxCents, 0),
      taxCents: items.reduce((sum, item) => sum + item.taxCents, 0),
      percentageBps: categoryPercentages.get(category.category.id) ?? 0,
      locked: category.locked,
      items,
    }
  })

  return {
    inclusiveTotalCents: taxAllocation.inclusiveTotalCents,
    preTaxTotalCents: taxAllocation.preTaxTotalCents,
    taxTotalCents: taxAllocation.taxTotalCents,
    categories,
    issues,
  }
}
