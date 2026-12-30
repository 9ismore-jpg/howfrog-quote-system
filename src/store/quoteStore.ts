import { create } from 'zustand'
import {
  createDefaultQuote,
  type CreateDefaultQuoteOptions,
} from '../domain/defaultQuote'
import {
  computeLineItemsSummary,
  createDefaultLineItems,
  createDefaultTerms,
  reverseSolveLineItemPrices,
} from '../domain/lineItems'
import {
  DEFAULT_HEADER_LOGO_COLOR,
  DEFAULT_HEADER_LOGO_STYLE,
  DEFAULT_ISSUER_NAME,
  coerceLogoColorForTheme,
} from '../templates/brandLogos'
import { getTemplateById } from '../templates/registry'
import {
  DEFAULT_PHOTO_OVERLAY,
  resolvePhotoOverlay,
  resolveRetroAsciiConfig,
} from '../templates/v3/asciiPresets'
import type {
  HeaderLogoColor,
  HeaderLogoStyle,
  LineQuoteItem,
  PhaseWeights,
  QuoteCategory,
  QuoteDocument,
  QuoteItem,
  QuotePhase,
  QuotePhotoOverlay,
  QuoteTerm,
  RetroAsciiConfig,
} from '../domain/types'
import { createId } from '../lib/id'

type SaveState = 'idle' | 'saving' | 'saved' | 'error'

interface QuoteStore {
  quote: QuoteDocument
  past: QuoteDocument[]
  future: QuoteDocument[]
  saveState: SaveState
  lastSavedAt: string | null
  setQuote: (quote: QuoteDocument) => void
  replaceWithNewQuote: (options?: CreateDefaultQuoteOptions) => QuoteDocument
  updateQuote: (updater: (quote: QuoteDocument) => QuoteDocument) => void
  setTemplateId: (templateId: string) => { autoAdjustedColor?: HeaderLogoColor }
  setHeaderLogoStyle: (style: HeaderLogoStyle) => void
  setHeaderLogoColor: (color: HeaderLogoColor) => void
  updatePhotoOverlay: (
    patch: Partial<QuotePhotoOverlay>,
    options?: { recordHistory?: boolean },
  ) => void
  resetPhotoOverlayLayout: () => void
  updateRetroAscii: (patch: Partial<RetroAsciiConfig>) => void
  setPhaseWeight: (phase: QuotePhase, basisPoints: number) => void
  addCategory: () => void
  updateCategory: (categoryId: string, patch: Partial<QuoteCategory>) => void
  removeCategory: (categoryId: string) => void
  moveCategory: (categoryId: string, direction: -1 | 1) => void
  addItem: (categoryId: string) => void
  updateItem: (
    categoryId: string,
    itemId: string,
    patch: Partial<QuoteItem>,
  ) => void
  removeItem: (categoryId: string, itemId: string) => void
  moveItem: (categoryId: string, itemId: string, direction: -1 | 1) => void
  addLineItem: () => void
  updateLineItem: (itemId: string, patch: Partial<LineQuoteItem>) => void
  removeLineItem: (itemId: string) => void
  moveLineItem: (itemId: string, direction: -1 | 1) => void
  reverseSolveLineItems: (targetInclusiveCents: number) => void
  setPackageTotal: (packageTotalCents: number | null) => void
  setShowPackageAdjustment: (show: boolean) => void
  addTerm: () => void
  updateTerm: (termId: string, patch: Partial<QuoteTerm>) => void
  removeTerm: (termId: string) => void
  resetTerms: (brandMode?: 'howfrog' | 'text-only') => void
  undo: () => void
  redo: () => void
  setSaveState: (saveState: SaveState, savedAt?: string) => void
}

const HISTORY_LIMIT = 80

function cloneQuote(quote: QuoteDocument): QuoteDocument {
  return structuredClone(quote)
}

