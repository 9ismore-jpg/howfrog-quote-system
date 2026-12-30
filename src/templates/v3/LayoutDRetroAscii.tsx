import { useMemo } from 'react'
import { resolveHeaderLogoUrl } from '../brandLogos'
import {
  formatMoneyCents,
  formatSignedMoneyCents,
  type QuoteTemplateProps,
} from '../types'
import {
  generateDualPoleAsciiWave,
  generateTimecodeRulerAscii,
  getAsciiCardPreset,
} from './asciiPresets'

const INK = '#141414'
const INK_SUB = '#454540'
const MUTED = '#7A7A73'
const RULE = '#D5D5CE'
const ACID_HL = '#DCFF45'
const ASCII_GREEN = '#54A600'

const FONT_MONO =
  "'PP Fraktion Mono','IBM Plex Mono','Courier New','PT Mono','Menlo',monospace"
const FONT_SANS =
  "'PingFang SC','Helvetica Neue','Inter',-apple-system,sans-serif"

function MacTitleBar({
  title,
  showCloseBox = true,
}: {
  title: string
  showCloseBox?: boolean
}) {
  return (
    <div
      style={{
        height: 20,
        borderBottom: `1px solid ${INK}`,
        background:
          'repeating-linear-gradient(to bottom, transparent 0px, transparent 2px, rgba(20,20,20,0.52) 2px, rgba(20,20,20,0.52) 2.7px)',
        backgroundOrigin: 'content-box',
        padding: '3px 6px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        flexShrink: 0,
      }}
    >
      {showCloseBox && (
        <span
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: 6,
            width: 11,
            height: 11,
            background: '#FFFFFF',
            border: `0.9px solid ${INK}`,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <span
            style={{
              width: 6,
              height: 6,
              border: `0.7px solid ${INK}`,
              display: 'block',
            }}
          />
        </span>
      )}
      <span
        style={{
          background: '#FFFFFF',
          padding: '0 8px',
          fontFamily: FONT_MONO,
          fontSize: 8.2,
          fontWeight: 700,
          color: INK,
          letterSpacing: '0.08em',
          lineHeight: 1.2,
          whiteSpace: 'nowrap',
        }}
      >
        {title}
      </span>
    </div>
  )
}

