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

export function createDefaultQuote(): QuoteDocument {
  const now = new Date()
  const quoteDate = localDateString(now)
  const validUntil = addWorkdays(quoteDate, 3)
  const timestamp = now.toISOString()

  return {
    schemaVersion: 1,
    id: createId('quote'),
    mode: 'items',
    status: 'draft',
    templateId: 'v2-a-light',
    headerLogoStyle: DEFAULT_HEADER_LOGO_STYLE,
    headerLogoColor: DEFAULT_HEADER_LOGO_COLOR,
    showClientSign: true,
    metadata: {
      projectName: '动态影像与视觉海报制作',
      customerName: '待填写客户名称',
      issuerName: DEFAULT_ISSUER_NAME,
      quoteNumber: `HF-${quoteDate.replaceAll('-', '')}-001`,
      quoteDate,
      validUntil,
      validLabel: `3 个工作日（至 ${validUntil}）`,
      currency: 'CNY',
      notes: '',
    },
    totalCents: 4_000_000,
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
    lineItems: createDefaultLineItems(),
    terms: createDefaultTerms(),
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
