import { describe, expect, it } from 'vitest'

import { getGoogleTagKind } from '../src/lib/googleTagId.js'

describe('getGoogleTagKind', () => {
  it('detects Tag Manager containers', () => {
    expect(getGoogleTagKind('GTM-ABC123')).toBe('gtm')
  })

  it('detects gtag.js identifiers', () => {
    expect(getGoogleTagKind('G-ABCDE12345')).toBe('gtag')
    expect(getGoogleTagKind('GT-ABC123')).toBe('gtag')
    expect(getGoogleTagKind('AW-123456789')).toBe('gtag')
  })

  it('rejects everything else', () => {
    for (const value of ['', 'GTM-', 'G-', 'UA-1234-1', 'gtm-abc', ' G-ABC ', "G-A'B", 'GTMABC', 'X-ABC']) {
      expect(getGoogleTagKind(value)).toBeNull()
    }
  })
})
