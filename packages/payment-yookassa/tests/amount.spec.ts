import { describe, expect, it } from 'vitest'

import { formatAmount, parseAmount } from '../src/amount.js'

describe('formatAmount', () => {
  it('formats minor units as a decimal string', () => {
    expect(formatAmount(150000)).toBe('1500.00')
    expect(formatAmount(5)).toBe('0.05')
    expect(formatAmount(100)).toBe('1.00')
    expect(formatAmount(0)).toBe('0.00')
    expect(formatAmount(1999)).toBe('19.99')
  })

  it('supports other decimals', () => {
    expect(formatAmount(1500, 0)).toBe('1500')
    expect(formatAmount(1500, 3)).toBe('1.500')
  })

  it('rejects fractions and negatives', () => {
    expect(() => formatAmount(1.5)).toThrow()
    expect(() => formatAmount(-1)).toThrow()
    expect(() => formatAmount(Number.NaN)).toThrow()
  })
})

describe('parseAmount', () => {
  it('parses decimal strings into minor units', () => {
    expect(parseAmount('1500.00')).toBe(150000)
    expect(parseAmount('0.05')).toBe(5)
    expect(parseAmount('19.9')).toBe(1990)
    expect(parseAmount('100')).toBe(10000)
  })

  it('is the inverse of formatAmount', () => {
    for (const minor of [0, 1, 99, 100, 12345, 99999999]) {
      expect(parseAmount(formatAmount(minor))).toBe(minor)
    }
  })

  it('refuses silent rounding and junk', () => {
    expect(parseAmount('10.005')).toBeNull()
    expect(parseAmount('10.000')).toBe(1000)
    expect(parseAmount('-1.00')).toBeNull()
    expect(parseAmount('abc')).toBeNull()
    expect(parseAmount(100)).toBeNull()
    expect(parseAmount(undefined)).toBeNull()
  })
})
