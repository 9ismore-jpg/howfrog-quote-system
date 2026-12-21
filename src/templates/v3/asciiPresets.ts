import type {
  AsciiBannerMode,
  AsciiCardPresetId,
  QuotePhotoOverlay,
  RetroAsciiConfig,
} from '../../domain/types'

export interface AsciiCardPreset {
  id: Exclude<AsciiCardPresetId, 'custom'>
  label: string
  defaultTitle: string
  defaultFooter: string
  accentRows?: number[]
  lines: string[]
}

export const DEFAULT_PHOTO_OVERLAY: QuotePhotoOverlay = {
  dataUrl: '',
  x: 102,
  y: 274,
  width: 262,
  rotation: 0,
  caption: 'FIG. 01 — VISUAL REFERENCE',
  visible: true,
}

export const ASCII_CARD_PRESETS: readonly AsciiCardPreset[] = [
  {
    id: 'frog',
    label: '好蛙徽标',
    defaultTitle: 'HOWFROG.ASC',
    defaultFooter: 'FRM 001 / 24FPS',
    accentRows: [0, 1, 2, 3],
    lines: [
      '          .:::.          ',
      '   .::.   :###:   .::.   ',
      '  :####.   :#:   .####:  ',
      "   ':::.    '    .:::'   ",
      '     .----=====----.     ',
      "   .'  (O)     (O)  '.   ",
      '  |    ___ ... ___    |  ',
      "  |   '---=====---'   |  ",
      "   '._             _.'   ",
      "      '-----------'      ",
      '  ::: HOWFROG // 24FPS ::',
    ],
  },
  {
    id: 'floppy',
    label: '3.5 寸软盘',
    defaultTitle: 'DISK_35.ASC',
    defaultFooter: '1.44MB // HD-DISK',
    accentRows: [1, 2, 3],
    lines: [
      '  .-------------------.  ',
      '  | |  .-------.  | []|  ',
      '  | |  |  ###  |  |   |  ',
      '  | |  |  ###  |  |   |  ',
      "  | '-----------' |   |  ",
      '  |                   |  ',
      '  |  .-------------.  |  ',
      '  |  | QUOTE_2026  |  |  ',
      '  |  | =========== |  |  ',
      '  |  | HOWFROG.SYS |  |  ',
      "  '-------------------'  ",
    ],
  },
  {
    id: 'disc',
    label: '光学碟片',
    defaultTitle: 'OPTICAL.CD',
    defaultFooter: 'CD-ROM // 700MB',
    accentRows: [4, 5, 6],
    lines: [
      '       .---===---.       ',
      "     .'  ..:::..  '.     ",
      "   .'  .:'  /  ':.  '.   ",
      '  /  .:    /  ..  :.  \\  ',
      ' |  ::   .(===).   ::  | ',
      ' |  ::   |( o )|   ::  | ',
      " |  ::   '(===)'   ::  | ",
      '  \\  \':  ..  /    :\'  /  ',
      "   '.  ':.  /  .:'  .'   ",
      "     '.  '':::''  .'     ",
      "       '---===---'       ",
    ],
  },
  {
    id: 'horse',
    label: '骑马序列帧',
    defaultTitle: 'MOTION.SEQ',
    defaultFooter: 'MUYBRIDGE // 12F',
    accentRows: [0, 10],
    lines: [
      ' [01]  [02]  [03]  [04]  ',
      '        ,~~,             ',
      '    ___/ ## \\_   ..::    ',
      '  _/  ######  \\_/  ::    ',
      ' /   ########   \\        ',
      " '  /| #### |\\  '  ===>  ",
      '   / / |  | \\ \\          ',
      "  '  ' |  |  ' '         ",
      '  ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~  ',
      '  |--|--|--|--|--|--|--| ',
      '  >>> SEQUENCE PLAY >>>  ',
    ],
  },
  {
    id: 'frame',
    label: '图片符号',
    defaultTitle: 'IMAGE_UI.ASC',
    defaultFooter: 'AIGC // PS-LAYERS',
    accentRows: [2, 3],
    lines: [
      '  +-------------------+  ',
      '  | [+]  IMG_01  [x]  |  ',
      '  |  .-----.    (*)   |  ',
      '  |  |  +  |   .:::.  |  ',
      "  |  '-----'          |  ",
      '  |      /\\           |  ',
      '  |     /  \\    /\\    |  ',
      '  |    / /\\ \\  /  \\   |  ',
      '  |___/__/\\_\\/__/\\__\\_|  ',
      '  | 16:9  300DPI  RAW |  ',
      '  +-------------------+  ',
    ],
  },
] as const

export const DEFAULT_RETRO_ASCII_CONFIG: RetroAsciiConfig = {
  cardPreset: 'frog',
  customCardAscii: ASCII_CARD_PRESETS[0].lines.join('\n'),
  cardTitle: 'HOWFROG.ASC',
  cardFooterLeft: 'FRM 001 / 24FPS',
  bannerMode: 'wave',
  bannerText: 'HOWFROG MOTION & VISUAL STUDIO // DIGITAL QUOTATION SYSTEM',
}

