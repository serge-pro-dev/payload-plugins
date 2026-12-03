/**
 * Google tag identifiers accepted by the Analytics settings.
 * Plain module without server-only imports: it is also used by field
 * validators, which are bundled for the admin panel.
 *
 *   GTM-XXXXXXX     Google Tag Manager container
 *   G-XXXXXXXXXX    Google Analytics 4 measurement ID
 *   GT-XXXXXXX      Google tag
 *   AW-XXXXXXXXX    Google Ads
 */
export const GOOGLE_TAG_ID_PATTERN = /^(?:GTM|GT|G|AW)-[A-Z0-9]+$/

export const GOOGLE_TAG_ID_ERROR =
  'Enter a valid ID: GTM-XXXXXXX, G-XXXXXXXXXX, GT-XXXXXXX or AW-XXXXXXXXX'

export type GoogleTagKind = 'gtm' | 'gtag'

/** "gtm" loads gtm.js (+ noscript iframe), "gtag" loads gtag.js. Null if the ID is invalid. */
export const getGoogleTagKind = (id: string): GoogleTagKind | null => {
  if (!GOOGLE_TAG_ID_PATTERN.test(id)) return null

  return id.startsWith('GTM-') ? 'gtm' : 'gtag'
}
