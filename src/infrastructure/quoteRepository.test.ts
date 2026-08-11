import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { QuoteDocument } from '../domain/types'
import { createQuoteDatabase, type QuoteDatabase } from './database'
import { createQuoteRepository, type QuoteRepository } from './quoteRepository'

function sampleQuote(
  id = 'quote_test',
  overrides: Partial<QuoteDocument> = {},
): QuoteDocument {
  return {
    schemaVersion: 1,
    id,
    mode: 'quick',
    status: 'draft',
    metadata: {
      projectName: '测试项目',
      customerName: '测试客户',
      quoteNumber: 'HF-20260811-001',
      quoteDate: '2026-08-11',
      validUntil: '2026-09-10',
      currency: 'CNY',
      notes: '',
    },
    totalCents: 10_000_000,
    moneyBasis: 'tax-inclusive',
    taxRateBps: 600,
    phaseWeights: {
      early: 2000,
      middle: 5500,
      late: 2500,
    },
    creativeBias: 0,
    compensationScope: 'all',
    roundingUnitYuan: 1,
    categories: [
      {
        id: 'category_1',
        name: '前期策划',
        enabled: true,
        phase: 'early',
        baseWeight: 100,
        creativeScore: 0.8,
        percentageLockBps: null,
        amountLockCents: null,
        items: [
          {
            id: 'item_1',
            name: '脚本',
            weight: 100,
            amountLockCents: null,
          },
        ],
      },
    ],
    createdAt: '2026-08-11T01:00:00.000Z',
    updatedAt: '2026-08-11T01:00:00.000Z',
    ...overrides,
  }
}

describe('QuoteRepository', () => {
  let database: QuoteDatabase
  let repository: QuoteRepository

  beforeEach(() => {
    database = createQuoteDatabase(
      `frog-quote-test-${crypto.randomUUID()}`,
    )
    repository = createQuoteRepository(database)
  })

  afterEach(async () => {
    database.close()
    await database.delete()
  })

  it('saves, gets, lists and deletes quotes with cascading versions', async () => {
    const older = sampleQuote('quote_older')
    const newer = sampleQuote('quote_newer', {
      updatedAt: '2026-08-11T02:00:00.000Z',
      metadata: {
        ...sampleQuote().metadata,
        projectName: '更新的项目',
        quoteNumber: 'HF-20260811-002',
      },
    })

    await repository.save(older)
    await repository.save(newer)
    await repository.createVersion(newer, { label: '初始版本' })

    await expect(repository.get(newer.id)).resolves.toEqual(newer)
    await expect(repository.list()).resolves.toEqual([
      expect.objectContaining({
        id: newer.id,
        projectName: '更新的项目',
        versionCount: 1,
      }),
      expect.objectContaining({
        id: older.id,
        versionCount: 0,
      }),
    ])

    await expect(repository.delete(newer.id)).resolves.toBe(true)
    await expect(repository.get(newer.id)).resolves.toBeUndefined()
    await expect(repository.listVersions(newer.id)).resolves.toEqual([])
    await expect(repository.delete('missing')).resolves.toBe(false)
  })

  it('creates immutable versions and restores an old snapshot as a new version', async () => {
    const first = sampleQuote()
    const versionOne = await repository.createVersion(first, {
      label: '初始报价',
      createdAt: '2026-08-11T01:10:00.000Z',
    })
    const second = {
      ...first,
      totalCents: 12_000_000,
      updatedAt: '2026-08-11T02:00:00.000Z',
    }
    const versionTwo = await repository.createVersion(second, {
      label: '客户调整',
      createdAt: '2026-08-11T02:10:00.000Z',
    })

    expect(versionOne.versionNumber).toBe(1)
    expect(versionTwo.versionNumber).toBe(2)
    expect(versionOne.snapshot.totalCents).toBe(10_000_000)

    const restored = await repository.restore(versionOne.id, {
      restoredAt: '2026-08-11T03:00:00.000Z',
    })

    expect(restored.quote.totalCents).toBe(10_000_000)
    expect(restored.quote.createdAt).toBe(first.createdAt)
    expect(restored.quote.updatedAt).toBe('2026-08-11T03:00:00.000Z')
    expect(restored.version).toEqual(
      expect.objectContaining({
        versionNumber: 3,
        source: 'restore',
        label: '恢复至 V1',
      }),
    )

    const versions = await repository.listVersions(first.id)
    expect(versions.map((version) => version.versionNumber)).toEqual([
      3, 2, 1,
    ])
    await expect(repository.get(first.id)).resolves.toEqual(restored.quote)
  })
})

