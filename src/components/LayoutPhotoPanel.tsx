import { Eye, EyeOff, ImagePlus, RotateCcw, Trash2 } from 'lucide-react'
import type { RefObject } from 'react'
import type { QuotePhotoOverlay } from '../domain/types'

const ANGLE_PRESETS = [-8, -3, 0, 3, 8] as const

export function LayoutPhotoPanel({
  photo,
  fileInputRef,
  onUploadFile,
  onChange,
  onResetLayout,
}: {
  photo: QuotePhotoOverlay
  fileInputRef: RefObject<HTMLInputElement | null>
  onUploadFile: (file: File) => void
  onChange: (patch: Partial<QuotePhotoOverlay>) => void
  onResetLayout: () => void
}) {
  const rotation = photo.rotation ?? 0

  return (
    <section className="panel-card" aria-label="版式 C 参考照片设置">
      <div className="panel-card-head">
        <h2>复古联单 · 项目参考照片</h2>
        <span className="mono-sub">支持画布直接拖拽、等比缩放与旋转</span>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (file) onUploadFile(file)
          event.currentTarget.value = ''
        }}
      />

      <div className="photo-action-row">
        <button
          type="button"
          className="button button-lime button-sm"
          onClick={() => fileInputRef.current?.click()}
        >
          <ImagePlus size={14} />
          {photo.dataUrl ? '更换照片' : '上传参考照片'}
        </button>
        <button
          type="button"
          className="button button-secondary button-sm"
          onClick={() => onChange({ visible: !photo.visible })}
        >
          {photo.visible ? <EyeOff size={14} /> : <Eye size={14} />}
          {photo.visible ? '隐藏' : '显示'}
        </button>
        <button
          type="button"
          className="button button-secondary button-sm"
          title="恢复默认位置、尺寸与 0° 角度"
          onClick={onResetLayout}
        >
          <RotateCcw size={13} />
          复位
        </button>
        {photo.dataUrl && (
          <button
            type="button"
            className="button button-secondary button-sm is-danger-text"
            title="移除已上传的照片"
            onClick={() => onChange({ dataUrl: '' })}
          >
            <Trash2 size={13} />
          </button>
        )}
      </div>

      <div className="photo-sliders">
        <label className="slider-row">
          <div>
            <span>等比缩放大小</span>
            <strong>{Math.round((photo.width / 262) * 100)}%</strong>
          </div>
          <input
            type="range"
            aria-label="照片等比缩放大小"
            min={30}
            max={175}
            step={1}
            value={Math.round((photo.width / 262) * 100)}
            onChange={(event) => {
              const pct = Number(event.target.value)
              const nextWidth = Math.round(
                Math.max(80, Math.min(460, (262 * pct) / 100)),
              )
              onChange({ width: nextWidth, visible: true })
            }}
          />
        </label>

        <label className="slider-row">
          <div>
            <span>旋转角度</span>
            <strong>{rotation > 0 ? `+${rotation}°` : `${rotation}°`}</strong>
          </div>
          <input
            type="range"
            aria-label="照片旋转角度"
            min={-180}
            max={180}
            step={1}
            value={rotation}
            onChange={(event) =>
              onChange({ rotation: Number(event.target.value), visible: true })
            }
          />
        </label>
        <div className="tax-presets" role="group" aria-label="快捷旋转角度">
          {ANGLE_PRESETS.map((angle) => (
            <button
              key={angle}
              type="button"
              className={rotation === angle ? 'is-active' : ''}
              onClick={() => onChange({ rotation: angle, visible: true })}
            >
              {angle > 0 ? `+${angle}°` : `${angle}°`}
            </button>
          ))}
        </div>

        <div className="form-grid">
          <label className="slider-row">
            <div>
              <span>横向 X</span>
              <strong>{Math.round(photo.x)}</strong>
            </div>
            <input
              type="range"
              aria-label="照片横向位置"
              min={12}
              max={480}
              step={1}
              value={Math.round(photo.x)}
              onChange={(event) =>
                onChange({ x: Number(event.target.value), visible: true })
              }
            />
          </label>
          <label className="slider-row">
            <div>
              <span>纵向 Y</span>
              <strong>{Math.round(photo.y)}</strong>
            </div>
            <input
              type="range"
              aria-label="照片纵向位置"
              min={12}
              max={760}
              step={1}
              value={Math.round(photo.y)}
              onChange={(event) =>
                onChange({ y: Number(event.target.value), visible: true })
              }
            />
          </label>
        </div>

        <label className="field">
          <span>照片左下角图注</span>
          <input
            value={photo.caption}
            placeholder="FIG. 01 — VISUAL REFERENCE"
            onChange={(event) => onChange({ caption: event.target.value })}
          />
        </label>
      </div>
    </section>
  )
}
