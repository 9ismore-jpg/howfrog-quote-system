import type {
  ProjectFolder,
  QuoteDocument,
  QuoteVersion,
} from '../../domain/types'
import {
  createBackupPayload,
  exportDatabaseBackup,
  serializeBackup,
  type QuoteBackupV1,
} from '../../infrastructure/backup'
import type { QuoteDatabase } from '../../infrastructure/database'
import { downloadBlob, sanitizeFileName } from './download'

export function createBackupJsonBlob(backup: QuoteBackupV1): Blob {
  return new Blob([serializeBackup(backup)], {
    type: 'application/json;charset=utf-8',
  })
}

export function createQuoteJsonBackup(
  quote: QuoteDocument,
  versions: QuoteVersion[] = [],
  exportedAt?: string,
  projects?: ProjectFolder[],
): QuoteBackupV1 {
  const matchingVersions = versions.filter(
    (version) => version.quoteId === quote.id,
  )
  return createBackupPayload([quote], matchingVersions, exportedAt, projects)
}

export async function createDatabaseBackupJsonBlob(
  database?: QuoteDatabase,
): Promise<Blob> {
  const backup = await exportDatabaseBackup(database)
  return createBackupJsonBlob(backup)
}

export function downloadQuoteJsonBackup(
  quote: QuoteDocument,
  versions: QuoteVersion[] = [],
  projects?: ProjectFolder[],
): void {
  const project =
    quote.metadata.projectName || quote.metadata.quoteNumber || 'quote'
  downloadBlob(
    createBackupJsonBlob(
      createQuoteJsonBackup(quote, versions, undefined, projects),
    ),
    `${sanitizeFileName(project)}_${quote.metadata.quoteDate}.json`,
  )
}

export async function downloadDatabaseJsonBackup(
  database?: QuoteDatabase,
): Promise<void> {
  const date = new Date().toISOString().slice(0, 10)
  downloadBlob(
    await createDatabaseBackupJsonBlob(database),
    `好蛙报价系统_完整备份_${date}.json`,
  )
}

