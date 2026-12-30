import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AccountAdminModal } from './components/AccountAdminModal'
import { AuthGate } from './components/AuthGate'
import { BrandLogoPicker } from './components/BrandLogoPicker'
import { CategoryEditor } from './components/CategoryEditor'
import { HistoryPanel } from './components/HistoryPanel'
import { LayoutPhotoPanel } from './components/LayoutPhotoPanel'
import { LineItemsEditor } from './components/LineItemsEditor'
import { PasscodeGate } from './components/PasscodeGate'
import {
  ProjectPanel,
  type ProjectDrawerLaunchMode,
} from './components/ProjectPanel'
import { QuoteA4Preview } from './components/QuoteA4Preview'
import { QuoteSetupPanel } from './components/QuoteSetupPanel'
import { QuoteTable } from './components/QuoteTable'
import { RetroAsciiPanel } from './components/RetroAsciiPanel'
import { TermsEditor } from './components/TermsEditor'
import { TopBar } from './components/TopBar'
import {
  createDefaultQuote,
  createIteratedQuote,
} from './domain/defaultQuote'
import { allocateQuote } from './domain/engine'
import {
  computeLineItemsSummary,
  createDefaultLineItems,
  createDefaultTerms,
} from './domain/lineItems'
import type {
  ProjectFolder,
  ProjectFolderSummary,
  QuoteListRecord,
  QuoteVersion,
} from './domain/types'
import { downloadQuoteCsv } from './features/export/csv'
import { downloadQuoteJsonBackup } from './features/export/json'
import {
  createCloudQuoteRepository,
  createQuoteRepository,
  exportDatabaseBackup,
  importDatabaseBackup,
  parseQuoteImport,
  type QuoteRepositoryLike,
} from './infrastructure'
import { isAccessUnlocked, lockAccess } from './lib/accessGate'
import {
  CloudApiError,
  fetchAuthMe,
  importCloudBackup,
  logoutAccount,
  uploadCloudPhoto,
  type AuthUser,
  type BrandMode,
} from './lib/cloudApi'
import { readPhotoAsDataUrl } from './lib/imageUpload'
import { useQuoteStore } from './store/quoteStore'
import { DEFAULT_TEMPLATE_ID, getTemplateById } from './templates/registry'
import { buildQuoteRenderModel } from './templates/types'

