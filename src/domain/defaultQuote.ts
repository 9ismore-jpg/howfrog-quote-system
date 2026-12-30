import { localDateString } from '../lib/date'
import { createId } from '../lib/id'
import {
  DEFAULT_HEADER_LOGO_COLOR,
  DEFAULT_HEADER_LOGO_STYLE,
  DEFAULT_ISSUER_NAME,
} from '../templates/brandLogos'
import {
  addWorkdays,
  createDefaultLineItems,
  createDefaultTerms,
} from './lineItems'
import type { QuoteCategory, QuoteDocument, QuoteItem, QuotePhase } from './types'

function item(name: string, weight: number): QuoteItem {
  return {
    id: createId('item'),
    name,
    weight,
    amountLockCents: null,
  }
}

function category(
  name: string,
  phase: QuotePhase,
  baseWeight: number,
  creativeScore: number,
  items: QuoteItem[],
): QuoteCategory {
  return {
    id: createId('category'),
    name,
    enabled: true,
    phase,
    baseWeight,
    creativeScore,
    percentageLockBps: null,
    amountLockCents: null,
    items,
  }
}

export interface CreateDefaultQuoteOptions {
  folderId?: string
  quoteTitle?: string
  projectName?: string
  customerName?: string
  quoteNumber?: string
  brandMode?: 'howfrog' | 'text-only'
  issuerName?: string
}

export function deriveNextIterationNumber(
  baseQuoteNumber: string,
  siblingCount: number,
): string {
  const cleaned = baseQuoteNumber.trim()
  if (!cleaned) {
    const today = localDateString(new Date()).replaceAll('-', '')
    return `HF-${today}-${String(siblingCount + 1).padStart(3, '0')}`
  }
  const suffixMatch = cleaned.match(/^(.*)-V(\d+)$/i)
  if (suffixMatch) {
    const prefix = suffixMatch[1]
    const nextNum = Math.max(Number(suffixMatch[2]) + 1, siblingCount + 1)
    return `${prefix}-V${nextNum}`
  }
  return `${cleaned}-V${siblingCount + 1}`
}

export function createIteratedQuote(
  source: QuoteDocument,
  options: {
    folderId: string
    quoteTitle: string
    siblingCount: number
  },
): QuoteDocument {
  const cloned = structuredClone(source)
  const now = new Date()
  const timestamp = now.toISOString()
  const quoteDate = localDateString(now)
  const validUntil = addWorkdays(quoteDate, 3)

  return {
    ...cloned,
    id: createId('quote'),
    folderId: options.folderId,
    quoteTitle: options.quoteTitle.trim() || `V${options.siblingCount + 1} 报价单`,
    status: 'draft',
    metadata: {
      ...cloned.metadata,
      quoteNumber: deriveNextIterationNumber(
        cloned.metadata.quoteNumber,
        options.siblingCount,
      ),
      quoteDate,
      validUntil,
      validLabel:
        cloned.metadata.validLabel && !cloned.metadata.validLabel.includes('3 个工作日')
          ? cloned.metadata.validLabel
          : `3 个工作日（至 ${validUntil}）`,
    },
    createdAt: timestamp,
    updatedAt: timestamp,
  }
}

export function createDefaultQuote(
  options: CreateDefaultQuoteOptions = {},
): QuoteDocument {
  const now = new Date()
  const quoteDate = localDateString(now)
  const validUntil = addWorkdays(quoteDate, 3)
  const timestamp = now.toISOString()
  const brandMode = options.brandMode ?? 'howfrog'
  const isExternal = brandMode === 'text-only'
  const defaultPrefix = isExternal ? 'QT' : 'HF'

  return {
    schemaVersion: 1,
    id: createId('quote'),
    ...(options.folderId ? { folderId: options.folderId } : {}),
    quoteTitle: options.quoteTitle?.trim() || '初版报价',
    mode: 'items',
    status: 'draft',
    templateId: 'v2-a-light',
    headerLogoStyle: DEFAULT_HEADER_LOGO_STYLE,
    headerLogoColor: DEFAULT_HEADER_LOGO_COLOR,
    showClientSign: true,
    ...(isExternal
      ? {
          retroAscii: {
            cardPreset: 'floppy' as const,
            customCardAscii: '',
            cardTitle: 'DISK_35.ASC',
            cardFooterLeft: '1.44MB // HD',
            bannerMode: 'wave' as const,
            bannerText: '',
          },
        }
      : {}),
    metadata: {
      projectName:
        options.projectName ??
        (isExternal ? '新项目报价单' : '动态影像与视觉海报制作'),
      customerName: options.customerName ?? '待填写客户名称',
      issuerName:
        options.issuerName !== undefined
          ? options.issuerName
          : isExternal
            ? ''
            : DEFAULT_ISSUER_NAME,
      quoteNumber:
        options.quoteNumber ??
        `${defaultPrefix}-${quoteDate.replaceAll('-', '')}-001`,
      quoteDate,
      validUntil,
      validLabel: `3 个工作日（至 ${validUntil}）`,
      currency: 'CNY',
      notes: '',
    },
    totalCents: isExternal ? 1_010_000 : 4_000_000,
    moneyBasis: 'tax-inclusive',
    taxRateBps: 100,
    phaseWeights: {
      early: 1800,
      middle: 5700,
      late: 2500,
    },
    creativeBias: 0,
    compensationScope: 'all',
    roundingUnitYuan: 1,
    lineItems: createDefaultLineItems(brandMode),
    terms: createDefaultTerms(brandMode),
    categories: [
      category('前期策划方案', 'early', 100, 0.9, [
        item('需求分析与沟通', 25),
        item('创意方案策划', 30),
        item('脚本撰写', 20),
        item('分镜头 / 故事板', 25),
      ]),
      category('中期 3D 制作', 'middle', 55, 0.25, [
        item('模型制作', 35),
        item('材质贴图', 25),
        item('场景搭建', 25),
        item('UV 与优化', 15),
      ]),
      category('中期动画制作', 'middle', 45, 0.7, [
        item('骨骼绑定', 20),
        item('角色动画', 30),
        item('场景动画', 25),
        item('特效制作', 25),
      ]),
      category('后期渲染', 'late', 60, 0.2, [
        item('灯光设计', 25),
        item('渲染输出', 35),
        item('后期合成', 25),
        item('调色处理', 15),
      ]),
      category('后期剪辑', 'late', 40, 0.65, [
        item('视频剪辑', 30),
        item('音效配乐', 25),
        item('字幕包装', 25),
        item('成片输出', 20),
      ]),
    ],
    createdAt: timestamp,
    updatedAt: timestamp,
  }
}
