import { useEffect, useMemo, useRef, useState } from 'react'
import {
  getTemplateById,
  resolveBrandAssets,
} from '../templates/registry'
import type { QuoteRenderModel } from '../templates/types'

type ZoomMode = 'fit' | '0.8' | '0.95' | '1'

export function QuoteA4Preview({
  templateId,
  model,
}: {
  templateId?: string
  model: QuoteRenderModel
}) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [zoomMode, setZoomMode] = useState<ZoomMode>('fit')
  const [scale, setScale] = useState(1)

  const template = useMemo(() => getTemplateById(templateId), [templateId])
  const assets = useMemo(
    () => resolveBrandAssets(import.meta.env.BASE_URL),
    [],
  )

  useEffect(() => {
    const computeScale = () => {
      if (zoomMode !== 'fit') {
        setScale(Number(zoomMode))
        return
      }
      const el = scrollRef.current
      if (!el) return
      const availH = Math.max(460, el.clientHeight - 56)
      const availW = Math.max(360, el.clientWidth - 48)
      setScale(Math.min(1, availH / 842, availW / 595))
    }

    computeScale()
    window.addEventListener('resize', computeScale)
    return () => window.removeEventListener('resize', computeScale)
  }, [zoomMode])

  const TemplateComponent = template.Component

  return (
    <section className="preview-stage" aria-label="报价单 A4 实时预览">
      <div className="preview-toolbar">
        <span>
          A4 纵向实时预览（595 × 842）· {template.version.toUpperCase()} ·{' '}
          {template.label}
        </span>
        <div className="zoom-controls" role="group" aria-label="预览缩放">
          {(
            [
              ['0.8', '80%'],
              ['0.95', '95%'],
              ['1', '100%'],
              ['fit', '适应窗口'],
            ] as const
          ).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              className={`zoom-btn${zoomMode === mode ? ' is-active' : ''}`}
              onClick={() => setZoomMode(mode)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="preview-scroll" ref={scrollRef}>
        <div
          className="sheet-scaler"
          style={{
            transform: `scale(${scale.toFixed(3)})`,
            marginBottom: `${Math.round(842 * (scale - 1))}px`,
          }}
        >
          <TemplateComponent
            model={model}
            assets={assets}
            theme={template.theme}
          />
        </div>
      </div>
    </section>
  )
}
