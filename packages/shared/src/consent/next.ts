import { unstable_cache } from 'next/cache.js'
import { getPayload } from 'payload'

import type { PayloadConfigInput } from '../payload-config.js'
import {
  CONSENT_CACHE_TAG,
  CONSENT_GLOBAL_SLUG,
  CONSENT_POSITIONS,
  isConsentMode,
  type ConsentMode,
  type ConsentPosition,
} from './contract.js'
import { resolveTexts, type ConsentTexts } from './texts.js'

export type ConsentSettings = {
  mode: ConsentMode
  version: number
  cookieLifetimeDays: number
  showRejectButton: boolean
  showManageButton: boolean
  /** One-line pill instead of the full card. */
  compact: boolean
  googleConsentMode: boolean
  position: ConsentPosition
  policyUrl: string
  texts: ConsentTexts
}

const DEFAULT_COOKIE_LIFETIME_DAYS = 180

const OFF: ConsentSettings = {
  mode: 'off',
  version: 1,
  cookieLifetimeDays: DEFAULT_COOKIE_LIFETIME_DAYS,
  showRejectButton: true,
  showManageButton: true,
  compact: false,
  googleConsentMode: true,
  position: 'bottom',
  policyUrl: '',
  texts: resolveTexts(null),
}

const loadConsentSettings = async (config: PayloadConfigInput): Promise<ConsentSettings> => {
  try {
    const payload = await getPayload({ config })

    // The global exists only when the consent plugin is installed.
    const settings = (await payload.findGlobal({
      slug: CONSENT_GLOBAL_SLUG as never,
      depth: 0,
      overrideAccess: true,
    })) as Record<string, unknown>

    const version = Number(settings.version)
    const lifetime = Number(settings.cookieLifetime)
    const position = settings.position as ConsentPosition

    return {
      mode: isConsentMode(settings.mode) ? settings.mode : 'off',
      version: Number.isInteger(version) && version >= 1 ? version : 1,
      cookieLifetimeDays:
        Number.isInteger(lifetime) && lifetime >= 1 && lifetime <= 365
          ? lifetime
          : DEFAULT_COOKIE_LIFETIME_DAYS,
      showRejectButton: settings.showRejectButton !== false,
      showManageButton: settings.showManageButton !== false,
      compact: settings.compact === true,
      googleConsentMode: settings.googleConsentMode !== false,
      position: CONSENT_POSITIONS.includes(position) ? position : 'bottom',
      policyUrl: typeof settings.policyUrl === 'string' ? settings.policyUrl.trim() : '',
      texts: resolveTexts(settings.texts as Partial<ConsentTexts> | undefined),
    }
  } catch {
    return OFF
  }
}

/**
 * Cached consent settings for server components. Returns mode "off" when the
 * consent plugin is not installed. Invalidated by the `global_consent` tag.
 *
 * The config is passed in by the project (`import config from '@payload-config'`)
 * because a package cannot import it itself. The cache entry is the same for
 * every call: it is keyed by the key parts below, not by the function.
 */
export const getConsentSettings = (config: PayloadConfigInput): Promise<ConsentSettings> =>
  unstable_cache(() => loadConsentSettings(config), ['consent-settings'], {
    tags: [CONSENT_CACHE_TAG],
  })()
