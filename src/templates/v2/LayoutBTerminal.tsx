import { resolveHeaderLogoUrl } from '../brandLogos'
import {
  formatMoneyCents,
  formatSignedMoneyCents,
  type QuoteTemplateProps,
} from '../types'

export function LayoutBTerminal({ model, assets, theme }: QuoteTemplateProps) {
  const isDark = theme === 'dark'
  const bg = isDark ? '#0C0C0B' : '#F8F9F5'
  const fg = isDark ? '#ECECE6' : '#121210'
  const fgSub = isDark ? '#9B9B94' : '#52544E'
  const fgMuted = isDark ? '#6B6B65' : '#81837C'
  const dotsColor = isDark ? '#4A4A45' : '#B8BBB2'
  const lineColor = isDark ? '#32322E' : '#D3D6CD'
  const accent = '#B0FA00'
  const totalColor = isDark ? '#B0FA00' : '#121210'
  const wmImg = isDark ? assets.wordmarkLime : assets.wordmarkDark
  const scImg = isDark ? assets.scriptWhite : assets.scriptDark
  const headerMarkUrl = resolveHeaderLogoUrl(
    model.headerLogoStyle,
    model.headerLogoColor,
    theme,
    import.meta.env.BASE_URL,
  )

  const isItems = model.mode === 'items'
  const showHowfrogBrand = model.brandMode !== 'text-only'
  const compact = !isItems || model.rows.length >= 4
  const rowGap = isItems
    ? model.rows.length >= 5
      ? 8
      : model.rows.length === 4
        ? 11
        : model.rows.length === 3
          ? 15
          : 20
    : 9

  return (
    <div
      className="a4-sheet a4-layout-b"
      data-template="v2-layout-b"
      data-theme={theme}
      style={{
        background: bg,
        padding: compact ? '30px 48px 26px 48px' : '40px 48px 34px 48px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        fontFamily: 'var(--hf-mono)',
        color: fg,
      }}
    >
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: 4,
          background: accent,
        }}
      />

      <div>
        {/* Brand Row: HOWFROG Logo for owner/invited; crisp monospace company heading for external */}
        {showHowfrogBrand ? (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              marginBottom: compact ? 16 : 24,
            }}
          >
            <div
              data-testid="header-logo-slot"
              style={{
                width: 46,
                height: 28,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <img
                src={headerMarkUrl}
                alt="HOWFROG"
                style={{
                  maxWidth: '100%',
                  maxHeight: '100%',
                  width: 'auto',
                  height: 'auto',
                  display: 'block',
                  objectFit: 'contain',
                }}
              />
            </div>
            <img
              src={wmImg}
              alt="HOWFROG"
              style={{ height: 14, width: 'auto', display: 'block' }}
            />
          </div>
        ) : model.issuerName.trim() ? (
          <div
            data-testid="external-header-title"
            style={{
              height: 28,
              display: 'flex',
              alignItems: 'center',
              marginBottom: compact ? 14 : 20,
              fontSize: 13.5,
              fontWeight: 700,
              letterSpacing: '0.08em',
              color: fg,
              fontFamily: 'var(--hf-sans)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {model.issuerName.trim()}
          </div>
        ) : null}

        {/* Asterisk Banner */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            fontSize: 11.5,
            letterSpacing: '0.12em',
            color: fg,
            fontWeight: 600,
            marginBottom: compact ? 16 : 22,
            whiteSpace: 'nowrap',
          }}
        >
          <span
            style={{
              color: fgMuted,
              flex: 1,
              overflow: 'hidden',
              letterSpacing: '0.14em',
            }}
          >
            ************************
          </span>
          <span style={{ flexShrink: 0 }}>QUOTATION</span>
          <span
            style={{
              color: fgMuted,
              flex: 1,
              overflow: 'hidden',
              textAlign: 'right',
              letterSpacing: '0.14em',
            }}
          >
            ************************
          </span>
        </div>

        {/* Metadata */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            gap: 20,
            fontSize: 9.5,
            lineHeight: compact ? 1.75 : 1.9,
            marginBottom: compact ? 14 : 18,
          }}
        >
          <div style={{ width: 236, flexShrink: 0 }}>
            <div style={{ display: 'flex' }}>
              <span style={{ color: fgMuted, width: 58, flexShrink: 0 }}>
                Date:
              </span>
              <span style={{ color: fg, fontWeight: 600 }}>
                {model.issueDate}
              </span>
            </div>
            <div style={{ display: 'flex' }}>
              <span style={{ color: fgMuted, width: 58, flexShrink: 0 }}>
                Doc ID:
              </span>
              <span style={{ color: fg, fontWeight: 600 }}>{model.docNo}</span>
            </div>
            <div style={{ display: 'flex' }}>
              <span style={{ color: fgMuted, width: 58, flexShrink: 0 }}>
                Valid:
              </span>
              <span
                style={{
                  color: fg,
                  fontWeight: 600,
                  fontFamily: 'var(--hf-sans)',
                }}
              >
                {model.validLabel}
              </span>
            </div>
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex' }}>
              <span style={{ color: fgMuted, width: 62, flexShrink: 0 }}>
                Client:
              </span>
              <span
                style={{
                  color: fg,
                  fontWeight: 600,
                  fontFamily: 'var(--hf-sans)',
                }}
              >
                {model.clientName}
              </span>
            </div>
            <div style={{ display: 'flex' }}>
              <span style={{ color: fgMuted, width: 62, flexShrink: 0 }}>
                Project:
              </span>
              <span
                style={{
                  color: fg,
                  fontWeight: 600,
                  fontFamily: 'var(--hf-sans)',
                }}
              >
                {model.projectName}
              </span>
            </div>
            <div style={{ display: 'flex' }}>
              <span style={{ color: fgMuted, width: 62, flexShrink: 0 }}>
                Currency:
              </span>
              <span style={{ color: fg, fontWeight: 600 }}>RMB (¥)</span>
            </div>
          </div>
        </div>

        {/* Full-Width Asterisk Divider */}
        <div
          style={{
            width: '100%',
            fontSize: 10,
            letterSpacing: '0.12em',
            color: fgMuted,
            overflow: 'hidden',
            whiteSpace: 'nowrap',
            marginBottom: compact ? 14 : 20,
          }}
        >
          {'*'.repeat(92)}
        </div>

        {/* Table Header */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: 8.5,
            letterSpacing: '0.08em',
            color: fgMuted,
            marginBottom: compact ? 10 : 14,
          }}
        >
          <span>NO.   ITEM / 制作细则</span>
          <span>AMOUNT (RMB)</span>
        </div>

        {/* Dotted Leader Rows */}
        <div style={{ marginBottom: compact ? 10 : 16 }}>
          {model.rows.map((row) => (
            <div key={row.id} style={{ marginBottom: rowGap }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'baseline',
                  fontFamily: 'var(--hf-mono)',
                  fontSize: isItems ? 12 : 11.5,
                  lineHeight: 1.4,
                  color: fg,
                }}
              >
                <span
                  style={{
                    width: 34,
                    flexShrink: 0,
                    color: fgSub,
                    fontWeight: 500,
                  }}
                >
                  {row.indexLabel}
                </span>
                <span
                  style={{
                    fontWeight: 600,
                    flexShrink: 0,
                    fontFamily: 'var(--hf-sans)',
                  }}
                >
                  {row.titleZh}
                </span>
                <span
                  style={{
                    fontSize: isItems ? 9.5 : 9,
                    color: fgMuted,
                    marginLeft: 8,
                    flexShrink: 0,
                  }}
                >
                  {isItems
                    ? `× ${row.qtyLabel.replace(/\s+/g, '')}`
                    : `[${row.qtyLabel} · ${row.shareLabel}]`}
                </span>
                <span
                  style={{
                    flex: 1,
                    borderBottom: `1.5px dotted ${dotsColor}`,
                    margin: '0 10px 3px 10px',
                    minWidth: 18,
                  }}
                />
                <span
                  style={{
                    flexShrink: 0,
                    fontWeight: 600,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  ¥{formatMoneyCents(row.amountCents)}
                </span>
              </div>
              {isItems ? (
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    paddingLeft: 34,
                    marginTop: 4,
                    fontSize: 8.8,
                    color: fgMuted,
                  }}
                >
                  <span>{row.titleEn || ''}</span>
                  <span
                    style={{
                      fontFamily: 'var(--hf-mono)',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    单价 ¥{formatMoneyCents(row.unitPriceCents ?? 0)} /{' '}
                    {row.unitLabel}
                  </span>
                </div>
              ) : row.subtitle ? (
                <div
                  style={{
                    paddingLeft: 34,
                    marginTop: 3,
                    fontSize: 8.3,
                    color: fgMuted,
                    fontFamily: 'var(--hf-sans)',
                  }}
                >
                  {row.subtitle}
                </div>
              ) : null}
            </div>
          ))}
        </div>

        {/* Unboxed Tax & Total */}
        <div style={{ paddingTop: 6 }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'baseline',
              fontSize: 10.5,
              color: fgSub,
              marginBottom: 8,
            }}
          >
            <span>SUBTOTAL (未税小计)</span>
            <span
              style={{
                flex: 1,
                borderBottom: `1px dotted ${dotsColor}`,
                margin: '0 10px 3px 10px',
              }}
            />
            <span
              style={{
                color: fg,
                fontWeight: 600,
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              ¥ {formatMoneyCents(model.preTaxTotalCents)}
            </span>
          </div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'baseline',
              fontSize: 10.5,
              color: fgSub,
              marginBottom:
                model.isPackageOverride &&
                model.showPackageAdjustment &&
                model.packageAdjustmentCents !== 0
                  ? 8
                  : 14,
            }}
          >
            <span>VAT {model.taxRatePercentText}% (增值税专票税费)</span>
            <span
              style={{
                flex: 1,
                borderBottom: `1px dotted ${dotsColor}`,
                margin: '0 10px 3px 10px',
              }}
            />
            <span
              style={{
                color: fg,
                fontWeight: 600,
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              VAT ¥ {formatMoneyCents(model.taxTotalCents)}
            </span>
          </div>

          {model.isPackageOverride &&
            model.showPackageAdjustment &&
            model.packageAdjustmentCents !== 0 && (
              <div
                data-testid="quote-package-adjustment"
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'baseline',
                  fontSize: 10.2,
                  color: fgSub,
                  marginBottom: 14,
                }}
              >
                <span>
                  {model.packageAdjustmentCents < 0
                    ? 'PACKAGE ROUNDING (整包取整优惠)'
                    : 'PACKAGE ADJUSTMENT (整包取整调整)'}
                </span>
                <span
                  style={{
                    flex: 1,
                    borderBottom: `1px dotted ${dotsColor}`,
                    margin: '0 10px 3px 10px',
                  }}
                />
                <span
                  style={{
                    color: fg,
                    fontWeight: 600,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {formatSignedMoneyCents(model.packageAdjustmentCents)}
                </span>
              </div>
            )}

          <div
            style={{
              width: '100%',
              fontSize: 10,
              letterSpacing: '0.09em',
              color: fgMuted,
              overflow: 'hidden',
              whiteSpace: 'nowrap',
              marginBottom: 14,
            }}
          >
            {'-'.repeat(92)}
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'baseline',
            }}
          >
            <div
              data-testid="quote-grand-total-label"
              style={{
                fontSize: 14,
                fontWeight: 700,
                color: fg,
                letterSpacing: '0.04em',
              }}
            >
              Total (含税总价):
            </div>
            <div
              data-testid="quote-grand-total-amount"
              style={{
                fontSize: 22,
                fontWeight: 700,
                color: totalColor,
                fontVariantNumeric: 'tabular-nums',
                letterSpacing: '-0.01em',
              }}
            >
              ¥ {formatMoneyCents(model.inclusiveTotalCents)}{' '}
              <span style={{ fontSize: 11, fontWeight: 600, color: fgSub }}>
                RMB
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Terms & Sign-Off */}
      <div style={{ marginTop: compact ? 12 : 16 }}>
        {model.terms.length > 0 ? (
          <div
            style={{
              borderTop: `1px solid ${lineColor}`,
              paddingTop: compact ? 12 : 16,
              marginBottom: compact ? 14 : 20,
            }}
          >
            <div
              style={{
                fontSize: 8.5,
                fontWeight: 700,
                color: fgMuted,
                letterSpacing: '0.08em',
                marginBottom: compact ? 7 : 10,
              }}
            >
              // TERMS &amp; CONDITIONS · 报价声明与条款
            </div>
            <div>
              {model.terms.map((term, i) => (
                <div
                  key={term.id}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    marginBottom: compact ? 4.5 : 6,
                    fontSize: 8.4,
                    lineHeight: compact ? 1.44 : 1.5,
                    color: fgSub,
                  }}
                >
                  <span
                    style={{
                      fontFamily: 'var(--hf-mono)',
                      color: fgMuted,
                      fontWeight: 600,
                      width: 28,
                      flexShrink: 0,
                    }}
                  >
                    [{String(i + 1).padStart(2, '0')}]
                  </span>
                  <span style={{ fontFamily: 'var(--hf-sans)' }}>
                    {term.title ? (
                      <strong style={{ color: fg, fontWeight: 600 }}>
                        {term.title}：
                      </strong>
                    ) : null}
                    {term.body}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        <div
          style={{
            borderTop: `1px solid ${lineColor}`,
            paddingTop: compact ? 11 : 14,
            display: 'flex',
            justifyContent: model.showClientSign ? 'space-between' : 'flex-end',
            alignItems: 'flex-end',
          }}
        >
          {model.showClientSign ? (
            <div style={{ width: 210 }}>
              <div
                style={{
                  fontSize: 7.8,
                  color: fgMuted,
                  letterSpacing: '0.06em',
                  marginBottom: compact ? 15 : 20,
                }}
              >
                // CLIENT APPROVAL · 甲方确认签章
              </div>
              <div
                style={{
                  borderBottom: `1px dashed ${fgMuted}`,
                  height: 1,
                  marginBottom: 5,
                }}
              />
              <div
                style={{
                  fontSize: 7.5,
                  color: fgMuted,
                  display: 'flex',
                  justifyContent: 'space-between',
                }}
              >
                <span>SIGNATURE</span>
                <span>DATE: ____-__-__</span>
              </div>
            </div>
          ) : null}
          <div
            style={{
              textAlign: 'right',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'flex-end',
            }}
          >
            <div
              style={{
                fontSize: 8.5,
                color: fgMuted,
                letterSpacing: '0.12em',
                marginBottom: showHowfrogBrand ? 4 : 8,
                fontFamily: 'var(--hf-sans)',
              }}
            >
              报价方
            </div>
            {showHowfrogBrand ? (
              <img
                src={scImg}
                alt="Howfrog"
                style={{
                  height: 23,
                  width: 'auto',
                  display: 'block',
                  marginBottom: model.issuerName ? 5 : 0,
                }}
              />
            ) : !model.issuerName.trim() ? (
              <div
                style={{
                  width: 150,
                  borderBottom: `1px dashed ${fgMuted}`,
                  height: 16,
                }}
              />
            ) : null}
            {model.issuerName.trim() ? (
              <div
                data-testid="issuer-company-name"
                style={{
                  fontSize: showHowfrogBrand ? 8.2 : 9.8,
                  fontWeight: showHowfrogBrand ? 500 : 600,
                  color: showHowfrogBrand ? fgSub : fg,
                  letterSpacing: '0.02em',
                  lineHeight: 1.35,
                  fontFamily: 'var(--hf-sans)',
                }}
              >
                {model.issuerName.trim()}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  )
}
