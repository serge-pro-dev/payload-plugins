import { describe, expect, it } from 'vitest'

import { CONSENT_TEXT_FIELDS } from '../src/consent/texts'
import { enabledField, isEnabled } from '../src/enabled'
import { ANALYTICS_GROUP, l, pick } from '../src/i18n'

describe('isEnabled', () => {
  it('is on unless explicitly switched off', () => {
    expect(isEnabled(true)).toBe(true)
    expect(isEnabled(undefined)).toBe(true)
    expect(isEnabled(null)).toBe(true)
    expect(isEnabled(false)).toBe(false)
  })
})

describe('enabledField', () => {
  it('is a plain checkbox that defaults to on', () => {
    const field = enabledField({ name: 'enabled' })

    expect(field.type).toBe('checkbox')
    expect(field.defaultValue).toBe(true)
    expect(field.admin?.components).toBeUndefined()
  })

  it('has both languages in the default label', () => {
    expect(enabledField({ name: 'x' }).label).toEqual({ en: 'Enabled', ru: 'Включено' })
  })
})

describe('i18n', () => {
  it('picks the text of the admin language and falls back to English', () => {
    const text = l('Save', 'Сохранить')

    expect(pick(text, 'ru')).toBe('Сохранить')
    expect(pick(text, 'en')).toBe('Save')
    expect(pick(text, 'de')).toBe('Save')
    expect(pick(text, undefined)).toBe('Save')
  })

  it('has both languages in the shared labels', () => {
    expect(ANALYTICS_GROUP.ru).toBeTruthy()
  })

  it('has both languages for every consent text field', () => {
    for (const item of CONSENT_TEXT_FIELDS) {
      expect(item.label.en, item.key).toBeTruthy()
      expect(item.label.ru, item.key).toBeTruthy()
    }
  })
})
