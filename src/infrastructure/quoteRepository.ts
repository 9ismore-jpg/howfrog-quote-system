import type {
  QuoteDocument,
  QuoteListRecord,
  QuoteVersion,
} from '../domain/types'
import {
  getQuoteDatabase,
  type QuoteDatabase,
} from './database'
import {
  quoteDocumentSchema,
  quoteVersionSchema,
} from './schemas'
import { createUuid } from '../lib/id'

export interface CreateVersionOptions {
  label?: string
  note?: string
  source?: QuoteVersion['source']
  createdAt?: string
}

export interface RestoreVersionOptions {
  label?: string
  note?: string
  restoredAt?: string
  createHistoryEntry?: boolean
}

export interface RestoreVersionResult {
  quote: QuoteDocument
  version: QuoteVersion | null
}

function createIdentifier(prefix: string): string {
  return `${prefix}_${createUuid()}`
}

function cloneQuote(quote: QuoteDocument): QuoteDocument {
  return structuredClone(quote)
}

function makeVersion(
  quote: QuoteDocument,
  versionNumber: number,
  options: CreateVersionOptions,
): QuoteVersion {
  return {
    id: createIdentifier('version'),
    quoteId: quote.id,
    versionNumber,
    label: options.label?.trim() || `V${versionNumber}`,
    note: options.note?.trim() || '',
    source: options.source ?? 'manual',
    snapshot: cloneQuote(quote),
    createdAt: options.createdAt ?? new Date().toISOString(),
  }
}

export class QuoteRepository {
  readonly database: QuoteDatabase

  constructor(database: QuoteDatabase = getQuoteDatabase()) {
    this.database = database
  }

  async listDocuments(): Promise<QuoteDocument[]> {
    return this.database.quotes.orderBy('updatedAt').reverse().toArray()
  }

  async list(): Promise<QuoteListRecord[]> {
    const quotes = await this.listDocuments()
    return Promise.all(
      quotes.map(async (quote) => ({
        id: quote.id,
        projectName: quote.metadata.projectName,
        customerName: quote.metadata.customerName,
        quoteNumber: quote.metadata.quoteNumber,
        status: quote.status,
        totalCents: quote.totalCents,
        updatedAt: quote.updatedAt,
        versionCount: await this.database.versions
          .where('quoteId')
          .equals(quote.id)
          .count(),
      })),
    )
  }

  async get(id: string): Promise<QuoteDocument | undefined> {
    return this.database.quotes.get(id)
  }

  async save(quote: QuoteDocument): Promise<QuoteDocument> {
    const validated = quoteDocumentSchema.parse(quote)
    await this.database.quotes.put(validated)
    return cloneQuote(validated)
  }

  async delete(id: string): Promise<boolean> {
    return this.database.transaction(
      'rw',
      this.database.quotes,
      this.database.versions,
      async () => {
        const existed = (await this.database.quotes.get(id)) !== undefined
        await this.database.quotes.delete(id)
        await this.database.versions.where('quoteId').equals(id).delete()
        return existed
      },
    )
  }

  async createVersion(
    quote: QuoteDocument,
    options: CreateVersionOptions = {},
  ): Promise<QuoteVersion> {
    const validated = quoteDocumentSchema.parse(quote)

    return this.database.transaction(
      'rw',
      this.database.quotes,
      this.database.versions,
      async () => {
        const existingVersions = await this.database.versions
          .where('quoteId')
          .equals(validated.id)
          .toArray()
        const versionNumber =
          Math.max(
            0,
            ...existingVersions.map((version) => version.versionNumber),
          ) + 1
        const version = makeVersion(validated, versionNumber, options)

        await this.database.quotes.put(validated)
        await this.database.versions.add(version)
        return quoteVersionSchema.parse(version)
      },
    )
  }

  async listVersions(quoteId: string): Promise<QuoteVersion[]> {
    const versions = await this.database.versions
      .where('quoteId')
      .equals(quoteId)
      .toArray()
    return versions.sort(
      (left, right) => right.versionNumber - left.versionNumber,
    )
  }

  async listAllVersions(): Promise<QuoteVersion[]> {
    const versions = await this.database.versions.toArray()
    return versions.sort((left, right) => {
      const quoteOrder = left.quoteId.localeCompare(right.quoteId)
      return quoteOrder || left.versionNumber - right.versionNumber
    })
  }

  async restore(
    versionId: string,
    options: RestoreVersionOptions = {},
  ): Promise<RestoreVersionResult> {
    return this.database.transaction(
      'rw',
      this.database.quotes,
      this.database.versions,
      async () => {
        const target = await this.database.versions.get(versionId)
        if (!target) {
          throw new Error(`未找到历史版本：${versionId}`)
        }

        const current = await this.database.quotes.get(target.quoteId)
        const restoredAt = options.restoredAt ?? new Date().toISOString()
        const restored = quoteDocumentSchema.parse({
          ...cloneQuote(target.snapshot),
          id: target.quoteId,
          createdAt: current?.createdAt ?? target.snapshot.createdAt,
          updatedAt: restoredAt,
        })

        await this.database.quotes.put(restored)

        if (options.createHistoryEntry === false) {
          return { quote: restored, version: null }
        }

        const existingVersions = await this.database.versions
          .where('quoteId')
          .equals(target.quoteId)
          .toArray()
        const versionNumber =
          Math.max(
            0,
            ...existingVersions.map((version) => version.versionNumber),
          ) + 1
        const version = makeVersion(restored, versionNumber, {
          label:
            options.label ??
            `恢复至 V${target.versionNumber}`,
          note:
            options.note ??
            `由历史版本 V${target.versionNumber} 恢复`,
          source: 'restore',
          createdAt: restoredAt,
        })
        await this.database.versions.add(version)

        return {
          quote: restored,
          version: quoteVersionSchema.parse(version),
        }
      },
    )
  }
}

export function createQuoteRepository(
  database?: QuoteDatabase,
): QuoteRepository {
  return new QuoteRepository(database)
}

export function listQuotes(
  database?: QuoteDatabase,
): Promise<QuoteListRecord[]> {
  return createQuoteRepository(database).list()
}

export function getQuote(
  id: string,
  database?: QuoteDatabase,
): Promise<QuoteDocument | undefined> {
  return createQuoteRepository(database).get(id)
}

export function saveQuote(
  quote: QuoteDocument,
  database?: QuoteDatabase,
): Promise<QuoteDocument> {
  return createQuoteRepository(database).save(quote)
}

export function deleteQuote(
  id: string,
  database?: QuoteDatabase,
): Promise<boolean> {
  return createQuoteRepository(database).delete(id)
}

export function createVersion(
  quote: QuoteDocument,
  options?: CreateVersionOptions,
  database?: QuoteDatabase,
): Promise<QuoteVersion> {
  return createQuoteRepository(database).createVersion(quote, options)
}

export function listVersions(
  quoteId: string,
  database?: QuoteDatabase,
): Promise<QuoteVersion[]> {
  return createQuoteRepository(database).listVersions(quoteId)
}

export function restoreVersion(
  versionId: string,
  options?: RestoreVersionOptions,
  database?: QuoteDatabase,
): Promise<RestoreVersionResult> {
  return createQuoteRepository(database).restore(versionId, options)
}
