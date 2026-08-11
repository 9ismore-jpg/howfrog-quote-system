import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CategoryEditor } from './components/CategoryEditor'
import { HistoryPanel } from './components/HistoryPanel'
import { ProjectPanel } from './components/ProjectPanel'
import { QuoteSetupPanel } from './components/QuoteSetupPanel'
import { QuoteTable } from './components/QuoteTable'
import { TopBar } from './components/TopBar'
import { allocateQuote } from './domain/engine'
import type {
  QuoteListRecord,
  QuoteStatus,
  QuoteVersion,
} from './domain/types'
import { downloadQuoteCsv } from './features/export/csv'
import { downloadQuoteJsonBackup } from './features/export/json'
import {
  createQuoteRepository,
  importDatabaseBackup,
  parseQuoteImport,
} from './infrastructure'
import { formatCurrency } from './lib/format'
import { useQuoteStore } from './store/quoteStore'

const statusLabels: Record<QuoteStatus, string> = {
  draft: '草稿',
  sent: '已发送',
  confirmed: '已确认',
  void: '已作废',
}

function App() {
  const repository = useMemo(() => createQuoteRepository(), [])
  const importRef = useRef<HTMLInputElement>(null)
  const [hydrated, setHydrated] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [projectsOpen, setProjectsOpen] = useState(false)
  const [versions, setVersions] = useState<QuoteVersion[]>([])
  const [records, setRecords] = useState<QuoteListRecord[]>([])
  const [toast, setToast] = useState<{ message: string; error?: boolean } | null>(
    null,
  )

  const {
    quote,
    past,
    future,
    saveState,
    lastSavedAt,
    setQuote,
    replaceWithNewQuote,
    updateQuote,
    setPhaseWeight,
    addCategory,
    updateCategory,
    removeCategory,
    moveCategory,
    addItem,
    updateItem,
    removeItem,
    moveItem,
    undo,
    redo,
    setSaveState,
  } = useQuoteStore()

  const allocation = useMemo(() => allocateQuote(quote), [quote])
  const canExport = allocation.issues.length === 0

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
        notify(error instanceof Error ? error.message : '无法读取本地报价。', true)
      } finally {
        if (active) setHydrated(true)
      }
    }
    void hydrate()
    return () => {
      active = false
    }
    // The first quote is only the fallback used when the database is empty.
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
        notify(error instanceof Error ? error.message : '自动保存失败。', true)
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
    await repository.createVersion(quote, {
      label: `${format} 导出`,
      note: `导出 ${format} 文件时自动固定`,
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
      const fontUrl = new URL(
        `${import.meta.env.BASE_URL}fonts/NotoSansSC-VF.ttf`,
        window.location.origin,
      ).href
      const { downloadQuotePdf } = await import('./features/export/pdf')
      await downloadQuotePdf(quote, allocation, {
        brandName: '好蛙',
        font: {
          family: 'Noto Sans SC',
          regularUrl: fontUrl,
          boldUrl: fontUrl,
        },
      })
      await recordExport('PDF')
      notify('PDF 已导出。')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'PDF 导出失败。', true)
    }
  }

  if (!hydrated) {
    return (
      <main className="loading-screen">
        <div className="brand-mark">HF</div>
        <span>正在读取本地报价</span>
      </main>
    )
  }

  return (
    <div className="app">
      <TopBar
        projectName={quote.metadata.projectName}
        quoteNumber={quote.metadata.quoteNumber}
        saveState={saveState}
        lastSavedAt={lastSavedAt}
        canUndo={past.length > 0}
        canRedo={future.length > 0}
        importRef={importRef}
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

      <main className="workspace">
        <QuoteSetupPanel
          quote={quote}
          preTaxCents={allocation.preTaxTotalCents}
          taxCents={allocation.taxTotalCents}
          onUpdate={updateQuote}
          onPhaseWeight={setPhaseWeight}
        />

        <div className="workspace-main">
          <section className="workspace-summary">
            <div className="summary-title">
              <h1>{quote.metadata.projectName || '未命名报价项目'}</h1>
              <span>{quote.metadata.customerName || '未填写客户'}</span>
            </div>
            <label className="summary-status">
              <span>状态</span>
              <select
                value={quote.status}
                onChange={(event) =>
                  updateQuote((current) => ({
                    ...current,
                    status: event.target.value as QuoteStatus,
                  }))
                }
              >
                {(Object.keys(statusLabels) as QuoteStatus[]).map((status) => (
                  <option value={status} key={status}>
                    {statusLabels[status]}
                  </option>
                ))}
              </select>
            </label>
            <div className="summary-metric">
              <span>不含税</span>
              <strong>{formatCurrency(allocation.preTaxTotalCents)}</strong>
            </div>
            <div className="summary-metric">
              <span>税额</span>
              <strong>{formatCurrency(allocation.taxTotalCents)}</strong>
            </div>
            <div className="summary-metric is-total">
              <span>含税总价</span>
              <strong>{formatCurrency(allocation.inclusiveTotalCents)}</strong>
            </div>
          </section>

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

          <section className="notes-editor">
            <label className="field">
              <span>报价备注</span>
              <textarea
                rows={4}
                value={quote.metadata.notes}
                placeholder="付款方式、交付范围、修改次数等"
                onChange={(event) =>
                  updateQuote((current) => ({
                    ...current,
                    metadata: {
                      ...current.metadata,
                      notes: event.target.value,
                    },
                  }))
                }
              />
            </label>
          </section>
        </div>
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
        <div className={`toast${toast.error ? ' is-error' : ''}`} role="status">
          {toast.message}
        </div>
      )}
    </div>
  )
}

export default App
