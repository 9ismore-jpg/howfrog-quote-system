import { resolveHeaderLogoUrl } from '../brandLogos'
import {
  formatMoneyCents,
  formatSignedMoneyCents,
  type QuoteTemplateProps,
} from '../types'

function SerratedEdge({
  width,
  toothW,
  toothH,
  fill,
  edge,
}: {
  width: number
  toothW: number
  toothH: number
  fill: string
  edge: 'top' | 'bottom'
}) {
  const count = Math.floor(width / toothW)
  const actualW = count * toothW
  const points: string[] = []
  if (edge === 'top') {
    points.push(`0,${toothH}`)
    for (let i = 0; i < count; i += 1) {
      const x0 = i * toothW
      points.push(`${(x0 + toothW / 2).toFixed(1)},0`)
      points.push(`${(x0 + toothW).toFixed(1)},${toothH}`)
    }
    points.push(`${actualW},${toothH}`)
  } else {
    points.push('0,0')
    for (let i = 0; i < count; i += 1) {
      const x0 = i * toothW
      points.push(`${(x0 + toothW / 2).toFixed(1)},${toothH}`)
      points.push(`${(x0 + toothW).toFixed(1)},0`)
    }
    points.push(`${actualW},0`)
  }

  return (
    <svg
      width={width}
      height={toothH}
      viewBox={`0 0 ${actualW} ${toothH}`}
      preserveAspectRatio="none"
      style={{ display: 'block', width: '100%', height: `${toothH}px` }}
      aria-hidden="true"
    >
      <polygon points={points.join(' ')} fill={fill} />
    </svg>
  )
}

