import type { HeaderLogoColor, HeaderLogoStyle } from '../domain/types'
import type { TemplateThemeMode } from './types'

export const DEFAULT_ISSUER_NAME = '上海万得好蛙信息技术发展有限公司'
export const DEFAULT_HEADER_LOGO_STYLE: HeaderLogoStyle = 'droplets'
export const DEFAULT_HEADER_LOGO_COLOR: HeaderLogoColor = 'lime'

export interface LogoStyleOption {
  id: HeaderLogoStyle
  label: string
}

export interface LogoColorOption {
  id: HeaderLogoColor
  label: string
  swatch: string
  allowedThemes: TemplateThemeMode[]
  restrictionHint: string
}

export const HEADER_LOGO_STYLES: LogoStyleOption[] = [
  { id: 'droplets', label: '三滴标' },
  { id: 'frog', label: '好蛙头像' },
  { id: 'asterisk', label: '星芒标' },
]

export const HEADER_LOGO_COLORS: LogoColorOption[] = [
  {
    id: 'lime',
    label: '荧光绿',
    swatch: '#B0FA00',
    allowedThemes: ['light', 'dark'],
    restrictionHint: '明暗底通用',
  },
  {
    id: 'black',
    label: '纯黑',
    swatch: '#000000',
    allowedThemes: ['light'],
    restrictionHint: '仅浅色底可用',
  },
  {
    id: 'white',
    label: '雾白',
    swatch: '#E8EFF1',
    allowedThemes: ['dark'],
    restrictionHint: '仅深色底可用',
  },
]

export function isLogoColorAllowedOnTheme(
  color: HeaderLogoColor,
  theme: TemplateThemeMode,
): boolean {
  const entry = HEADER_LOGO_COLORS.find((item) => item.id === color)
  return entry ? entry.allowedThemes.includes(theme) : true
}

/**
 * Ensures the logo color is always readable against the active light/dark template background.
 * - 'lime' works on both light and dark backgrounds.
 * - 'black' on dark auto-switches to 'white'.
 * - 'white' on light auto-switches to 'black'.
 */
export function coerceLogoColorForTheme(
  color: HeaderLogoColor | undefined,
  theme: TemplateThemeMode,
): { color: HeaderLogoColor; autoAdjusted: boolean } {
  const current = color ?? DEFAULT_HEADER_LOGO_COLOR
  if (isLogoColorAllowedOnTheme(current, theme)) {
    return { color: current, autoAdjusted: false }
  }
  return {
    color: theme === 'dark' ? 'white' : 'black',
    autoAdjusted: true,
  }
}

export function resolveHeaderLogoUrl(
  style: HeaderLogoStyle | undefined,
  color: HeaderLogoColor | undefined,
  theme: TemplateThemeMode,
  baseUrl = '/',
): string {
  const prefix = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`
  const safeStyle = style ?? DEFAULT_HEADER_LOGO_STYLE
  const safeColor = coerceLogoColorForTheme(color, theme).color
  return `${prefix}brand/mark_${safeStyle}_${safeColor}.png`
}
