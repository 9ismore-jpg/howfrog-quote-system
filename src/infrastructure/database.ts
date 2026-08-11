import Dexie, { type DexieOptions, type Table } from 'dexie'
import type { QuoteDocument, QuoteVersion } from '../domain/types'

export const OFFLINE_DATABASE_NAME = 'frog-quote-offline'
export const OFFLINE_DATABASE_SCHEMA_VERSION = 1

export class QuoteDatabase extends Dexie {
  quotes!: Table<QuoteDocument, string>
  versions!: Table<QuoteVersion, string>

  constructor(
    name = OFFLINE_DATABASE_NAME,
    options?: DexieOptions,
  ) {
    super(name, options)

    // Future schema changes should append another version() block with an upgrade().
    this.version(OFFLINE_DATABASE_SCHEMA_VERSION).stores({
      quotes:
        'id, updatedAt, createdAt, status, metadata.projectName, metadata.customerName, metadata.quoteNumber',
      versions:
        'id, quoteId, &[quoteId+versionNumber], createdAt, source',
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

