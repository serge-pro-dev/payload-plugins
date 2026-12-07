import { describe, expect, it } from 'vitest'

import { getTelegramUTM, getTelegramUTMFromTouch } from '../src/utm.js'

const cookie = (name: string, value: unknown) =>
  `${name}=${encodeURIComponent(JSON.stringify(value))}`

const touch = {
  v: 1,
  utm_source: 'google',
  utm_medium: 'cpc',
  gclid: 'abc',
  landing_page: 'https://a.com/lp',
}

describe('getTelegramUTM', () => {
  it('is empty without a cookie', () => {
    expect(getTelegramUTM(null)).toEqual({ values: {}, block: '' })
  })

  it('gives placeholders and a text block', () => {
    const { values, block } = getTelegramUTM(cookie('utm_first_touch', touch))

    expect(values['utm.source']).toBe('google')
    expect(values['utm.medium']).toBe('cpc')
    expect(values['utm.gclid']).toBe('abc')
    expect(values['utm.landing_page']).toBe('https://a.com/lp')
    expect(values['utm.campaign']).toBeUndefined()
    expect(block).toBe('UTM:\nsource: google\nmedium: cpc\ngclid: abc\nlanding_page: https://a.com/lp')
  })

  it('ignores the cookie of the last touch of earlier versions', () => {
    expect(getTelegramUTM(cookie('utm_last_touch', touch))).toEqual({ values: {}, block: '' })
  })

  it('ignores a malformed cookie', () => {
    expect(getTelegramUTM('utm_first_touch=garbage')).toEqual({ values: {}, block: '' })
  })
})

describe('getTelegramUTMFromTouch', () => {
  it('is empty for no touch', () => {
    expect(getTelegramUTMFromTouch(null)).toEqual({ values: {}, block: '' })
  })

  it('works for a touch that was read earlier', () => {
    expect(getTelegramUTMFromTouch({ utm_campaign: 'spring' }).values).toEqual({
      'utm.campaign': 'spring',
    })
  })
})