function hydrateQuoteDefaults(quote: QuoteDocument): QuoteDocument {
  const cloned = cloneQuote(quote)
  const template = getTemplateById(cloned.templateId)
  const safeColor = coerceLogoColorForTheme(
    cloned.headerLogoColor,
    template.theme,
  ).color
  return {
    ...cloned,
    quoteTitle: cloned.quoteTitle?.trim() || '初版报价',
    templateId: cloned.templateId ?? 'v2-a-light',
    headerLogoStyle: cloned.headerLogoStyle ?? DEFAULT_HEADER_LOGO_STYLE,
    headerLogoColor: safeColor ?? DEFAULT_HEADER_LOGO_COLOR,
    showClientSign: cloned.showClientSign ?? true,
    metadata: {
      ...cloned.metadata,
      issuerName: cloned.metadata.issuerName ?? DEFAULT_ISSUER_NAME,
    },
    lineItems:
      cloned.lineItems && cloned.lineItems.length > 0
        ? cloned.lineItems
        : createDefaultLineItems(),
    terms: cloned.terms ?? createDefaultTerms(),
  }
}

function withSyncedTotals(quote: QuoteDocument): QuoteDocument {
  const updated: QuoteDocument = {
    ...quote,
    updatedAt: new Date().toISOString(),
  }
  if (updated.mode === 'items') {
    const summary = computeLineItemsSummary(updated)
    updated.totalCents =
      typeof updated.packageTotalCents === 'number' &&
      Number.isFinite(updated.packageTotalCents) &&
      updated.packageTotalCents >= 0
        ? Math.round(updated.packageTotalCents)
        : summary.inclusiveTotalCents
  }
  return updated
}

function rebalancePhaseWeights(
  weights: PhaseWeights,
  phase: QuotePhase,
  requested: number,
): PhaseWeights {
  const nextValue = Math.max(0, Math.min(10_000, Math.round(requested)))
  const otherPhases = (['early', 'middle', 'late'] as QuotePhase[]).filter(
    (item) => item !== phase,
  )
  const remaining = 10_000 - nextValue
  const otherTotal = otherPhases.reduce((sum, item) => sum + weights[item], 0)

  const first =
    otherTotal === 0
      ? Math.round(remaining / 2)
      : Math.round((remaining * weights[otherPhases[0]]) / otherTotal)
  const second = remaining - first

  return {
    ...weights,
    [phase]: nextValue,
    [otherPhases[0]]: first,
    [otherPhases[1]]: second,
  }
}

function moveEntry<T extends { id: string }>(
  entries: T[],
  id: string,
  direction: -1 | 1,
): T[] {
  const index = entries.findIndex((entry) => entry.id === id)
  const target = index + direction
  if (index < 0 || target < 0 || target >= entries.length) return entries

  const next = [...entries]
  const [entry] = next.splice(index, 1)
  next.splice(target, 0, entry)
  return next
}

