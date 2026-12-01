// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'

import {
  getUtmTrackerScript,
  readAttribution,
  readAttributionTouch,
  sanitizeTouch,
} from '../src/utm'

const clearCookies = () => {
  document.cookie.split(';').forEach((item) => {
    const name = item.split('=')[0]?.trim()

    if (name) document.cookie = `${name}=; path=/; max-age=0`
  })
}

const visit = (path: string, options?: Parameters<typeof getUtmTrackerScript>[0]) => {
  window.history.pushState({}, '', path)
  new Function(getUtmTrackerScript(options))()
}

describe('sanitizeTouch', () => {
  it('rejects non-objects and touches without parameters', () => {
    expect(sanitizeTouch(null)).toBeNull()
    expect(sanitizeTouch('x')).toBeNull()
    expect(sanitizeTouch([])).toBeNull()
    expect(sanitizeTouch({ landing_page: 'https://a.com' })).toBeNull()
  })

  it('ignores unknown versions but accepts v1 and missing version', () => {
    expect(sanitizeTouch({ v: 2, utm_source: 'a' })).toBeNull()
    expect(sanitizeTouch({ v: 1, utm_source: 'a' })).toEqual({ utm_source: 'a' })
    expect(sanitizeTouch({ utm_source: 'a' })).toEqual({ utm_source: 'a' })
  })

  it('drops unknown keys and non-string values (legacy cookies contain nulls)', () => {
    expect(
      sanitizeTouch({ utm_source: 'a', utm_medium: null, utm_campaign: 5, evil: 'x' }),
    ).toEqual({ utm_source: 'a' })
  })

  it('strips control characters and truncates long values', () => {
    const touch = sanitizeTouch({ utm_source: `go\r\nogle${'x'.repeat(500)}` })

    expect(touch?.utm_source).not.toMatch(/[\r\n]/)
    expect(touch?.utm_source).toHaveLength(200)
  })
})

describe('readAttributionTouch', () => {
  const encode = (value: unknown) => encodeURIComponent(JSON.stringify(value))

  it('returns null for missing, malformed or oversized cookies', () => {
    expect(readAttributionTouch(null, 'first_touch')).toBeNull()
    expect(readAttributionTouch('a=b', 'first_touch')).toBeNull()
    expect(readAttributionTouch('utm_first_touch=%E0%A4%A', 'first_touch')).toBeNull()
    expect(readAttributionTouch('utm_first_touch=not-json', 'first_touch')).toBeNull()
    expect(readAttributionTouch(`utm_first_touch=${'a'.repeat(5000)}`, 'first_touch')).toBeNull()
  })

  it('reads the requested touch from a header with several cookies', () => {
    const header = `a=1; utm_first_touch=${encode({ utm_source: 'g' })}; utm_last_touch=${encode({ utm_source: 'b' })}`

    expect(readAttributionTouch(header, 'first_touch')).toEqual({ utm_source: 'g' })
    expect(readAttribution(header).last_touch).toEqual({ utm_source: 'b' })
  })

  it('supports custom cookie names and ignores invalid ones', () => {
    const header = `my_first=${encode({ utm_source: 'x' })}`

    expect(readAttributionTouch(header, 'first_touch', { firstTouchCookie: 'my_first' })).toEqual({
      utm_source: 'x',
    })
    expect(readAttributionTouch(header, 'first_touch', { firstTouchCookie: 'bad name;' })).toBeNull()
  })
})

describe('getUtmTrackerScript (browser round trip)', () => {
  afterEach(() => {
    clearCookies()
    window.history.pushState({}, '', '/')
  })

  it('writes nothing for visits without campaign parameters', () => {
    visit('/page?foo=bar')

    expect(document.cookie).toBe('')
  })

  it('writes both cookies readable by the server reader, without the query string', () => {
    visit('/landing?utm_source=google&utm_medium=cpc&gclid=abc&email=a@b.c')

    const touches = readAttribution(document.cookie)

    expect(touches.first_touch).toMatchObject({
      utm_source: 'google',
      utm_medium: 'cpc',
      gclid: 'abc',
    })
    expect(touches.first_touch?.landing_page).toMatch(/\/landing$/)
    expect(document.cookie).not.toContain('email')
    expect(touches.last_touch).toEqual(touches.first_touch)
  })

  it('keeps the first touch and updates the last touch', () => {
    visit('/a?utm_source=google')
    visit('/b?utm_source=bing')

    const touches = readAttribution(document.cookie)

    expect(touches.first_touch?.utm_source).toBe('google')
    expect(touches.last_touch?.utm_source).toBe('bing')
  })

  it('uses custom cookie names', () => {
    visit('/a?utm_source=google', { firstTouchCookie: 'ft', lastTouchCookie: 'lt' })

    expect(readAttributionTouch(document.cookie, 'first_touch', { firstTouchCookie: 'ft' })).toMatchObject({
      utm_source: 'google',
    })
    expect(readAttributionTouch(document.cookie, 'first_touch')).toBeNull()
  })

  it('never produces a script that can close an inline <script> tag', () => {
    expect(getUtmTrackerScript({ firstTouchCookie: '</script>' })).not.toContain('</script>')
  })
})
