/**
 * Browser runtime of the consent contract. Import it from client components
 * or inline the output of getConsentDefaultScript(); it must not run on the server.
 */
import {
  CONSENT_COOKIE,
  GATE_ATTRIBUTE,
  createConsentState,
  effectiveConsent,
  hasCurrentDecision,
  isConsentCategory,
  readConsentFromHeader,
  serializeConsent,
  type ConsentChoice,
  type ConsentMode,
  type ConsentState,
} from './contract.js'

export type ConsentRuntimeConfig = {
  mode: ConsentMode
  version: number
  cookieLifetimeDays: number
  /** Send Google Consent Mode v2 updates. */
  googleConsentMode: boolean
  cookieName?: string
}

export type ConsentSnapshot = ConsentChoice & {
  /** The visitor made a choice under the current consent version. */
  decided: boolean
}

export type ConsentApi = {
  get: () => ConsentSnapshot
  set: (choice: Partial<ConsentChoice>) => void
  acceptAll: () => void
  rejectAll: () => void
  /** Asks the banner to open the settings dialog. */
  open: () => void
  subscribe: (listener: (snapshot: ConsentSnapshot) => void) => () => void
}

declare global {
  interface Window {
    __consent?: ConsentApi
    dataLayer?: unknown[]
  }
}

export const CONSENT_CHANGE_EVENT = 'consent:change'
export const CONSENT_OPEN_EVENT = 'consent:open'

// Written by the UTM writer (shared/utm). It counts as "analytics".
// utm_last_touch was written by earlier versions; it is removed too if a visitor still has it.
const UTM_COOKIES = ['utm_first_touch', 'utm_last_touch']

const writeCookie = (name: string, value: string, days: number) => {
  const secure = window.location.protocol === 'https:' ? '; Secure' : ''

  document.cookie = `${name}=${value}; Max-Age=${Math.round(days * 86400)}; Path=/; SameSite=Lax${secure}`
}

const deleteCookie = (name: string) => {
  document.cookie = `${name}=; Max-Age=0; Path=/; SameSite=Lax`
}

/** Turns inert <script data-consent-category> tags into real ones, once, in document order. */
export const activateScripts = (choice: ConsentChoice) => {
  const nodes = document.querySelectorAll<HTMLScriptElement>(
    `script[${GATE_ATTRIBUTE}]:not([data-consent-done])`,
  )

  nodes.forEach((node) => {
    const category = node.getAttribute(GATE_ATTRIBUTE)

    if (!isConsentCategory(category) || !choice[category]) return

    node.setAttribute('data-consent-done', '')

    const script = document.createElement('script')

    for (const { name, value } of Array.from(node.attributes)) {
      if (['id', 'type', 'data-type', 'data-consent-done', GATE_ATTRIBUTE].includes(name)) continue

      script.setAttribute(name === 'data-src' ? 'src' : name, value)
    }

    const originalType = node.getAttribute('data-type')

    if (originalType) script.type = originalType

    // Dynamically inserted external scripts are async; keep document order unless the author asked for async.
    if (script.hasAttribute('src') && !node.hasAttribute('async') && !node.hasAttribute('defer')) {
      script.async = false
    }

    script.text = node.textContent ?? ''

    document.head.appendChild(script)
  })
}

const pushGoogleConsentUpdate = (choice: ConsentChoice) => {
  window.dataLayer = window.dataLayer || []

  // gtag() pushes the `arguments` object, not an array.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  function gtag(..._args: unknown[]) {
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer!.push(arguments)
  }

  const marketing = choice.marketing ? 'granted' : 'denied'

  gtag('consent', 'update', {
    analytics_storage: choice.analytics ? 'granted' : 'denied',
    ad_storage: marketing,
    ad_user_data: marketing,
    ad_personalization: marketing,
  })
}

/**
 * Creates (once per page) the consent runtime and publishes it as window.__consent.
 * Activates the scripts that are already allowed.
 */
export const initConsent = (config: ConsentRuntimeConfig): ConsentApi => {
  if (window.__consent) return window.__consent

  const cookieName = config.cookieName ?? CONSENT_COOKIE
  const listeners = new Set<(snapshot: ConsentSnapshot) => void>()

  let state: ConsentState | null = readConsentFromHeader(document.cookie, cookieName)

  const choice = () => effectiveConsent(config.mode, state, config.version)
  const decided = () => hasCurrentDecision(state, config.version)
  const snapshot = (): ConsentSnapshot => ({ ...choice(), decided: decided() })

  let previous = choice()

  const apply = (initial: boolean) => {
    const current = choice()

    activateScripts(current)

    // Before the first decision the head script already set the defaults.
    if (!initial || decided()) {
      if (config.googleConsentMode) pushGoogleConsentUpdate(current)

      window.dataLayer = window.dataLayer || []
      window.dataLayer.push({
        event: 'consent_update',
        consent_analytics: current.analytics,
        consent_marketing: current.marketing,
      })
    }

    // Withdrawn analytics consent: our own attribution cookies go away.
    // Cookies of third-party services cannot be removed from here.
    if (!initial && previous.analytics && !current.analytics) {
      UTM_COOKIES.forEach(deleteCookie)
    }

    previous = current

    const detail = snapshot()

    listeners.forEach((listener) => listener(detail))
    window.dispatchEvent(new CustomEvent(CONSENT_CHANGE_EVENT, { detail }))
  }

  const set = (partial: Partial<ConsentChoice>) => {
    state = createConsentState({ ...choice(), ...partial }, config.version)

    writeCookie(cookieName, serializeConsent(state), config.cookieLifetimeDays)
    apply(false)
  }

  const api: ConsentApi = {
    get: snapshot,
    set,
    acceptAll: () => set({ analytics: true, marketing: true }),
    rejectAll: () => set({ analytics: false, marketing: false }),
    open: () => window.dispatchEvent(new CustomEvent(CONSENT_OPEN_EVENT)),
    subscribe: (listener) => {
      listeners.add(listener)

      return () => {
        listeners.delete(listener)
      }
    },
  }

  window.__consent = api

  apply(true)

  return api
}

/**
 * Inline script for <head>. Sets Google Consent Mode defaults from the stored
 * choice before any Google tag runs. Notice mode starts granted, opt-in denied.
 */
export const getConsentDefaultScript = ({
  mode,
  version,
  cookieName = CONSENT_COOKIE,
}: {
  mode: ConsentMode
  version: number
  cookieName?: string
}): string => {
  const base = mode === 'notice'

  return `(function(){var a=${base},m=${base};try{var n=${JSON.stringify(`${cookieName}=`)},p=document.cookie.split('; ');for(var i=0;i<p.length;i++){if(p[i].indexOf(n)===0){var s=JSON.parse(decodeURIComponent(p[i].slice(n.length)));if(s&&s.v===1&&s.version===${Number(version)}){a=s.analytics===true;m=s.marketing===true}break}}}catch(e){}window.dataLayer=window.dataLayer||[];function g(){dataLayer.push(arguments)}g('consent','default',{analytics_storage:a?'granted':'denied',ad_storage:m?'granted':'denied',ad_user_data:m?'granted':'denied',ad_personalization:m?'granted':'denied',wait_for_update:500})})();`
}
