import { describe, expect, it } from 'vitest'

import { getTelegramUTM } from '../src/utm.js'

const cookie = (name: string, value: unknown) =>
  `${name}=${encodeURIComponent(JSON.stringify(value))}`

const first = { v: 1, utm_source: 'google', utm_medium: 'cpc', landing_page: 'https://a.com/lp' }
const last = { v: 1, utm_source: 'bing', utm_campaign: 'spring' }

const header = [cookie('utm_first_touch', first), cookie('utm_last_touch', last)].join('; ')

describe('getTelegramUTM', () => {
  it('is empty without cookies', () => {
    expect(getTelegramUTM(null, 'first_touch')).toEqual({ values: {}, block: '' })
  })

  it('first touch: plain placeholders use the first touch', () => {
    const { values, block } = getTelegramUTM(header, 'first_touch')

    expect(values['utm.source']).toBe('google')
    expect(values['utm.campaign']).toBeUndefined()
    expect(values['utm.last.source']).toBe('bing')
    expect(block).toBe('UTM (first touch):\nsource: google\nmedium: cpc\nlanding_page: https://a.com/lp')
  })

  it('last touch: plain placeholders use the last touch', () => {
    const { values, block } = getTelegramUTM(header, 'last_touch')

    expect(values['utm.source']).toBe('bing')
    expect(values['utm.first.source']).toBe('google')
    expect(block).toBe('UTM (last touch):\nsource: bing\ncampaign: spring')
  })

  it('both: shows two blocks, plain placeholders use the first touch', () => {
    const { values, block } = getTelegramUTM(header, 'both')

    expect(values['utm.source']).toBe('google')
    expect(block).toContain('UTM (first touch):')
    expect(block).toContain('UTM (last touch):')
  })

  it('both: shows one block when first and last touch are identical', () => {
    const same = [cookie('utm_first_touch', first), cookie('utm_last_touch', first)].join('; ')

    expect(getTelegramUTM(same, 'both').block.startsWith('UTM (first and last touch):')).toBe(true)
  })

  it('ignores malformed cookies', () => {
    expect(getTelegramUTM('utm_first_touch=garbage', 'first_touch')).toEqual({ values: {}, block: '' })
  })
})
