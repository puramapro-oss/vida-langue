import { describe, expect, it } from 'vitest'
import { formatDate, formatNumber, formatPrice } from './utils'

describe('formatters fail closed', () => {
  it('does not throw on an invalid date', () => {
    expect(formatDate('')).toBe('Date invalide')
    expect(formatDate('pas-une-date')).toBe('Date invalide')
    expect(formatDate(new Date(Number.NaN))).toBe('Date invalide')
    expect(formatDate('2026-01-15T10:00:00.000Z')).toBe('15 janvier 2026')
  })

  it('does not render NaN for money or counts', () => {
    expect(formatPrice(Number.NaN)).toBe('—')
    expect(formatPrice(Number.POSITIVE_INFINITY)).toBe('—')
    expect(formatPrice(1250)).toBe(`12,50${String.fromCharCode(0xa0)}€`)
    expect(formatNumber(Number.NaN)).toBe('—')
    expect(formatNumber(Number.POSITIVE_INFINITY)).toBe('—')
    expect(formatNumber(1234)).toBe(`1${String.fromCharCode(0x202f)}234`)
  })
})
