import type { BrandAssets, QuoteTemplateDefinition } from './types'
import { LayoutAReceipt } from './v2/LayoutAReceipt'
import { LayoutBTerminal } from './v2/LayoutBTerminal'
import { LayoutCVintageLedger } from './v3/LayoutCVintageLedger'
import { LayoutDRetroAscii } from './v3/LayoutDRetroAscii'

/**
 * Extensible Visual Template Registry.
 * Future V3 / V4 visual layouts can be added as new modules under `src/templates/v3/`
 * or `src/templates/v4/` and registered right here without modifying pricing or storage logic.
 */
export const DEFAULT_TEMPLATE_ID = 'v2-a-light'

export const QUOTE_TEMPLATES: QuoteTemplateDefinition[] = [
  {
    id: 'v2-a-light',
    version: 'v2',
    group: '版式 A · 票据风',
    label: '版式 A · 浅色',
    shortLabel: 'A 浅',
    theme: 'light',
    swatch: '#FCFCFA',
    Component: LayoutAReceipt,
  },
  {
    id: 'v2-a-dark',
    version: 'v2',
    group: '版式 A · 票据风',
    label: '版式 A · 深色',
    shortLabel: 'A 深',
    theme: 'dark',
    swatch: '#171716',
    Component: LayoutAReceipt,
  },
  {
    id: 'v2-b-light',
    version: 'v2',
    group: '版式 B · 终端风',
    label: '版式 B · 浅色',
    shortLabel: 'B 浅',
    theme: 'light',
    swatch: '#F8F9F5',
    Component: LayoutBTerminal,
  },
  {
    id: 'v2-b-dark',
    version: 'v2',
    group: '版式 B · 终端风',
    label: '版式 B · 深色',
    shortLabel: 'B 深',
    theme: 'dark',
    swatch: '#0C0C0B',
    Component: LayoutBTerminal,
  },
  {
    id: 'v3-c-vintage',
    version: 'v3',
    group: '版式 C · 复古联单',
    label: '版式 C · 复古',
    shortLabel: 'C 复古',
    theme: 'light',
    swatch: '#C44536',
    Component: LayoutCVintageLedger,
  },
  {
    id: 'v3-d-retro',
    version: 'v3',
    group: '版式 D · 代码 UI',
    label: '版式 D · 代码',
    shortLabel: 'D 代码',
    theme: 'light',
    swatch: '#DCFF45',
    Component: LayoutDRetroAscii,
  },
]

export function getTemplateById(
  templateId?: string,
): QuoteTemplateDefinition {
  return (
    QUOTE_TEMPLATES.find((entry) => entry.id === templateId) ??
    QUOTE_TEMPLATES[0]
  )
}

export function resolveBrandAssets(baseUrl = '/'): BrandAssets {
  const prefix = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`
  return {
    markLime: `${prefix}brand/mark_lime.png`,
    wordmarkDark: `${prefix}brand/wordmark_dark.png`,
    wordmarkWhite: `${prefix}brand/wordmark_white.png`,
    wordmarkLime: `${prefix}brand/wordmark_lime.png`,
    scriptDark: `${prefix}brand/script_dark.png`,
    scriptWhite: `${prefix}brand/script_white.png`,
  }
}
