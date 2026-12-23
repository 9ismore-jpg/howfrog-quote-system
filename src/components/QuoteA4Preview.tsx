import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import {
  getTemplateById,
  resolveBrandAssets,
} from '../templates/registry'
import type { QuotePhotoOverlay } from '../domain/types'
import type { QuoteRenderModel } from '../templates/types'

type ZoomMode = 'fit' | '0.8' | '1' | '1.25' | '1.5'

const SHEET_BASE_WIDTH = 595
const SHEET_DEFAULT_HEIGHT = 842
const SINGLE_PAGE_AUTOFIT_MAX_HEIGHT = 1200
const FIT_MIN_SCALE = 0.45
const FIT_MAX_SCALE = 2.4

function resolvePrintOuterBg(templateId: string): string {
  switch (templateId) {
    case 'v2-a-light':
      return '#E7E7E2'
    case 'v2-a-dark':
      return '#070707'
    case 'v2-b-light':
      return '#F8F9F5'
    case 'v2-b-dark':
      return '#0C0C0B'
    default:
      return '#FFFFFF'
  }
}

function measureUnscaledSheetHeight(scalerEl: HTMLDivElement | null): number {
  if (!scalerEl) return SHEET_DEFAULT_HEIGHT
  const sheetEl = scalerEl.querySelector<HTMLElement>('.a4-sheet')
  const target = sheetEl ?? scalerEl

  let appliedScale = 1
  if (typeof window !== 'undefined') {
    const transform = window.getComputedStyle(scalerEl).transform
    if (transform && transform !== 'none') {
      const match = transform.match(/matrix\(([^,]+),/)
      const parsed = match ? Number(match[1]) : 1
      if (Number.isFinite(parsed) && parsed > 0.05) {
        appliedScale = parsed
      }
    }
  }

  const rectHeight = target.getBoundingClientRect().height
  const unscaledRectHeight =
    rectHeight > 0 ? rectHeight / appliedScale : target.offsetHeight
  return Math.max(
    SHEET_DEFAULT_HEIGHT,
    target.offsetHeight,
    target.scrollHeight,
    Math.ceil(unscaledRectHeight - 0.05),
  )
}

export function QuoteA4Preview({
  templateId,
  model,
  onPhotoChange,
  onRequestPhotoUpload,
}: {
  templateId?: string
  model: QuoteRenderModel
  onPhotoChange?: (patch: Partial<QuotePhotoOverlay>) => void
  onRequestPhotoUpload?: () => void
}) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const sheetRef = useRef<HTMLDivElement>(null)
  const [zoomMode, setZoomMode] = useState<ZoomMode>('fit')
  const [scale, setScale] = useState(1)
  const [sheetHeight, setSheetHeight] = useState(SHEET_DEFAULT_HEIGHT)

  const template = useMemo(() => getTemplateById(templateId), [templateId])
  const assets = useMemo(
    () => resolveBrandAssets(import.meta.env.BASE_URL),
    [],
  )

  useEffect(() => {
    const computeScale = () => {
      const measuredHeight = measureUnscaledSheetHeight(sheetRef.current)
      setSheetHeight(measuredHeight)

      if (zoomMode !== 'fit') {
        setScale(Number(zoomMode))
        return
      }

      const el = scrollRef.current
      if (!el) return
      const availW = Math.max(240, el.clientWidth - 48)
      const availH = Math.max(320, el.clientHeight - 48)
      const next = Math.min(availW / SHEET_BASE_WIDTH, availH / measuredHeight)
      setScale(Math.max(FIT_MIN_SCALE, Math.min(FIT_MAX_SCALE, next)))
    }

    computeScale()

    let observer: ResizeObserver | null = null
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => computeScale())
      if (scrollRef.current) observer.observe(scrollRef.current)
      if (sheetRef.current) observer.observe(sheetRef.current)
    }

    window.addEventListener('resize', computeScale)
    window.addEventListener('beforeprint', computeScale)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', computeScale)
      window.removeEventListener('beforeprint', computeScale)
    }
  }, [zoomMode, templateId, model])

  const TemplateComponent = template.Component
  const zoomPercent = Math.round(scale * 100)
  const scaledWidth = Math.round(SHEET_BASE_WIDTH * scale)
  const scaledHeight = Math.round(sheetHeight * scale)
  const printFitMode =
    sheetHeight <= SINGLE_PAGE_AUTOFIT_MAX_HEIGHT ? 'single' : 'multi'
  const printScale =
    printFitMode === 'single' && sheetHeight > SHEET_DEFAULT_HEIGHT
      ? Number((SHEET_DEFAULT_HEIGHT / sheetHeight).toFixed(4))
      : 1
  const frameStyle = {
    width: `${scaledWidth}px`,
    height: `${scaledHeight}px`,
    '--print-scale': String(printScale),
    '--print-outer-bg': resolvePrintOuterBg(template.id),
  } as CSSProperties

  return (
    <section className="preview-stage" aria-label="报价单 A4 实时预览">
      <div className="preview-toolbar">
        <span>
          A4 纵向实时预览（595 × 842）· {template.version.toUpperCase()} ·{' '}
          {template.label} · 当前缩放{' '}
          <strong className="zoom-readout" data-testid="preview-zoom-readout">
            {zoomPercent}%
          </strong>
        </span>
        <div className="zoom-controls" role="group" aria-label="预览缩放">
          {(
            [
              ['0.8', '80%'],
              ['1', '100%'],
              ['1.25', '125%'],
              ['1.5', '150%'],
              ['fit', '适应窗口'],
            ] as const
          ).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              className={`zoom-btn${zoomMode === mode ? ' is-active' : ''}`}
              aria-pressed={zoomMode === mode}
              onClick={() => setZoomMode(mode)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="preview-scroll" ref={scrollRef}>
        <div
          className="sheet-frame"
          data-testid="preview-sheet-frame"
          data-print-fit={printFitMode}
          style={frameStyle}
        >
          <div
            ref={sheetRef}
            className="sheet-scaler"
            style={{
              transform: `scale(${scale.toFixed(4)})`,
            }}
          >
            <TemplateComponent
              model={model}
              assets={assets}
              theme={template.theme}
              previewScale={scale}
              onPhotoChange={onPhotoChange}
              onRequestPhotoUpload={onRequestPhotoUpload}
            />
          </div>
        </div>
      </div>
    </section>
  )
}