export function getAsciiCardPreset(
  id: AsciiCardPresetId | undefined,
): AsciiCardPreset {
  return (
    ASCII_CARD_PRESETS.find((preset) => preset.id === id) ??
    ASCII_CARD_PRESETS[0]
  )
}

export function generateDualPoleAsciiWave(cols = 108, rows = 7): string[] {
  const ramp = '   ..::--==++**##@@'
  const lines: string[] = []
  const p1x = cols * 0.14
  const p1y = rows * 0.48
  const p2x = cols * 0.86
  const p2y = rows * 0.52

  for (let r = 0; r < rows; r += 1) {
    let row = ''
    for (let c = 0; c < cols; c += 1) {
      const dx1 = (c - p1x) * 0.34
      const dy1 = (r - p1y) * 1.65
      const dx2 = (c - p2x) * 0.34
      const dy2 = (r - p2y) * 1.65
      const d1 = Math.hypot(dx1, dy1)
      const d2 = Math.hypot(dx2, dy2)
      const wave =
        Math.cos(d1 * 1.55) * 0.48 +
        Math.cos(d2 * 1.55 + 0.4) * 0.48 +
        Math.sin((c / cols) * Math.PI * 3.0) * 0.16
      const focus = Math.exp(-d1 * 0.24) * 0.55 + Math.exp(-d2 * 0.24) * 0.55
      const norm = Math.max(0, Math.min(1, (wave + 1) * 0.44 + focus))
      const idx = Math.floor(norm * (ramp.length - 1))
      row += ramp[idx]
    }
    lines.push(row)
  }
  return lines
}

export function generateTimecodeRulerAscii(): string[] {
  return [
    '00:00:00:00       00:00:05:00       00:00:10:00       00:00:15:00       00:00:20:00       00:00:25:00',
    '|....|....|....|....|....|....|....|....|....|....|....|....|....|....|....|....|....|....|....|....|',
    '  [::]  =====[  MOTION_TRACK_A  ]=====   [::]   =====[  AIGC_LAYOUT_B  ]=====   [::]   [ RENDER OK ] ',
    '  ..::--==++**##**++==--::..   ..::--==++**##**++==--::..   ..::--==++**##**++==--::..   ..::--==++  ',
    '|....|....|....|....|....|....|....|....|....|....|....|....|....|....|....|....|....|....|....|....|',
    'FPS: 24.000   COLOR: sRGB   AUDIO: 48kHz   DELIVERY: MASTER + SOURCE   STATUS: READY_FOR_CLIENT_SIGN',
  ]
}

export const ASCII_BANNER_MODES: readonly {
  id: AsciiBannerMode
  label: string
}[] = [
  { id: 'wave', label: '双极干涉波' },
  { id: 'grid', label: '时间码标尺' },
  { id: 'text', label: '纯文字槽位' },
  { id: 'custom', label: '自定义 ASCII' },
  { id: 'hidden', label: '留白隐藏' },
]

export function resolvePhotoOverlay(
  raw?: Partial<QuotePhotoOverlay>,
): QuotePhotoOverlay {
  const rawRot =
    typeof raw?.rotation === 'number' && Number.isFinite(raw.rotation)
      ? raw.rotation
      : 0
  const normalizedRot = Math.max(-180, Math.min(180, Math.round(rawRot)))
  return {
    dataUrl: raw?.dataUrl ?? DEFAULT_PHOTO_OVERLAY.dataUrl,
    x: typeof raw?.x === 'number' && Number.isFinite(raw.x)
      ? raw.x
      : DEFAULT_PHOTO_OVERLAY.x,
    y: typeof raw?.y === 'number' && Number.isFinite(raw.y)
      ? raw.y
      : DEFAULT_PHOTO_OVERLAY.y,
    width: typeof raw?.width === 'number' && Number.isFinite(raw.width)
      ? Math.max(80, Math.min(480, raw.width))
      : DEFAULT_PHOTO_OVERLAY.width,
    rotation: normalizedRot,
    caption: raw?.caption ?? DEFAULT_PHOTO_OVERLAY.caption,
    visible: raw?.visible ?? DEFAULT_PHOTO_OVERLAY.visible,
  }
}

export function resolveRetroAsciiConfig(
  raw?: Partial<RetroAsciiConfig>,
): RetroAsciiConfig {
  return {
    cardPreset: raw?.cardPreset ?? DEFAULT_RETRO_ASCII_CONFIG.cardPreset,
    customCardAscii:
      raw?.customCardAscii ?? DEFAULT_RETRO_ASCII_CONFIG.customCardAscii,
    cardTitle: raw?.cardTitle ?? DEFAULT_RETRO_ASCII_CONFIG.cardTitle,
    cardFooterLeft:
      raw?.cardFooterLeft ?? DEFAULT_RETRO_ASCII_CONFIG.cardFooterLeft,
    bannerMode: raw?.bannerMode ?? DEFAULT_RETRO_ASCII_CONFIG.bannerMode,
    bannerText: raw?.bannerText ?? DEFAULT_RETRO_ASCII_CONFIG.bannerText,
  }
}