function QuoteWorkspace({
  user,
  onUserUpdated,
  onLock,
}: {
  user?: AuthUser | null
  onUserUpdated?: (next: AuthUser) => void
  onLock: () => void
}) {
  const isCloudMode = Boolean(user)
  const canUseHowfrogBrand = !user || user.canUseHowfrogBrand
  const brandMode: BrandMode = canUseHowfrogBrand ? 'howfrog' : 'text-only'
  const defaultIssuerForNew = user ? user.defaultIssuerName : undefined

  const repository: QuoteRepositoryLike = useMemo(
    () =>
      isCloudMode ? createCloudQuoteRepository() : createQuoteRepository(),
    [isCloudMode],
  )
  const importRef = useRef<HTMLInputElement>(null)
  const photoUploadRef = useRef<HTMLInputElement>(null)
  const [hydrated, setHydrated] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [projectsOpen, setProjectsOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const [projectsLaunchMode, setProjectsLaunchMode] =
    useState<ProjectDrawerLaunchMode>('current')
  const [versions, setVersions] = useState<QuoteVersion[]>([])
  const [records, setRecords] = useState<QuoteListRecord[]>([])
  const [projects, setProjects] = useState<ProjectFolderSummary[]>([])
  const [toast, setToast] = useState<{
    message: string
    error?: boolean
  } | null>(null)

  const {
    quote,
    past,
    future,
    saveState,
    lastSavedAt,
    setQuote,
    replaceWithNewQuote,
    updateQuote,
    setTemplateId,
    setHeaderLogoStyle,
    setHeaderLogoColor,
    updatePhotoOverlay,
    resetPhotoOverlayLayout,
    updateRetroAscii,
    setPhaseWeight,
    addCategory,
    updateCategory,
    removeCategory,
    moveCategory,
    addItem,
    updateItem,
    removeItem,
    moveItem,
    addLineItem,
    updateLineItem,
    removeLineItem,
    moveLineItem,
    reverseSolveLineItems,
    setPackageTotal,
    setShowPackageAdjustment,
    addTerm,
    updateTerm,
    removeTerm,
    resetTerms,
    undo,
    redo,
    setSaveState,
  } = useQuoteStore()

  const allocation = useMemo(() => allocateQuote(quote), [quote])
  const lineSummary = useMemo(() => computeLineItemsSummary(quote), [quote])

  const activeIssues =
    quote.mode === 'items' ? lineSummary.issues : allocation.issues
  const canExport = activeIssues.length === 0
  const activeTemplateId = quote.templateId ?? DEFAULT_TEMPLATE_ID
  const activeTemplate = useMemo(
    () => getTemplateById(activeTemplateId),
    [activeTemplateId],
  )

  const renderModel = useMemo(
    () => buildQuoteRenderModel(quote, allocation, lineSummary, { brandMode }),
    [quote, allocation, lineSummary, brandMode],
  )

  const currentFolder = useMemo(
    () => projects.find((project) => project.id === quote.folderId) ?? null,
    [projects, quote.folderId],
  )

  const notify = useCallback((message: string, error = false) => {
    setToast({ message, error })
  }, [])

  const refreshLibrary = useCallback(async () => {
    const [nextRecords, nextProjects] = await Promise.all([
      repository.list(),
      repository.listProjects(),
    ])
    setRecords(nextRecords)
    setProjects(nextProjects)
  }, [repository])

  const refreshVersions = useCallback(
    async (quoteId = quote.id) => {
      setVersions(await repository.listVersions(quoteId))
    },
    [quote.id, repository],
  )

  const openProjectDrawer = useCallback((mode: ProjectDrawerLaunchMode) => {
    setProjectsLaunchMode(mode)
    setProjectsOpen(true)
  }, [])

  const hydrateWorkspace = useCallback(async () => {
    await repository.ensureFoldersForOrphanQuotes()
    const documents = await repository.listDocuments()

    if (documents[0]) {
      setQuote(documents[0])
      setVersions(await repository.listVersions(documents[0].id))
    } else {
      const starter = createDefaultQuote({
        brandMode,
        issuerName: defaultIssuerForNew,
      })
      const initialFolder = await repository.createProject({
        name: starter.metadata.projectName || '默认项目',
        customerName:
          starter.metadata.customerName === '待填写客户名称'
            ? ''
            : starter.metadata.customerName,
      })
      const seededQuote = {
        ...starter,
        folderId: initialFolder.id,
        quoteTitle: starter.quoteTitle || '初版报价',
      }
      await repository.save(seededQuote)
      setQuote(seededQuote)
      setVersions([])
      setSaveState('saved', new Date().toISOString())
    }
    await refreshLibrary()
    return documents.length
  }, [
    brandMode,
    defaultIssuerForNew,
    refreshLibrary,
    repository,
    setQuote,
    setSaveState,
  ])

  useEffect(() => {
    let active = true
    const hydrate = async () => {
      try {
        const existingDocCount = await hydrateWorkspace()
        if (!active) return
        if (user?.role === 'owner' && existingDocCount === 0) {
          try {
            const legacy = await exportDatabaseBackup()
            if (active && legacy.quotes.length > 0) {
              notify(
                `检测到本机旧版（3001）有 ${legacy.quotes.length} 份报价，点右上角「后台 / 账号」可一键备份并导入云端。`,
              )
            }
          } catch {
            // Ignore local IndexedDB inspection failure
          }
        }
      } catch (error) {
        if (error instanceof CloudApiError && error.status === 401) {
          onLock()
          return
        }
        notify(
          error instanceof Error ? error.message : '无法读取报价数据。',
          true,
        )
      } finally {
        if (active) setHydrated(true)
      }
    }
    void hydrate()
    return () => {
      active = false
    }
  }, [hydrateWorkspace, notify, onLock, user?.role])

  useEffect(() => {
    if (!hydrated) return
    setSaveState('saving')
    const timer = window.setTimeout(async () => {
      try {
        await repository.save(quote)
        setSaveState('saved', new Date().toISOString())
        await refreshLibrary()
      } catch (error) {
        setSaveState('error')
        notify(
          error instanceof Error ? error.message : '自动保存失败。',
          true,
        )
      }
    }, 600)
    return () => window.clearTimeout(timer)
  }, [
    hydrated,
    notify,
    quote,
    refreshLibrary,
    repository,
    setSaveState,
  ])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 3200)
    return () => window.clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey)) return
      if (event.key.toLowerCase() !== 'z') return
      const tag = (event.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      event.preventDefault()
      if (event.shiftKey) redo()
      else undo()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [redo, undo])

  const createFixedVersion = async (
    label: string,
    note: string,
    source: QuoteVersion['source'] = 'manual',
  ) => {
    if (!canExport) {
      notify('报价存在未处理问题，不能保存正式快照。', true)
      return
    }
    await repository.createVersion(quote, { label, note, source })
    await Promise.all([refreshVersions(), refreshLibrary()])
    notify('当前报价快照已保存。')
  }

  const handleCreateProject = async (input: {
    name: string
    customerName: string
    firstQuoteTitle: string
  }): Promise<ProjectFolder | undefined> => {
    try {
      await repository.save(quote)
      const folder = await repository.createProject({
        name: input.name,
        customerName: input.customerName,
      })
      const fresh = replaceWithNewQuote({
        folderId: folder.id,
        quoteTitle: input.firstQuoteTitle || '初版报价',
        projectName: folder.name,
        customerName: folder.customerName || '待填写客户名称',
        brandMode,
        issuerName: defaultIssuerForNew,
      })
      await repository.save(fresh)
      setVersions([])
      await refreshLibrary()
      notify(`已创建项目文件夹「${folder.name}」并生成「${fresh.quoteTitle}」。`)
      return folder
    } catch (error) {
      notify(
        error instanceof Error ? error.message : '新建项目文件夹失败。',
        true,
      )
      return undefined
    }
  }

  const handleUpdateProject = async (
    folderId: string,
    patch: { name?: string; customerName?: string },
  ) => {
    try {
      await repository.updateProject(folderId, patch)
      await refreshLibrary()
      notify('项目文件夹信息已更新。')
    } catch (error) {
      notify(
        error instanceof Error ? error.message : '更新项目文件夹失败。',
        true,
      )
    }
  }

  const handleDeleteProject = async (folderId: string) => {
    try {
      const wasActiveFolder = quote.folderId === folderId
      await repository.deleteProject(folderId)
      const remaining = await repository.listDocuments()
      if (wasActiveFolder) {
        if (remaining[0]) {
          setQuote(remaining[0])
          await refreshVersions(remaining[0].id)
        } else {
          const fallbackFolder = await repository.createProject({
            name: '默认项目',
            customerName: '',
          })
          const fresh = replaceWithNewQuote({
            folderId: fallbackFolder.id,
            quoteTitle: '初版报价',
            projectName: fallbackFolder.name,
            brandMode,
            issuerName: defaultIssuerForNew,
          })
          await repository.save(fresh)
          setVersions([])
        }
      }
      await refreshLibrary()
      notify('项目文件夹已删除。')
    } catch (error) {
      notify(
        error instanceof Error ? error.message : '删除项目文件夹失败。',
        true,
      )
    }
  }

  const handleCreateBlankQuoteInFolder = async (
    folderId: string,
    quoteTitle: string,
  ) => {
    try {
      await repository.save(quote)
      const folder = await repository.getProject(folderId)
      const siblings = await repository.listByFolder(folderId)
      const fresh = replaceWithNewQuote({
        folderId,
        quoteTitle: quoteTitle || `方案 ${siblings.length + 1}`,
        projectName: folder?.name || '未命名项目',
        customerName: folder?.customerName || '待填写客户名称',
        brandMode,
        issuerName: defaultIssuerForNew,
      })
      await repository.save(fresh)
      setVersions([])
      await refreshLibrary()
      setProjectsOpen(false)
      notify(`已在「${folder?.name ?? '当前项目'}」新建「${fresh.quoteTitle}」。`)
    } catch (error) {
      notify(
        error instanceof Error ? error.message : '新建报价单失败。',
        true,
      )
    }
  }

  const handleIterateQuoteInFolder = async (
    folderId: string,
    sourceQuoteId: string | undefined,
    quoteTitle: string,
  ) => {
    try {
      await repository.save(quote)
      const siblings = await repository.listByFolder(folderId)
      const sourceDoc =
        sourceQuoteId && sourceQuoteId !== quote.id
          ? (await repository.get(sourceQuoteId)) ?? quote
          : quote
      const iterated = createIteratedQuote(sourceDoc, {
        folderId,
        quoteTitle,
        siblingCount: siblings.length,
      })
      await repository.save(iterated)
      setQuote(iterated)
      setVersions([])
      await refreshLibrary()
      setProjectsOpen(false)
      notify(`已迭代生成新报价单「${iterated.quoteTitle}」。`)
    } catch (error) {
      notify(
        error instanceof Error ? error.message : '迭代新报价单失败。',
        true,
      )
    }
  }

  const openQuote = async (quoteId: string) => {
    if (quoteId === quote.id) {
      setProjectsOpen(false)
      return
    }
    await repository.save(quote)
    const document = await repository.get(quoteId)
    if (!document) {
      notify('未找到这份报价。', true)
      return
    }
    setQuote(document)
    await refreshVersions(document.id)
    setProjectsOpen(false)
    notify(`已切换到「${document.quoteTitle || document.metadata.quoteNumber}」。`)
  }

  const handleRenameQuote = async (quoteId: string, quoteTitle: string) => {
    const updated = await repository.renameQuote(quoteId, quoteTitle)
    if (!updated) return
    if (quoteId === quote.id) {
      updateQuote((current) => ({
        ...current,
        quoteTitle: updated.quoteTitle,
      }))
    }
    await refreshLibrary()
    notify(`报价单已重命名为「${updated.quoteTitle}」。`)
  }

  const handleMoveQuote = async (quoteId: string, targetFolderId: string) => {
    const updated = await repository.moveQuoteToFolder(quoteId, targetFolderId)
    if (!updated) return
    if (quoteId === quote.id) {
      updateQuote((current) => ({
        ...current,
        folderId: targetFolderId,
      }))
    }
    await refreshLibrary()
    const targetFolder = await repository.getProject(targetFolderId)
    notify(`已移动至项目文件夹「${targetFolder?.name ?? '目标项目'}」。`)
  }

  const deleteLocalQuote = async (quoteId: string) => {
    const targetFolderId = quote.folderId
    await repository.delete(quoteId)
    if (quoteId === quote.id) {
      const sameFolderDocs = targetFolderId
        ? await repository.listByFolder(targetFolderId)
        : []
      const nextSameFolder = sameFolderDocs[0]
        ? await repository.get(sameFolderDocs[0].id)
        : undefined
      if (nextSameFolder) {
        setQuote(nextSameFolder)
        await refreshVersions(nextSameFolder.id)
      } else {
        const remaining = await repository.listDocuments()
        if (remaining[0]) {
          setQuote(remaining[0])
          await refreshVersions(remaining[0].id)
        } else {
          const folder =
            (targetFolderId && (await repository.getProject(targetFolderId))) ||
            (await repository.createProject({
              name: '默认项目',
              customerName: '',
            }))
          const fresh = replaceWithNewQuote({
            folderId: folder.id,
            quoteTitle: '初版报价',
            projectName: folder.name,
            customerName: folder.customerName || '待填写客户名称',
            brandMode,
            issuerName: defaultIssuerForNew,
          })
          await repository.save(fresh)
          setVersions([])
        }
      }
    }
    await refreshLibrary()
    notify('本地报价单已删除。')
  }

  const restoreFixedVersion = async (version: QuoteVersion) => {
    const result = await repository.restore(version.id)
    setQuote(result.quote)
    await Promise.all([refreshVersions(result.quote.id), refreshLibrary()])
    notify(`已恢复快照 V${version.versionNumber}，并建立新的恢复记录。`)
  }

  const promoteVersionToFolderQuote = async (version: QuoteVersion) => {
    try {
      await repository.save(quote)
      let targetFolderId = quote.folderId
      if (!targetFolderId) {
        const folder = await repository.createProject({
          name:
            version.snapshot.metadata.projectName ||
            quote.metadata.projectName ||
            '默认项目',
          customerName:
            version.snapshot.metadata.customerName === '待填写客户名称'
              ? ''
              : version.snapshot.metadata.customerName,
        })
        targetFolderId = folder.id
      }
      const siblings = await repository.listByFolder(targetFolderId)
      const defaultName =
        version.label && !version.label.endsWith('导出')
          ? version.label
          : `V${version.versionNumber} 拆分方案`
      const promoted = createIteratedQuote(version.snapshot, {
        folderId: targetFolderId,
        quoteTitle: defaultName,
        siblingCount: siblings.length,
      })
      await repository.save(promoted)
      setQuote(promoted)
      setVersions([])
      await refreshLibrary()
      setHistoryOpen(false)
      notify(`已将快照 V${version.versionNumber} 存为项目内独立报价「${promoted.quoteTitle}」。`)
    } catch (error) {
      notify(
        error instanceof Error ? error.message : '存为独立报价失败。',
        true,
      )
    }
  }

  const importJson = async (file: File) => {
    try {
      const text = await file.text()
      const parsed = parseQuoteImport(text)
      if (isCloudMode) {
        const result = await importCloudBackup(parsed.backup, 'merge')
        const imported = parsed.backup.quotes[0]
        if (imported) {
          const saved = await repository.get(imported.id)
          if (saved) setQuote(saved)
          await refreshVersions(imported.id)
        }
        await refreshLibrary()
        const warningText = parsed.warnings.length
          ? ` ${parsed.warnings.join(' ')}`
          : ''
        notify(`已导入 ${result.quoteCount} 份报价到您的云端空间。${warningText}`)
        return
      }

      const result = await importDatabaseBackup(text, { mode: 'merge' })
      await repository.ensureFoldersForOrphanQuotes()
      const imported = parsed.backup.quotes[0]
      if (imported) {
        const saved = await repository.get(imported.id)
        if (saved) setQuote(saved)
        await refreshVersions(imported.id)
      }
      await refreshLibrary()
      const warningText = result.warnings.length
        ? ` ${result.warnings.join(' ')}`
        : ''
      notify(`已导入 ${result.quoteCount} 份报价并归入项目文件夹。${warningText}`)
    } catch (error) {
      notify(error instanceof Error ? error.message : '导入失败。', true)
    }
  }

  const recordExport = async (format: 'CSV' | 'PDF' | 'JSON') => {
    const tpl = getTemplateById(activeTemplateId)
    await repository.createVersion(quote, {
      label: `${format} 导出`,
      note:
        format === 'PDF'
          ? `导出 PDF（${tpl.label}）时自动固定`
          : `导出 ${format} 文件时自动固定`,
      source: 'export',
    })
    const nextVersions = await repository.listVersions(quote.id)
    setVersions(nextVersions)
    await refreshLibrary()
    return nextVersions
  }

  const exportCsv = async () => {
    if (!canExport) return
    try {
      downloadQuoteCsv(quote, allocation)
      await recordExport('CSV')
      notify('CSV 已导出。')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'CSV 导出失败。', true)
    }
  }

  const exportJson = async () => {
    if (!canExport) return
    try {
      const currentVersions = await recordExport('JSON')
      const folder = quote.folderId
        ? await repository.getProject(quote.folderId)
        : undefined
      downloadQuoteJsonBackup(
        quote,
        currentVersions,
        folder ? [folder] : undefined,
      )
      notify('JSON 备份已导出。')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'JSON 导出失败。', true)
    }
  }

  const exportPdf = async () => {
    if (!canExport) return
    try {
      await recordExport('PDF')
      const previousTitle = document.title
      const safeProject = (quote.metadata.projectName || '报价单').replace(
        /[\\/:*?"<>|]/g,
        '_',
      )
      const brandPrefix = canUseHowfrogBrand
        ? 'HOWFROG'
        : (quote.metadata.issuerName?.trim() || 'QUOTATION').replace(
            /[\\/:*?"<>|]/g,
            '_',
          )
      document.title = `${brandPrefix}_${safeProject}_${quote.metadata.quoteNumber}_${quote.metadata.quoteDate}`
      window.print()
      window.setTimeout(() => {
        document.title = previousTitle
      }, 600)
      notify('已调起 A4 PDF 导出（深色版请勾选「背景图形」）。')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'PDF 导出失败。', true)
    }
  }

  const handleSelectTemplate = (nextTemplateId: string) => {
    const result = setTemplateId(nextTemplateId)
    if (result.autoAdjustedColor === 'white') {
      notify('深色底已自动将纯黑 Logo 切换为雾白，保证清晰可读。')
    } else if (result.autoAdjustedColor === 'black') {
      notify('浅色底已自动将雾白 Logo 切换为纯黑，保证清晰可读。')
    }
  }

  const handleUploadVintagePhoto = async (file: File) => {
    try {
      const compressedDataUrl = await readPhotoAsDataUrl(file)
      let storedUrl = compressedDataUrl
      if (isCloudMode) {
        try {
          storedUrl = await uploadCloudPhoto(compressedDataUrl)
        } catch {
          storedUrl = compressedDataUrl
        }
      }
      updatePhotoOverlay(
        { dataUrl: storedUrl, visible: true },
        { recordHistory: true },
      )
      notify('照片已上传，可直接在右侧报价单上拖拽挪位或拉动右下角缩放。')
    } catch (error) {
      notify(error instanceof Error ? error.message : '照片上传失败。', true)
    }
  }

  if (!hydrated) {
    return (
      <main className="loading-screen">
        <div className="brand-mark-fallback">
          {canUseHowfrogBrand ? 'HOWFROG' : 'QUOTE STUDIO'}
        </div>
        <span>{isCloudMode ? '正在同步云端项目文件夹' : '正在读取本地项目文件夹'}</span>
      </main>
    )
  }

  return (
    <div className="app">
      <TopBar
        folderName={currentFolder?.name ?? quote.metadata.projectName}
        folderQuoteCount={currentFolder?.quoteCount ?? 1}
        quoteTitle={quote.quoteTitle || '初版报价'}
        quoteNumber={quote.metadata.quoteNumber}
        templateId={activeTemplateId}
        saveState={saveState}
        lastSavedAt={lastSavedAt}
        canUndo={past.length > 0}
        canRedo={future.length > 0}
        importRef={importRef}
        onSelectTemplate={handleSelectTemplate}
        onUndo={undo}
        onRedo={redo}
        onNewIteration={() => openProjectDrawer('iterate')}
        onOpenProjects={() => openProjectDrawer('current')}
        onCreateProject={() => openProjectDrawer('create')}
        onOpenHistory={() => setHistoryOpen(true)}
        onSaveVersion={() => setHistoryOpen(true)}
        onImport={(file) => void importJson(file)}
        onExportJson={() => void exportJson()}
        onExportCsv={() => void exportCsv()}
        onExportPdf={() => void exportPdf()}
        onLock={onLock}
        exportDisabled={!canExport}
        user={user}
        onOpenAccount={isCloudMode ? () => setAccountOpen(true) : undefined}
      />

      <main className="workspace-split">
        <aside className="editor-column">
          <BrandLogoPicker
            canUseHowfrogBrand={canUseHowfrogBrand}
            style={renderModel.headerLogoStyle}
            color={renderModel.headerLogoColor}
            theme={activeTemplate.theme}
            issuerName={renderModel.issuerName}
            onChangeStyle={setHeaderLogoStyle}
            onChangeColor={setHeaderLogoColor}
            onChangeIssuerName={(issuerName) =>
              updateQuote((current) => ({
                ...current,
                metadata: {
                  ...current.metadata,
                  issuerName,
                },
              }))
            }
          />

          {activeTemplateId === 'v3-c-vintage' && (
            <LayoutPhotoPanel
              photo={renderModel.photoOverlay}
              fileInputRef={photoUploadRef}
              onUploadFile={(file) => void handleUploadVintagePhoto(file)}
              onChange={(patch) => updatePhotoOverlay(patch)}
              onResetLayout={() => {
                resetPhotoOverlayLayout()
                notify('照片位置与尺寸已复位。')
              }}
            />
          )}

          {activeTemplateId === 'v3-d-retro' && (
            <RetroAsciiPanel
              config={renderModel.retroAscii}
              canUseHowfrogBrand={canUseHowfrogBrand}
              onChange={(patch) => updateRetroAscii(patch)}
            />
          )}

          <QuoteSetupPanel
            quote={quote}
            folderName={currentFolder?.name ?? quote.metadata.projectName}
            folderQuoteCount={currentFolder?.quoteCount}
            preTaxCents={renderModel.preTaxTotalCents}
            taxCents={renderModel.taxTotalCents}
            calculatedInclusiveCents={renderModel.calculatedInclusiveTotalCents}
            inclusiveCents={renderModel.inclusiveTotalCents}
            isPackageOverride={renderModel.isPackageOverride}
            packageAdjustmentCents={renderModel.packageAdjustmentCents}
            issueCount={activeIssues.length}
            onOpenProjects={() => openProjectDrawer('current')}
            onUpdate={updateQuote}
            onPhaseWeight={setPhaseWeight}
            onSetPackageTotal={(nextCents) => {
              setPackageTotal(nextCents)
              if (nextCents === null) {
                notify('已恢复按明细自动计算含税总价')
              } else {
                notify(
                  `已应用整包打包价 ¥${(nextCents / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}`,
                )
              }
            }}
            onTogglePackageAdjustment={setShowPackageAdjustment}
          />

          {quote.mode === 'items' ? (
            <LineItemsEditor
              items={quote.lineItems ?? createDefaultLineItems()}
              summary={lineSummary}
              onAdd={addLineItem}
              onUpdate={updateLineItem}
              onRemove={removeLineItem}
              onMove={moveLineItem}
              onReverseSolve={(targetCents) => {
                reverseSolveLineItems(targetCents)
                notify(
                  `已按含税总价 ¥${(targetCents / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })} 反算单价`,
                )
              }}
            />
          ) : (
            <>
              <CategoryEditor
                quote={quote}
                allocation={allocation}
                onAddCategory={addCategory}
                onUpdateCategory={updateCategory}
                onRemoveCategory={removeCategory}
                onMoveCategory={moveCategory}
                onAddItem={addItem}
                onUpdateItem={updateItem}
                onRemoveItem={removeItem}
                onMoveItem={moveItem}
              />
              <QuoteTable quote={quote} allocation={allocation} />
            </>
          )}

          <TermsEditor
            terms={quote.terms ?? createDefaultTerms(brandMode)}
            showClientSign={quote.showClientSign ?? true}
            onAddTerm={addTerm}
            onUpdateTerm={updateTerm}
            onRemoveTerm={removeTerm}
            onResetTerms={() => {
              resetTerms(brandMode)
              notify(
                canUseHowfrogBrand
                  ? '已恢复 HOWFROG 默认 5 条声明'
                  : '已恢复通用默认 5 条声明',
              )
            }}
            onToggleClientSign={(showClientSign) =>
              updateQuote((current) => ({ ...current, showClientSign }))
            }
          />
        </aside>

        <QuoteA4Preview
          templateId={activeTemplateId}
          model={renderModel}
          onPhotoChange={(patch) => updatePhotoOverlay(patch)}
          onRequestPhotoUpload={() => photoUploadRef.current?.click()}
        />
      </main>

      <HistoryPanel
        open={historyOpen}
        folderName={currentFolder?.name}
        quoteTitle={quote.quoteTitle}
        versions={versions}
        onClose={() => setHistoryOpen(false)}
        onCreateVersion={(label, note) => createFixedVersion(label, note)}
        onRestoreVersion={restoreFixedVersion}
        onPromoteToFolderQuote={promoteVersionToFolderQuote}
      />

      <ProjectPanel
        open={projectsOpen}
        launchMode={projectsLaunchMode}
        currentQuoteId={quote.id}
        currentFolderId={quote.folderId}
        projects={projects}
        records={records}
        onClose={() => setProjectsOpen(false)}
        onCreateProject={handleCreateProject}
        onUpdateProject={handleUpdateProject}
        onDeleteProject={handleDeleteProject}
        onCreateBlankQuoteInFolder={handleCreateBlankQuoteInFolder}
        onIterateQuoteInFolder={handleIterateQuoteInFolder}
        onOpenQuote={openQuote}
        onRenameQuote={handleRenameQuote}
        onMoveQuote={handleMoveQuote}
        onDeleteQuote={deleteLocalQuote}
      />

      {user && onUserUpdated && (
        <AccountAdminModal
          open={accountOpen}
          user={user}
          onClose={() => setAccountOpen(false)}
          onUserUpdated={onUserUpdated}
          onDataImported={async () => {
            await hydrateWorkspace()
          }}
          onLogout={onLock}
          onNotify={notify}
        />
      )}

      {toast && (
        <div
          className={`toast${toast.error ? ' is-error' : ''}`}
          role="status"
        >
          {toast.message}
        </div>
      )}
    </div>
  )
}

