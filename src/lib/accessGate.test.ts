import { describe, expect, it } from 'vitest'
import {
  ACCESS_STORAGE_KEY,
  ACCESS_TTL_MS,
  isAccessUnlocked,
  lockAccess,
  sha256Hex,
  unlockAccess,
  verifyPasscode,
} from './accessGate'

function createMemoryStorage(): Storage {
  const map = new Map<string, string>()
  return {
    get length() {
      return map.size
    },
    clear: () => map.clear(),
    getItem: (key: string) => map.get(key) ?? null,
    key: (index: number) => Array.from(map.keys())[index] ?? null,
    removeItem: (key: string) => {
      map.delete(key)
    },
    setItem: (key: string, value: string) => {
      map.set(key, value)
    },
  }
}

describe('accessGate', () => {
  it('computes standard FIPS 180-4 SHA-256 digests', () => {
    expect(sha256Hex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    )
    expect(sha256Hex('')).toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    )
  })

  it('verifies passcode 3001 without accepting wrong or blank inputs', () => {
    expect(verifyPasscode('3001')).toBe(true)
    expect(verifyPasscode(' 3001 ')).toBe(true)
    expect(verifyPasscode('3002')).toBe(false)
    expect(verifyPasscode('0000')).toBe(false)
    expect(verifyPasscode('')).toBe(false)
  })

  it('persists unlock grant for 7 days without storing plaintext passcode and supports manual lock', () => {
    const storage = createMemoryStorage()
    const t0 = 1_700_000_000_000

    expect(isAccessUnlocked(t0, storage)).toBe(false)
    expect(unlockAccess('9999', t0, storage)).toBe(false)
    expect(isAccessUnlocked(t0, storage)).toBe(false)

    expect(unlockAccess('3001', t0, storage)).toBe(true)
    const raw = storage.getItem(ACCESS_STORAGE_KEY)
    expect(raw).toBeTruthy()
    expect(raw).not.toContain('3001')

    // Valid before 7 days
    expect(isAccessUnlocked(t0 + ACCESS_TTL_MS - 1_000, storage)).toBe(true)

    // Expired at 7 days
    expect(isAccessUnlocked(t0 + ACCESS_TTL_MS, storage)).toBe(false)
    expect(storage.getItem(ACCESS_STORAGE_KEY)).toBeNull()

    // Manual lock clears immediately
    expect(unlockAccess('3001', t0, storage)).toBe(true)
    lockAccess(storage)
    expect(isAccessUnlocked(t0 + 1_000, storage)).toBe(false)
  })

  it('rejects tampered or invalid stored tokens', () => {
    const storage = createMemoryStorage()
    storage.setItem(ACCESS_STORAGE_KEY, '{"token":"fake","expiresAt":9999999999999}')
    expect(isAccessUnlocked(1_700_000_000_000, storage)).toBe(false)
    expect(storage.getItem(ACCESS_STORAGE_KEY)).toBeNull()

    storage.setItem(ACCESS_STORAGE_KEY, 'not-json')
    expect(isAccessUnlocked(1_700_000_000_000, storage)).toBe(false)
    expect(storage.getItem(ACCESS_STORAGE_KEY)).toBeNull()
  })
})
