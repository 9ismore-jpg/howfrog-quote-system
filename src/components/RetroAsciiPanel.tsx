import { Copy } from 'lucide-react'
import type { AsciiCardPresetId, RetroAsciiConfig } from '../domain/types'
import {
  ASCII_BANNER_MODES,
  ASCII_CARD_PRESETS,
  getAsciiCardPreset,
} from '../templates/v3/asciiPresets'

export function RetroAsciiPanel({
  config,
  canUseHowfrogBrand = true,
  onChange,
}: {
  config: RetroAsciiConfig
  canUseHowfrogBrand?: boolean
  onChange: (patch: Partial<RetroAsciiConfig>) => void
}) {
  const visiblePresets = canUseHowfrogBrand
    ? ASCII_CARD_PRESETS
    : ASCII_CARD_PRESETS.filter((preset) => preset.id !== 'frog')
  const selectCardPreset = (presetId: AsciiCardPresetId) => {
    if (presetId === 'custom') {
      onChange({ cardPreset: 'custom' })
      return
    }
    const preset = getAsciiCardPreset(presetId)
    onChange({
      cardPreset: presetId,
      cardTitle: preset.defaultTitle,
      cardFooterLeft: preset.defaultFooter,
    })
  }

  const copyPresetToCustom = () => {
    const preset = getAsciiCardPreset(config.cardPreset)
    onChange({
      cardPreset: 'custom',
      customCardAscii: preset.lines.join('\n'),
    })
  }

  return (
    <section className="panel-card" aria-label="版式 D ASCII 代码画面设置">
      <div className="panel-card-head">
        <h2>代码 UI · 固定尺寸 ASCII 槽位</h2>
        <span className="mono-sub">锁死尺寸 · 0px 不破坏排版</span>
      </div>

      {/* 1. Top-Right Fixed ASCII Art Window (195 × 156) */}
      <div className="ascii-editor-block">
        <div className="ascii-block-head">
          <span>右上角 ASCII 画框（固定 195 × 156）</span>
          {config.cardPreset !== 'custom' && (
            <button
              type="button"
              className="ascii-mini-btn"
              onClick={copyPresetToCustom}
            >
              <Copy size={11} />
              转为自定义编辑
            </button>
          )}
        </div>

        <div
          className="ascii-preset-grid"
          role="group"
          aria-label="右上角 ASCII 图案选择"
        >
          {visiblePresets.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className={`ascii-pill${config.cardPreset === preset.id ? ' is-active' : ''}`}
              aria-pressed={config.cardPreset === preset.id}
              onClick={() => selectCardPreset(preset.id)}
            >
              {preset.label}
            </button>
          ))}
          <button
            type="button"
            className={`ascii-pill${config.cardPreset === 'custom' ? ' is-active' : ''}`}
            aria-pressed={config.cardPreset === 'custom'}
            onClick={() => selectCardPreset('custom')}
          >
            自定义 ASCII
          </button>
        </div>

        <div className="form-grid">
          <label className="field">
            <span>窗口标题</span>
            <input
              className="mono-input"
              value={config.cardTitle}
              placeholder="ASCII_01.TXT"
              onChange={(event) => onChange({ cardTitle: event.target.value })}
            />
          </label>
          <label className="field">
            <span>左下角标</span>
            <input
              className="mono-input"
              value={config.cardFooterLeft}
              placeholder="FRM 001 / 24FPS"
              onChange={(event) =>
                onChange({ cardFooterLeft: event.target.value })
              }
            />
          </label>
        </div>

        {config.cardPreset === 'custom' && (
          <label className="field">
            <span>自定义右上 ASCII 代码（建议宽 ≤ 26 字符，高 ≤ 12 行）</span>
            <textarea
              className="ascii-code-textarea"
              rows={8}
              spellCheck={false}
              value={config.customCardAscii}
              onChange={(event) =>
                onChange({ customCardAscii: event.target.value })
              }
            />
          </label>
        )}
      </div>

      {/* 2. Middle Fixed Banner Slot (515 × 60) */}
      <div className="ascii-editor-block">
        <div className="ascii-block-head">
          <span>中间横向槽位（固定高 60px · 支持 ASCII 或纯文字）</span>
        </div>

        <div
          className="ascii-banner-grid"
          role="group"
          aria-label="中间 ASCII 槽位模式"
        >
          {ASCII_BANNER_MODES.map((mode) => (
            <button
              key={mode.id}
              type="button"
              className={`ascii-pill${config.bannerMode === mode.id ? ' is-active' : ''}`}
              aria-pressed={config.bannerMode === mode.id}
              onClick={() => onChange({ bannerMode: mode.id })}
            >
              {mode.label}
            </button>
          ))}
        </div>

        {(config.bannerMode === 'text' || config.bannerMode === 'custom') && (
          <label className="field">
            <span>
              {config.bannerMode === 'text'
                ? '中间槽位展示文字（支持项目寄语 / 备注 / Slogan）'
                : '自定义中间横幅 ASCII 代码（固定 60px 槽位内显示）'}
            </span>
            <textarea
              className="ascii-code-textarea"
              rows={config.bannerMode === 'text' ? 3 : 6}
              spellCheck={false}
              value={config.bannerText}
              placeholder={
                config.bannerMode === 'text'
                  ? '输入要展示在报价明细下方的文字说明…'
                  : '粘贴 1–7 行宽幅 ASCII 代码画面…'
              }
              onChange={(event) => onChange({ bannerText: event.target.value })}
            />
          </label>
        )}
      </div>
    </section>
  )
}