function App() {
  const [authBooting, setAuthBooting] = useState(true)
  const [cloudAvailable, setCloudAvailable] = useState(false)
  const [ownerInitialized, setOwnerInitialized] = useState(true)
  const [cloudUser, setCloudUser] = useState<AuthUser | null>(null)
  const [localUnlocked, setLocalUnlocked] = useState<boolean>(() =>
    isAccessUnlocked(),
  )

  useEffect(() => {
    let active = true
    const checkCloud = async () => {
      try {
        const res = await fetchAuthMe()
        if (!active) return
        setCloudAvailable(true)
        setOwnerInitialized(res.ownerInitialized)
        setCloudUser(res.user)
      } catch {
        if (!active) return
        setCloudAvailable(false)
      } finally {
        if (active) setAuthBooting(false)
      }
    }
    void checkCloud()
    return () => {
      active = false
    }
  }, [])

  if (authBooting) {
    return (
      <main className="loading-screen">
        <div className="brand-mark-fallback">HOWFROG</div>
        <span>正在连接云端服务</span>
      </main>
    )
  }

  if (cloudAvailable) {
    if (!cloudUser) {
      return (
        <AuthGate
          ownerInitialized={ownerInitialized}
          onAuthenticated={(nextUser) => {
            setOwnerInitialized(true)
            setCloudUser(nextUser)
          }}
        />
      )
    }

    return (
      <QuoteWorkspace
        key={cloudUser.id}
        user={cloudUser}
        onUserUpdated={(next) => setCloudUser(next)}
        onLock={() => {
          void logoutAccount().finally(() => {
            setCloudUser(null)
          })
        }}
      />
    )
  }

  if (!localUnlocked) {
    return <PasscodeGate onUnlock={() => setLocalUnlocked(true)} />
  }

  return (
    <QuoteWorkspace
      key="local"
      onLock={() => {
        lockAccess()
        setLocalUnlocked(false)
      }}
    />
  )
}

export default App