export function LayoutDRetroAscii({
  model,
  assets,
  theme,
}: QuoteTemplateProps) {
  const showHowfrogBrand = model.brandMode !== 'text-only'
  const ascii = model.retroAscii
  const effectiveCardPreset =
    !showHowfrogBrand && ascii.cardPreset === 'frog'
      ? 'floppy'
      : ascii.cardPreset
  const preset = getAsciiCardPreset(effectiveCardPreset)
  const effectiveCardTitle =
    !showHowfrogBrand &&
    ascii.cardPreset === 'frog' &&
    ascii.cardTitle.toUpperCase().includes('HOWFROG')
      ? preset.defaultTitle
      : ascii.cardTitle || 'ASCII_01.TXT'
  const headerLogoSrc = resolveHeaderLogoUrl(
    model.headerLogoStyle,
    model.headerLogoColor,
    theme,
    import.meta.env.BASE_URL,
  )

  const cardLines = useMemo(() => {
    if (effectiveCardPreset === 'custom') {
      const split = ascii.customCardAscii.replace(/\r\n/g, '\n').split('\n')
      return split.slice(0, 14)
    }
    if (!showHowfrogBrand) {
      return preset.lines.map((line) =>
        line.replace('HOWFROG.SYS', 'STUDIO.SYS '),
      )
    }
    return preset.lines
  }, [effectiveCardPreset, ascii.customCardAscii, preset.lines, showHowfrogBrand])

  const cardAccentSet = useMemo(
    () =>
      effectiveCardPreset === 'custom'
        ? new Set<number>()
        : new Set<number>(preset.accentRows ?? []),
    [effectiveCardPreset, preset.accentRows],
  )

  const waveLines = useMemo(() => generateDualPoleAsciiWave(108, 7), [])
  const rulerLines = useMemo(() => generateTimecodeRulerAscii(), [])

  const customBannerLines = useMemo(
    () => ascii.bannerText.replace(/\r\n/g, '\n').split('\n').slice(0, 8),
    [ascii.bannerText],
  )

  const dotDate = model.issueDate.replaceAll('-', '.')
  const compactRows = model.mode !== 'items' || model.rows.length >= 4
  const rowPadY =
    model.rows.length >= 5
      ? 4
      : model.rows.length === 4 || model.mode !== 'items'
        ? 4.5
        : model.rows.length === 3
          ? 6
          : 7.5

  return (
    <div
      className="a4-sheet a4-layout-d"
      style={{
        background: '#FFFFFF',
        color: INK,
        padding: '18px 24px',
        fontFamily: FONT_SANS,
        display: 'flex',
        flexDirection: 'column',
        gap: compactRows ? 7 : 9,
      }}
    >
      {/* 1. Top Retro OS Menu Bar */}
      <div
        style={{
          height: 22,
          borderTop: `1.2px solid ${INK}`,
          borderBottom: `1px solid ${INK}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 2px',
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span
            aria-hidden="true"
            style={{
              fontFamily: FONT_MONO,
              fontSize: 13,
              lineHeight: 1,
              fontWeight: 400,
              color: INK,
            }}
          >
            +
          </span>
          {showHowfrogBrand ? (
            <img
              src={assets.wordmarkDark}
              alt="HOWFROG"
              style={{ height: 10.5, width: 'auto', display: 'block' }}
            />
          ) : (
            <span
              data-testid="external-header-title"
              style={{
                fontFamily: FONT_SANS,
                fontSize: 9.5,
                fontWeight: 700,
                letterSpacing: '0.06em',
                color: INK,
                maxWidth: 210,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {model.issuerName.trim() || 'QUOTATION'}
            </span>
          )}
          <span
            style={{
              width: 5,
              height: 5,
              borderRadius: '50%',
              background: INK,
              display: 'inline-block',
            }}
          />
          <span
            style={{
              fontFamily: FONT_MONO,
              fontSize: 8,
              fontWeight: 600,
              letterSpacing: '0.08em',
            }}
          >
            QUOTATION.SYS
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <span
            style={{
              fontFamily: FONT_MONO,
              fontSize: 8.2,
              fontWeight: 700,
            }}
          >
            #{model.docNo}
          </span>
          <span
            style={{
              fontFamily: FONT_MONO,
              fontSize: 8.2,
              color: INK_SUB,
            }}
          >
            {dotDate}
          </span>
        </div>
      </div>

      {/* 2. Row 1: Project Spec OS Window + STRICTLY FIXED-SIZE Top-Right ASCII Art Window */}
      <div
        style={{
          display: 'flex',
          gap: 12,
          alignItems: 'stretch',
          flexShrink: 0,
        }}
      >
        {/* Left: Project Spec Window */}
        <div
          style={{
            flex: 1,
            minWidth: 0,
            height: 144,
            background: '#FFFFFF',
            border: `1.1px solid ${INK}`,
            boxShadow: `3px 3px 0 ${INK}`,
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <MacTitleBar title="QUOTATION // 正式报价单" />
          <div
            style={{
              padding: '8px 14px 6px 14px',
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div>
              <span
                style={{
                  display: 'inline-block',
                  background: ACID_HL,
                  padding: '2px 6px',
                  fontFamily: FONT_MONO,
                  fontSize: 9.2,
                  fontWeight: 700,
                  letterSpacing: '0.05em',
                }}
              >
                DOC // #{model.docNo} 正式报价
              </span>
            </div>

            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                marginTop: 4,
              }}
            >
              {(
                [
                  ['CLIENT', model.clientName, true, false],
                  ['PROJECT', model.projectName, true, false],
                  ['DATE', model.issueDateSlash, false, true],
                  ['VALID', model.validLabel, false, false],
                ] as const
              ).map(([label, val, bold, mono]) => (
                <div
                  key={label}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '52px 14px 1fr',
                    alignItems: 'baseline',
                    borderTop: `0.75px solid ${RULE}`,
                    padding: '3.5px 0',
                  }}
                >
                  <span
                    style={{
                      fontFamily: FONT_MONO,
                      fontSize: 7.8,
                      color: MUTED,
                    }}
                  >
                    {label}
                  </span>
                  <span style={{ fontFamily: FONT_MONO, fontSize: 8.5 }}>
                    ↳
                  </span>
                  <span
                    style={{
                      fontFamily: mono ? FONT_MONO : FONT_SANS,
                      fontSize: bold ? 9.8 : 8.6,
                      fontWeight: bold ? 600 : 400,
                      color: bold ? INK : INK_SUB,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {val}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: STRICTLY FIXED-SIZE (195 × 144) ASCII Art Window — 0px layout shift */}
        <div
          data-testid="ascii-card-slot"
          style={{
            width: 195,
            height: 144,
            flexShrink: 0,
            background: '#FFFFFF',
            border: `1.1px solid ${INK}`,
            boxShadow: `3px 3px 0 ${INK}`,
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <MacTitleBar title={effectiveCardTitle} />
          <div
            style={{
              padding: '5px 7px 3px 7px',
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              overflow: 'hidden',
            }}
          >
            {/* Fixed inner ASCII art viewport (179 × 101) */}
            <div
              data-testid="ascii-card-viewport"
              style={{
                width: '100%',
                height: 101,
                border: `0.7px solid ${RULE}`,
                background: '#FFFFFF',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
                padding: '2px 2px',
              }}
            >
              {cardLines.map((line, idx) => (
                <div
                  key={`${idx}-${line.slice(0, 6)}`}
                  style={{
                    fontFamily: FONT_MONO,
                    fontSize: 6.8,
                    lineHeight: 1.2,
                    whiteSpace: 'pre',
                    color: cardAccentSet.has(idx) ? ASCII_GREEN : INK,
                  }}
                >
                  {line || ' '}
                </div>
              ))}
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                fontFamily: FONT_MONO,
                fontSize: 6.7,
                color: MUTED,
                paddingTop: 2,
              }}
            >
              <span
                style={{
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  maxWidth: 122,
                }}
              >
                {ascii.cardFooterLeft || 'FRM 001 / 24FPS'}
              </span>
              <span style={{ color: INK }}>[ ASCII ]</span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Row 2: Main Line Items + STRICTLY FIXED-SIZE Middle ASCII / Text Slot + Totals */}
      <div
        style={{
          background: '#FFFFFF',
          border: `1.1px solid ${INK}`,
          boxShadow: `3px 3px 0 ${INK}`,
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <MacTitleBar title="ITEMS_LEDGER.CSV // 项目细则与报价" />

        <div style={{ padding: '7px 14px 9px 14px' }}>
          {/* Column Header */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '28px 48px 1fr 84px 96px',
              fontFamily: FONT_MONO,
              fontSize: 7.5,
              fontWeight: 700,
              color: MUTED,
              letterSpacing: '0.06em',
              paddingBottom: 5,
            }}
          >
            <span>NO</span>
            <span>{model.mode === 'items' ? 'QTY' : 'STAGE'}</span>
            <span>DESCRIPTION // 项目细则</span>
            <span style={{ textAlign: 'right' }}>
              {model.mode === 'items' ? 'UNIT (RMB)' : 'SHARE'}
            </span>
            <span style={{ textAlign: 'right' }}>AMOUNT (RMB)</span>
          </div>

          {/* Line Items */}
          {model.rows.map((row) => (
            <div
              key={row.id}
              style={{
                display: 'grid',
                gridTemplateColumns: '28px 48px 1fr 84px 96px',
                alignItems: 'baseline',
                borderTop: `0.75px solid ${INK}`,
                padding: `${rowPadY}px 0`,
              }}
            >
              <span
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: 8.6,
                  fontWeight: 700,
                }}
              >
                {row.indexLabel}
              </span>
              <span style={{ fontFamily: FONT_MONO, fontSize: 8.8 }}>
                {row.qtyLabel}
              </span>
              <div style={{ paddingRight: 8 }}>
                <div style={{ fontSize: 10.6, fontWeight: 600, color: INK }}>
                  {row.titleZh}
                </div>
                {(row.titleEn || row.subtitle) && (
                  <div
                    style={{
                      fontFamily: FONT_MONO,
                      fontSize: 7.6,
                      color: MUTED,
                      marginTop: 2,
                    }}
                  >
                    ↳ {row.titleEn || row.subtitle}
                  </div>
                )}
              </div>
              <span
                style={{
                  textAlign: 'right',
                  fontFamily: FONT_MONO,
                  fontSize: 9,
                  color: INK_SUB,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {typeof row.unitPriceCents === 'number'
                  ? `¥${formatMoneyCents(row.unitPriceCents)}`
                  : row.shareLabel || '—'}
              </span>
              <span
                style={{
                  textAlign: 'right',
                  fontFamily: FONT_MONO,
                  fontSize: 10,
                  fontWeight: 700,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                ¥{formatMoneyCents(row.amountCents)}
              </span>
            </div>
          ))}

          <div
            style={{
              borderTop: `0.9px solid ${INK}`,
              marginBottom: 7,
            }}
          />

          {/* STRICTLY FIXED-SIZE Middle ASCII / Text Banner Slot (515 × 52px, 0px layout shift!) */}
          <div
            data-testid="ascii-banner-slot"
            style={{
              width: '100%',
              height: 52,
              flexShrink: 0,
              overflow: 'hidden',
              marginBottom: 8,
              border:
                ascii.bannerMode === 'hidden'
                  ? '0.75px solid transparent'
                  : `0.75px solid ${RULE}`,
              background: '#FFFFFF',
              position: 'relative',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {ascii.bannerMode !== 'hidden' && (
              <>
                <span
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    left: 0,
                    top: 0,
                    bottom: 0,
                    width: 10,
                    backgroundImage:
                      'radial-gradient(rgba(20,20,20,0.22) 0.75px, transparent 0.75px)',
                    backgroundSize: '3px 3px',
                  }}
                />
                <span
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    right: 0,
                    top: 0,
                    bottom: 0,
                    width: 10,
                    backgroundImage:
                      'radial-gradient(rgba(20,20,20,0.22) 0.75px, transparent 0.75px)',
                    backgroundSize: '3px 3px',
                  }}
                />
              </>
            )}

            {ascii.bannerMode === 'wave' && (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {waveLines.map((line, idx) => (
                  <div
                    key={idx}
                    style={{
                      fontFamily: FONT_MONO,
                      fontSize: 6.2,
                      lineHeight: 1.18,
                      letterSpacing: '0.03em',
                      whiteSpace: 'pre',
                      color: '#2B2B28',
                    }}
                  >
                    {line}
                  </div>
                ))}
              </div>
            )}

            {ascii.bannerMode === 'grid' && (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {rulerLines.map((line, idx) => (
                  <div
                    key={idx}
                    style={{
                      fontFamily: FONT_MONO,
                      fontSize: 6.6,
                      lineHeight: 1.32,
                      whiteSpace: 'pre',
                      color: idx === 2 ? INK : '#3A3A36',
                      fontWeight: idx === 2 ? 700 : 400,
                    }}
                  >
                    {line}
                  </div>
                ))}
              </div>
            )}

            {ascii.bannerMode === 'text' && (
              <div
                data-testid="ascii-banner-text-view"
                style={{
                  padding: '6px 20px',
                  textAlign: 'center',
                  fontFamily: FONT_MONO,
                  fontSize: 9.2,
                  lineHeight: 1.45,
                  color: INK_SUB,
                  whiteSpace: 'pre-wrap',
                  maxHeight: 54,
                  overflow: 'hidden',
                }}
              >
                {ascii.bannerText || ' '}
              </div>
            )}

            {ascii.bannerMode === 'custom' && (
              <div
                data-testid="ascii-banner-custom-view"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '0 14px',
                }}
              >
                {customBannerLines.map((line, idx) => (
                  <div
                    key={idx}
                    style={{
                      fontFamily: FONT_MONO,
                      fontSize: 6.4,
                      lineHeight: 1.2,
                      whiteSpace: 'pre',
                      color: '#2B2B28',
                    }}
                  >
                    {line || ' '}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Unboxed Minimalist Totals */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: 24,
              fontFamily: FONT_MONO,
              fontSize: 8.6,
              marginBottom: 4,
            }}
          >
            <span style={{ color: INK_SUB }}>SUBTOTAL // 未税小计</span>
            <span
              style={{
                fontSize: 10.2,
                color: INK,
                minWidth: 94,
                textAlign: 'right',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              ¥ {formatMoneyCents(model.preTaxTotalCents)}
            </span>
          </div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: 24,
              fontFamily: FONT_MONO,
              fontSize: 8.6,
              marginBottom:
                model.isPackageOverride &&
                model.showPackageAdjustment &&
                model.packageAdjustmentCents !== 0
                  ? 5
                  : 9,
            }}
          >
            <span style={{ color: INK_SUB }}>
              VAT {model.taxRatePercentText}% // 增值税专票税费
            </span>
            <span
              style={{
                fontSize: 10.2,
                color: INK,
                minWidth: 94,
                textAlign: 'right',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              ¥ {formatMoneyCents(model.taxTotalCents)}
            </span>
          </div>
          {model.isPackageOverride &&
            model.showPackageAdjustment &&
            model.packageAdjustmentCents !== 0 && (
              <div
                data-testid="quote-package-adjustment"
                style={{
                  display: 'flex',
                  justifyContent: 'flex-end',
                  gap: 24,
                  fontFamily: FONT_MONO,
                  fontSize: 8.6,
                  marginBottom: 9,
                }}
              >
                <span style={{ color: INK_SUB }}>
                  {model.packageAdjustmentCents < 0
                    ? 'PACKAGE ROUNDING // 整包取整优惠'
                    : 'PACKAGE ADJUST // 整包取整调整'}
                </span>
                <span
                  style={{
                    fontSize: 10.2,
                    color: INK,
                    minWidth: 94,
                    textAlign: 'right',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {formatSignedMoneyCents(model.packageAdjustmentCents)}
                </span>
              </div>
            )}

          <div
            style={{
              borderTop: `0.85px dashed ${INK}`,
              paddingTop: 7,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <span
              data-testid="quote-grand-total-label"
              style={{
                background: ACID_HL,
                padding: '2px 7px',
                fontFamily: FONT_MONO,
                fontSize: 10,
                fontWeight: 700,
              }}
            >
              TOTAL (RMB) // 含税总价
            </span>
            <span
              data-testid="quote-grand-total-amount"
              style={{
                fontFamily: FONT_MONO,
                fontSize: 20.5,
                fontWeight: 700,
                letterSpacing: '0.02em',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              ¥ {formatMoneyCents(model.inclusiveTotalCents)}
            </span>
          </div>
        </div>
      </div>

      {/* 4. Row 3: Classic Mac `Notes` Window for Terms & Conditions */}
      <div
        style={{
          background: '#FFFFFF',
          border: `1.1px solid ${INK}`,
          boxShadow: `3px 3px 0 ${INK}`,
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <MacTitleBar title="Notes // 报价声明与条款" />
        <div style={{ display: 'flex', minHeight: 92 }}>
          <div
            style={{
              flex: 1,
              padding: '7px 14px',
              display: 'flex',
              flexDirection: 'column',
              gap: compactRows ? 3.5 : 4.5,
            }}
          >
            {model.terms.map((term, idx) => (
              <div
                key={term.id}
                style={{
                  display: 'flex',
                  gap: 6,
                  fontSize: 7.7,
                  lineHeight: 1.44,
                  color: INK_SUB,
                }}
              >
                <span
                  style={{
                    fontFamily: FONT_MONO,
                    fontWeight: 700,
                    color: INK,
                    flexShrink: 0,
                  }}
                >
                  {String(idx + 1).padStart(2, '0')}.
                </span>
                <span>
                  <strong style={{ color: INK, fontWeight: 600 }}>
                    {term.title}：
                  </strong>
                  {term.body}
                </span>
              </div>
            ))}
          </div>

          {/* 1-bit Classic Mac Scrollbar Track */}
          <div
            aria-hidden="true"
            style={{
              width: 14,
              flexShrink: 0,
              borderLeft: `0.85px solid ${INK}`,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              alignItems: 'center',
              background: '#FFFFFF',
            }}
          >
            <div
              style={{
                width: '100%',
                height: 14,
                borderBottom: `0.8px solid ${INK}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 7,
              }}
            >
              △
            </div>
            <div
              style={{
                width: 8,
                height: 24,
                border: `0.8px solid ${INK}`,
                marginBottom: 'auto',
                marginTop: 5,
                background: '#FFFFFF',
              }}
            />
            <div
              style={{
                width: '100%',
                height: 14,
                borderTop: `0.8px solid ${INK}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 7,
              }}
            >
              ▽
            </div>
          </div>
        </div>
      </div>

      {/* 5. Row 4: Split Sign-Off & Issuer OS Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: model.showClientSign ? '1fr 1fr' : '1fr',
          gap: 12,
          marginTop: 'auto',
        }}
      >
        {model.showClientSign && (
          <div
            style={{
              background: '#FFFFFF',
              border: `1.1px solid ${INK}`,
              boxShadow: `3px 3px 0 ${INK}`,
              display: 'flex',
              flexDirection: 'column',
              minHeight: 92,
            }}
          >
            <div
              style={{
                height: 18,
                borderBottom: `1px solid ${INK}`,
                padding: '0 8px',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                fontFamily: FONT_MONO,
                fontSize: 7.4,
                fontWeight: 700,
              }}
            >
              <span
                style={{
                  width: 4.5,
                  height: 4.5,
                  borderRadius: '50%',
                  background: INK,
                }}
              />
              CLIENT_APPROVAL // 甲方确认签章
            </div>
            <div
              style={{
                flex: 1,
                padding: '8px 14px 7px 14px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
              }}
            >
              <div style={{ fontSize: 9, color: INK_SUB }}>
                客户确认：{model.clientName}
              </div>
              <div style={{ borderTop: `0.9px solid ${INK}`, paddingTop: 5 }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontFamily: FONT_MONO,
                    fontSize: 7.4,
                    color: MUTED,
                  }}
                >
                  <span>SIGNATURE</span>
                  <span>DATE: ____ / __ / __</span>
                </div>
              </div>
            </div>
          </div>
        )}

        <div
          style={{
            background: '#FFFFFF',
            border: `1.1px solid ${INK}`,
            boxShadow: `3px 3px 0 ${INK}`,
            display: 'flex',
            flexDirection: 'column',
            minHeight: 92,
          }}
        >
          <div
            style={{
              height: 18,
              borderBottom: `1px solid ${INK}`,
              padding: '0 8px',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontFamily: FONT_MONO,
              fontSize: 7.4,
              fontWeight: 700,
            }}
          >
            <span
              style={{
                width: 4.5,
                height: 4.5,
                borderRadius: '50%',
                background: INK,
              }}
            />
            ISSUED_BY // 报价方
          </div>
          <div
            style={{
              flex: 1,
              padding: '8px 14px 7px 14px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            {showHowfrogBrand ? (
              <>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                  }}
                >
                  <div
                    data-testid="header-logo-slot"
                    style={{
                      width: 44,
                      height: 24,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'flex-start',
                      flexShrink: 0,
                    }}
                  >
                    <img
                      src={headerLogoSrc}
                      alt="HOWFROG"
                      style={{
                        maxWidth: '100%',
                        maxHeight: '100%',
                        width: 'auto',
                        height: 'auto',
                        objectFit: 'contain',
                        display: 'block',
                      }}
                    />
                  </div>
                  <img
                    src={assets.scriptDark}
                    alt="Howfrog"
                    style={{ height: 27, width: 'auto', display: 'block' }}
                  />
                </div>
                <div
                  style={{
                    borderTop: `0.75px solid ${RULE}`,
                    paddingTop: 5,
                    textAlign: 'right',
                  }}
                >
                  {model.issuerName.trim() && (
                    <div
                      data-testid="issuer-company-name"
                      style={{
                        fontSize: 8.6,
                        fontWeight: 600,
                        color: INK,
                      }}
                    >
                      {model.issuerName}
                    </div>
                  )}
                </div>
              </>
            ) : (
              <>
                <div
                  style={{
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'flex-end',
                  }}
                >
                  {model.issuerName.trim() ? (
                    <div
                      data-testid="issuer-company-name"
                      style={{
                        fontSize: 10.5,
                        fontWeight: 700,
                        color: INK,
                        textAlign: 'right',
                      }}
                    >
                      {model.issuerName.trim()}
                    </div>
                  ) : (
                    <span
                      style={{
                        fontFamily: FONT_MONO,
                        fontSize: 8,
                        color: MUTED,
                      }}
                    >
                      ISSUER / 报价方签章
                    </span>
                  )}
                </div>
                <div
                  style={{
                    borderTop: `0.75px solid ${RULE}`,
                    paddingTop: 4,
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontFamily: FONT_MONO,
                    fontSize: 7.2,
                    color: MUTED,
                  }}
                >
                  <span>AUTHORIZED BY</span>
                  <span>DATE: ____ / __ / __</span>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* 6. Bottom Retro OS Technical Status Bar */}
      <div
        style={{
          height: 20,
          border: `1px solid ${INK}`,
          padding: '0 10px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontFamily: FONT_MONO,
          fontSize: 7.2,
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span
            style={{
              width: 5.5,
              height: 5.5,
              background: INK,
              display: 'inline-block',
            }}
          />
          <span
            style={{
              width: 5.5,
              height: 5.5,
              background: ACID_HL,
              border: `0.7px solid ${INK}`,
              display: 'inline-block',
            }}
          />
          <span style={{ fontWeight: 600, letterSpacing: '0.06em' }}>
            {showHowfrogBrand
              ? 'HOWFROG.STUDIO'
              : (model.issuerName.trim() || 'QUOTATION.SYS').slice(0, 22)}
          </span>
        </div>
        <span style={{ color: MUTED, letterSpacing: '0.08em' }}>
          :: 31°13&apos;49&quot;N 121°28&apos;25&quot;E ::
        </span>
        <span style={{ letterSpacing: '0.06em' }}>
          DOC #{model.docNo} · 1/1
        </span>
      </div>
    </div>
  )
}
