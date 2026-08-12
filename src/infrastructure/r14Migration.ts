import { z } from 'zod'
import type {
  PhaseWeights,
  QuoteCategory,
  QuoteDocument,
  QuotePhase,
} from '../domain/types'
import { createUuid } from '../lib/id'
import { quoteDocumentSchema } from './schemas'

const legacyItemSchema = z.object({
  id: z.union([z.string(), z.number()]).optional(),
  name: z.string().optional(),
  w: z.coerce.number().finite().optional(),
}).passthrough()

const legacyCategorySchema = z.object({
  id: z.union([z.string(), z.number()]).optional(),
  name: z.string().optional(),
  on: z.boolean().optional(),
  lock: z.coerce.number().finite().nullable().optional(),
  bw: z.coerce.number().finite().optional(),
  phase: z.string().optional(),
  cb: z.coerce.number().finite().optional(),
  subs: z.array(legacyItemSchema).optional(),
}).passthrough()

const legacyR14Schema = z.object({
  _v: z.union([z.string(), z.number()]),
  total: z.coerce.number().finite().optional(),
  totalStr: z.string().optional(),
  taxStr: z.string().optional(),
  taxRate: z.coerce.number().finite().optional(),
  proj: z.string().optional(),
  qDate: z.string().optional(),
  cats: z.array(legacyCategorySchema),
  sp: z.object({
    x: z.coerce.number().finite().optional(),
    y: z.coerce.number().finite().optional(),
  }).optional(),
  schemes: z.array(z.unknown()).optional(),
}).passthrough()

export interface R14MigrationOptions {
  now?: Date
  idFactory?: (prefix: string) => string
}

export interface R14MigrationResult {
  quote: QuoteDocument
  warnings: string[]
}

function defaultIdFactory(prefix: string): string {
  return `${prefix}_${createUuid()}`
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value))
}

function validDate(value: string | undefined): string | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const parsed = new Date(`${value}T00:00:00`)
  return Number.isNaN(parsed.getTime()) ? null : value
}

function localDate(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function addDays(dateString: string, days: number): string {
  const [year, month, day] = dateString.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  date.setDate(date.getDate() + days)
  return localDate(date)
}

function toPhase(value: string | undefined, name: string): QuotePhase {
  if (value === 'early') return 'early'
  if (value === 'late') return 'late'
  if (value === 'mid' || value === 'middle') return 'middle'
  if (name.includes('前期')) return 'early'
  if (name.includes('后期')) return 'late'
  return 'middle'
}

function normalizeBasisPoints(
  phaseTotals: Record<QuotePhase, number>,
): PhaseWeights {
  const keys: QuotePhase[] = ['early', 'middle', 'late']
  const sum = keys.reduce((total, key) => total + phaseTotals[key], 0)
  if (sum <= 0) {
    return { early: 1800, middle: 5700, late: 2500 }
  }

  const raw = keys.map((key) => ({
    key,
    value: (phaseTotals[key] / sum) * 10_000,
  }))
  const result: PhaseWeights = {
    early: Math.floor(raw[0].value),
    middle: Math.floor(raw[1].value),
    late: Math.floor(raw[2].value),
  }
  let remainder =
    10_000 - result.early - result.middle - result.late

  raw
    .sort(
      (left, right) =>
        (right.value - Math.floor(right.value)) -
        (left.value - Math.floor(left.value)),
    )
    .forEach(({ key }) => {
      if (remainder > 0) {
        result[key] += 1
        remainder -= 1
      }
    })

  return result
}

export function isR14QuoteData(value: unknown): boolean {
  return legacyR14Schema.safeParse(value).success
}

export function migrateR14Quote(
  input: unknown,
  options: R14MigrationOptions = {},
): R14MigrationResult {
  const legacy = legacyR14Schema.parse(input)
  const now = options.now ?? new Date()
  const idFactory = options.idFactory ?? defaultIdFactory
  const warnings: string[] = []
  const quoteDate = validDate(legacy.qDate) ?? localDate(now)
  const timestamp = now.toISOString()
  const x = clamp(legacy.sp?.x ?? 0, -1, 1)
  const y = clamp(legacy.sp?.y ?? 0, -1, 1)
  const phaseTotals: Record<QuotePhase, number> = {
    early: 0,
    middle: 0,
    late: 0,
  }

  const categories: QuoteCategory[] = legacy.cats.map(
    (category, categoryIndex) => {
      const name =
        category.name?.trim() || `未命名分类 ${categoryIndex + 1}`
      const phase = toPhase(category.phase, name)
      const baseWeight = Math.max(0, category.bw ?? 1)
      const creativeScore = clamp(category.cb ?? 0.5, 0, 1)
      const phaseDirection =
        phase === 'early' ? -1 : phase === 'late' ? 1 : 0
      const phaseFactor = Math.max(
        0.12,
        1 + x * phaseDirection * 0.75,
      )
      const creativeFactor = Math.max(
        0.12,
        1 + y * (creativeScore - 0.5) * 1.2,
      )
      const migratedWeight = baseWeight * phaseFactor * creativeFactor

      if (category.on !== false) {
        phaseTotals[phase] += migratedWeight
      }

      return {
        id:
          category.id === undefined
            ? idFactory('category')
            : `r14_category_${String(category.id)}`,
        name,
        enabled: category.on !== false,
        phase,
        baseWeight: migratedWeight,
        creativeScore,
        percentageLockBps:
          category.lock == null
            ? null
            : Math.max(0, Math.round(category.lock * 100)),
        amountLockCents: null,
        items: (category.subs ?? []).map((item, itemIndex) => ({
          id:
            item.id === undefined
              ? idFactory('item')
              : `r14_item_${String(item.id)}`,
          name: item.name?.trim() || `未命名细项 ${itemIndex + 1}`,
          weight: Math.max(0, item.w ?? 1),
          amountLockCents: null,
        })),
      }
    },
  )

  if (legacy.schemes?.length) {
    warnings.push(
      `R14 中的 ${legacy.schemes.length} 个方案模板未写入报价文档；请在新模板模块中另行保存。`,
    )
  }

  const parsedTotal = Number.parseFloat(legacy.totalStr ?? '')
  const totalYuan =
    legacy.total ?? (Number.isFinite(parsedTotal) ? parsedTotal : 0)
  const parsedTaxRate = Number.parseFloat(legacy.taxStr ?? '')
  const taxRate =
    legacy.taxRate ??
    (Number.isFinite(parsedTaxRate) ? parsedTaxRate / 100 : 0)
  const quoteId = idFactory('quote')
  const quote = quoteDocumentSchema.parse({
    schemaVersion: 1,
    id: quoteId,
    mode: 'quick',
    status: 'draft',
    metadata: {
      projectName: legacy.proj?.trim() ?? '',
      customerName: '',
      quoteNumber: `HF-${quoteDate.replaceAll('-', '')}-R14`,
      quoteDate,
      validUntil: addDays(quoteDate, 30),
      currency: 'CNY',
      notes: `由好蛙报价系统 R14（数据版本 ${String(legacy._v)}）迁移`,
    },
    totalCents: Math.max(0, Math.round(totalYuan * 100)),
    moneyBasis: 'tax-inclusive',
    taxRateBps: Math.max(
      0,
      Math.round((taxRate > 1 ? taxRate / 100 : taxRate) * 10_000),
    ),
    phaseWeights: normalizeBasisPoints(phaseTotals),
    creativeBias: 0,
    compensationScope: 'all',
    roundingUnitYuan: 1,
    categories,
    createdAt: timestamp,
    updatedAt: timestamp,
  })

  return { quote, warnings }
}
