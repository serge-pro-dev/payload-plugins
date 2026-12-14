import type { Field } from 'payload'
import { describe, expect, it } from 'vitest'

import {
  contactFields,
  contactOf,
  normalizeName,
  normalizePhone,
  withContactFields,
} from '../src/contact.js'

describe('normalizePhone', () => {
  it('keeps international numbers, dropping spaces, brackets and dashes', () => {
    expect(normalizePhone('+7 (900) 123-45-67')).toBe('+79001234567')
    expect(normalizePhone('+375 29 123-45-67')).toBe('+375291234567')
    expect(normalizePhone('375291234567')).toBe('+375291234567')
  })

  it('understands the Russian national form', () => {
    expect(normalizePhone('8 900 123-45-67')).toBe('+79001234567')
  })

  it('rejects what is not a phone number', () => {
    expect(normalizePhone(undefined)).toBeUndefined()
    expect(normalizePhone('')).toBeUndefined()
    expect(normalizePhone('abc')).toBeUndefined()
    expect(normalizePhone('12345')).toBeUndefined()
    expect(normalizePhone('+1234567890123456')).toBeUndefined()
  })
})

describe('normalizeName', () => {
  it('trims, collapses spaces and limits the length', () => {
    expect(normalizeName('  Иван   Петров ')).toBe('Иван Петров')
    expect(normalizeName('x'.repeat(300))).toHaveLength(200)
  })

  it('is undefined when empty or not a string', () => {
    expect(normalizeName('   ')).toBeUndefined()
    expect(normalizeName(42)).toBeUndefined()
  })
})

describe('contact fields', () => {
  it('are read-only on request', () => {
    const fields = contactFields({ readOnly: true }) as unknown as {
      name: string
      admin: { readOnly: boolean }
    }[]

    expect(fields.map((field) => field.name)).toEqual(['customerName', 'customerPhone'])
    expect(fields.every((field) => field.admin.readOnly)).toBe(true)
  })

  it('are appended by withContactFields without touching the original', () => {
    const collection = { slug: 'orders', fields: [{ name: 'status', type: 'text' }] as Field[] }
    const result = withContactFields(collection)

    expect(result.slug).toBe('orders')
    expect(result.fields).toHaveLength(3)
    expect(collection.fields).toHaveLength(1)
  })
})

describe('contactOf', () => {
  it('copies only the contact details that are filled', () => {
    expect(contactOf({ customerName: 'Иван', customerPhone: '+79001234567', amount: 1 })).toEqual({
      customerName: 'Иван',
      customerPhone: '+79001234567',
    })
    expect(contactOf({ customerName: '', customerPhone: null })).toEqual({})
  })
})
