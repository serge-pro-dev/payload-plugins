import type { ConsentLanguage } from '@serge-pro-dev/payload-plugins-shared/consent'

/**
 * Parts of the "Personal data consent" form field that are safe to import in
 * the browser (no Node APIs). Server code lives in personalData.ts.
 */
export const PERSONAL_DATA_BLOCK_SLUG = 'personalDataConsent'
export const PERSONAL_DATA_FIELD_NAME = 'personalDataConsent'

export type PersonalDataTexts = {
  text: string
  linkLabel: string
  linkUrl: string
  errorMessage: string
}

export const PERSONAL_DATA_DEFAULTS: Record<ConsentLanguage, PersonalDataTexts> = {
  ru: {
    text: 'Я согласен на обработку персональных данных',
    linkLabel: 'Условия обработки',
    linkUrl: '',
    errorMessage: 'Необходимо согласие на обработку персональных данных',
  },
  en: {
    text: 'I agree to the processing of my personal data',
    linkLabel: 'Privacy policy',
    linkUrl: '',
    errorMessage: 'Consent to the processing of personal data is required',
  },
}

/** The field block as stored in a form document. */
export type PersonalDataBlock = Partial<PersonalDataTexts> & {
  blockType: string
  name?: string
}

/** A checkbox value arrives as a boolean (or the string "true" after storage). */
export const isConsentValue = (value: unknown): boolean => value === true || value === 'true'

/** The consent field of a form, or null when the form has none. */
export const findPersonalDataBlock = (form: unknown): PersonalDataBlock | null => {
  const fields = (form as { fields?: unknown } | null | undefined)?.fields

  if (!Array.isArray(fields)) return null

  const block = fields.find(
    (field) => (field as { blockType?: unknown } | null)?.blockType === PERSONAL_DATA_BLOCK_SLUG,
  )

  return (block as PersonalDataBlock | undefined) ?? null
}
