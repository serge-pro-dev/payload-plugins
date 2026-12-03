import { describe, expect, it } from 'vitest'

import {
  Bitrix24ConfigError,
  isAllowedBitrix24Host,
  parseBitrix24Webhook,
} from '../src/allowedHosts.js'

describe('parseBitrix24Webhook', () => {
  it('accepts cloud portals', () => {
    expect(parseBitrix24Webhook('https://portal.bitrix24.ru/rest/1/abc123/').hostname).toBe(
      'portal.bitrix24.ru',
    )
    expect(() => parseBitrix24Webhook('https://my.bitrix24.com.br/rest/7/token')).not.toThrow()
  })

  it('rejects a bad scheme, credentials, port, query or hash and wrong paths', () => {
    for (const url of [
      'http://portal.bitrix24.ru/rest/1/abc/',
      'https://user:pass@portal.bitrix24.ru/rest/1/abc/',
      'https://portal.bitrix24.ru:8443/rest/1/abc/',
      'https://portal.bitrix24.ru/rest/1/abc/?a=1',
      'https://portal.bitrix24.ru/rest/1/abc/#x',
      'https://portal.bitrix24.ru/other/1/abc/',
      'https://portal.bitrix24.ru/rest/1/',
      'not a url',
    ]) {
      expect(() => parseBitrix24Webhook(url)).toThrow(Bitrix24ConfigError)
    }
  })

  it('rejects hosts that only look like Bitrix24', () => {
    for (const url of [
      'https://evil.com/rest/1/abc/',
      'https://portal.bitrix24.ru.evil.com/rest/1/abc/',
      'https://bitrix24.ru/rest/1/abc/',
      'https://notbitrix24.ru/rest/1/abc/',
      'https://127.0.0.1/rest/1/abc/',
      'https://localhost/rest/1/abc/',
    ]) {
      expect(() => parseBitrix24Webhook(url)).toThrow(Bitrix24ConfigError)
    }
  })

  it('never puts the webhook secret into the error message', () => {
    try {
      parseBitrix24Webhook('http://portal.bitrix24.ru/rest/1/secrettoken/')
    } catch (error) {
      expect((error as Error).message).not.toContain('secrettoken')
    }
  })
})

describe('isAllowedBitrix24Host', () => {
  it('supports extra exact hosts and wildcard subdomains', () => {
    expect(isAllowedBitrix24Host('crm.example.com', ['crm.example.com'])).toBe(true)
    expect(isAllowedBitrix24Host('a.corp.example.com', ['*.corp.example.com'])).toBe(true)
    expect(isAllowedBitrix24Host('corp.example.com', ['*.corp.example.com'])).toBe(false)
    expect(isAllowedBitrix24Host('crm.example.com.evil.com', ['crm.example.com'])).toBe(false)
  })

  it('is case insensitive and ignores a trailing dot', () => {
    expect(isAllowedBitrix24Host('Portal.Bitrix24.RU.')).toBe(true)
  })
})
