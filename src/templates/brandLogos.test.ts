import { describe, expect, it } from 'vitest'
import {
  coerceLogoColorForTheme,
  isLogoColorAllowedOnTheme,
  resolveHeaderLogoUrl,
} from './brandLogos'

describe('brandLogos light/dark ergonomics', () => {
  it('荧光绿在明暗底均可用，纯黑仅限浅底，雾白仅限深底', () => {
    expect(isLogoColorAllowedOnTheme('lime', 'light')).toBe(true)
    expect(isLogoColorAllowedOnTheme('lime', 'dark')).toBe(true)
    expect(isLogoColorAllowedOnTheme('black', 'light')).toBe(true)
    expect(isLogoColorAllowedOnTheme('black', 'dark')).toBe(false)
    expect(isLogoColorAllowedOnTheme('white', 'dark')).toBe(true)
    expect(isLogoColorAllowedOnTheme('white', 'light')).toBe(false)
  })

  it('明暗主题切换时自动反色纠偏，避免隐身 Logo', () => {
    expect(coerceLogoColorForTheme('black', 'dark')).toEqual({
      color: 'white',
      autoAdjusted: true,
    })
    expect(coerceLogoColorForTheme('white', 'light')).toEqual({
      color: 'black',
      autoAdjusted: true,
    })
    expect(coerceLogoColorForTheme('lime', 'dark')).toEqual({
      color: 'lime',
      autoAdjusted: false,
    })
  })

  it('正确拼接 3 样式 × 3 颜色资源路径', () => {
    expect(resolveHeaderLogoUrl('frog', 'black', 'light', '/')).toBe(
      '/brand/mark_frog_black.png',
    )
    expect(resolveHeaderLogoUrl('asterisk', 'black', 'dark', '/')).toBe(
      '/brand/mark_asterisk_white.png',
    )
    expect(resolveHeaderLogoUrl('droplets', 'lime', 'dark', '/')).toBe(
      '/brand/mark_droplets_lime.png',
    )
  })
})