export const useQuoteStore = create<QuoteStore>((set) => ({
  quote: createDefaultQuote(),
  past: [],
  future: [],
  saveState: 'idle',
  lastSavedAt: null,

  setQuote: (quote) =>
    set({
      quote: hydrateQuoteDefaults(quote),
      past: [],
      future: [],
      saveState: 'saved',
      lastSavedAt: new Date().toISOString(),
    }),

  replaceWithNewQuote: (options) => {
    const fresh = createDefaultQuote(options)
    set((state) => ({
      quote: fresh,
      past: [...state.past, cloneQuote(state.quote)].slice(-HISTORY_LIMIT),
      future: [],
      saveState: 'idle',
      lastSavedAt: null,
    }))
    return fresh
  },

  updateQuote: (updater) =>
    set((state) => ({
      quote: withSyncedTotals(updater(cloneQuote(state.quote))),
      past: [...state.past, cloneQuote(state.quote)].slice(-HISTORY_LIMIT),
      future: [],
      saveState: 'idle',
    })),

  setTemplateId: (templateId) => {
    let autoAdjustedColor: HeaderLogoColor | undefined
    set((state) => {
      const nextTemplate = getTemplateById(templateId)
      const coerced = coerceLogoColorForTheme(
        state.quote.headerLogoColor,
        nextTemplate.theme,
      )
      if (coerced.autoAdjusted) {
        autoAdjustedColor = coerced.color
      }
      return {
        quote: withSyncedTotals({
          ...state.quote,
          templateId,
          headerLogoColor: coerced.color,
        }),
        saveState: 'idle',
      }
    })
    return { autoAdjustedColor }
  },

  setHeaderLogoStyle: (headerLogoStyle) =>
    set((state) => ({
      quote: withSyncedTotals({
        ...state.quote,
        headerLogoStyle,
      }),
      saveState: 'idle',
    })),

  setHeaderLogoColor: (headerLogoColor) =>
    set((state) => {
      const activeTemplate = getTemplateById(state.quote.templateId)
      const coerced = coerceLogoColorForTheme(
        headerLogoColor,
        activeTemplate.theme,
      )
      return {
        quote: withSyncedTotals({
          ...state.quote,
          headerLogoColor: coerced.color,
        }),
        saveState: 'idle',
      }
    }),

  updatePhotoOverlay: (patch, options = {}) =>
    set((state) => {
      const current = resolvePhotoOverlay(state.quote.photoOverlay)
      const next = resolvePhotoOverlay({ ...current, ...patch })
      return {
        quote: withSyncedTotals({
          ...state.quote,
          photoOverlay: next,
        }),
        ...(options.recordHistory
          ? {
              past: [...state.past, cloneQuote(state.quote)].slice(
                -HISTORY_LIMIT,
              ),
              future: [],
            }
          : {}),
        saveState: 'idle',
      }
    }),

  resetPhotoOverlayLayout: () =>
    set((state) => {
      const current = resolvePhotoOverlay(state.quote.photoOverlay)
      return {
        quote: withSyncedTotals({
          ...state.quote,
          photoOverlay: {
            ...current,
            x: DEFAULT_PHOTO_OVERLAY.x,
            y: DEFAULT_PHOTO_OVERLAY.y,
            width: DEFAULT_PHOTO_OVERLAY.width,
            rotation: 0,
            visible: true,
          },
        }),
        saveState: 'idle',
      }
    }),

  updateRetroAscii: (patch) =>
    set((state) => {
      const current = resolveRetroAsciiConfig(state.quote.retroAscii)
      return {
        quote: withSyncedTotals({
          ...state.quote,
          retroAscii: resolveRetroAsciiConfig({ ...current, ...patch }),
        }),
        saveState: 'idle',
      }
    }),

  setPhaseWeight: (phase, basisPoints) =>
    set((state) => ({
      quote: withSyncedTotals({
        ...state.quote,
        phaseWeights: rebalancePhaseWeights(
          state.quote.phaseWeights,
          phase,
          basisPoints,
        ),
      }),
      past: [...state.past, cloneQuote(state.quote)].slice(-HISTORY_LIMIT),
      future: [],
      saveState: 'idle',
    })),

  addCategory: () =>
    set((state) => {
      const category: QuoteCategory = {
        id: createId('category'),
        name: '新增分类',
        enabled: true,
        phase: 'middle',
        baseWeight: 20,
        creativeScore: 0.5,
        percentageLockBps: null,
        amountLockCents: null,
        items: [
          {
            id: createId('item'),
            name: '服务内容',
            weight: 100,
            amountLockCents: null,
          },
        ],
      }
      return {
        quote: withSyncedTotals({
          ...state.quote,
          categories: [...state.quote.categories, category],
        }),
        past: [...state.past, cloneQuote(state.quote)].slice(-HISTORY_LIMIT),
        future: [],
        saveState: 'idle',
      }
    }),

  updateCategory: (categoryId, patch) =>
    set((state) => ({
      quote: withSyncedTotals({
        ...state.quote,
        categories: state.quote.categories.map((category) =>
          category.id === categoryId ? { ...category, ...patch } : category,
        ),
      }),
      past: [...state.past, cloneQuote(state.quote)].slice(-HISTORY_LIMIT),
      future: [],
      saveState: 'idle',
    })),

  removeCategory: (categoryId) =>
    set((state) => ({
      quote: withSyncedTotals({
        ...state.quote,
        categories: state.quote.categories.filter(
          (category) => category.id !== categoryId,
        ),
      }),
      past: [...state.past, cloneQuote(state.quote)].slice(-HISTORY_LIMIT),
      future: [],
      saveState: 'idle',
    })),

  moveCategory: (categoryId, direction) =>
    set((state) => ({
      quote: withSyncedTotals({
        ...state.quote,
        categories: moveEntry(state.quote.categories, categoryId, direction),
      }),
      past: [...state.past, cloneQuote(state.quote)].slice(-HISTORY_LIMIT),
      future: [],
      saveState: 'idle',
    })),

  addItem: (categoryId) =>
    set((state) => ({
      quote: withSyncedTotals({
        ...state.quote,
        categories: state.quote.categories.map((category) =>
          category.id === categoryId
            ? {
                ...category,
                items: [
                  ...category.items,
                  {
                    id: createId('item'),
                    name: '新增细项',
                    weight: 20,
                    amountLockCents: null,
                  },
                ],
              }
            : category,
        ),
      }),
      past: [...state.past, cloneQuote(state.quote)].slice(-HISTORY_LIMIT),
      future: [],
      saveState: 'idle',
    })),

  updateItem: (categoryId, itemId, patch) =>
    set((state) => ({
      quote: withSyncedTotals({
        ...state.quote,
        categories: state.quote.categories.map((category) =>
          category.id === categoryId
            ? {
                ...category,
                items: category.items.map((item) =>
                  item.id === itemId ? { ...item, ...patch } : item,
                ),
              }
            : category,
        ),
      }),
      past: [...state.past, cloneQuote(state.quote)].slice(-HISTORY_LIMIT),
      future: [],
      saveState: 'idle',
    })),

  removeItem: (categoryId, itemId) =>
    set((state) => ({
      quote: withSyncedTotals({
        ...state.quote,
        categories: state.quote.categories.map((category) =>
          category.id === categoryId
            ? {
                ...category,
                items: category.items.filter((item) => item.id !== itemId),
              }
            : category,
        ),
      }),
      past: [...state.past, cloneQuote(state.quote)].slice(-HISTORY_LIMIT),
      future: [],
      saveState: 'idle',
    })),

  moveItem: (categoryId, itemId, direction) =>
    set((state) => ({
      quote: withSyncedTotals({
        ...state.quote,
        categories: state.quote.categories.map((category) =>
          category.id === categoryId
            ? {
                ...category,
                items: moveEntry(category.items, itemId, direction),
              }
            : category,
        ),
      }),
      past: [...state.past, cloneQuote(state.quote)].slice(-HISTORY_LIMIT),
      future: [],
      saveState: 'idle',
    })),

  addLineItem: () =>
    set((state) => {
      const current = state.quote.lineItems ?? []
      const nextItem: LineQuoteItem = {
        id: createId('line'),
        titleZh: '新增制作类目',
        titleEn: 'New Deliverable',
        qty: 1,
        unit: '个',
        unitPriceCents: 500_000,
      }
      return {
        quote: withSyncedTotals({
          ...state.quote,
          lineItems: [...current, nextItem],
        }),
        past: [...state.past, cloneQuote(state.quote)].slice(-HISTORY_LIMIT),
        future: [],
        saveState: 'idle',
      }
    }),

  updateLineItem: (itemId, patch) =>
    set((state) => {
      const current = state.quote.lineItems ?? []
      return {
        quote: withSyncedTotals({
          ...state.quote,
          lineItems: current.map((item) =>
            item.id === itemId ? { ...item, ...patch } : item,
          ),
        }),
        past: [...state.past, cloneQuote(state.quote)].slice(-HISTORY_LIMIT),
        future: [],
        saveState: 'idle',
      }
    }),

  removeLineItem: (itemId) =>
    set((state) => {
      const current = state.quote.lineItems ?? []
      return {
        quote: withSyncedTotals({
          ...state.quote,
          lineItems: current.filter((item) => item.id !== itemId),
        }),
        past: [...state.past, cloneQuote(state.quote)].slice(-HISTORY_LIMIT),
        future: [],
        saveState: 'idle',
      }
    }),

  moveLineItem: (itemId, direction) =>
    set((state) => {
      const current = state.quote.lineItems ?? []
      return {
        quote: withSyncedTotals({
          ...state.quote,
          lineItems: moveEntry(current, itemId, direction),
        }),
        past: [...state.past, cloneQuote(state.quote)].slice(-HISTORY_LIMIT),
        future: [],
        saveState: 'idle',
      }
    }),

  reverseSolveLineItems: (targetInclusiveCents) =>
    set((state) => {
      const current = state.quote.lineItems ?? []
      const solved = reverseSolveLineItemPrices(
        current,
        targetInclusiveCents,
        state.quote.taxRateBps,
      )
      return {
        quote: withSyncedTotals({
          ...state.quote,
          packageTotalCents: null,
          lineItems: solved,
        }),
        past: [...state.past, cloneQuote(state.quote)].slice(-HISTORY_LIMIT),
        future: [],
        saveState: 'idle',
      }
    }),

  setPackageTotal: (packageTotalCents) =>
    set((state) => {
      const normalized =
        packageTotalCents === null
          ? null
          : Math.max(0, Math.round(packageTotalCents))
      return {
        quote: withSyncedTotals({
          ...state.quote,
          packageTotalCents: normalized,
          showPackageAdjustment:
            state.quote.showPackageAdjustment ?? true,
        }),
        past: [...state.past, cloneQuote(state.quote)].slice(-HISTORY_LIMIT),
        future: [],
        saveState: 'idle',
      }
    }),

  setShowPackageAdjustment: (show) =>
    set((state) => ({
      quote: withSyncedTotals({
        ...state.quote,
        showPackageAdjustment: show,
      }),
      past: [...state.past, cloneQuote(state.quote)].slice(-HISTORY_LIMIT),
      future: [],
      saveState: 'idle',
    })),

  addTerm: () =>
    set((state) => {
      const current = state.quote.terms ?? []
      return {
        quote: withSyncedTotals({
          ...state.quote,
          terms: [
            ...current,
            { id: createId('term'), title: '补充说明', body: '填写具体条款内容。' },
          ],
        }),
        past: [...state.past, cloneQuote(state.quote)].slice(-HISTORY_LIMIT),
        future: [],
        saveState: 'idle',
      }
    }),

  updateTerm: (termId, patch) =>
    set((state) => {
      const current = state.quote.terms ?? []
      return {
        quote: withSyncedTotals({
          ...state.quote,
          terms: current.map((term) =>
            term.id === termId ? { ...term, ...patch } : term,
          ),
        }),
        past: [...state.past, cloneQuote(state.quote)].slice(-HISTORY_LIMIT),
        future: [],
        saveState: 'idle',
      }
    }),

  removeTerm: (termId) =>
    set((state) => {
      const current = state.quote.terms ?? []
      return {
        quote: withSyncedTotals({
          ...state.quote,
          terms: current.filter((term) => term.id !== termId),
        }),
        past: [...state.past, cloneQuote(state.quote)].slice(-HISTORY_LIMIT),
        future: [],
        saveState: 'idle',
      }
    }),

  resetTerms: (brandMode = 'howfrog') =>
    set((state) => ({
      quote: withSyncedTotals({
        ...state.quote,
        terms: createDefaultTerms(brandMode),
      }),
      past: [...state.past, cloneQuote(state.quote)].slice(-HISTORY_LIMIT),
      future: [],
      saveState: 'idle',
    })),

  undo: () =>
    set((state) => {
      const previous = state.past.at(-1)
      if (!previous) return state
      return {
        quote: cloneQuote(previous),
        past: state.past.slice(0, -1),
        future: [cloneQuote(state.quote), ...state.future].slice(
          0,
          HISTORY_LIMIT,
        ),
        saveState: 'idle',
      }
    }),

  redo: () =>
    set((state) => {
      const next = state.future[0]
      if (!next) return state
      return {
        quote: cloneQuote(next),
        past: [...state.past, cloneQuote(state.quote)].slice(-HISTORY_LIMIT),
        future: state.future.slice(1),
        saveState: 'idle',
      }
    }),

  setSaveState: (saveState, savedAt) =>
    set({
      saveState,
      lastSavedAt: savedAt ?? null,
    }),
}))
