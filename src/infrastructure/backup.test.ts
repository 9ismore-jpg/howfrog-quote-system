import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createQuoteDatabase, type QuoteDatabase } from './database'
import {
  exportDatabaseBackup,
  importDatabaseBackup,
  parseQuoteImport,
  serializeBackup,
} from './backup'

describe('JSON backup and R14 migration', () => {
  let database: QuoteDatabase

  beforeEach(() => {
    database = createQuoteDatabase(
      `frog-quote-backup-test-${crypto.randomUUID()}`,
    )
  })

  afterEach(async () => {
    database.close()
    await database.delete()
  })

  it('migrates an R14 JSON payload into schemaVersion 1', async () => {
    const r14 = {
      _v: '4.2',
      total: 100000,
      taxRate: 0.06,
      proj: 'R14 项目',
      qDate: '2026-08-01',
      sp: { x: 0.25, y: -0.2 },
      cats: [
        {
          id: 'cat-a',
          name: '前期策划',
          on: true,
          lock: 20,
          bw: 20,
          phase: 'early',
          cb: 0.9,
          subs: [
            {
              id: 'item-a',
              name: '脚本',
              w: 100,
            },
          ],
        },
      ],
      schemes: [{ id: 'scheme-a' }],
    }

    const parsed = parseQuoteImport(JSON.stringify(r14))
    expect(parsed.migratedFrom).toBe('r14')
    expect(parsed.backup.quotes[0]).toEqual(
      expect.objectContaining({
        schemaVersion: 1,
        totalCents: 10_000_000,
        taxRateBps: 600,
      }),
    )
    expect(parsed.backup.quotes[0].categories[0]).toEqual(
      expect.objectContaining({
        phase: 'early',
        percentageLockBps: 2000,
      }),
    )
    expect(parsed.warnings[0]).toContain('方案模板')

    const result = await importDatabaseBackup(r14, {
      database,
      mode: 'replace',
    })
    expect(result.quoteCount).toBe(1)
    expect(result.migratedFrom).toBe('r14')
    await expect(database.quotes.count()).resolves.toBe(1)
  })

  it('round-trips a complete database backup', async () => {
    const parsed = parseQuoteImport({
      _v: '4.2',
      total: 88000,
      taxStr: '6',
      proj: '完整备份',
      qDate: '2026-08-11',
      cats: [],
    })
    await importDatabaseBackup(parsed.backup, {
      database,
      mode: 'replace',
    })

    const backup = await exportDatabaseBackup(
      database,
      '2026-08-11T04:00:00.000Z',
    )
    const serialized = serializeBackup(backup)
    const reparsed = parseQuoteImport(serialized)

    expect(reparsed.migratedFrom).toBe('backup-v1')
    expect(reparsed.backup.exportedAt).toBe(
      '2026-08-11T04:00:00.000Z',
    )
    expect(reparsed.backup.quotes[0].totalCents).toBe(8_800_000)
  })

  it('preserves project folders and quote titles in backup round-trip', async () => {
    const folder = {
      id: 'project_roundtrip',
      name: '阶跃 · 冬季战役',
      customerName: '阶跃',
      createdAt: '2026-12-21T01:00:00.000Z',
      updatedAt: '2026-12-21T01:00:00.000Z',
    }
    await database.projects.put(folder)
    const parsed = parseQuoteImport({
      _v: '4.2',
      total: 40000,
      taxStr: '1',
      proj: '阶跃 · 冬季战役',
      qDate: '2026-12-21',
      cats: [],
    })
    parsed.backup.quotes[0].folderId = folder.id
    parsed.backup.quotes[0].quoteTitle = '一轮方案'
    await database.quotes.put(parsed.backup.quotes[0])

    const exported = await exportDatabaseBackup(database)
    expect(exported.projects).toHaveLength(1)
    expect(exported.projects?.[0].name).toBe('阶跃 · 冬季战役')

    const serialized = serializeBackup(exported)
    await importDatabaseBackup(serialized, { database, mode: 'replace' })
    const restoredFolders = await database.projects.toArray()
    const restoredQuotes = await database.quotes.toArray()
    expect(restoredFolders).toHaveLength(1)
    expect(restoredQuotes[0].folderId).toBe(folder.id)
    expect(restoredQuotes[0].quoteTitle).toBe('一轮方案')
  })
})

