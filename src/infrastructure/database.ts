import Dexie, { type DexieOptions, type Table } from 'dexie'
import type {
  ProjectFolder,
  QuoteDocument,
  QuoteVersion,
} from '../domain/types'
import { createUuid } from '../lib/id'

export const OFFLINE_DATABASE_NAME = 'frog-quote-offline'
export const OFFLINE_DATABASE_SCHEMA_VERSION = 2

export class QuoteDatabase extends Dexie {
  projects!: Table<ProjectFolder, string>
  quotes!: Table<QuoteDocument, string>
  versions!: Table<QuoteVersion, string>

  constructor(
    name = OFFLINE_DATABASE_NAME,
    options?: DexieOptions,
  ) {
    super(name, options)

    this.version(1).stores({
      quotes:
        'id, updatedAt, createdAt, status, metadata.projectName, metadata.customerName, metadata.quoteNumber',
      versions:
        'id, quoteId, &[quoteId+versionNumber], createdAt, source',
    })

    this.version(OFFLINE_DATABASE_SCHEMA_VERSION)
      .stores({
        projects: 'id, updatedAt, createdAt, name, customerName',
        quotes:
          'id, folderId, updatedAt, createdAt, status, metadata.projectName, metadata.customerName, metadata.quoteNumber',
        versions:
          'id, quoteId, &[quoteId+versionNumber], createdAt, source',
      })
      .upgrade(async (tx) => {
        const quotesTable = tx.table<QuoteDocument, string>('quotes')
        const projectsTable = tx.table<ProjectFolder, string>('projects')
        const versionsTable = tx.table<QuoteVersion, string>('versions')
        const [existingQuotes, existingVersions] = await Promise.all([
          quotesTable.toArray(),
          versionsTable.toArray(),
        ])
        const latestManualLabelByQuote = new Map<string, string>()
        const sortedVersions = [...existingVersions].sort(
          (a, b) => b.versionNumber - a.versionNumber,
        )
        for (const version of sortedVersions) {
          if (
            version.source === 'manual' &&
            version.label.trim() &&
            !latestManualLabelByQuote.has(version.quoteId)
          ) {
            latestManualLabelByQuote.set(version.quoteId, version.label.trim())
          }
        }

        const folderByKey = new Map<string, ProjectFolder>()

        for (const quote of existingQuotes) {
          if (quote.folderId) continue
          const projectName = quote.metadata.projectName.trim() || '默认项目'
          const customerName = quote.metadata.customerName.trim()
          const key = `${projectName}::${customerName}`

          let folder = folderByKey.get(key)
          if (!folder) {
            folder = {
              id: `project_${createUuid()}`,
              name: projectName,
              customerName,
              createdAt: quote.createdAt,
              updatedAt: quote.updatedAt,
            }
            folderByKey.set(key, folder)
            await projectsTable.put(folder)
          } else if (quote.updatedAt > folder.updatedAt) {
            folder.updatedAt = quote.updatedAt
            await projectsTable.put(folder)
          }

          const inferredTitle =
            quote.quoteTitle?.trim() ||
            latestManualLabelByQuote.get(quote.id) ||
            '初版报价'

          await quotesTable.update(quote.id, {
            folderId: folder.id,
            quoteTitle: inferredTitle,
          })
        }
      })
  }
}

let defaultDatabase: QuoteDatabase | undefined

export function createQuoteDatabase(
  name?: string,
  options?: DexieOptions,
): QuoteDatabase {
  return new QuoteDatabase(name, options)
}

export function getQuoteDatabase(): QuoteDatabase {
  defaultDatabase ??= createQuoteDatabase()
  return defaultDatabase
}

