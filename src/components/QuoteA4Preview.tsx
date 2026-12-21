import { useEffect, useMemo, useRef, useState } from 'react'
import {
  getTemplateById,
  resolveBrandAssets,
} from '../templates/registry'
import type { QuotePhotoOverlay } from '../domain/types'
import type { QuoteRenderModel } from '../templates/types'

type ZoomMode = 'fit' | '0.8' | '1' | '1.25' | '1.5'

const SHEET_BASE_WIDTH = 595
const SHEET_DEFAULT_HEIGHT = 842
const FIT_MIN_SCALE = 0.45
const FIT_MAX_SCALE = 2.4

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
      const measuredHeight =
        sheetRef.current?.offsetHeight || SHEET_DEFAULT_HEIGHT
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
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', computeScale)
    }
  }, [zoomMode, templateId, model])

  const TemplateComponent = template.Component
  const zoomPercent = Math.round(scale * 100)
  const scaledWidth = Math.round(SHEET_BASE_WIDTH * scale)
  const scaledHeight = Math.round(sheetHeight * scale)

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
          style={{
            width: `${scaledWidth}px`,
            height: `${scaledHeight}px`,
          }}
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
