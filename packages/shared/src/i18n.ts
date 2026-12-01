/**
 * Admin UI texts of the plugins. Payload accepts a label or a description as an
 * object keyed by language; it shows the one of the admin's language and falls
 * back to `fallbackLanguage` (en). Plugins keep their texts next to the fields,
 * so nothing has to be registered in the project config except the languages.
 */
export type Localized = { en: string; ru: string }

export const l = (en: string, ru: string): Localized => ({ en, ru })

/** The shared menu group of Analytics, Consent Settings and the integrations. */
export const ANALYTICS_GROUP: Localized = l('Analytics', 'Аналитика')

/** Pick a text by the admin language (custom admin components). */
export const pick = (texts: Localized, language: string | undefined): string =>
  (language && language in texts ? texts[language as keyof Localized] : undefined) ?? texts.en
