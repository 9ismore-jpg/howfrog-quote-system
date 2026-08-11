import { z } from 'zod'
import type { QuoteDocument, QuoteVersion } from '../domain/types'

const quoteItemSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  weight: z.number().finite(),
  amountLockCents: z.number().int().nonnegative().nullable(),
})

const quoteCategorySchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  enabled: z.boolean(),
  phase: z.enum(['early', 'middle', 'late']),
  baseWeight: z.number().finite(),
  creativeScore: z.number().finite(),
  percentageLockBps: z.number().int().nonnegative().nullable(),
  amountLockCents: z.number().int().nonnegative().nullable(),
  items: z.array(quoteItemSchema),
})

export const quoteDocumentSchema: z.ZodType<QuoteDocument> = z.object({
  schemaVersion: z.literal(1),
  id: z.string().min(1),
  mode: z.enum(['quick', 'precise']),
  status: z.enum(['draft', 'sent', 'confirmed', 'void']),
  metadata: z.object({
    projectName: z.string(),
    customerName: z.string(),
    quoteNumber: z.string(),
    quoteDate: z.string(),
    validUntil: z.string(),
    currency: z.literal('CNY'),
    notes: z.string(),
  }),
  totalCents: z.number().int().nonnegative(),
  moneyBasis: z.enum(['tax-inclusive', 'pre-tax']),
  taxRateBps: z.number().int().nonnegative(),
  phaseWeights: z.object({
    early: z.number().finite(),
    middle: z.number().finite(),
    late: z.number().finite(),
  }),
  creativeBias: z.number().finite(),
  compensationScope: z.enum(['category', 'phase', 'all']),
  roundingUnitYuan: z.union([
    z.literal(0.01),
    z.literal(1),
    z.literal(10),
    z.literal(100),
    z.literal(1000),
  ]),
  categories: z.array(quoteCategorySchema),
  createdAt: z.string(),
  updatedAt: z.string(),
})

export const quoteVersionSchema: z.ZodType<QuoteVersion> = z.object({
  id: z.string().min(1),
  quoteId: z.string().min(1),
  versionNumber: z.number().int().positive(),
  label: z.string(),
  note: z.string(),
  source: z.enum(['manual', 'export', 'restore']),
  snapshot: quoteDocumentSchema,
  createdAt: z.string(),
})

