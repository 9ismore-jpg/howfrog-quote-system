export type QuoteMode = 'items' | 'quick' | 'precise'
export type HeaderLogoStyle = 'droplets' | 'frog' | 'asterisk'
export type HeaderLogoColor = 'lime' | 'white' | 'black'
export type AsciiCardPresetId =
  | 'frog'
  | 'floppy'
  | 'disc'
  | 'horse'
  | 'frame'
  | 'custom'
export type AsciiBannerMode = 'wave' | 'grid' | 'text' | 'custom' | 'hidden'
export type MoneyBasis = 'tax-inclusive' | 'pre-tax'

export interface QuotePhotoOverlay {
  dataUrl: string
  x: number
  y: number
  width: number
  rotation?: number
  caption: string
  visible: boolean
}

export interface RetroAsciiConfig {
  cardPreset: AsciiCardPresetId
  customCardAscii: string
  cardTitle: string
  cardFooterLeft: string
  bannerMode: AsciiBannerMode
  bannerText: string
}
export type QuotePhase = 'early' | 'middle' | 'late'
export type QuoteStatus = 'draft' | 'sent' | 'confirmed' | 'void'
export type CompensationScope = 'category' | 'phase' | 'all'
export type RoundingUnitYuan = 0.01 | 1 | 10 | 100 | 1000

export interface PhaseWeights {
  early: number
  middle: number
  late: number
}

export interface QuoteItem {
  id: string
  name: string
  weight: number
  amountLockCents: number | null
}

export interface QuoteCategory {
  id: string
  name: string
  enabled: boolean
  phase: QuotePhase
  baseWeight: number
  creativeScore: number
  percentageLockBps: number | null
  amountLockCents: number | null
  items: QuoteItem[]
}

export interface LineQuoteItem {
  id: string
  titleZh: string
  titleEn: string
  qty: number
  unit: string
  unitPriceCents: number
}

export interface QuoteTerm {
  id: string
  title: string
  body: string
}

export interface QuoteMetadata {
  projectName: string
  customerName: string
  issuerName?: string
  quoteNumber: string
  quoteDate: string
  validUntil: string
  validLabel?: string
  currency: 'CNY'
  notes: string
}

export interface ProjectFolder {
  id: string
  name: string
  customerName: string
  notes?: string
  createdAt: string
  updatedAt: string
}

export interface ProjectFolderSummary extends ProjectFolder {
  quoteCount: number
  latestTotalCents: number | null
  latestQuoteUpdatedAt: string
}

export interface QuoteDocument {
  schemaVersion: 1
  id: string
  folderId?: string
  quoteTitle?: string
  mode: QuoteMode
  status: QuoteStatus
  templateId?: string
  headerLogoStyle?: HeaderLogoStyle
  headerLogoColor?: HeaderLogoColor
  showClientSign?: boolean
  photoOverlay?: QuotePhotoOverlay
  retroAscii?: RetroAsciiConfig
  metadata: QuoteMetadata
  totalCents: number
  /** 整包打包价（含税，单位：分）。设置后覆写最终含税总价，不破坏各项明细单价。 */
  packageTotalCents?: number | null
  /** 启用整包打包价时是否在报价单正文显示取整差额行（默认 true）。 */
  showPackageAdjustment?: boolean
  moneyBasis: MoneyBasis
  taxRateBps: number
  phaseWeights: PhaseWeights
  creativeBias: number
  compensationScope: CompensationScope
  roundingUnitYuan: RoundingUnitYuan
  categories: QuoteCategory[]
  lineItems?: LineQuoteItem[]
  terms?: QuoteTerm[]
  createdAt: string
  updatedAt: string
}

export interface AllocatedItem {
  itemId: string
  categoryId: string
  inclusiveCents: number
  preTaxCents: number
  taxCents: number
  locked: boolean
  balancingRemainder: boolean
}

export interface AllocatedCategory {
  categoryId: string
  inclusiveCents: number
  preTaxCents: number
  taxCents: number
  percentageBps: number
  locked: boolean
  items: AllocatedItem[]
}

export interface AllocationIssue {
  code:
    | 'NO_ACTIVE_CATEGORY'
    | 'LOCKS_EXCEED_TOTAL'
    | 'LOCKED_SUM_MISMATCH'
    | 'ITEM_LOCKS_EXCEED_CATEGORY'
    | 'INVALID_WEIGHT'
    | 'NO_LINE_ITEM'
  message: string
  categoryId?: string
}

export interface QuoteAllocation {
  inclusiveTotalCents: number
  preTaxTotalCents: number
  taxTotalCents: number
  categories: AllocatedCategory[]
  issues: AllocationIssue[]
}

export interface ComputedLineRow extends LineQuoteItem {
  amountCents: number
}

export interface LineItemsSummary {
  rows: ComputedLineRow[]
  preTaxTotalCents: number
  taxTotalCents: number
  inclusiveTotalCents: number
  issues: AllocationIssue[]
}

export interface QuoteVersion {
  id: string
  quoteId: string
  versionNumber: number
  label: string
  note: string
  source: 'manual' | 'export' | 'restore'
  snapshot: QuoteDocument
  createdAt: string
}

export interface QuoteListRecord {
  id: string
  folderId?: string
  quoteTitle?: string
  projectName: string
  customerName: string
  quoteNumber: string
  status: QuoteStatus
  totalCents: number
  updatedAt: string
  versionCount: number
}
