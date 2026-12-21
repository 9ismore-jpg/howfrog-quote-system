import type {
  ProjectFolder,
  ProjectFolderSummary,
  QuoteDocument,
  QuoteListRecord,
  QuoteVersion,
} from '../domain/types'
import {
  getQuoteDatabase,
  type QuoteDatabase,
} from './database'
import {
  projectFolderSchema,
  quoteDocumentSchema,
  quoteVersionSchema,
} from './schemas'
import { createUuid } from '../lib/id'

export interface CreateProjectOptions {
  name: string
  customerName?: string
  notes?: string
  createdAt?: string
}

export interface UpdateProjectPatch {
  name?: string
  customerName?: string
  notes?: string
}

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
        ...(quote.folderId ? { folderId: quote.folderId } : {}),
        ...(quote.quoteTitle ? { quoteTitle: quote.quoteTitle } : {}),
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

  async listProjects(): Promise<ProjectFolderSummary[]> {
    const [folders, quotes] = await Promise.all([
      this.database.projects.toArray(),
      this.database.quotes.toArray(),
    ])
    const quotesByFolder = new Map<string, QuoteDocument[]>()
    for (const quote of quotes) {
      if (!quote.folderId) continue
      const bucket = quotesByFolder.get(quote.folderId)
      if (bucket) bucket.push(quote)
      else quotesByFolder.set(quote.folderId, [quote])
    }

    const summaries: ProjectFolderSummary[] = folders.map((folder) => {
      const folderQuotes = (quotesByFolder.get(folder.id) ?? []).sort((a, b) =>
        b.updatedAt.localeCompare(a.updatedAt),
      )
      const latest = folderQuotes[0]
      const latestQuoteUpdatedAt =
        latest && latest.updatedAt > folder.updatedAt
          ? latest.updatedAt
          : folder.updatedAt

      return {
        ...folder,
        quoteCount: folderQuotes.length,
        latestTotalCents: latest ? latest.totalCents : null,
        latestQuoteUpdatedAt,
      }
    })

    return summaries.sort((left, right) =>
      right.latestQuoteUpdatedAt.localeCompare(left.latestQuoteUpdatedAt),
    )
  }

  async getProject(id: string): Promise<ProjectFolder | undefined> {
    return this.database.projects.get(id)
  }

  async createProject(options: CreateProjectOptions): Promise<ProjectFolder> {
    const timestamp = options.createdAt ?? new Date().toISOString()
    const folder = projectFolderSchema.parse({
      id: createIdentifier('project'),
      name: options.name.trim() || '未命名项目',
      customerName: options.customerName?.trim() || '',
      ...(options.notes?.trim() ? { notes: options.notes.trim() } : {}),
      createdAt: timestamp,
      updatedAt: timestamp,
    })
    await this.database.projects.put(folder)
    return structuredClone(folder)
  }

  async updateProject(
    id: string,
    patch: UpdateProjectPatch,
  ): Promise<ProjectFolder> {
    const existing = await this.database.projects.get(id)
    if (!existing) {
      throw new Error(`未找到项目文件夹：${id}`)
    }
    const updated = projectFolderSchema.parse({
      ...existing,
      ...(patch.name !== undefined
        ? { name: patch.name.trim() || existing.name }
        : {}),
      ...(patch.customerName !== undefined
        ? { customerName: patch.customerName.trim() }
        : {}),
      ...(patch.notes !== undefined
        ? { notes: patch.notes.trim() || undefined }
        : {}),
      updatedAt: new Date().toISOString(),
    })
    await this.database.projects.put(updated)
    return structuredClone(updated)
  }

  async deleteProject(id: string): Promise<boolean> {
    return this.database.transaction(
      'rw',
      this.database.projects,
      this.database.quotes,
      this.database.versions,
      async () => {
        const existed = (await this.database.projects.get(id)) !== undefined
        const folderQuotes = await this.database.quotes
          .where('folderId')
          .equals(id)
          .toArray()
        for (const quote of folderQuotes) {
          await this.database.versions.where('quoteId').equals(quote.id).delete()
        }
        await this.database.quotes.where('folderId').equals(id).delete()
        await this.database.projects.delete(id)
        return existed
      },
    )
  }

  async listByFolder(folderId: string): Promise<QuoteListRecord[]> {
    const quotes = await this.database.quotes
      .where('folderId')
      .equals(folderId)
      .toArray()
    quotes.sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
    return Promise.all(
      quotes.map(async (quote) => ({
        id: quote.id,
        ...(quote.folderId ? { folderId: quote.folderId } : {}),
        ...(quote.quoteTitle ? { quoteTitle: quote.quoteTitle } : {}),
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

  async renameQuote(
    quoteId: string,
    quoteTitle: string,
  ): Promise<QuoteDocument | undefined> {
    const existing = await this.database.quotes.get(quoteId)
    if (!existing) return undefined
    const updated = quoteDocumentSchema.parse({
      ...existing,
      quoteTitle: quoteTitle.trim() || '未命名报价单',
      updatedAt: new Date().toISOString(),
    })
    await this.database.quotes.put(updated)
    return cloneQuote(updated)
  }

  async moveQuoteToFolder(
    quoteId: string,
    targetFolderId: string,
  ): Promise<QuoteDocument | undefined> {
    const [existing, targetFolder] = await Promise.all([
      this.database.quotes.get(quoteId),
      this.database.projects.get(targetFolderId),
    ])
    if (!existing || !targetFolder) return undefined
    const now = new Date().toISOString()
    const updated = quoteDocumentSchema.parse({
      ...existing,
      folderId: targetFolder.id,
      updatedAt: now,
    })
    await this.database.transaction(
      'rw',
      this.database.projects,
      this.database.quotes,
      async () => {
        await this.database.quotes.put(updated)
        await this.database.projects.update(targetFolder.id, { updatedAt: now })
      },
    )
    return cloneQuote(updated)
  }

  async ensureFoldersForOrphanQuotes(): Promise<number> {
    return this.database.transaction(
      'rw',
      this.database.projects,
      this.database.quotes,
      this.database.versions,
      async () => {
        const [folders, quotes, versions] = await Promise.all([
          this.database.projects.toArray(),
          this.database.quotes.toArray(),
          this.database.versions.toArray(),
        ])
        const latestManualLabelByQuote = new Map<string, string>()
        const sortedVersions = [...versions].sort(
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

        const folderIds = new Set(folders.map((folder) => folder.id))
        const folderByKey = new Map<string, ProjectFolder>()
        for (const folder of folders) {
          const key = `${folder.name.trim()}::${folder.customerName.trim()}`
          if (!folderByKey.has(key)) folderByKey.set(key, folder)
        }

        let updatedCount = 0
        for (const quote of quotes) {
          if (quote.folderId && folderIds.has(quote.folderId)) continue
          const projectName = quote.metadata.projectName.trim() || '默认项目'
          const customerName = quote.metadata.customerName.trim()
          const key = `${projectName}::${customerName}`

          let folder = folderByKey.get(key)
          if (!folder) {
            folder = projectFolderSchema.parse({
              id: createIdentifier('project'),
              name: projectName,
              customerName,
              createdAt: quote.createdAt,
              updatedAt: quote.updatedAt,
            })
            folderByKey.set(key, folder)
            folderIds.add(folder.id)
            await this.database.projects.put(folder)
          }

          await this.database.quotes.update(quote.id, {
            folderId: folder.id,
            quoteTitle:
              quote.quoteTitle?.trim() ||
              latestManualLabelByQuote.get(quote.id) ||
              '初版报价',
          })
          updatedCount += 1
        }
        return updatedCount
      },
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
