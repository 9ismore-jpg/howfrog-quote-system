import type {
  ProjectFolder,
  ProjectFolderSummary,
  QuoteDocument,
  QuoteListRecord,
  QuoteVersion,
} from '../domain/types'
import { CloudApiError, cloudRawApi } from '../lib/cloudApi'
import type {
  CreateProjectOptions,
  CreateVersionOptions,
  RestoreVersionOptions,
  RestoreVersionResult,
  UpdateProjectPatch,
} from './quoteRepository'

export interface QuoteRepositoryLike {
  listDocuments(): Promise<QuoteDocument[]>
  list(): Promise<QuoteListRecord[]>
  listProjects(): Promise<ProjectFolderSummary[]>
  getProject(id: string): Promise<ProjectFolder | undefined>
  createProject(options: CreateProjectOptions): Promise<ProjectFolder>
  updateProject(id: string, patch: UpdateProjectPatch): Promise<ProjectFolder>
  deleteProject(id: string): Promise<boolean>
  listByFolder(folderId: string): Promise<QuoteListRecord[]>
  renameQuote(
    quoteId: string,
    quoteTitle: string,
  ): Promise<QuoteDocument | undefined>
  moveQuoteToFolder(
    quoteId: string,
    targetFolderId: string,
  ): Promise<QuoteDocument | undefined>
  ensureFoldersForOrphanQuotes(): Promise<number>
  get(id: string): Promise<QuoteDocument | undefined>
  save(quote: QuoteDocument): Promise<QuoteDocument>
  delete(id: string): Promise<boolean>
  createVersion(
    quote: QuoteDocument,
    options?: CreateVersionOptions,
  ): Promise<QuoteVersion>
  listVersions(quoteId: string): Promise<QuoteVersion[]>
  restore(
    versionId: string,
    options?: RestoreVersionOptions,
  ): Promise<RestoreVersionResult>
}

export class CloudQuoteRepository implements QuoteRepositoryLike {
  async listDocuments(): Promise<QuoteDocument[]> {
    const res = await cloudRawApi.listQuotes()
    return res.documents
  }

  async list(): Promise<QuoteListRecord[]> {
    const res = await cloudRawApi.listQuotes()
    return res.records
  }

  async listProjects(): Promise<ProjectFolderSummary[]> {
    const res = await cloudRawApi.listProjects()
    return res.projects
  }

  async getProject(id: string): Promise<ProjectFolder | undefined> {
    try {
      const res = await cloudRawApi.getProject(id)
      return res.project
    } catch (error) {
      if (error instanceof CloudApiError && error.status === 404) {
        return undefined
      }
      throw error
    }
  }

  async createProject(options: CreateProjectOptions): Promise<ProjectFolder> {
    const res = await cloudRawApi.createProject(options)
    return res.project
  }

  async updateProject(
    id: string,
    patch: UpdateProjectPatch,
  ): Promise<ProjectFolder> {
    const res = await cloudRawApi.updateProject(id, patch)
    return res.project
  }

  async deleteProject(id: string): Promise<boolean> {
    const res = await cloudRawApi.deleteProject(id)
    return res.deleted
  }

  async listByFolder(folderId: string): Promise<QuoteListRecord[]> {
    const res = await cloudRawApi.listQuotes(folderId)
    return res.records
  }

  async renameQuote(
    quoteId: string,
    quoteTitle: string,
  ): Promise<QuoteDocument | undefined> {
    try {
      const res = await cloudRawApi.renameQuote(quoteId, quoteTitle)
      return res.quote
    } catch (error) {
      if (error instanceof CloudApiError && error.status === 404) {
        return undefined
      }
      throw error
    }
  }

  async moveQuoteToFolder(
    quoteId: string,
    targetFolderId: string,
  ): Promise<QuoteDocument | undefined> {
    try {
      const res = await cloudRawApi.moveQuote(quoteId, targetFolderId)
      return res.quote
    } catch (error) {
      if (error instanceof CloudApiError && error.status === 404) {
        return undefined
      }
      throw error
    }
  }

  async ensureFoldersForOrphanQuotes(): Promise<number> {
    return 0
  }

  async get(id: string): Promise<QuoteDocument | undefined> {
    try {
      const res = await cloudRawApi.getQuote(id)
      return res.quote
    } catch (error) {
      if (error instanceof CloudApiError && error.status === 404) {
        return undefined
      }
      throw error
    }
  }

  async save(quote: QuoteDocument): Promise<QuoteDocument> {
    const res = await cloudRawApi.saveQuote(quote)
    return res.quote
  }

  async delete(id: string): Promise<boolean> {
    const res = await cloudRawApi.deleteQuote(id)
    return res.deleted
  }

  async createVersion(
    quote: QuoteDocument,
    options: CreateVersionOptions = {},
  ): Promise<QuoteVersion> {
    const res = await cloudRawApi.createVersion(quote, options)
    return res.version
  }

  async listVersions(quoteId: string): Promise<QuoteVersion[]> {
    const res = await cloudRawApi.listVersions(quoteId)
    return res.versions
  }

  async restore(
    versionId: string,
    options: RestoreVersionOptions = {},
  ): Promise<RestoreVersionResult> {
    return cloudRawApi.restoreVersion(versionId, options)
  }
}

export function createCloudQuoteRepository(): CloudQuoteRepository {
  return new CloudQuoteRepository()
}
