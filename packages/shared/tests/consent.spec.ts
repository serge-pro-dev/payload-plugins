import { describe, expect, it } from 'vitest'

import { getConsentDefaultScript } from '../src/consent/client'
import {
  CONSENT_COOKIE,
  createConsentState,
  effectiveConsent,
  needsDecision,
  parseConsentCookie,
  readConsentFromHeader,
  sanitizeConsent,
  serializeConsent,
} from '../src/consent/contract'
import { DEFAULT_TEXTS, resolveTexts } from '../src/consent/texts'

const state = (analytics: boolean, marketing: boolean, version = 1) =>
  createConsentState({ analytics, marketing }, version, 1_700_000_000_000)

describe('consent contract', () => {
  it('round-trips the cookie value', () => {
    const original = state(true, false)

    expect(parseConsentCookie(serializeConsent(original))).toEqual(original)
  })

  it('rejects broken or foreign cookie values', () => {
    expect(parseConsentCookie('not json')).toBeNull()
    expect(parseConsentCookie(encodeURIComponent('{"v":2,"version":1}'))).toBeNull()
    expect(parseConsentCookie(encodeURIComponent('{"v":1,"version":0}'))).toBeNull()
    expect(parseConsentCookie('x'.repeat(601))).toBeNull()
    expect(sanitizeConsent(null)).toBeNull()
  })

  it('treats anything but true as denied', () => {
    expect(sanitizeConsent({ v: 1, version: 1, analytics: 'yes', marketing: 1 })).toMatchObject({
      analytics: false,
      marketing: false,
    })
  })

  it('reads the decision from a Cookie header', () => {
    const header = `a=1; ${CONSENT_COOKIE}=${serializeConsent(state(true, true))}; b=2`

    expect(readConsentFromHeader(header)).toMatchObject({ analytics: true, marketing: true })
    expect(readConsentFromHeader('a=1')).toBeNull()
    expect(readConsentFromHeader(null)).toBeNull()
  })
})

describe('effective consent', () => {
  it('allows everything when the mode is off', () => {
    expect(effectiveConsent('off', null, 1)).toEqual({ analytics: true, marketing: true })
  })

  it('before a decision: notice allows, opt-in denies', () => {
    expect(effectiveConsent('notice', null, 1)).toEqual({ analytics: true, marketing: true })
    expect(effectiveConsent('optin', null, 1)).toEqual({ analytics: false, marketing: false })
  })

  it('uses the saved choice for the current version', () => {
    expect(effectiveConsent('optin', state(true, false), 1)).toEqual({
      analytics: true,
      marketing: false,
    })
    expect(effectiveConsent('notice', state(false, false), 1)).toEqual({
      analytics: false,
      marketing: false,
    })
  })

  it('ignores a choice made under an older version', () => {
    expect(effectiveConsent('optin', state(true, true, 1), 2)).toEqual({
      analytics: false,
      marketing: false,
    })
  })

  it('asks again only when there is no current decision', () => {
    expect(needsDecision('off', null, 1)).toBe(false)
    expect(needsDecision('notice', null, 1)).toBe(true)
    expect(needsDecision('optin', state(true, true, 1), 1)).toBe(false)
    expect(needsDecision('optin', state(true, true, 1), 2)).toBe(true)
  })
})

describe('consent default script', () => {
  const run = (mode: 'notice' | 'optin', cookie: string) => {
    const dataLayer: unknown[] = []

    new Function('window', 'document', 'dataLayer', getConsentDefaultScript({ mode, version: 1 }))(
      { dataLayer },
      { cookie },
      dataLayer,
    )

    return Array.from(dataLayer[0] as ArrayLike<unknown>)
  }

  it('starts granted in notice mode and denied in opt-in mode', () => {
    expect(run('notice', '')[2]).toMatchObject({ analytics_storage: 'granted', ad_storage: 'granted' })
    expect(run('optin', '')[2]).toMatchObject({ analytics_storage: 'denied', ad_storage: 'denied' })
  })

  it('uses the stored choice', () => {
    const cookie = `x=1; ${CONSENT_COOKIE}=${serializeConsent(state(true, false))}`

    expect(run('optin', cookie)[2]).toMatchObject({
      analytics_storage: 'granted',
      ad_storage: 'denied',
    })
  })
})

describe('consent texts', () => {
  it('falls back to the language defaults for empty values', () => {
    const texts = resolveTexts({ title: 'Custom', acceptAll: '  ' }, 'en')

    expect(texts.title).toBe('Custom')
    expect(texts.acceptAll).toBe(DEFAULT_TEXTS.en.acceptAll)
  })

  it('has the same keys in every language, compact texts included', () => {
    expect(Object.keys(DEFAULT_TEXTS.ru).sort()).toEqual(Object.keys(DEFAULT_TEXTS.en).sort())
    expect(DEFAULT_TEXTS.ru.compactText).toContain('{link}')
    expect(DEFAULT_TEXTS.en.compactText).toContain('{link}')
  })

  it('falls back to the compact defaults', () => {
    const texts = resolveTexts({ compactAccept: '' }, 'ru')

    expect(texts.compactAccept).toBe(DEFAULT_TEXTS.ru.compactAccept)
    expect(texts.compactText).toBe(DEFAULT_TEXTS.ru.compactText)
  })
})
