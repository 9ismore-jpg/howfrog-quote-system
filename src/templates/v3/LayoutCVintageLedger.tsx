import { EyeOff, ImagePlus, Move, RotateCcw, RotateCw } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { resolveHeaderLogoUrl } from '../brandLogos'
import {
  formatMoneyCents,
  formatSignedMoneyCents,
  type QuoteTemplateProps,
} from '../types'

const RED = '#C44536'
const RED_SOFT = '#DF8A7E'
const RED_PALE = 'rgba(246, 231, 228, 0.45)'
const BLUE = '#2B4F8A'
const CARBON_DEEP = '#3B5E9C'
const CARBON_MID = '#5C7EB8'
const CARBON_SOFT = '#88A5D4'
const INK = '#1A1A18'
const INK_SUB = '#55544E'
const MUTED = '#85837B'

const FONT_MONO =
  "'PP Fraktion Mono','IBM Plex Mono','Courier New','PT Mono','Menlo',monospace"
const FONT_TYPEWRITER =
  "'American Typewriter','Courier New','Songti SC','STSong',serif"
const FONT_SERIF_CN =
  "'Songti SC','STSong','STFangsong','PingFang SC',serif"

function formatChineseDate(isoDate: string): string {
  const parts = isoDate.split('-')
  if (parts.length === 3) {
    return `${parts[0]} 年 ${parts[1]} 月 ${parts[2]} 日`
  }
  return isoDate
}

function normalizeDegrees(deg: number): number {
  let next = ((deg + 180) % 360 + 360) % 360 - 180
  if (Math.abs(next) <= 2) next = 0
  return Math.round(next)
}

