import { describe, expect, it } from 'vitest'
import {
  ASCII_CARD_PRESETS,
  generateDualPoleAsciiWave,
  generateTimecodeRulerAscii,
  getAsciiCardPreset,
  resolvePhotoOverlay,
  resolveRetroAsciiConfig,
} from './asciiPresets'

describe('V3 ASCII presets & Photo overlay defaults', () => {
  it('provides all 5 curated ASCII card presets including floppy, disc, horse, frame and frog', () => {
    const ids = ASCII_CARD_PRESETS.map((p) => p.id)
    expect(ids).toEqual(['frog', 'floppy', 'disc', 'horse', 'frame'])
    for (const preset of ASCII_CARD_PRESETS) {
      expect(preset.lines.length).toBeGreaterThanOrEqual(10)
      expect(preset.defaultTitle.length).toBeGreaterThan(0)
    }
    expect(getAsciiCardPreset('floppy').label).toBe('3.5 寸软盘')
    expect(getAsciiCardPreset('horse').label).toBe('骑马序列帧')
    expect(getAsciiCardPreset(undefined).id).toBe('frog')
  })

  it('generates deterministic wave & timecode ASCII banners', () => {
    const wave = generateDualPoleAsciiWave(108, 7)
    expect(wave).toHaveLength(7)
    expect(wave.every((line) => line.length === 108)).toBe(true)

    const ruler = generateTimecodeRulerAscii()
    expect(ruler.length).toBeGreaterThanOrEqual(5)
  })

  it('clamps photo overlay width and rotation safely and resolves defaults', () => {
    expect(resolvePhotoOverlay({ width: 20 }).width).toBe(80)
    expect(resolvePhotoOverlay({ width: 999 }).width).toBe(480)
    expect(resolvePhotoOverlay({ rotation: -220 }).rotation).toBe(-180)
    expect(resolvePhotoOverlay({ rotation: 240 }).rotation).toBe(180)
    expect(resolvePhotoOverlay({ rotation: -5.4 }).rotation).toBe(-5)
    expect(resolvePhotoOverlay().rotation).toBe(0)
    expect(resolvePhotoOverlay().visible).toBe(true)
    expect(resolveRetroAsciiConfig().cardPreset).toBe('frog')
    expect(resolveRetroAsciiConfig().bannerMode).toBe('wave')
  })
})