export function LayoutAReceipt({ model, assets, theme }: QuoteTemplateProps) {
  const isDark = theme === 'dark'
  const outerBg = isDark ? '#070707' : '#E7E7E2'
  const paperBg = isDark ? '#171716' : '#FCFCFA'
  const fg = isDark ? '#F2F2EE' : '#141414'
  const fgSub = isDark ? '#9E9E97' : '#575752'
  const fgMuted = isDark ? '#73736D' : '#82827C'
  const rule = isDark ? '#333330' : '#D0D0C9'
  const ruleStrong = isDark ? '#585852' : '#141414'
  const totalColor = isDark ? '#B0FA00' : '#141414'
  const wmImg = isDark ? assets.wordmarkWhite : assets.wordmarkDark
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
  const rowPadV = isItems
    ? model.rows.length >= 5
      ? 6
      : model.rows.length === 4
        ? 9
        : model.rows.length === 3
          ? 12
          : 15
    : 7

  return (
    <div
      className="a4-sheet a4-layout-a"
      data-template="v2-layout-a"
      data-theme={theme}
      style={{
        background: outerBg,
        padding: '22px 40px',
        display: 'block',
        fontFamily: 'var(--hf-sans)',
      }}
    >
      <div
        style={{
          width: 515,
          minHeight: 798,
          margin: '0 auto',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <div style={{ width: 515, height: 8, flexShrink: 0 }}>
          <SerratedEdge
            width={515}
            toothW={13}
            toothH={8}
            fill={paperBg}
            edge="top"
          />
        </div>

        <div
          style={{
            width: 515,
            flex: 1,
            background: paperBg,
            padding: compact ? '22px 33px 20px 33px' : '28px 33px 24px 33px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <div>
            {/* Brand Header: HOWFROG Logo for owner/invited; crisp typographic company title (or clean blank) for external users */}
            {showHowfrogBrand ? (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  marginBottom: compact ? 16 : 22,
                }}
              >
                <div
                  data-testid="header-logo-slot"
                  style={{
                    width: 58,
                    height: 32,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginBottom: compact ? 7 : 10,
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
                  style={{ height: 17, width: 'auto', display: 'block' }}
                />
              </div>
            ) : model.issuerName.trim() ? (
              <div
                data-testid="external-header-title"
                style={{
                  textAlign: 'center',
                  marginBottom: compact ? 14 : 18,
                  padding: '2px 0',
                }}
              >
                <div
                  style={{
                    fontSize: 15.5,
                    fontWeight: 700,
                    letterSpacing: '0.12em',
                    color: fg,
                    lineHeight: 1.35,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {model.issuerName.trim()}
                </div>
              </div>
            ) : null}

            {/* Meta */}
            <div
              style={{
                borderTop: `1px dashed ${rule}`,
                borderBottom: `1px dashed ${rule}`,
                padding: compact ? '10px 0' : '12px 0',
                marginBottom: compact ? 14 : 18,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'baseline',
                  marginBottom: 10,
                }}
              >
                <div
                  style={{
                    fontSize: 13.5,
                    fontWeight: 700,
                    letterSpacing: '0.08em',
                    color: fg,
                  }}
                >
                  QUOTATION 报价单
                </div>
                <div
                  style={{
                    fontFamily: 'var(--hf-mono)',
                    fontSize: 12,
                    fontWeight: 700,
                    color: fg,
                    letterSpacing: '0.04em',
                  }}
                >
                  #{model.docNo}
                </div>
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: 16,
                  fontSize: 9,
                  lineHeight: 1.7,
                  color: fgSub,
                }}
              >
                <div>
                  <div>
                    <span style={{ color: fgMuted, fontFamily: 'var(--hf-mono)' }}>
                      DATE 报价日期:{' '}
                    </span>
                    <strong
                      style={{
                        color: fg,
                        fontFamily: 'var(--hf-mono)',
                        fontWeight: 600,
                      }}
                    >
                      {model.issueDateSlash}
                    </strong>
                  </div>
                  <div>
                    <span style={{ color: fgMuted, fontFamily: 'var(--hf-mono)' }}>
                      VALID 有效期:{' '}
                    </span>
                    <strong style={{ color: fg, fontWeight: 600 }}>
                      {model.validLabel}
                    </strong>
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div>
                    <span style={{ color: fgMuted, fontFamily: 'var(--hf-mono)' }}>
                      CLIENT 客户:{' '}
                    </span>
                    <strong style={{ color: fg, fontWeight: 600 }}>
                      {model.clientName}
                    </strong>
                  </div>
                  <div>
                    <span style={{ color: fgMuted, fontFamily: 'var(--hf-mono)' }}>
                      PROJECT 项目:{' '}
                    </span>
                    <strong style={{ color: fg, fontWeight: 600 }}>
                      {model.projectName}
                    </strong>
                  </div>
                </div>
              </div>
            </div>

            {/* Table Header */}
            {isItems ? (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  paddingBottom: 9,
                  borderBottom: `1px dashed ${ruleStrong}`,
                  fontFamily: 'var(--hf-mono)',
                  fontSize: 9,
                  fontWeight: 700,
                  letterSpacing: '0.06em',
                  color: fg,
                }}
              >
                <div style={{ width: 54, flexShrink: 0 }}>QTY 数量</div>
                <div style={{ flex: 1, paddingRight: 12 }}>
                  DESCRIPTION 项目细则
                </div>
                <div style={{ width: 82, flexShrink: 0, textAlign: 'right' }}>
                  UNIT 单价
                </div>
                <div style={{ width: 94, flexShrink: 0, textAlign: 'right' }}>
                  AMOUNT 小计
                </div>
              </div>
            ) : (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  paddingBottom: 9,
                  borderBottom: `1px dashed ${ruleStrong}`,
                  fontFamily: 'var(--hf-mono)',
                  fontSize: 9,
                  fontWeight: 700,
                  letterSpacing: '0.06em',
                  color: fg,
                }}
              >
                <div style={{ width: 46, flexShrink: 0 }}>阶段</div>
                <div style={{ flex: 1, paddingRight: 10 }}>
                  DESCRIPTION 工序与服务细项
                </div>
                <div style={{ width: 54, flexShrink: 0, textAlign: 'right' }}>
                  占比
                </div>
                <div style={{ width: 92, flexShrink: 0, textAlign: 'right' }}>
                  未税金额
                </div>
              </div>
            )}

            {/* Rows */}
            <div>
              {model.rows.map((row, idx) => (
                <div
                  key={row.id}
                  style={{
                    display: 'flex',
                    alignItems: 'baseline',
                    padding: `${rowPadV}px 0`,
                    borderBottom:
                      idx < model.rows.length - 1
                        ? `1px dotted ${rule}`
                        : undefined,
                  }}
                >
                  <div
                    style={{
                      width: isItems ? 54 : 46,
                      flexShrink: 0,
                      fontFamily: 'var(--hf-mono)',
                      fontSize: isItems ? 10.5 : 9.5,
                      color: isItems ? fg : fgMuted,
                    }}
                  >
                    {row.qtyLabel}
                  </div>
                  <div
                    style={{
                      flex: 1,
                      paddingRight: isItems ? 12 : 10,
                    }}
                  >
                    <div
                      style={{
                        fontSize: isItems ? 12 : 11.5,
                        fontWeight: 600,
                        color: fg,
                        lineHeight: 1.35,
                      }}
                    >
                      {row.titleZh}
                    </div>
                    {row.titleEn ? (
                      <div
                        style={{
                          fontFamily: 'var(--hf-mono)',
                          fontSize: 8.5,
                          color: fgMuted,
                          letterSpacing: '0.04em',
                          marginTop: 3,
                        }}
                      >
                        {row.titleEn}
                      </div>
                    ) : null}
                    {row.subtitle ? (
                      <div
                        style={{
                          fontSize: 8.2,
                          color: fgMuted,
                          lineHeight: 1.4,
                          marginTop: 2,
                        }}
                      >
                        {row.subtitle}
                      </div>
                    ) : null}
                  </div>
                  {isItems ? (
                    <div
                      style={{
                        width: 82,
                        flexShrink: 0,
                        textAlign: 'right',
                        fontFamily: 'var(--hf-mono)',
                        fontSize: 10,
                        color: fgSub,
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      ¥{formatMoneyCents(row.unitPriceCents ?? 0)}
                    </div>
                  ) : (
                    <div
                      style={{
                        width: 54,
                        flexShrink: 0,
                        textAlign: 'right',
                        fontFamily: 'var(--hf-mono)',
                        fontSize: 9.5,
                        color: fgSub,
                      }}
                    >
                      {row.shareLabel}
                    </div>
                  )}
                  <div
                    style={{
                      width: isItems ? 94 : 92,
                      flexShrink: 0,
                      textAlign: 'right',
                      fontFamily: 'var(--hf-mono)',
                      fontSize: isItems ? 11 : 10.5,
                      fontWeight: 600,
                      color: fg,
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    ¥{formatMoneyCents(row.amountCents)}
                  </div>
                </div>
              ))}
            </div>

            {/* Unboxed Summary & Grand Total */}
            <div
              style={{
                borderTop: `1px dashed ${ruleStrong}`,
                paddingTop: compact ? 10 : 12,
                marginTop: 4,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'baseline',
                  fontSize: 9.5,
                  color: fgSub,
                  marginBottom: 6,
                }}
              >
                <span>
                  未税小计{' '}
                  <span
                    style={{
                      fontFamily: 'var(--hf-mono)',
                      fontSize: 8.5,
                      color: fgMuted,
                      marginLeft: 5,
                    }}
                  >
                    SUBTOTAL
                  </span>
                </span>
                <span
                  style={{
                    fontFamily: 'var(--hf-mono)',
                    fontWeight: 500,
                    color: fg,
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
                  fontSize: 9.5,
                  color: fgSub,
                  marginBottom:
                    model.isPackageOverride &&
                    model.showPackageAdjustment &&
                    model.packageAdjustmentCents !== 0
                      ? 6
                      : 14,
                }}
              >
                <span>
                  增值税专票税费（{model.taxRatePercentText}%）{' '}
                  <span
                    style={{
                      fontFamily: 'var(--hf-mono)',
                      fontSize: 8.5,
                      color: fgMuted,
                      marginLeft: 5,
                    }}
                  >
                    VAT {model.taxRatePercentText}%
                  </span>
                </span>
                <span
                  style={{
                    fontFamily: 'var(--hf-mono)',
                    fontWeight: 500,
                    color: fg,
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
                      justifyContent: 'space-between',
                      alignItems: 'baseline',
                      fontSize: 9.5,
                      color: fgSub,
                      marginBottom: 14,
                    }}
                  >
                    <span>
                      {model.packageAdjustmentCents < 0
                        ? '整包取整优惠'
                        : '整包取整调整'}{' '}
                      <span
                        style={{
                          fontFamily: 'var(--hf-mono)',
                          fontSize: 8.5,
                          color: fgMuted,
                          marginLeft: 5,
                        }}
                      >
                        PACKAGE ROUNDING
                      </span>
                    </span>
                    <span
                      style={{
                        fontFamily: 'var(--hf-mono)',
                        fontWeight: 500,
                        color: fg,
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {formatSignedMoneyCents(model.packageAdjustmentCents)}
                    </span>
                  </div>
                )}
              <div
                style={{
                  borderTop: `1px dashed ${rule}`,
                  paddingTop: 14,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'baseline',
                }}
              >
                <div data-testid="quote-grand-total-label">
                  <span
                    style={{
                      fontSize: 13,
                      fontWeight: 700,
                      color: fg,
                      letterSpacing: '0.06em',
                    }}
                  >
                    含税总价
                  </span>
                  <span
                    style={{
                      fontFamily: 'var(--hf-mono)',
                      fontSize: 9.5,
                      color: fgMuted,
                      marginLeft: 8,
                      letterSpacing: '0.06em',
                    }}
                  >
                    TOTAL (RMB)
                  </span>
                </div>
                <div
                  data-testid="quote-grand-total-amount"
                  style={{
                    fontFamily: 'var(--hf-mono)',
                    fontSize: 21,
                    fontWeight: 700,
                    color: totalColor,
                    letterSpacing: '-0.01em',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  ¥ {formatMoneyCents(model.inclusiveTotalCents)}
                </div>
              </div>
            </div>
          </div>

          {/* Terms & Minimal Sign-Off Footer */}
          <div style={{ marginTop: compact ? 12 : 14 }}>
            {model.terms.length > 0 ? (
              <div
                style={{
                  borderTop: `1px dashed ${rule}`,
                  paddingTop: compact ? 10 : 14,
                  marginBottom: compact ? 12 : 16,
                }}
              >
                <div
                  style={{
                    fontFamily: 'var(--hf-mono)',
                    fontSize: 8.2,
                    fontWeight: 700,
                    letterSpacing: '0.1em',
                    color: fgMuted,
                    marginBottom: compact ? 6 : 8,
                  }}
                >
                  TERMS &amp; CONDITIONS · 报价声明与条款
                </div>
                <div>
                  {model.terms.map((term, i) => (
                    <div
                      key={term.id}
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        marginBottom: compact ? 4 : 5,
                        fontSize: 7.9,
                        lineHeight: compact ? 1.44 : 1.48,
                        color: fgSub,
                      }}
                    >
                      <span
                        style={{
                          fontFamily: 'var(--hf-mono)',
                          fontWeight: 600,
                          color: fgMuted,
                          width: 19,
                          flexShrink: 0,
                        }}
                      >
                        {String(i + 1).padStart(2, '0')}.
                      </span>
                      <span>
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
                borderTop: `1px dashed ${rule}`,
                paddingTop: compact ? 11 : 14,
                display: 'flex',
                justifyContent: model.showClientSign
                  ? 'space-between'
                  : 'flex-end',
                alignItems: 'flex-end',
              }}
            >
              {model.showClientSign ? (
                <div style={{ width: 205 }}>
                  <div
                    style={{
                      fontFamily: 'var(--hf-mono)',
                      fontSize: 7.8,
                      color: fgMuted,
                      letterSpacing: '0.06em',
                      marginBottom: compact ? 16 : 20,
                    }}
                  >
                    CLIENT APPROVAL / 甲方确认签章
                  </div>
                  <div
                    style={{
                      borderBottom: `1px solid ${ruleStrong}`,
                      height: 1,
                      marginBottom: 5,
                    }}
                  />
                  <div
                    style={{
                      fontFamily: 'var(--hf-mono)',
                      fontSize: 7.5,
                      color: fgMuted,
                      display: 'flex',
                      justifyContent: 'space-between',
                    }}
                  >
                    <span>SIGNATURE</span>
                    <span>DATE: ____ / __ / __</span>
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
                      borderBottom: `1px solid ${ruleStrong}`,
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
                    }}
                  >
                    {model.issuerName.trim()}
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </div>

        <div style={{ width: 515, height: 8, flexShrink: 0 }}>
          <SerratedEdge
            width={515}
            toothW={13}
            toothH={8}
            fill={paperBg}
            edge="bottom"
          />
        </div>
      </div>
    </div>
  )
}
