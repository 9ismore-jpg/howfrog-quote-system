import { create } from 'zustand'
import { createDefaultQuote } from '../domain/defaultQuote'
import type {
  PhaseWeights,
  QuoteCategory,
  QuoteDocument,
  QuoteItem,
  QuotePhase,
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
  replaceWithNewQuote: () => void
  updateQuote: (updater: (quote: QuoteDocument) => QuoteDocument) => void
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
  undo: () => void
  redo: () => void
  setSaveState: (saveState: SaveState, savedAt?: string) => void
}

const HISTORY_LIMIT = 80

function cloneQuote(quote: QuoteDocument): QuoteDocument {
  return structuredClone(quote)
}

function withUpdatedAt(quote: QuoteDocument): QuoteDocument {
  return {
    ...quote,
    updatedAt: new Date().toISOString(),
  }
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
      quote: cloneQuote(quote),
      past: [],
      future: [],
      saveState: 'saved',
      lastSavedAt: new Date().toISOString(),
    }),

  replaceWithNewQuote: () =>
    set((state) => ({
      quote: createDefaultQuote(),
      past: [...state.past, cloneQuote(state.quote)].slice(-HISTORY_LIMIT),
      future: [],
      saveState: 'idle',
      lastSavedAt: null,
    })),

  updateQuote: (updater) =>
    set((state) => ({
      quote: withUpdatedAt(updater(cloneQuote(state.quote))),
      past: [...state.past, cloneQuote(state.quote)].slice(-HISTORY_LIMIT),
      future: [],
      saveState: 'idle',
    })),

  setPhaseWeight: (phase, basisPoints) =>
    set((state) => ({
      quote: withUpdatedAt({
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
        quote: withUpdatedAt({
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
      quote: withUpdatedAt({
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
      quote: withUpdatedAt({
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
      quote: withUpdatedAt({
        ...state.quote,
        categories: moveEntry(state.quote.categories, categoryId, direction),
      }),
      past: [...state.past, cloneQuote(state.quote)].slice(-HISTORY_LIMIT),
      future: [],
      saveState: 'idle',
    })),

  addItem: (categoryId) =>
    set((state) => ({
      quote: withUpdatedAt({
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
      quote: withUpdatedAt({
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
      quote: withUpdatedAt({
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
      quote: withUpdatedAt({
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

  undo: () =>
    set((state) => {
      const previous = state.past.at(-1)
      if (!previous) return state
      return {
        quote: cloneQuote(previous),
        past: state.past.slice(0, -1),
        future: [cloneQuote(state.quote), ...state.future].slice(0, HISTORY_LIMIT),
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
