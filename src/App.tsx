import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BrandLogoPicker } from './components/BrandLogoPicker'
import { CategoryEditor } from './components/CategoryEditor'
import { HistoryPanel } from './components/HistoryPanel'
import { LineItemsEditor } from './components/LineItemsEditor'
import { ProjectPanel } from './components/ProjectPanel'
import { QuoteA4Preview } from './components/QuoteA4Preview'
import { QuoteSetupPanel } from './components/QuoteSetupPanel'
import { QuoteTable } from './components/QuoteTable'
import { TermsEditor } from './components/TermsEditor'
import { TopBar } from './components/TopBar'
import { allocateQuote } from './domain/engine'
import {
  computeLineItemsSummary,
  createDefaultLineItems,
  createDefaultTerms,
} from './domain/lineItems'
import type { QuoteListRecord, QuoteVersion } from './domain/types'
import { downloadQuoteCsv } from './features/export/csv'
import { downloadQuoteJsonBackup } from './features/export/json'
import {
  createQuoteRepository,
  importDatabaseBackup,
  parseQuoteImport,
} from './infrastructure'
import { useQuoteStore } from './store/quoteStore'
import { DEFAULT_TEMPLATE_ID, getTemplateById } from './templates/registry'
import { buildQuoteRenderModel } from './templates/types'

