import type { Field } from 'payload'
import { describe, expect, it } from 'vitest'

import { attributionData, attributionTab, withAttributionTab } from '../src/utm/fields.js'

const cookie = (name: string, value: unknown) =>
  `${name}=${encodeURIComponent(JSON.stringify(value))}`

describe('attributionData', () => {
  it('returns an empty object for direct traffic', () => {
    expect(attributionData(undefined)).toEqual({})
    expect(attributionData('')).toEqual({})
    expect(attributionData('other=1')).toEqual({})
  })

  it('keeps utm tags, click ids, landing page, referrer and time as they are', () => {
    const header = cookie('utm_first_touch', {
      v: 1,
      utm_source: 'google',
      utm_medium: 'cpc',
      gclid: 'abc',
      yclid: 'xyz',
      landing_page: 'https://example.com/shop',
      referrer: 'https://google.com/',
      captured_at: '2026-12-06T18:38:00.000Z',
    })

    expect(attributionData(header)).toEqual({
      utm_source: 'google',
      utm_medium: 'cpc',
      gclid: 'abc',
      yclid: 'xyz',
      landing_page: 'https://example.com/shop',
      referrer: 'https://google.com/',
      captured_at: '2026-12-06T18:38:00.000Z',
    })
  })

  it('drops a captured_at that is not a date', () => {
    const header = cookie('utm_first_touch', {
      v: 1,
      utm_source: 'google',
      captured_at: 'not a date',
    })

    expect(attributionData(header)).toEqual({ utm_source: 'google' })
  })

  it('ignores a broken cookie', () => {
    expect(attributionData('utm_first_touch=%E0%A4%A')).toEqual({})
  })
})

describe('attributionTab', () => {
  const group = (name?: string) =>
    (attributionTab({ name }) as unknown as { fields: { name: string; fields: unknown[] }[] })
      .fields[0]!

  it('holds one group of the given name', () => {
    expect(group('attribution').name).toBe('attribution')
    expect(group().name).toBe('utm')
  })

  it('is shown only when something is saved', () => {
    const tab = attributionTab() as unknown as {
      admin: { condition: (data: object, sibling: object) => boolean }
    }
    const { condition } = tab.admin

    expect(condition({}, {})).toBe(false)
    expect(condition({}, { utm: {} })).toBe(false)
    expect(condition({}, { utm: { utm_source: '' } })).toBe(false)
    expect(condition({}, { utm: { utm_source: 'google' } })).toBe(true)
  })
})

describe('withAttributionTab', () => {
  it('adds the tab to the first tabs field and leaves the rest alone', () => {
    const collection = {
      slug: 'transactions',
      fields: [
        { type: 'tabs', tabs: [{ label: 'Details', fields: [] }, { label: 'Billing', fields: [] }] },
        { name: 'customer', type: 'text' },
      ] as unknown as Field[],
    }

    const result = withAttributionTab(collection)
    const tabs = (result.fields[0] as unknown as { tabs: unknown[] }).tabs

    expect(result.slug).toBe('transactions')
    expect(tabs).toHaveLength(3)
    expect(result.fields[1]).toBe(collection.fields[1])
    expect((collection.fields[0] as unknown as { tabs: unknown[] }).tabs).toHaveLength(2)
  })
})
