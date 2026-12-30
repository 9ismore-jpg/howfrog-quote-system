import type { ComponentType } from 'react'
import { resolveEffectiveTotal } from '../domain/lineItems'
import type {
  HeaderLogoColor,
  HeaderLogoStyle,
  LineItemsSummary,
  QuoteAllocation,
  QuoteDocument,
  QuotePhase,
  QuotePhotoOverlay,
  QuoteTerm,
  RetroAsciiConfig,
} from '../domain/types'
import {
  DEFAULT_HEADER_LOGO_COLOR,
  DEFAULT_HEADER_LOGO_STYLE,
  DEFAULT_ISSUER_NAME,
} from './brandLogos'
import {
  resolvePhotoOverlay,
  resolveRetroAsciiConfig,
} from './v3/asciiPresets'

export type TemplateThemeMode = 'light' | 'dark'
export type QuoteBrandMode = 'howfrog' | 'text-only'

export interface BrandAssets {
  markLime: string
  wordmarkDark: string
  wordmarkWhite: string
  wordmarkLime: string
  scriptDark: string
  scriptWhite: string
}

export interface RenderLineRow {
  id: string
  indexLabel: string
  qtyLabel: string
  titleZh: string
  titleEn?: string
  subtitle?: string
  unitPriceCents?: number
  unitLabel?: string
  shareLabel?: string
  amountCents: number
}

export interface QuoteRenderModel {
  brandMode: QuoteBrandMode
  mode: QuoteDocument['mode']
  docNo: string
  issueDate: string
  issueDateSlash: string
  validLabel: string
  clientName: string
  projectName: string
  issuerName: string
  headerLogoStyle: HeaderLogoStyle
  headerLogoColor: HeaderLogoColor
  taxRatePercentText: string
  rows: RenderLineRow[]
  preTaxTotalCents: number
  taxTotalCents: number
  calculatedInclusiveTotalCents: number
  inclusiveTotalCents: number
  isPackageOverride: boolean
  packageAdjustmentCents: number
  showPackageAdjustment: boolean
  terms: QuoteTerm[]
  notes: string
  showClientSign: boolean
  photoOverlay: QuotePhotoOverlay
  retroAscii: RetroAsciiConfig
}

export interface QuoteTemplateProps {
  model: QuoteRenderModel
  assets: BrandAssets
  theme: TemplateThemeMode
  previewScale?: number
  onPhotoChange?: (patch: Partial<QuotePhotoOverlay>) => void
  onRequestPhotoUpload?: () => void
}

export interface QuoteTemplateDefinition {
  id: string
  version: 'v2' | 'v3' | 'v4'
  group: string
  label: string
  shortLabel: string
  theme: TemplateThemeMode
  swatch: string
  Component: ComponentType<QuoteTemplateProps>
}

const phaseLabels: Record<QuotePhase, string> = {
  early: '前期',
  middle: '中期',
  late: '后期',
}

