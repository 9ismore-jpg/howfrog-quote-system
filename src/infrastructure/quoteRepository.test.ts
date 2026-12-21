import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createIteratedQuote } from '../domain/defaultQuote'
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

  it('manages project folders, multi-quote iterations, renaming, moving and cascading delete', async () => {
    const folderA = await repository.createProject({
      name: '阶跃 · 动态影像',
      customerName: '阶跃',
    })
    const folderB = await repository.createProject({
      name: 'B站跨年短片',
      customerName: 'B站',
    })

    const q1 = sampleQuote('quote_a1', {
      folderId: folderA.id,
      quoteTitle: '初版报价',
      totalCents: 4_000_000,
      updatedAt: '2026-12-21T01:00:00.000Z',
    })
    await repository.save(q1)

    const q2 = createIteratedQuote(q1, {
      folderId: folderA.id,
      quoteTitle: '二轮含3D增项',
      siblingCount: 1,
    })
    q2.totalCents = 5_200_000
    q2.updatedAt = '2026-12-21T02:00:00.000Z'
    await repository.save(q2)
    await repository.createVersion(q2, { label: '导出 PDF' })

    expect(q2.metadata.quoteNumber).toBe('HF-20260811-001-V2')

    const folders = await repository.listProjects()
    const summaryA = folders.find((f) => f.id === folderA.id)
    expect(summaryA).toEqual(
      expect.objectContaining({
        name: '阶跃 · 动态影像',
        quoteCount: 2,
        latestTotalCents: 5_200_000,
      }),
    )

    const quotesInA = await repository.listByFolder(folderA.id)
    expect(quotesInA.map((item) => item.quoteTitle)).toEqual([
      '二轮含3D增项',
      '初版报价',
    ])

    // Rename iteration
    const renamed = await repository.renameQuote(q2.id, '最终确认版')
    expect(renamed?.quoteTitle).toBe('最终确认版')

    // Move quote from A to B
    await repository.moveQuoteToFolder(q2.id, folderB.id)
    expect((await repository.listByFolder(folderA.id)).length).toBe(1)
    expect((await repository.listByFolder(folderB.id)).length).toBe(1)

    // Rename folder A
    const updatedA = await repository.updateProject(folderA.id, {
      name: '阶跃 · 2026冬季',
    })
    expect(updatedA.name).toBe('阶跃 · 2026冬季')

    // Cascade delete folder B removes moved quote and its versions
    await expect(repository.deleteProject(folderB.id)).resolves.toBe(true)
    await expect(repository.get(q2.id)).resolves.toBeUndefined()
    await expect(repository.listVersions(q2.id)).resolves.toEqual([])
  })

  it('upgrades a v1 database to v2 and groups legacy quotes into project folders', async () => {
    const dbName = `frog-quote-upgrade-${crypto.randomUUID()}`
    const legacyDb = new Dexie(dbName)
    legacyDb.version(1).stores({
      quotes:
        'id, updatedAt, createdAt, status, metadata.projectName, metadata.customerName, metadata.quoteNumber',
      versions:
        'id, quoteId, &[quoteId+versionNumber], createdAt, source',
    })
    await legacyDb.open()
    await legacyDb.table('quotes').bulkPut([
      sampleQuote('legacy_1', {
        metadata: {
          ...sampleQuote().metadata,
          projectName: '旧项目 Alpha',
          customerName: '客户甲',
        },
      }),
      sampleQuote('legacy_2', {
        metadata: {
          ...sampleQuote().metadata,
          projectName: '旧项目 Alpha',
          customerName: '客户甲',
          quoteNumber: 'HF-20260811-002',
        },
        updatedAt: '2026-08-12T01:00:00.000Z',
      }),
    ])
    await legacyDb.table('versions').put({
      id: 'version_legacy_manual',
      quoteId: 'legacy_2',
      versionNumber: 1,
      label: '10-15S片子报价',
      note: '调整片子时长',
      source: 'manual',
      snapshot: sampleQuote('legacy_2'),
      createdAt: '2026-08-12T01:00:00.000Z',
    })
    legacyDb.close()

    const upgradedDb = createQuoteDatabase(dbName)
    const upgradedRepo = createQuoteRepository(upgradedDb)
    try {
      const projects = await upgradedRepo.listProjects()
      expect(projects).toHaveLength(1)
      expect(projects[0]).toEqual(
        expect.objectContaining({
          name: '旧项目 Alpha',
          customerName: '客户甲',
          quoteCount: 2,
        }),
      )
      const inFolder = await upgradedRepo.listByFolder(projects[0].id)
      expect(inFolder).toHaveLength(2)
      expect(inFolder.find((q) => q.id === 'legacy_2')?.quoteTitle).toBe(
        '10-15S片子报价',
      )
      expect(inFolder.find((q) => q.id === 'legacy_1')?.quoteTitle).toBe(
        '初版报价',
      )
      // Legacy version history survives intact
      const preservedVersions = await upgradedRepo.listVersions('legacy_2')
      expect(preservedVersions).toHaveLength(1)
      expect(preservedVersions[0].label).toBe('10-15S片子报价')
    } finally {
      upgradedDb.close()
      await upgradedDb.delete()
    }
  })
})

