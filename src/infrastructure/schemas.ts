import { z } from 'zod'
import type {
  ProjectFolder,
  QuoteDocument,
  QuoteVersion,
} from '../domain/types'

export const projectFolderSchema: z.ZodType<ProjectFolder> = z.object({
  id: z.string().min(1),
  name: z.string(),
  customerName: z.string(),
  notes: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
})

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

const lineQuoteItemSchema = z.object({
  id: z.string().min(1),
  titleZh: z.string(),
  titleEn: z.string(),
  qty: z.number().finite().nonnegative(),
  unit: z.string(),
  unitPriceCents: z.number().int().nonnegative(),
})

const quoteTermSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  body: z.string(),
})

const quotePhotoOverlaySchema = z.object({
  dataUrl: z.string(),
  x: z.number().finite(),
  y: z.number().finite(),
  width: z.number().finite().positive(),
  rotation: z.number().finite().optional(),
  caption: z.string(),
  visible: z.boolean(),
})

const retroAsciiConfigSchema = z.object({
  cardPreset: z.enum(['frog', 'floppy', 'disc', 'horse', 'frame', 'custom']),
  customCardAscii: z.string(),
  cardTitle: z.string(),
  cardFooterLeft: z.string(),
  bannerMode: z.enum(['wave', 'grid', 'text', 'custom', 'hidden']),
  bannerText: z.string(),
})

export const quoteDocumentSchema: z.ZodType<QuoteDocument> = z.object({
  schemaVersion: z.literal(1),
  id: z.string().min(1),
  folderId: z.string().min(1).optional(),
  quoteTitle: z.string().optional(),
  mode: z.enum(['items', 'quick', 'precise']),
  status: z.enum(['draft', 'sent', 'confirmed', 'void']),
  templateId: z.string().min(1).optional(),
  headerLogoStyle: z.enum(['droplets', 'frog', 'asterisk']).optional(),
  headerLogoColor: z.enum(['lime', 'white', 'black']).optional(),
  showClientSign: z.boolean().optional(),
  photoOverlay: quotePhotoOverlaySchema.optional(),
  retroAscii: retroAsciiConfigSchema.optional(),
  metadata: z.object({
    projectName: z.string(),
    customerName: z.string(),
    issuerName: z.string().optional(),
    quoteNumber: z.string(),
    quoteDate: z.string(),
    validUntil: z.string(),
    validLabel: z.string().optional(),
    currency: z.literal('CNY'),
    notes: z.string(),
  }),
  totalCents: z.number().int().nonnegative(),
  packageTotalCents: z.number().int().nonnegative().nullable().optional(),
  showPackageAdjustment: z.boolean().optional(),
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
  lineItems: z.array(lineQuoteItemSchema).optional(),
  terms: z.array(quoteTermSchema).optional(),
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