export function formatMoneyCents(cents: number): string {
  return (cents / 100).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

export function formatSignedMoneyCents(cents: number): string {
  const sign = cents < 0 ? '-' : '+'
  return `${sign}¥ ${formatMoneyCents(Math.abs(cents))}`
}

export function buildQuoteRenderModel(
  quote: QuoteDocument,
  allocation: QuoteAllocation,
  lineSummary: LineItemsSummary,
  options: { brandMode?: QuoteBrandMode } = {},
): QuoteRenderModel {
  const brandMode: QuoteBrandMode = options.brandMode ?? 'howfrog'
  const taxPct = Number((quote.taxRateBps / 100).toFixed(2))
  const taxRatePercentText = Number.isInteger(taxPct)
    ? String(taxPct)
    : String(taxPct)
  const validLabel =
    quote.metadata.validLabel?.trim() ||
    (quote.metadata.validUntil ? `至 ${quote.metadata.validUntil}` : '3 个工作日')
  const issuerName =
    brandMode === 'text-only'
      ? (quote.metadata.issuerName ?? '').trim()
      : (quote.metadata.issuerName ?? DEFAULT_ISSUER_NAME)
  const headerLogoStyle = quote.headerLogoStyle ?? DEFAULT_HEADER_LOGO_STYLE
  const headerLogoColor = quote.headerLogoColor ?? DEFAULT_HEADER_LOGO_COLOR
  const photoOverlay = resolvePhotoOverlay(quote.photoOverlay)
  const retroAscii = resolveRetroAsciiConfig(quote.retroAscii)

  if (quote.mode === 'items') {
    const rows: RenderLineRow[] = lineSummary.rows.map((row, idx) => ({
      id: row.id,
      indexLabel: String(idx + 1).padStart(2, '0'),
      qtyLabel: `${row.qty} ${row.unit}`.trim(),
      titleZh: row.titleZh || '未命名项目',
      titleEn: row.titleEn || undefined,
      unitPriceCents: row.unitPriceCents,
      unitLabel: row.unit || '个',
      amountCents: row.amountCents,
    }))
    const effective = resolveEffectiveTotal(
      lineSummary.inclusiveTotalCents,
      quote.packageTotalCents,
    )
    return {
      brandMode,
      mode: quote.mode,
      docNo: quote.metadata.quoteNumber,
      issueDate: quote.metadata.quoteDate,
      issueDateSlash: quote.metadata.quoteDate.replaceAll('-', ' / '),
      validLabel,
      clientName: quote.metadata.customerName || '—',
      projectName: quote.metadata.projectName || '—',
      issuerName,
      headerLogoStyle,
      headerLogoColor,
      taxRatePercentText,
      rows,
      preTaxTotalCents: lineSummary.preTaxTotalCents,
      taxTotalCents: lineSummary.taxTotalCents,
      calculatedInclusiveTotalCents: effective.calculatedInclusiveTotalCents,
      inclusiveTotalCents: effective.inclusiveTotalCents,
      isPackageOverride: effective.isPackageOverride,
      packageAdjustmentCents: effective.packageAdjustmentCents,
      showPackageAdjustment: quote.showPackageAdjustment ?? true,
      terms: quote.terms ?? [],
      notes: quote.metadata.notes,
      showClientSign: quote.showClientSign ?? true,
      photoOverlay,
      retroAscii,
    }
  }

  const categoryById = new Map(
    quote.categories.map((category) => [category.id, category]),
  )
  const rows: RenderLineRow[] = allocation.categories.map((allocated, idx) => {
    const category = categoryById.get(allocated.categoryId)
    const phaseText = category ? phaseLabels[category.phase] : ''
    const subNames = category
      ? category.items
          .map((item) => item.name)
          .filter(Boolean)
          .join(' · ')
      : ''
    return {
      id: allocated.categoryId,
      indexLabel: String(idx + 1).padStart(2, '0'),
      qtyLabel: phaseText,
      titleZh: category?.name || '未命名工序',
      subtitle: subNames || undefined,
      shareLabel: `${(allocated.percentageBps / 100).toFixed(1)}%`,
      amountCents: allocated.preTaxCents,
    }
  })

  const effective = resolveEffectiveTotal(
    allocation.inclusiveTotalCents,
    quote.packageTotalCents,
  )

  return {
    brandMode,
    mode: quote.mode,
    docNo: quote.metadata.quoteNumber,
    issueDate: quote.metadata.quoteDate,
    issueDateSlash: quote.metadata.quoteDate.replaceAll('-', ' / '),
    validLabel,
    clientName: quote.metadata.customerName || '—',
    projectName: quote.metadata.projectName || '—',
    issuerName,
    headerLogoStyle,
    headerLogoColor,
    taxRatePercentText,
    rows,
    preTaxTotalCents: allocation.preTaxTotalCents,
    taxTotalCents: allocation.taxTotalCents,
    calculatedInclusiveTotalCents: effective.calculatedInclusiveTotalCents,
    inclusiveTotalCents: effective.inclusiveTotalCents,
    isPackageOverride: effective.isPackageOverride,
    packageAdjustmentCents: effective.packageAdjustmentCents,
    showPackageAdjustment: quote.showPackageAdjustment ?? true,
    terms: quote.terms ?? [],
    notes: quote.metadata.notes,
    showClientSign: quote.showClientSign ?? true,
    photoOverlay,
    retroAscii,
  }
}
