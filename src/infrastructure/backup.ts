import { z } from 'zod'
import type {
  ProjectFolder,
  QuoteDocument,
  QuoteVersion,
} from '../domain/types'
import {
  getQuoteDatabase,
  type QuoteDatabase,
} from './database'
import { isR14QuoteData, migrateR14Quote } from './r14Migration'
import {
  projectFolderSchema,
  quoteDocumentSchema,
  quoteVersionSchema,
} from './schemas'

export const BACKUP_FORMAT = 'frog-quote-backup'
export const BACKUP_SCHEMA_VERSION = 1

const backupSchemaV1 = z.object({
  format: z.literal(BACKUP_FORMAT),
  schemaVersion: z.literal(BACKUP_SCHEMA_VERSION),
  exportedAt: z.string(),
  projects: z.array(projectFolderSchema).optional(),
  quotes: z.array(quoteDocumentSchema),
  versions: z.array(quoteVersionSchema),
})

export interface QuoteBackupV1 {
  format: typeof BACKUP_FORMAT
  schemaVersion: typeof BACKUP_SCHEMA_VERSION
  exportedAt: string
  projects?: ProjectFolder[]
  quotes: QuoteDocument[]
  versions: QuoteVersion[]
}

export interface ParsedQuoteImport {
  backup: QuoteBackupV1
  migratedFrom: 'backup-v1' | 'quote-v1' | 'r14'
  warnings: string[]
}

export type BackupImportMode = 'merge' | 'replace'

export interface BackupImportResult {
  quoteCount: number
  skippedQuoteCount: number
  versionCount: number
  skippedVersionCount: number
  migratedFrom: ParsedQuoteImport['migratedFrom']
  warnings: string[]
}

function parseUnknownJson(input: string | unknown): unknown {
  if (typeof input !== 'string') return input
  try {
    return JSON.parse(input) as unknown
  } catch {
    throw new Error('JSON 文件格式无效，无法解析。')
  }
}

export function createBackupPayload(
  quotes: QuoteDocument[],
  versions: QuoteVersion[],
  exportedAt = new Date().toISOString(),
  projects?: ProjectFolder[],
): QuoteBackupV1 {
  return backupSchemaV1.parse({
    format: BACKUP_FORMAT,
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt,
    ...(projects && projects.length > 0 ? { projects } : {}),
    quotes,
    versions,
  })
}

export function serializeBackup(backup: QuoteBackupV1): string {
  return JSON.stringify(backupSchemaV1.parse(backup), null, 2)
}

export async function exportDatabaseBackup(
  database: QuoteDatabase = getQuoteDatabase(),
  exportedAt = new Date().toISOString(),
): Promise<QuoteBackupV1> {
  const [projects, quotes, versions] = await Promise.all([
    database.projects.toArray(),
    database.quotes.toArray(),
    database.versions.toArray(),
  ])
  return createBackupPayload(quotes, versions, exportedAt, projects)
}

export function parseQuoteImport(
  input: string | unknown,
): ParsedQuoteImport {
  const value = parseUnknownJson(input)
  const backup = backupSchemaV1.safeParse(value)
  if (backup.success) {
    return {
      backup: backup.data,
      migratedFrom: 'backup-v1',
      warnings: [],
    }
  }

  const quote = quoteDocumentSchema.safeParse(value)
  if (quote.success) {
    return {
      backup: createBackupPayload([quote.data], []),
      migratedFrom: 'quote-v1',
      warnings: [],
    }
  }

  if (isR14QuoteData(value)) {
    const migration = migrateR14Quote(value)
    return {
      backup: createBackupPayload([migration.quote], []),
      migratedFrom: 'r14',
      warnings: migration.warnings,
    }
  }

  throw new Error(
    '无法识别该 JSON：需要完整备份、schemaVersion 1 报价，或 R14 数据。',
  )
}

export async function importDatabaseBackup(
  input: string | unknown,
  options: {
    mode?: BackupImportMode
    database?: QuoteDatabase
  } = {},
): Promise<BackupImportResult> {
  const parsed = parseQuoteImport(input)
  const database = options.database ?? getQuoteDatabase()
  const mode = options.mode ?? 'merge'
  let importedQuoteCount = 0
  let skippedQuoteCount = 0
  let skippedVersionCount = 0

  await database.transaction(
    'rw',
    database.projects,
    database.quotes,
    database.versions,
    async () => {
      if (mode === 'replace') {
        await database.versions.clear()
        await database.quotes.clear()
        await database.projects.clear()
      }

      for (const project of parsed.backup.projects ?? []) {
        const existing = await database.projects.get(project.id)
        if (
          mode === 'merge' &&
          existing &&
          existing.updatedAt > project.updatedAt
        ) {
          continue
        }
        await database.projects.put(project)
      }

      for (const quote of parsed.backup.quotes) {
        const existing = await database.quotes.get(quote.id)
        if (
          mode === 'merge' &&
          existing &&
          existing.updatedAt > quote.updatedAt
        ) {
          skippedQuoteCount += 1
          continue
        }
        await database.quotes.put(quote)
        importedQuoteCount += 1
      }

      for (const version of parsed.backup.versions) {
        const existing = await database.versions
          .where('[quoteId+versionNumber]')
          .equals([version.quoteId, version.versionNumber])
          .first()

        if (existing && existing.id !== version.id) {
          skippedVersionCount += 1
          continue
        }
        await database.versions.put(version)
      }
    },
  )

  return {
    quoteCount: importedQuoteCount,
    skippedQuoteCount,
    versionCount:
      parsed.backup.versions.length - skippedVersionCount,
    skippedVersionCount,
    migratedFrom: parsed.migratedFrom,
    warnings: parsed.warnings,
  }
}
