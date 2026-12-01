/**
 * Consent contract v1: category names, cookie shape and the rules that decide
 * what is allowed. Pure functions, no browser or server APIs, so the same code
 * runs in hooks, server components and the browser.
 */

export const CONSENT_COOKIE = 'consent'

// Used by the plugin config and by the server readers.
export const CONSENT_GLOBAL_SLUG = 'consent'
export const CONSENT_CACHE_TAG = 'global_consent'

export const CONSENT_POSITIONS = ['bottom', 'bottom-left', 'bottom-right'] as const
export type ConsentPosition = (typeof CONSENT_POSITIONS)[number]

export const CONSENT_CATEGORIES = ['analytics', 'marketing'] as const
export type ConsentCategory = (typeof CONSENT_CATEGORIES)[number]

/**
 * off     – no banner, nothing is blocked.
 * notice  – scripts run at once, the banner informs and lets the visitor decline.
 * optin   – nothing optional runs before the visitor agrees.
 */
export const CONSENT_MODES = ['off', 'notice', 'optin'] as const
export type ConsentMode = (typeof CONSENT_MODES)[number]

/** Attribute that marks an inert <script> which waits for a category. */
export const GATE_ATTRIBUTE = 'data-consent-category'

export type ConsentChoice = Record<ConsentCategory, boolean>

export type ConsentState = ConsentChoice & {
  v: 1
  /** Unix time (ms) of the decision. */
  ts: number
  /** Consent version of the settings at the time of the decision. */
  version: number
}

export const isConsentMode = (value: unknown): value is ConsentMode =>
  typeof value === 'string' && (CONSENT_MODES as readonly string[]).includes(value)

export const isConsentCategory = (value: unknown): value is ConsentCategory =>
  typeof value === 'string' && (CONSENT_CATEGORIES as readonly string[]).includes(value)

/** The cookie is set by the browser, so it is untrusted input. */
export const sanitizeConsent = (value: unknown): ConsentState | null => {
  if (!value || typeof value !== 'object') return null

  const raw = value as Record<string, unknown>

  if (raw.v !== 1) return null

  const version = Number(raw.version)
  const ts = Number(raw.ts)

  if (!Number.isInteger(version) || version < 1) return null

  return {
    v: 1,
    analytics: raw.analytics === true,
    marketing: raw.marketing === true,
    ts: Number.isFinite(ts) && ts > 0 ? ts : 0,
    version,
  }
}

export const parseConsentCookie = (raw: string | null | undefined): ConsentState | null => {
  if (!raw || raw.length > 600) return null

  try {
    return sanitizeConsent(JSON.parse(decodeURIComponent(raw)))
  } catch {
    return null
  }
}

export const serializeConsent = (state: ConsentState): string =>
  encodeURIComponent(JSON.stringify(state))

export const createConsentState = (
  choice: ConsentChoice,
  version: number,
  now: number = Date.now(),
): ConsentState => ({
  v: 1,
  analytics: choice.analytics,
  marketing: choice.marketing,
  ts: now,
  version,
})

/** A decision made under an older consent version does not count any more. */
export const hasCurrentDecision = (state: ConsentState | null, version: number): state is ConsentState =>
  Boolean(state) && state!.version === version

/** True when the banner has to be shown. */
export const needsDecision = (
  mode: ConsentMode,
  state: ConsentState | null,
  version: number,
): boolean => mode !== 'off' && !hasCurrentDecision(state, version)

/** What is allowed right now. Before a decision: notice allows, opt-in denies. */
export const effectiveConsent = (
  mode: ConsentMode,
  state: ConsentState | null,
  version: number,
): ConsentChoice => {
  if (mode === 'off') return { analytics: true, marketing: true }

  if (hasCurrentDecision(state, version)) {
    return { analytics: state.analytics, marketing: state.marketing }
  }

  const allowed = mode === 'notice'

  return { analytics: allowed, marketing: allowed }
}

/** Server side: read the decision from a Cookie header. */
export const readConsentFromHeader = (
  cookieHeader: string | null | undefined,
  cookieName: string = CONSENT_COOKIE,
): ConsentState | null => {
  if (!cookieHeader) return null

  for (const part of cookieHeader.split(';')) {
    const index = part.indexOf('=')

    if (index === -1) continue

    if (part.slice(0, index).trim() === cookieName) {
      return parseConsentCookie(part.slice(index + 1).trim())
    }
  }

  return null
}