export function LayoutCVintageLedger({
  model,
  assets,
  theme,
  previewScale = 1,
  onPhotoChange,
  onRequestPhotoUpload,
}: QuoteTemplateProps) {
  const uid = useId().replace(/:/g, '')
  const photoLayerRef = useRef<HTMLDivElement>(null)
  const [dragging, setDragging] = useState<'move' | 'resize' | 'rotate' | null>(
    null,
  )
  const dragOriginRef = useRef<{
    kind: 'move' | 'resize' | 'rotate'
    startClientX: number
    startClientY: number
    startX: number
    startY: number
    startWidth: number
    startRotation: number
    centerX: number
    centerY: number
    anchorX: number
    anchorY: number
    startAnchorDist: number
    startAngleRad: number
  } | null>(null)

  const headerLogoSrc = resolveHeaderLogoUrl(
    model.headerLogoStyle,
    model.headerLogoColor,
    theme,
    import.meta.env.BASE_URL,
  )

  const showHowfrogBrand = model.brandMode !== 'text-only'
  const minRows = 8
  const emptyRowCount = Math.max(0, minRows - model.rows.length)
  const photo = model.photoOverlay
  const rotation = photo.rotation ?? 0

  useEffect(() => {
    if (!dragging || !onPhotoChange) return

    const onPointerMove = (event: PointerEvent) => {
      const origin = dragOriginRef.current
      if (!origin) return
      const safeScale = Math.max(0.25, previewScale)
      const dx = (event.clientX - origin.startClientX) / safeScale
      const dy = (event.clientY - origin.startClientY) / safeScale

      if (origin.kind === 'move') {
        const nextX = Math.round(
          Math.max(
            12,
            Math.min(550 - origin.startWidth * 0.35, origin.startX + dx),
          ),
        )
        const nextY = Math.round(
          Math.max(12, Math.min(790, origin.startY + dy)),
        )
        onPhotoChange({ x: nextX, y: nextY })
      } else if (origin.kind === 'resize') {
        const currentDist = Math.hypot(
          event.clientX - origin.anchorX,
          event.clientY - origin.anchorY,
        )
        const ratio = currentDist / Math.max(24, origin.startAnchorDist)
        const nextWidth = Math.round(
          Math.max(80, Math.min(460, origin.startWidth * ratio)),
        )
        onPhotoChange({ width: nextWidth })
      } else if (origin.kind === 'rotate') {
        const currentAngle = Math.atan2(
          event.clientY - origin.centerY,
          event.clientX - origin.centerX,
        )
        const deltaDeg =
          ((currentAngle - origin.startAngleRad) * 180) / Math.PI
        onPhotoChange({
          rotation: normalizeDegrees(origin.startRotation + deltaDeg),
        })
      }
    }

    const onPointerUp = () => {
      setDragging(null)
      dragOriginRef.current = null
    }

    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
    window.addEventListener('pointercancel', onPointerUp)
    return () => {
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
      window.removeEventListener('pointercancel', onPointerUp)
    }
  }, [dragging, onPhotoChange, previewScale])

  const startGesture = (
    kind: 'move' | 'resize' | 'rotate',
    event: React.PointerEvent<HTMLElement>,
  ) => {
    if (!onPhotoChange) return
    event.preventDefault()
    event.stopPropagation()

    const rect = photoLayerRef.current?.getBoundingClientRect()
    const centerX = rect ? rect.left + rect.width / 2 : event.clientX
    const centerY = rect ? rect.top + rect.height / 2 : event.clientY
    // Opposite corner across center works as exact radial anchor at any rotation angle
    const anchorX = 2 * centerX - event.clientX
    const anchorY = 2 * centerY - event.clientY
    const startAnchorDist = Math.hypot(
      event.clientX - anchorX,
      event.clientY - anchorY,
    )

    dragOriginRef.current = {
      kind,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startX: photo.x,
      startY: photo.y,
      startWidth: photo.width,
      startRotation: rotation,
      centerX,
      centerY,
      anchorX,
      anchorY,
      startAnchorDist,
      startAngleRad: Math.atan2(
        event.clientY - centerY,
        event.clientX - centerX,
      ),
    }
    setDragging(kind)
  }

  const fx = 38
  const fy = 34
  const fw = 519
  const fh = 774
  const tlX0 = fx - 9
  const tlY0 = fy - 9
  const tlHx = tlX0 + 242
  const tlVy = tlY0 + 154
  const brX1 = fx + fw + 9
  const brY1 = fy + fh + 9
  const brHx = brX1 - 178
  const brVy = brY1 - 262

  return (
    <div
      className="a4-sheet a4-layout-c"
      style={{
        background: '#FFFFFF',
        color: INK,
        position: 'relative',
        fontFamily: FONT_SERIF_CN,
      }}
    >
      {/* Procedural asymmetric TOP-LEFT & BOTTOM-RIGHT-ONLY cobalt carbon-paper edge ink bleed */}
      <svg
        aria-hidden="true"
        viewBox="0 0 595 842"
        preserveAspectRatio="none"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
          zIndex: 0,
        }}
      >
        <defs>
          <filter
            id={`cSoft_${uid}`}
            x="-15%"
            y="-15%"
            width="130%"
            height="130%"
            colorInterpolationFilters="sRGB"
          >
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.030 0.024"
              numOctaves="4"
              seed="17"
              result="macroNoise"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="macroNoise"
              scale="16"
              xChannelSelector="R"
              yChannelSelector="G"
              result="warped"
            />
            <feGaussianBlur
              in="warped"
              stdDeviation="4.0"
              result="softHalo"
            />
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.18 0.18"
              numOctaves="2"
              seed="31"
              result="fineGrain"
            />
            <feColorMatrix
              in="fineGrain"
              type="matrix"
              values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.56 0.44"
              result="grainAlpha"
            />
            <feComposite in="softHalo" in2="grainAlpha" operator="in" />
          </filter>

          <filter
            id={`cRim_${uid}`}
            x="-12%"
            y="-12%"
            width="124%"
            height="124%"
            colorInterpolationFilters="sRGB"
          >
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.055 0.045"
              numOctaves="3"
              seed="9"
              result="rimNoise"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="rimNoise"
              scale="6.5"
              xChannelSelector="R"
              yChannelSelector="G"
              result="roughRim"
            />
            <feGaussianBlur in="roughRim" stdDeviation="1.3" />
          </filter>

          <linearGradient id={`tlTop_${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={CARBON_DEEP} stopOpacity="0.42" />
            <stop offset="32%" stopColor={CARBON_MID} stopOpacity="0.28" />
            <stop offset="72%" stopColor={CARBON_SOFT} stopOpacity="0.14" />
            <stop offset="100%" stopColor={CARBON_SOFT} stopOpacity="0" />
          </linearGradient>
          <linearGradient id={`tlLeft_${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={CARBON_DEEP} stopOpacity="0.40" />
            <stop offset="40%" stopColor={CARBON_MID} stopOpacity="0.24" />
            <stop offset="76%" stopColor={CARBON_SOFT} stopOpacity="0.11" />
            <stop offset="100%" stopColor={CARBON_SOFT} stopOpacity="0" />
          </linearGradient>
          <linearGradient id={`brRight_${uid}`} x1="0%" y1="100%" x2="0%" y2="0%">
            <stop offset="0%" stopColor={CARBON_DEEP} stopOpacity="0.42" />
            <stop offset="35%" stopColor={CARBON_MID} stopOpacity="0.26" />
            <stop offset="74%" stopColor={CARBON_SOFT} stopOpacity="0.12" />
            <stop offset="100%" stopColor={CARBON_SOFT} stopOpacity="0" />
          </linearGradient>
          <linearGradient id={`brBot_${uid}`} x1="100%" y1="0%" x2="0%" y2="0%">
            <stop offset="0%" stopColor={CARBON_DEEP} stopOpacity="0.40" />
            <stop offset="42%" stopColor={CARBON_MID} stopOpacity="0.24" />
            <stop offset="78%" stopColor={CARBON_SOFT} stopOpacity="0.10" />
            <stop offset="100%" stopColor={CARBON_SOFT} stopOpacity="0" />
          </linearGradient>

          <mask id={`edgeMask_${uid}`}>
            <rect x="0" y="0" width="595" height="842" fill="#FFFFFF" />
            <rect
              x={fx + 11}
              y={fy + 11}
              width={fw - 22}
              height={fh - 22}
              rx="9"
              fill="#000000"
              filter={`url(#cRim_${uid})`}
            />
          </mask>
          <clipPath id={`slipClip_${uid}`}>
            <rect
              x={fx - 10}
              y={fy - 10}
              width={fw + 20}
              height={fh + 20}
              rx="1"
            />
          </clipPath>
        </defs>

        <g
          clipPath={`url(#slipClip_${uid})`}
          mask={`url(#edgeMask_${uid})`}
        >
          {/* TOP-LEFT asymmetric L bleed */}
          <g filter={`url(#cRim_${uid})`}>
            <line
              x1={tlX0}
              y1={tlY0 + 1}
              x2={tlHx}
              y2={tlY0 + 1}
              stroke={`url(#tlTop_${uid})`}
              strokeWidth="2.6"
            />
            <line
              x1={tlX0 + 1}
              y1={tlY0}
              x2={tlX0 + 1}
              y2={tlVy}
              stroke={`url(#tlLeft_${uid})`}
              strokeWidth="2.6"
            />
          </g>
          <g filter={`url(#cSoft_${uid})`}>
            <rect
              x={tlX0}
              y={tlY0}
              width={tlHx - tlX0}
              height="12"
              fill={`url(#tlTop_${uid})`}
            />
            <rect
              x={tlX0}
              y={tlY0}
              width="12"
              height={tlVy - tlY0}
              fill={`url(#tlLeft_${uid})`}
            />
            <ellipse
              cx={fx + 5}
              cy={fy + 5}
              rx="34"
              ry="18"
              fill={CARBON_DEEP}
              opacity="0.22"
            />
            <ellipse
              cx={fx + 108}
              cy={fy - 2}
              rx="44"
              ry="8"
              fill={CARBON_MID}
              opacity="0.16"
            />
            <ellipse
              cx={fx - 3}
              cy={fy + 78}
              rx="8.5"
              ry="30"
              fill={CARBON_SOFT}
              opacity="0.17"
            />
          </g>

          {/* BOTTOM-RIGHT asymmetric L bleed */}
          <g filter={`url(#cRim_${uid})`}>
            <line
              x1={brX1 - 1}
              y1={brY1}
              x2={brX1 - 1}
              y2={brVy}
              stroke={`url(#brRight_${uid})`}
              strokeWidth="2.6"
            />
            <line
              x1={brX1}
              y1={brY1 - 1}
              x2={brHx}
              y2={brY1 - 1}
              stroke={`url(#brBot_${uid})`}
              strokeWidth="2.6"
            />
          </g>
          <g filter={`url(#cSoft_${uid})`}>
            <rect
              x={brX1 - 12}
              y={brVy}
              width="12"
              height={brY1 - brVy}
              fill={`url(#brRight_${uid})`}
            />
            <rect
              x={brHx}
              y={brY1 - 12}
              width={brX1 - brHx}
              height="12"
              fill={`url(#brBot_${uid})`}
            />
            <ellipse
              cx={fx + fw - 4}
              cy={fy + fh - 4}
              rx="32"
              ry="16"
              fill={CARBON_DEEP}
              opacity="0.23"
            />
            <ellipse
              cx={fx + fw + 3}
              cy={fy + fh - 118}
              rx="8.5"
              ry="44"
              fill={CARBON_MID}
              opacity="0.16"
            />
            <ellipse
              cx={fx + fw - 84}
              cy={fy + fh + 2}
              rx="34"
              ry="7.5"
              fill={CARBON_SOFT}
              opacity="0.16"
            />
          </g>
        </g>
      </svg>

      {/* Main Vermilion Double-Border Carbon Slip Container */}
      <div
        style={{
          position: 'relative',
          zIndex: 1,
          margin: '34px 38px',
          minHeight: 774,
          border: `1.2px solid ${RED}`,
          outline: `0.5px solid ${RED_SOFT}`,
          outlineOffset: -3,
          display: 'flex',
          background: 'transparent',
        }}
      >
        {/* Left Main Ledger Column — lifted cleanly since top HOWFROG wordmark is removed */}
        <div
          style={{
            flex: 1,
            minWidth: 0,
            padding: '13px 16px 12px 16px',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          {/* Classic Clean Header: ONLY Red Double-Underlined 报价单 */}
          <div style={{ textAlign: 'center', marginBottom: 8 }}>
            <span
              style={{
                display: 'inline-block',
                fontSize: 18.5,
                fontWeight: 600,
                color: RED,
                letterSpacing: '0.72em',
                paddingLeft: '0.72em',
                paddingBottom: 5,
                borderBottom: `2.5px double ${RED}`,
                minWidth: 196,
              }}
            >
              报价单
            </span>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'baseline',
              marginBottom: 8,
            }}
          >
            <span
              style={{
                fontFamily: FONT_MONO,
                fontSize: 8,
                color: MUTED,
                letterSpacing: '0.14em',
              }}
            >
              QUOTATION LEDGER FORM
            </span>
            <span
              style={{
                fontFamily: FONT_TYPEWRITER,
                fontSize: 9.5,
                color: INK,
              }}
            >
              日期：{formatChineseDate(model.issueDate)}
            </span>
          </div>

          {/* Red-Bordered Metadata Grid */}
          <div
            style={{
              border: `0.9px solid ${RED}`,
              marginBottom: 12,
              fontSize: 9,
            }}
          >
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '48px 1fr 48px 148px',
                borderBottom: `0.65px solid ${RED_SOFT}`,
                minHeight: 24,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: RED,
                  borderRight: `0.65px solid ${RED_SOFT}`,
                }}
              >
                客 户
              </div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  padding: '0 8px',
                  fontFamily: FONT_TYPEWRITER,
                  fontWeight: 600,
                  fontSize: 10,
                  color: INK,
                  borderRight: `0.65px solid ${RED_SOFT}`,
                }}
              >
                {model.clientName}
              </div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: RED,
                  borderRight: `0.65px solid ${RED_SOFT}`,
                }}
              >
                编 号
              </div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  padding: '0 8px',
                  fontFamily: FONT_MONO,
                  fontWeight: 700,
                  fontSize: 9.5,
                  color: BLUE,
                }}
              >
                #{model.docNo}
              </div>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '48px 1fr 48px 148px',
                minHeight: 24,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: RED,
                  borderRight: `0.65px solid ${RED_SOFT}`,
                }}
              >
                项 目
              </div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  padding: '0 8px',
                  fontFamily: FONT_TYPEWRITER,
                  fontWeight: 600,
                  fontSize: 9.8,
                  color: INK,
                  borderRight: `0.65px solid ${RED_SOFT}`,
                }}
              >
                {model.projectName}
              </div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: RED,
                  fontSize: 8.4,
                  borderRight: `0.65px solid ${RED_SOFT}`,
                }}
              >
                有效期
              </div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  padding: '0 7px',
                  fontFamily: FONT_MONO,
                  fontSize: 7.8,
                  color: INK_SUB,
                }}
              >
                {model.validLabel}
              </div>
            </div>
          </div>

          {/* Numbered Ruled Ledger Table (8 spacious rows 01..08) */}
          <table
            style={{
              width: '100%',
              borderCollapse: 'collapse',
              border: `0.95px solid ${RED}`,
              tableLayout: 'fixed',
            }}
          >
            <colgroup>
              <col style={{ width: 28 }} />
              <col />
              <col style={{ width: 46 }} />
              <col style={{ width: 82 }} />
              <col style={{ width: 86 }} />
            </colgroup>
            <thead>
              <tr
                style={{
                  background: RED_PALE,
                  borderBottom: `0.9px solid ${RED}`,
                  height: 23,
                }}
              >
                <th
                  style={{
                    color: RED,
                    fontSize: 8.4,
                    fontWeight: 500,
                    borderRight: `0.65px solid ${RED_SOFT}`,
                  }}
                >
                  序
                </th>
                <th
                  style={{
                    color: RED,
                    fontSize: 8.6,
                    fontWeight: 500,
                    textAlign: 'left',
                    paddingLeft: 8,
                    borderRight: `0.65px solid ${RED_SOFT}`,
                  }}
                >
                  品 名 与 规 格 细 则
                </th>
                <th
                  style={{
                    color: RED,
                    fontSize: 8.4,
                    fontWeight: 500,
                    borderRight: `0.65px solid ${RED_SOFT}`,
                  }}
                >
                  {model.mode === 'items' ? '数 量' : '阶 段'}
                </th>
                <th
                  style={{
                    color: RED,
                    fontSize: 8.4,
                    fontWeight: 500,
                    textAlign: 'right',
                    paddingRight: 7,
                    borderRight: `0.65px solid ${RED_SOFT}`,
                  }}
                >
                  {model.mode === 'items' ? '未税单价' : '占 比'}
                </th>
                <th
                  style={{
                    color: RED,
                    fontSize: 8.4,
                    fontWeight: 500,
                    textAlign: 'right',
                    paddingRight: 7,
                  }}
                >
                  未税小计
                </th>
              </tr>
            </thead>
            <tbody>
              {model.rows.map((row) => (
                <tr
                  key={row.id}
                  style={{
                    height: 29,
                    borderBottom: `0.65px solid ${RED_SOFT}`,
                  }}
                >
                  <td
                    style={{
                      textAlign: 'center',
                      fontFamily: FONT_MONO,
                      fontSize: 9,
                      color: RED_SOFT,
                      borderRight: `0.65px solid ${RED_SOFT}`,
                    }}
                  >
                    {row.indexLabel}
                  </td>
                  <td
                    style={{
                      padding: '4px 8px',
                      borderRight: `0.65px solid ${RED_SOFT}`,
                    }}
                  >
                    <div
                      style={{
                        fontFamily: FONT_TYPEWRITER,
                        fontSize: 10.2,
                        fontWeight: 600,
                        color: INK,
                        lineHeight: 1.25,
                      }}
                    >
                      {row.titleZh}
                    </div>
                    {(row.titleEn || row.subtitle) && (
                      <div
                        style={{
                          fontFamily: FONT_MONO,
                          fontSize: 7.5,
                          color: MUTED,
                          marginTop: 2,
                        }}
                      >
                        {row.titleEn || row.subtitle}
                      </div>
                    )}
                  </td>
                  <td
                    style={{
                      textAlign: 'center',
                      fontFamily: FONT_MONO,
                      fontSize: 9.2,
                      color: INK,
                      borderRight: `0.65px solid ${RED_SOFT}`,
                    }}
                  >
                    {row.qtyLabel}
                  </td>
                  <td
                    style={{
                      textAlign: 'right',
                      paddingRight: 7,
                      fontFamily: FONT_MONO,
                      fontSize: 9,
                      color: INK_SUB,
                      borderRight: `0.65px solid ${RED_SOFT}`,
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {typeof row.unitPriceCents === 'number'
                      ? `¥${formatMoneyCents(row.unitPriceCents)}`
                      : row.shareLabel || '—'}
                  </td>
                  <td
                    style={{
                      textAlign: 'right',
                      paddingRight: 7,
                      fontFamily: FONT_MONO,
                      fontSize: 9.8,
                      fontWeight: 700,
                      color: INK,
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    ¥{formatMoneyCents(row.amountCents)}
                  </td>
                </tr>
              ))}
              {Array.from({ length: emptyRowCount }).map((_, idx) => {
                const rowNo = String(model.rows.length + idx + 1).padStart(
                  2,
                  '0',
                )
                return (
                  <tr
                    key={`empty-${rowNo}`}
                    style={{
                      height: 28,
                      borderBottom:
                        idx < emptyRowCount - 1
                          ? `0.65px solid ${RED_SOFT}`
                          : 'none',
                    }}
                  >
                    <td
                      style={{
                        textAlign: 'center',
                        fontFamily: FONT_MONO,
                        fontSize: 9,
                        color: RED_SOFT,
                        borderRight: `0.65px solid ${RED_SOFT}`,
                      }}
                    >
                      {rowNo}
                    </td>
                    <td style={{ borderRight: `0.65px solid ${RED_SOFT}` }} />
                    <td style={{ borderRight: `0.65px solid ${RED_SOFT}` }} />
                    <td style={{ borderRight: `0.65px solid ${RED_SOFT}` }} />
                    <td />
                  </tr>
                )
              })}
            </tbody>
          </table>

          {/* Unboxed Minimalist Totals */}
          <div style={{ marginTop: 11 }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: 26,
                fontSize: 9,
                marginBottom: 5,
              }}
            >
              <span style={{ color: INK_SUB }}>未税小计 SUBTOTAL</span>
              <span
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: 10.2,
                  color: INK,
                  minWidth: 92,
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
                gap: 26,
                fontSize: 9,
                marginBottom:
                  model.isPackageOverride &&
                  model.showPackageAdjustment &&
                  model.packageAdjustmentCents !== 0
                    ? 5
                    : 9,
              }}
            >
              <span style={{ color: INK_SUB }}>
                增值税专票税费（{model.taxRatePercentText}%）
              </span>
              <span
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: 10.2,
                  color: INK,
                  minWidth: 92,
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
                    gap: 26,
                    fontSize: 9,
                    marginBottom: 9,
                  }}
                >
                  <span style={{ color: INK_SUB }}>
                    {model.packageAdjustmentCents < 0
                      ? '整包取整优惠 PACKAGE ROUNDING'
                      : '整包取整调整 PACKAGE ADJUSTMENT'}
                  </span>
                  <span
                    style={{
                      fontFamily: FONT_MONO,
                      fontSize: 10.2,
                      color: RED,
                      minWidth: 92,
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
                borderTop: `0.9px dashed ${RED}`,
                paddingTop: 10,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'baseline',
              }}
            >
              <span
                data-testid="quote-grand-total-label"
                style={{
                  fontSize: 11.5,
                  fontWeight: 700,
                  color: RED,
                }}
              >
                含税总价 TOTAL (RMB)
              </span>
              <span
                data-testid="quote-grand-total-amount"
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: 19.5,
                  fontWeight: 700,
                  color: INK,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                ¥ {formatMoneyCents(model.inclusiveTotalCents)}
              </span>
            </div>
          </div>

          {/* Terms & Conditions + Repositioned Green HOWFROG Logo Directly Above '报价方' */}
          <div
            style={{
              marginTop: 11,
              borderTop: `0.7px dashed ${RED_SOFT}`,
              paddingTop: 8,
              position: 'relative',
              paddingBottom: 10,
            }}
          >
            <div
              style={{
                fontFamily: FONT_MONO,
                fontSize: 7.8,
                fontWeight: 600,
                color: RED,
                letterSpacing: '0.14em',
                marginBottom: 5,
              }}
            >
              TERMS &amp; CONDITIONS · 报价声明与条款
            </div>
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 3.5,
                paddingRight: showHowfrogBrand ? 58 : 0,
              }}
            >
              {model.terms.map((term, idx) => (
                <div
                  key={term.id}
                  style={{
                    display: 'flex',
                    gap: 5,
                    fontSize: 7.8,
                    lineHeight: 1.5,
                    color: INK_SUB,
                  }}
                >
                  <span
                    style={{
                      fontFamily: FONT_MONO,
                      fontWeight: 600,
                      color: RED,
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

            {/* Brand Mark directly above divider & '报价方' (owner/invited only) */}
            {showHowfrogBrand && (
              <div
                data-testid="header-logo-slot"
                style={{
                  position: 'absolute',
                  right: 0,
                  bottom: 8,
                  width: 48,
                  height: 25,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'flex-end',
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
            )}
          </div>

          {/* Bottom Sign-Off & Legal Issuer */}
          <div
            style={{
              marginTop: 'auto',
              borderTop: `0.75px solid ${RED_SOFT}`,
              paddingTop: 8,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-end',
              gap: 20,
            }}
          >
            {model.showClientSign ? (
              <div style={{ width: 206 }}>
                <div style={{ fontSize: 8.4, color: RED, marginBottom: 24 }}>
                  甲方确认签章 / CLIENT APPROVAL
                </div>
                <div style={{ borderTop: `0.8px solid ${INK}`, paddingTop: 5 }}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: 7.4,
                      color: MUTED,
                    }}
                  >
                    <span style={{ fontFamily: FONT_MONO }}>SIGNATURE</span>
                    <span>日期：____ 年 __ 月 __ 日</span>
                  </div>
                </div>
              </div>
            ) : (
              <div />
            )}

            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 8.5, color: RED, marginBottom: showHowfrogBrand ? 4 : 10 }}>
                报价方
              </div>
              {showHowfrogBrand ? (
                <img
                  src={assets.scriptDark}
                  alt="Howfrog"
                  style={{
                    height: 32,
                    width: 'auto',
                    display: 'inline-block',
                    marginBottom: 4,
                  }}
                />
              ) : !model.issuerName.trim() ? (
                <div
                  style={{
                    width: 148,
                    borderBottom: `0.8px solid ${INK}`,
                    height: 16,
                    marginLeft: 'auto',
                  }}
                />
              ) : null}
              {model.issuerName.trim() && (
                <div
                  data-testid="issuer-company-name"
                  style={{
                    fontSize: showHowfrogBrand ? 8.5 : 10,
                    fontWeight: 600,
                    color: INK,
                    letterSpacing: '0.02em',
                  }}
                >
                  {model.issuerName.trim()}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Vertical Stub Rail */}
        <div
          style={{
            width: 34,
            flexShrink: 0,
            borderLeft: `0.85px dashed ${RED}`,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '130px 0 42px 0',
            userSelect: 'none',
          }}
        >
          <div
            style={{
              writingMode: 'vertical-rl',
              fontSize: 8.5,
              color: RED,
              letterSpacing: '0.35em',
            }}
          >
            第一联 客户留存联
          </div>
          <div
            style={{
              writingMode: 'vertical-rl',
              fontFamily: FONT_MONO,
              fontSize: 13,
              fontWeight: 700,
              color: BLUE,
              letterSpacing: '0.12em',
            }}
          >
            No. {model.docNo}
          </div>
          <div
            style={{
              writingMode: 'vertical-rl',
              fontSize: 7.5,
              color: RED_SOFT,
              letterSpacing: '0.2em',
            }}
          >
            {showHowfrogBrand ? '万得好蛙制表' : '正式报价联单'}
          </div>
        </div>
      </div>

      {/* Free-Movable, Strictly Proportional Scaling & Free-Rotatable Photo Layer */}
      {photo.visible && (
        <div
          ref={photoLayerRef}
          data-testid="vintage-photo-layer"
          className={`vintage-photo-layer${!photo.dataUrl ? ' is-empty-slot no-print' : ''}${dragging ? ' is-dragging' : ''}`}
          style={{
            position: 'absolute',
            left: photo.x,
            top: photo.y,
            width: photo.width,
            transform: rotation ? `rotate(${rotation}deg)` : undefined,
            transformOrigin: 'center center',
            zIndex: 8,
            background: '#FFFFFF',
            border: '0.8px solid #D5D2CA',
            borderRadius: 1.5,
            padding: '4px 4px 18px 4px',
            cursor: onPhotoChange
              ? dragging === 'move'
                ? 'grabbing'
                : 'grab'
              : 'default',
            userSelect: 'none',
            touchAction: 'none',
          }}
          onPointerDown={(event) => startGesture('move', event)}
        >
          {/* Floating top bar — drag directly on the black-bg-green-text "拖拽挪位" handle OR the photo itself! */}
          {onPhotoChange && (
            <div className="vintage-photo-controls no-print">
              <div
                data-testid="vintage-photo-drag-handle"
                className="vintage-photo-drag-hint"
                title="按住此处或照片任意位置即可拖拽挪位"
                onPointerDown={(event) => startGesture('move', event)}
              >
                <Move size={11} />
                <span>
                  拖拽挪位{rotation !== 0 ? ` · ${rotation}°` : ''}
                </span>
              </div>
              {onRequestPhotoUpload && (
                <button
                  type="button"
                  title="上传 / 更换照片"
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={(event) => {
                    event.stopPropagation()
                    onRequestPhotoUpload()
                  }}
                >
                  <ImagePlus size={11} />
                </button>
              )}
              <button
                type="button"
                title="恢复默认位置、尺寸与 0° 角度"
                onPointerDown={(event) => event.stopPropagation()}
                onClick={(event) => {
                  event.stopPropagation()
                  onPhotoChange({ x: 102, y: 274, width: 262, rotation: 0 })
                }}
              >
                <RotateCcw size={11} />
              </button>
              <button
                type="button"
                title="隐藏照片位"
                onPointerDown={(event) => event.stopPropagation()}
                onClick={(event) => {
                  event.stopPropagation()
                  onPhotoChange({ visible: false })
                }}
              >
                <EyeOff size={11} />
              </button>
            </div>
          )}

          {photo.dataUrl ? (
            <img
              src={photo.dataUrl}
              alt={photo.caption || '项目参考图'}
              draggable={false}
              style={{
                width: '100%',
                height: 'auto',
                display: 'block',
              }}
            />
          ) : (
            <div className="vintage-photo-placeholder">
              <ImagePlus size={16} />
              <strong>PHOTO SLOT · 项目参考图</strong>
              <span>拖拽上方黑绿条挪位，或点击下方按钮上传</span>
              {onRequestPhotoUpload && (
                <button
                  type="button"
                  className="vintage-photo-upload-cta"
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={(event) => {
                    event.stopPropagation()
                    onRequestPhotoUpload()
                  }}
                >
                  选择图片上传
                </button>
              )}
            </div>
          )}

          <div
            style={{
              position: 'absolute',
              left: 5,
              right: 5,
              bottom: 3,
              display: 'flex',
              justifyContent: 'space-between',
              fontFamily: FONT_MONO,
              fontSize: 6.8,
              color: MUTED,
              pointerEvents: 'none',
            }}
          >
            <span>{photo.caption || 'FIG. 01 — VISUAL REFERENCE'}</span>
            <span style={{ color: BLUE }}>#{model.docNo}</span>
          </div>

          {/* Bottom-left circular free-rotation handle (hidden on print) */}
          {onPhotoChange && (
            <div
              data-testid="vintage-photo-rotate-handle"
              className="vintage-photo-rotate-handle no-print"
              title="按住旋转照片角度"
              onPointerDown={(event) => startGesture('rotate', event)}
            >
              <RotateCw size={9} />
            </div>
          )}

          {/* Bottom-right strictly proportional resize handle (hidden on print) */}
          {onPhotoChange && (
            <div
              data-testid="vintage-photo-resize-handle"
              className="vintage-photo-resize-handle no-print"
              title="按住拖动等比缩放照片"
              onPointerDown={(event) => startGesture('resize', event)}
            />
          )}
        </div>
      )}
    </div>
  )
}
