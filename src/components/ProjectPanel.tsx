import {
  ArrowLeft,
  Check,
  ChevronRight,
  CopyPlus,
  FilePlus2,
  FileText,
  Folder,
  FolderInput,
  FolderOpen,
  FolderPlus,
  Pencil,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import type {
  ProjectFolder,
  ProjectFolderSummary,
  QuoteListRecord,
} from '../domain/types'
import { formatCurrency, formatDateTime } from '../lib/format'
import { IconButton } from './controls'

export type ProjectDrawerLaunchMode = 'current' | 'all' | 'create' | 'iterate'

const statusLabels: Record<QuoteListRecord['status'], string> = {
  draft: '草稿',
  sent: '已发送',
  confirmed: '已确认',
  void: '已作废',
}

export function ProjectPanel({
  open,
  launchMode,
  currentQuoteId,
  currentFolderId,
  projects,
  records,
  onClose,
  onCreateProject,
  onUpdateProject,
  onDeleteProject,
  onCreateBlankQuoteInFolder,
  onIterateQuoteInFolder,
  onOpenQuote,
  onRenameQuote,
  onMoveQuote,
  onDeleteQuote,
}: {
  open: boolean
  launchMode: ProjectDrawerLaunchMode
  currentQuoteId: string
  currentFolderId?: string
  projects: ProjectFolderSummary[]
  records: QuoteListRecord[]
  onClose: () => void
  onCreateProject: (input: {
    name: string
    customerName: string
    firstQuoteTitle: string
  }) => Promise<ProjectFolder | undefined>
  onUpdateProject: (
    folderId: string,
    patch: { name?: string; customerName?: string },
  ) => Promise<void>
  onDeleteProject: (folderId: string) => Promise<void>
  onCreateBlankQuoteInFolder: (
    folderId: string,
    quoteTitle: string,
  ) => Promise<void>
  onIterateQuoteInFolder: (
    folderId: string,
    sourceQuoteId: string | undefined,
    quoteTitle: string,
  ) => Promise<void>
  onOpenQuote: (quoteId: string) => Promise<void>
  onRenameQuote: (quoteId: string, quoteTitle: string) => Promise<void>
  onMoveQuote: (quoteId: string, targetFolderId: string) => Promise<void>
  onDeleteQuote: (quoteId: string) => Promise<void>
}) {
  const [view, setView] = useState<'folders' | 'detail'>('folders')
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')

  // New project folder inline form
  const [creatingFolder, setCreatingFolder] = useState(false)
  const [newFolderName, setNewFolderName] = useState('')
  const [newFolderCustomer, setNewFolderCustomer] = useState('')
  const [newFirstQuoteTitle, setNewFirstQuoteTitle] = useState('初版报价')

  // Inline rename project folder
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null)
  const [editFolderName, setEditFolderName] = useState('')
  const [editFolderCustomer, setEditFolderCustomer] = useState('')

  // Inline create / iterate quote inside selected folder
  const [quoteActionMode, setQuoteActionMode] = useState<
    null | { kind: 'iterate'; sourceQuoteId?: string } | { kind: 'blank' }
  >(null)
  const [newQuoteTitle, setNewQuoteTitle] = useState('')

  // Inline rename quote
  const [renamingQuoteId, setRenamingQuoteId] = useState<string | null>(null)
  const [renameQuoteDraft, setRenameQuoteDraft] = useState('')

  // Inline move quote dropdown
  const [movingQuoteId, setMovingQuoteId] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setEditingFolderId(null)
    setRenamingQuoteId(null)
    setMovingQuoteId(null)

    if (launchMode === 'create') {
      setView('folders')
      setCreatingFolder(true)
      setQuoteActionMode(null)
      setNewFolderName('')
      setNewFolderCustomer('')
      setNewFirstQuoteTitle('初版报价')
      return
    }

    if (launchMode === 'all') {
      setView('folders')
      setCreatingFolder(false)
      setQuoteActionMode(null)
      return
    }

    const activeFolder =
      (currentFolderId &&
        projects.find((project) => project.id === currentFolderId)) ||
      projects[0]

    if (activeFolder) {
      setSelectedFolderId(activeFolder.id)
      setView('detail')
      setCreatingFolder(false)
      if (launchMode === 'iterate') {
        const count = records.filter(
          (record) => record.folderId === activeFolder.id,
        ).length
        setQuoteActionMode({ kind: 'iterate', sourceQuoteId: currentQuoteId })
        setNewQuoteTitle(`V${count + 1} 迭代报价`)
      } else {
        setQuoteActionMode(null)
      }
    } else {
      setView('folders')
      setCreatingFolder(true)
      setQuoteActionMode(null)
    }
    // Only reset drawer view when opened or launchMode changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, launchMode])

  const selectedFolder = useMemo(
    () => projects.find((project) => project.id === selectedFolderId) ?? null,
    [projects, selectedFolderId],
  )

  // If the selected folder was deleted externally, fall back to folder list
  useEffect(() => {
    if (view === 'detail' && selectedFolderId && !selectedFolder) {
      setView('folders')
      setSelectedFolderId(null)
    }
  }, [selectedFolder, selectedFolderId, view])

  const filteredProjects = useMemo(() => {
    const keyword = searchQuery.trim().toLowerCase()
    if (!keyword) return projects
    return projects.filter(
      (project) =>
        project.name.toLowerCase().includes(keyword) ||
        project.customerName.toLowerCase().includes(keyword),
    )
  }, [projects, searchQuery])

  const folderQuotes = useMemo(() => {
    if (!selectedFolder) return []
    return records
      .filter((record) => record.folderId === selectedFolder.id)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  }, [records, selectedFolder])

  const openFolderDetail = (folderId: string) => {
    setSelectedFolderId(folderId)
    setView('detail')
    setCreatingFolder(false)
    setEditingFolderId(null)
    setQuoteActionMode(null)
    setRenamingQuoteId(null)
    setMovingQuoteId(null)
  }

  const handleCreateFolderSubmit = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault()
    const name = newFolderName.trim()
    if (!name) return
    const created = await onCreateProject({
      name,
      customerName: newFolderCustomer.trim(),
      firstQuoteTitle: newFirstQuoteTitle.trim() || '初版报价',
    })
    setCreatingFolder(false)
    setNewFolderName('')
    setNewFolderCustomer('')
    setNewFirstQuoteTitle('初版报价')
    if (created) {
      setSelectedFolderId(created.id)
      setView('detail')
    }
  }

  const startFolderEdit = (folder: ProjectFolderSummary) => {
    setEditingFolderId(folder.id)
    setEditFolderName(folder.name)
    setEditFolderCustomer(folder.customerName)
  }

  const commitFolderEdit = async (folderId: string) => {
    const trimmed = editFolderName.trim()
    if (!trimmed) return
    await onUpdateProject(folderId, {
      name: trimmed,
      customerName: editFolderCustomer.trim(),
    })
    setEditingFolderId(null)
  }

  const openQuoteCreation = (
    kind: 'iterate' | 'blank',
    sourceQuoteId?: string,
  ) => {
    const nextIndex = folderQuotes.length + 1
    if (kind === 'iterate') {
      const resolvedSource =
        sourceQuoteId ??
        (folderQuotes.some((item) => item.id === currentQuoteId)
          ? currentQuoteId
          : folderQuotes[0]?.id)
      setQuoteActionMode({ kind: 'iterate', sourceQuoteId: resolvedSource })
      setNewQuoteTitle(`V${nextIndex} 迭代报价`)
    } else {
      setQuoteActionMode({ kind: 'blank' })
      setNewQuoteTitle(`方案 ${nextIndex}`)
    }
  }

  const handleQuoteActionSubmit = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault()
    if (!selectedFolder || !quoteActionMode) return
    const title = newQuoteTitle.trim() || `报价单 ${folderQuotes.length + 1}`
    if (quoteActionMode.kind === 'iterate') {
      await onIterateQuoteInFolder(
        selectedFolder.id,
        quoteActionMode.sourceQuoteId,
        title,
      )
    } else {
      await onCreateBlankQuoteInFolder(selectedFolder.id, title)
    }
    setQuoteActionMode(null)
    setNewQuoteTitle('')
  }

  const commitQuoteRename = async (quoteId: string) => {
    const trimmed = renameQuoteDraft.trim()
    if (!trimmed) return
    await onRenameQuote(quoteId, trimmed)
    setRenamingQuoteId(null)
  }

  const currentFolderSummary = projects.find((p) => p.id === currentFolderId)

  return (
    <>
      <button
        type="button"
        aria-label="关闭项目文件夹"
        className={`drawer-backdrop${open ? ' is-open' : ''}`}
        onClick={onClose}
      />
      <aside
        className={`side-drawer project-drawer${open ? ' is-open' : ''}`}
        aria-hidden={!open}
      >
        <header>
          <div>
            <h2>项目文件夹</h2>
            <span>
              {projects.length} 个项目 · {records.length} 份报价单
            </span>
          </div>
          <IconButton label="关闭" onClick={onClose}>
            <X size={18} />
          </IconButton>
        </header>

        <div className="drawer-tabs" role="tablist" aria-label="项目视图切换">
          <button
            type="button"
            role="tab"
            aria-selected={view === 'folders'}
            className={`drawer-tab${view === 'folders' ? ' is-active' : ''}`}
            onClick={() => {
              setView('folders')
              setQuoteActionMode(null)
            }}
          >
            <Folder size={13} />
            全部项目 ({projects.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={view === 'detail'}
            disabled={!selectedFolder && !currentFolderSummary}
            className={`drawer-tab${view === 'detail' ? ' is-active' : ''}`}
            onClick={() => {
              const target = selectedFolder ?? currentFolderSummary
              if (target) openFolderDetail(target.id)
            }}
          >
            <FolderOpen size={13} />
            当前文件夹 ({(selectedFolder ?? currentFolderSummary)?.quoteCount ?? 0})
          </button>
        </div>

        {view === 'folders' ? (
          <div className="drawer-body">
            <div className="folder-toolbar">
              <div className="drawer-search">
                <Search size={13} />
                <input
                  value={searchQuery}
                  placeholder="搜索项目或客户名称…"
                  aria-label="搜索项目文件夹"
                  onChange={(event) => setSearchQuery(event.target.value)}
                />
              </div>
              <button
                type="button"
                className="button button-primary button-sm"
                onClick={() => setCreatingFolder((prev) => !prev)}
              >
                <FolderPlus size={14} />
                新建项目
              </button>
            </div>

            {creatingFolder && (
              <form
                className="inline-create-card"
                onSubmit={(event) => void handleCreateFolderSubmit(event)}
              >
                <div className="inline-create-head">
                  <strong>新建项目文件夹</strong>
                  <IconButton
                    label="取消新建"
                    onClick={() => setCreatingFolder(false)}
                  >
                    <X size={13} />
                  </IconButton>
                </div>
                <label className="field">
                  <span>项目文件夹名称 *</span>
                  <input
                    autoFocus
                    required
                    value={newFolderName}
                    placeholder="如：阶跃 · 动态影像与视觉海报"
                    onChange={(event) => setNewFolderName(event.target.value)}
                  />
                </label>
                <div className="form-grid">
                  <label className="field">
                    <span>客户名称</span>
                    <input
                      value={newFolderCustomer}
                      placeholder="如：阶跃"
                      onChange={(event) =>
                        setNewFolderCustomer(event.target.value)
                      }
                    />
                  </label>
                  <label className="field">
                    <span>首份报价单命名</span>
                    <input
                      value={newFirstQuoteTitle}
                      placeholder="初版报价"
                      onChange={(event) =>
                        setNewFirstQuoteTitle(event.target.value)
                      }
                    />
                  </label>
                </div>
                <div className="inline-create-actions">
                  <button
                    type="button"
                    className="button button-secondary button-sm"
                    onClick={() => setCreatingFolder(false)}
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    className="button button-lime button-sm"
                  >
                    <FolderPlus size={13} />
                    创建文件夹并开始报价
                  </button>
                </div>
              </form>
            )}

            <div className="project-list">
              {filteredProjects.map((folder) => {
                const isEditing = editingFolderId === folder.id
                const isActiveFolder = folder.id === currentFolderId
                return (
                  <article
                    key={folder.id}
                    className={`folder-card${isActiveFolder ? ' is-current' : ''}`}
                  >
                    {isEditing ? (
                      <div className="inline-edit-stack">
                        <input
                          autoFocus
                          className="inline-edit-input"
                          value={editFolderName}
                          aria-label="编辑项目名称"
                          placeholder="项目文件夹名称"
                          onChange={(event) =>
                            setEditFolderName(event.target.value)
                          }
                          onKeyDown={(event) => {
                            if (event.key === 'Enter') {
                              void commitFolderEdit(folder.id)
                            } else if (event.key === 'Escape') {
                              setEditingFolderId(null)
                            }
                          }}
                        />
                        <input
                          className="inline-edit-input"
                          value={editFolderCustomer}
                          aria-label="编辑客户名称"
                          placeholder="客户名称（选填）"
                          onChange={(event) =>
                            setEditFolderCustomer(event.target.value)
                          }
                          onKeyDown={(event) => {
                            if (event.key === 'Enter') {
                              void commitFolderEdit(folder.id)
                            } else if (event.key === 'Escape') {
                              setEditingFolderId(null)
                            }
                          }}
                        />
                        <div className="inline-create-actions">
                          <button
                            type="button"
                            className="button button-secondary button-sm"
                            onClick={() => setEditingFolderId(null)}
                          >
                            取消
                          </button>
                          <button
                            type="button"
                            className="button button-lime button-sm"
                            onClick={() => void commitFolderEdit(folder.id)}
                          >
                            <Check size={13} />
                            保存
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="folder-card-main"
                          onClick={() => openFolderDetail(folder.id)}
                        >
                          <span className="folder-icon-wrap">
                            {isActiveFolder ? (
                              <FolderOpen size={17} />
                            ) : (
                              <Folder size={17} />
                            )}
                          </span>
                          <div className="folder-card-text">
                            <div className="folder-card-title-row">
                              <strong>{folder.name}</strong>
                              <span className="folder-count-pill">
                                {folder.quoteCount} 份报价
                              </span>
                            </div>
                            <span className="folder-card-sub">
                              {folder.customerName || '未填写客户'}
                              {folder.latestTotalCents !== null
                                ? ` · 最新 ${formatCurrency(folder.latestTotalCents)}`
                                : ' · 暂无报价单'}
                            </span>
                          </div>
                          <ChevronRight size={15} className="folder-chevron" />
                        </button>
                        <div className="folder-card-footer">
                          <span>
                            {isActiveFolder && (
                              <em className="active-dot-label">当前所在 · </em>
                            )}
                            更新于 {formatDateTime(folder.latestQuoteUpdatedAt)}
                          </span>
                          <div className="row-actions">
                            <IconButton
                              label="重命名项目文件夹"
                              onClick={() => startFolderEdit(folder)}
                            >
                              <Pencil size={13} />
                            </IconButton>
                            <IconButton
                              label="删除项目文件夹"
                              danger
                              onClick={() => {
                                const msg =
                                  folder.quoteCount > 0
                                    ? `确定删除项目文件夹「${folder.name}」以及里面的 ${folder.quoteCount} 份报价单？`
                                    : `确定删除空项目文件夹「${folder.name}」？`
                                if (window.confirm(msg)) {
                                  void onDeleteProject(folder.id)
                                }
                              }}
                            >
                              <Trash2 size={13} />
                            </IconButton>
                          </div>
                        </div>
                      </>
                    )}
                  </article>
                )
              })}
              {filteredProjects.length === 0 && (
                <div className="empty-state">
                  {searchQuery.trim()
                    ? '未找到匹配的项目文件夹'
                    : '暂无项目文件夹，点击上方「新建项目」开始'}
                </div>
              )}
            </div>
          </div>
        ) : (
          selectedFolder && (
            <div className="drawer-body">
              <div className="folder-detail-banner">
                <button
                  type="button"
                  className="folder-back-btn"
                  onClick={() => {
                    setView('folders')
                    setQuoteActionMode(null)
                  }}
                >
                  <ArrowLeft size={14} />
                  全部项目
                </button>
                {editingFolderId === selectedFolder.id ? (
                  <div className="inline-edit-stack">
                    <input
                      autoFocus
                      className="inline-edit-input"
                      value={editFolderName}
                      aria-label="编辑项目名称"
                      onChange={(event) =>
                        setEditFolderName(event.target.value)
                      }
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                          void commitFolderEdit(selectedFolder.id)
                        } else if (event.key === 'Escape') {
                          setEditingFolderId(null)
                        }
                      }}
                    />
                    <input
                      className="inline-edit-input"
                      value={editFolderCustomer}
                      aria-label="编辑客户名称"
                      placeholder="客户名称"
                      onChange={(event) =>
                        setEditFolderCustomer(event.target.value)
                      }
                    />
                    <div className="inline-create-actions">
                      <button
                        type="button"
                        className="button button-secondary button-sm"
                        onClick={() => setEditingFolderId(null)}
                      >
                        取消
                      </button>
                      <button
                        type="button"
                        className="button button-lime button-sm"
                        onClick={() => void commitFolderEdit(selectedFolder.id)}
                      >
                        保存
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="folder-detail-title">
                    <div>
                      <h3>{selectedFolder.name}</h3>
                      <span>
                        客户：{selectedFolder.customerName || '未填写'} · 共{' '}
                        <strong>{folderQuotes.length}</strong> 份报价单
                      </span>
                    </div>
                    <IconButton
                      label="编辑项目信息"
                      onClick={() => startFolderEdit(selectedFolder)}
                    >
                      <Pencil size={13} />
                    </IconButton>
                  </div>
                )}
              </div>

              <div className="folder-quote-actions">
                <button
                  type="button"
                  className="button button-lime button-sm"
                  disabled={folderQuotes.length === 0}
                  onClick={() => openQuoteCreation('iterate')}
                >
                  <CopyPlus size={14} />
                  迭代一份新报价
                </button>
                <button
                  type="button"
                  className="button button-secondary button-sm"
                  onClick={() => openQuoteCreation('blank')}
                >
                  <FilePlus2 size={14} />
                  新建空白报价
                </button>
              </div>

              {quoteActionMode && (
                <form
                  className="inline-create-card"
                  onSubmit={(event) => void handleQuoteActionSubmit(event)}
                >
                  <div className="inline-create-head">
                    <strong>
                      {quoteActionMode.kind === 'iterate'
                        ? '复制并迭代新报价单'
                        : '新建空白报价单'}
                    </strong>
                    <IconButton
                      label="取消"
                      onClick={() => setQuoteActionMode(null)}
                    >
                      <X size={13} />
                    </IconButton>
                  </div>
                  <label className="field">
                    <span>给这份报价单命名</span>
                    <input
                      autoFocus
                      required
                      value={newQuoteTitle}
                      placeholder="如：V2 降预算版 / 含3D延展方案 / 最终确认版"
                      onChange={(event) => setNewQuoteTitle(event.target.value)}
                    />
                  </label>
                  <div className="inline-create-actions">
                    <button
                      type="button"
                      className="button button-secondary button-sm"
                      onClick={() => setQuoteActionMode(null)}
                    >
                      取消
                    </button>
                    <button
                      type="submit"
                      className="button button-lime button-sm"
                    >
                      确认创建并打开
                    </button>
                  </div>
                </form>
              )}

              <div className="project-list">
                {folderQuotes.map((record, index) => {
                  const isCurrent = record.id === currentQuoteId
                  const isRenaming = renamingQuoteId === record.id
                  const isMoving = movingQuoteId === record.id
                  const displayTitle =
                    record.quoteTitle?.trim() ||
                    record.quoteNumber ||
                    `报价单 ${folderQuotes.length - index}`

                  return (
                    <article
                      key={record.id}
                      className={`project-entry folder-quote-entry${isCurrent ? ' is-current' : ''}`}
                    >
                      {isRenaming ? (
                        <div className="inline-rename-row">
                          <input
                            autoFocus
                            className="inline-edit-input"
                            value={renameQuoteDraft}
                            aria-label="报价单命名"
                            onChange={(event) =>
                              setRenameQuoteDraft(event.target.value)
                            }
                            onKeyDown={(event) => {
                              if (event.key === 'Enter') {
                                void commitQuoteRename(record.id)
                              } else if (event.key === 'Escape') {
                                setRenamingQuoteId(null)
                              }
                            }}
                          />
                          <IconButton
                            label="保存名称"
                            onClick={() => void commitQuoteRename(record.id)}
                          >
                            <Check size={14} />
                          </IconButton>
                          <IconButton
                            label="取消重命名"
                            onClick={() => setRenamingQuoteId(null)}
                          >
                            <X size={14} />
                          </IconButton>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="project-open"
                          onClick={() => void onOpenQuote(record.id)}
                        >
                          <FileText
                            size={16}
                            className={isCurrent ? 'is-lime-icon' : ''}
                          />
                          <div className="quote-entry-text">
                            <div className="quote-entry-title-row">
                              <strong>{displayTitle}</strong>
                              {isCurrent && (
                                <span className="editing-badge">编辑中</span>
                              )}
                            </div>
                            <span>
                              {record.quoteNumber} · {record.versionCount} 个内部快照
                            </span>
                          </div>
                        </button>
                      )}

                      {isMoving && (
                        <div className="move-folder-bar">
                          <span>移动到：</span>
                          <select
                            aria-label="选择目标项目文件夹"
                            defaultValue={selectedFolder.id}
                            onChange={(event) => {
                              const targetId = event.target.value
                              if (targetId && targetId !== selectedFolder.id) {
                                void onMoveQuote(record.id, targetId)
                              }
                              setMovingQuoteId(null)
                            }}
                          >
                            {projects.map((folder) => (
                              <option key={folder.id} value={folder.id}>
                                {folder.name}
                              </option>
                            ))}
                          </select>
                          <IconButton
                            label="取消移动"
                            onClick={() => setMovingQuoteId(null)}
                          >
                            <X size={12} />
                          </IconButton>
                        </div>
                      )}

                      <div className="project-meta">
                        <div className="project-meta-left">
                          <span className={`status status-${record.status}`}>
                            {statusLabels[record.status]}
                          </span>
                          <strong>{formatCurrency(record.totalCents)}</strong>
                          <span>{formatDateTime(record.updatedAt)}</span>
                        </div>
                        <div className="row-actions">
                          <IconButton
                            label="重命名这份报价单"
                            onClick={() => {
                              setRenamingQuoteId(record.id)
                              setRenameQuoteDraft(displayTitle)
                            }}
                          >
                            <Pencil size={13} />
                          </IconButton>
                          <IconButton
                            label="基于此份报价迭代一份"
                            onClick={() =>
                              openQuoteCreation('iterate', record.id)
                            }
                          >
                            <CopyPlus size={13} />
                          </IconButton>
                          {projects.length > 1 && (
                            <IconButton
                              label="移动到其他项目文件夹"
                              onClick={() =>
                                setMovingQuoteId((prev) =>
                                  prev === record.id ? null : record.id,
                                )
                              }
                            >
                              <FolderInput size={13} />
                            </IconButton>
                          )}
                          <IconButton
                            label="删除这份报价单"
                            danger
                            onClick={() => {
                              if (
                                window.confirm(
                                  `删除报价单「${displayTitle}」及其全部快照？`,
                                )
                              ) {
                                void onDeleteQuote(record.id)
                              }
                            }}
                          >
                            <Trash2 size={13} />
                          </IconButton>
                        </div>
                      </div>
                    </article>
                  )
                })}
                {folderQuotes.length === 0 && (
                  <div className="empty-state">
                    该文件夹里还没有报价单，点击上方「新建空白报价」创建第一份。
                  </div>
                )}
              </div>
            </div>
          )
        )}
      </aside>
    </>
  )
}