function App() {
  const repository = useMemo(() => createQuoteRepository(), [])
  const importRef = useRef<HTMLInputElement>(null)
  const [hydrated, setHydrated] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [projectsOpen, setProjectsOpen] = useState(false)
  const [versions, setVersions] = useState<QuoteVersion[]>([])
  const [records, setRecords] = useState<QuoteListRecord[]>([])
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
    () => buildQuoteRenderModel(quote, allocation, lineSummary),
    [quote, allocation, lineSummary],
  )

  const notify = useCallback((message: string, error = false) => {
    setToast({ message, error })
  }, [])

  const refreshRecords = useCallback(async () => {
    setRecords(await repository.list())
  }, [repository])

  const refreshVersions = useCallback(
    async (quoteId = quote.id) => {
      setVersions(await repository.listVersions(quoteId))
    },
    [quote.id, repository],
  )

  useEffect(() => {
    let active = true
    const hydrate = async () => {
      try {
        const documents = await repository.listDocuments()
        if (!active) return
        if (documents[0]) {
          setQuote(documents[0])
          setVersions(await repository.listVersions(documents[0].id))
        } else {
          await repository.save(quote)
          setSaveState('saved', new Date().toISOString())
        }
        await refreshRecords()
      } catch (error) {
        notify(
          error instanceof Error ? error.message : '无法读取本地报价。',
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notify, refreshRecords, repository, setQuote, setSaveState])

  useEffect(() => {
    if (!hydrated) return
    setSaveState('saving')
    const timer = window.setTimeout(async () => {
      try {
        await repository.save(quote)
        setSaveState('saved', new Date().toISOString())
        await refreshRecords()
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
    refreshRecords,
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
      notify('报价存在未处理问题，不能保存正式版本。', true)
      return
    }
    await repository.createVersion(quote, { label, note, source })
    await Promise.all([refreshVersions(), refreshRecords()])
    notify('版本已保存。')
  }

  const newQuote = async () => {
    await repository.save(quote)
    replaceWithNewQuote()
    setHistoryOpen(false)
    setProjectsOpen(false)
    setVersions([])
    notify('已建立新的本地报价。')
  }

  const openQuote = async (quoteId: string) => {
    const document = await repository.get(quoteId)
    if (!document) {
      notify('未找到这份报价。', true)
      return
    }
    setQuote(document)
    await refreshVersions(document.id)
    setProjectsOpen(false)
  }

  const deleteLocalQuote = async (quoteId: string) => {
    await repository.delete(quoteId)
    const remaining = await repository.listDocuments()
    if (quoteId === quote.id) {
      if (remaining[0]) {
        setQuote(remaining[0])
        await refreshVersions(remaining[0].id)
      } else {
        replaceWithNewQuote()
        setVersions([])
      }
    }
    await refreshRecords()
    notify('本地报价已删除。')
  }

  const restoreFixedVersion = async (version: QuoteVersion) => {
    const result = await repository.restore(version.id)
    setQuote(result.quote)
    await Promise.all([refreshVersions(result.quote.id), refreshRecords()])
    notify(`已恢复 V${version.versionNumber}，并建立新的恢复版本。`)
  }

  const importJson = async (file: File) => {
    try {
      const text = await file.text()
      const parsed = parseQuoteImport(text)
      const result = await importDatabaseBackup(text, { mode: 'merge' })
      const imported = parsed.backup.quotes[0]
      if (imported) {
        const saved = await repository.get(imported.id)
        if (saved) setQuote(saved)
        await refreshVersions(imported.id)
      }
      await refreshRecords()
      const warningText = result.warnings.length
        ? ` ${result.warnings.join(' ')}`
        : ''
      notify(`已导入 ${result.quoteCount} 份报价。${warningText}`)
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
    await refreshRecords()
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
      downloadQuoteJsonBackup(quote, currentVersions)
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
      document.title = `HOWFROG_${safeProject}_${quote.metadata.quoteNumber}_${quote.metadata.quoteDate}`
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

  if (!hydrated) {
    return (
      <main className="loading-screen">
        <div className="brand-mark-fallback">HOWFROG</div>
        <span>正在读取本地报价</span>
      </main>
    )
  }

  return (
    <div className="app">
      <TopBar
        projectName={quote.metadata.projectName}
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
        onNew={() => {
          if (window.confirm('新建报价？当前内容已经自动保存到项目库。')) {
            void newQuote()
          }
        }}
        onOpenProjects={() => setProjectsOpen(true)}
        onOpenHistory={() => setHistoryOpen(true)}
        onSaveVersion={() => setHistoryOpen(true)}
        onImport={(file) => void importJson(file)}
        onExportJson={() => void exportJson()}
        onExportCsv={() => void exportCsv()}
        onExportPdf={() => void exportPdf()}
        exportDisabled={!canExport}
      />

      <main className="workspace-split">
        <aside className="editor-column">
          <BrandLogoPicker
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

          <QuoteSetupPanel
            quote={quote}
            preTaxCents={renderModel.preTaxTotalCents}
            taxCents={renderModel.taxTotalCents}
            inclusiveCents={renderModel.inclusiveTotalCents}
            issueCount={activeIssues.length}
            onUpdate={updateQuote}
            onPhaseWeight={setPhaseWeight}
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
            terms={quote.terms ?? createDefaultTerms()}
            showClientSign={quote.showClientSign ?? true}
            onAddTerm={addTerm}
            onUpdateTerm={updateTerm}
            onRemoveTerm={removeTerm}
            onResetTerms={() => {
              resetTerms()
              notify('已恢复 HOWFROG 默认 5 条声明')
            }}
            onToggleClientSign={(showClientSign) =>
              updateQuote((current) => ({ ...current, showClientSign }))
            }
          />
        </aside>

        <QuoteA4Preview templateId={activeTemplateId} model={renderModel} />
      </main>

      <HistoryPanel
        open={historyOpen}
        versions={versions}
        onClose={() => setHistoryOpen(false)}
        onCreateVersion={(label, note) => createFixedVersion(label, note)}
        onRestoreVersion={restoreFixedVersion}
      />
      <ProjectPanel
        open={projectsOpen}
        currentQuoteId={quote.id}
        records={records}
        onClose={() => setProjectsOpen(false)}
        onNew={() => void newQuote()}
        onOpen={(quoteId) => void openQuote(quoteId)}
        onDelete={(quoteId) => void deleteLocalQuote(quoteId)}
      />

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

export default App
