import { Lock } from 'lucide-react'
import type { HeaderLogoColor, HeaderLogoStyle } from '../domain/types'
import {
  HEADER_LOGO_COLORS,
  HEADER_LOGO_STYLES,
  coerceLogoColorForTheme,
  isLogoColorAllowedOnTheme,
  resolveHeaderLogoUrl,
} from '../templates/brandLogos'
import type { TemplateThemeMode } from '../templates/types'

interface BrandLogoPickerProps {
  canUseHowfrogBrand?: boolean
  style: HeaderLogoStyle
  color: HeaderLogoColor
  theme: TemplateThemeMode
  issuerName: string
  onChangeStyle: (style: HeaderLogoStyle) => void
  onChangeColor: (color: HeaderLogoColor) => void
  onChangeIssuerName: (name: string) => void
}

export function BrandLogoPicker({
  canUseHowfrogBrand = true,
  style,
  color,
  theme,
  issuerName,
  onChangeStyle,
  onChangeColor,
  onChangeIssuerName,
}: BrandLogoPickerProps) {
  if (!canUseHowfrogBrand) {
    return (
      <section className="panel-card" aria-label="报价方抬头设置">
        <div className="panel-card-head">
          <h2>报价方公司抬头</h2>
          <span className="mono-sub">纯文字版式 · 严格单页 A4</span>
        </div>
        <label className="field">
          <span>报价方公司 / 工作室名称（留空则不显示抬头）</span>
          <input
            aria-label="报价方公司抬头"
            value={issuerName}
            placeholder="请输入您的公司或工作室全称"
            onChange={(event) => onChangeIssuerName(event.target.value)}
          />
        </label>
        <p className="external-brand-note">
          外部账号采用无 Logo 纯文字版式（不支持上传 Logo），以确保导出 PDF 严格保持标准单页 A4 排版。如持有好蛙邀请码，可在右上角「账号」中解锁 HOWFROG 品牌 Logo。
        </p>
      </section>
    )
  }

  const effectiveColor = coerceLogoColorForTheme(color, theme).color
  const thumbBg = theme === 'dark' ? '#141413' : '#f4f4f0'

  return (
    <section className="panel-card" aria-label="品牌与抬头 Logo 设置">
      <div className="panel-card-head">
        <h2>抬头 Logo 与报价方</h2>
        <span className="mono-sub">
          {theme === 'dark' ? '当前：深色底' : '当前：浅色底'} · 固定尺寸防抖
        </span>
      </div>

      <div className="logo-picker-block">
        <span className="logo-picker-label">选择抬头 Logo 样式</span>
        <div
          className="logo-style-grid"
          role="group"
          aria-label="抬头 Logo 样式"
        >
          {HEADER_LOGO_STYLES.map((opt) => {
            const thumbUrl = resolveHeaderLogoUrl(
              opt.id,
              effectiveColor,
              theme,
              import.meta.env.BASE_URL,
            )
            const active = opt.id === style
            return (
              <button
                key={opt.id}
                type="button"
                className={`logo-style-card${active ? ' is-active' : ''}`}
                aria-pressed={active}
                onClick={() => onChangeStyle(opt.id)}
              >
                <span
                  className="logo-thumb-box"
                  style={{ background: thumbBg }}
                >
                  <img src={thumbUrl} alt={opt.label} />
                </span>
                <span className="logo-style-name">{opt.label}</span>
              </button>
            )
          })}
        </div>
      </div>

      <div className="logo-picker-block">
        <div className="logo-color-head">
          <span className="logo-picker-label">选择 Logo 配色</span>
          <span className="logo-ergo-hint">
            切明暗底时自动反色防隐身
          </span>
        </div>
        <div
          className="logo-color-grid"
          role="group"
          aria-label="抬头 Logo 配色"
        >
          {HEADER_LOGO_COLORS.map((opt) => {
            const allowed = isLogoColorAllowedOnTheme(opt.id, theme)
            const active = allowed && opt.id === effectiveColor
            return (
              <button
                key={opt.id}
                type="button"
                disabled={!allowed}
                title={allowed ? opt.restrictionHint : `${opt.label}：${opt.restrictionHint}`}
                className={`logo-color-pill${active ? ' is-active' : ''}${!allowed ? ' is-locked-out' : ''}`}
                aria-pressed={active}
                onClick={() => onChangeColor(opt.id)}
              >
                <span
                  className="logo-color-dot"
                  style={{ background: opt.swatch }}
                  aria-hidden="true"
                />
                <span className="logo-color-text">
                  <strong>{opt.label}</strong>
                  <small>
                    {!allowed ? (
                      <>
                        <Lock size={9} /> {opt.restrictionHint}
                      </>
                    ) : (
                      opt.restrictionHint
                    )}
                  </small>
                </span>
              </button>
            )
          })}
        </div>
      </div>

      <label className="field" style={{ marginTop: 10 }}>
        <span>报价方正式公司抬头（显示在右下角签字下方）</span>
        <input
          value={issuerName}
          placeholder="上海万得好蛙信息技术发展有限公司"
          onChange={(event) => onChangeIssuerName(event.target.value)}
        />
      </label>
    </section>
  )
}
