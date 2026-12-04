import type { ConsentCategory } from '@serge-pro-dev/payload-plugins-shared/consent'
import type { PayloadConfigInput } from '@serge-pro-dev/payload-plugins-shared/payload-config'
import { unstable_cache } from 'next/cache.js'
import { getPayload } from 'payload'

import { ANALYTICS_CACHE_TAG, ANALYTICS_GLOBAL_SLUG } from './constants.js'
import { getGoogleTagKind, type GoogleTagKind } from './googleTagId.js'
import { parseSnippet, type SnippetScript } from './parseSnippet.js'

export type GoogleTag = {
  kind: GoogleTagKind
  id: string
}

export type AnalyticsData = {
  googleTag: GoogleTag | null
  /** Consent category the Google tag waits for, null = not required. */
  googleTagCategory: ConsentCategory | null
  enableUTM: boolean
  utmCategory: ConsentCategory | null
  cookieLifetimeDays: number
  customScripts: {
    category: ConsentCategory | null
    head: SnippetScript[]
    body: SnippetScript[]
    /** <noscript> blocks are always rendered in <body>: pixels (<img>) are not valid in <head>. */
    noscript: string[]
  }
}

const DEFAULT_COOKIE_LIFETIME_DAYS = 60

// Missing values (settings saved before consent existed) mean "analytics":
// they only take effect when the Consent mode is turned on.
const toCategory = (value: unknown): ConsentCategory | null =>
  value === 'none' ? null : value === 'marketing' ? 'marketing' : 'analytics'

const EMPTY: AnalyticsData = {
  googleTag: null,
  googleTagCategory: 'analytics',
  enableUTM: false,
  utmCategory: null,
  cookieLifetimeDays: DEFAULT_COOKIE_LIFETIME_DAYS,
  customScripts: { category: 'analytics', head: [], body: [], noscript: [] },
}

const loadAnalyticsData = async (config: PayloadConfigInput): Promise<AnalyticsData> => {
  try {
    const payload = await getPayload({ config })

    const settings = (await payload.findGlobal({
      slug: ANALYTICS_GLOBAL_SLUG as never,
      depth: 0,
      overrideAccess: true,
    })) as Record<string, unknown>

    // Google tag (GTM / GA4 / Google tag / Google Ads)
    const candidateId =
      settings.enableGTM && typeof settings.gtmContainerId === 'string'
        ? settings.gtmContainerId.trim().toUpperCase()
        : ''

    const kind = candidateId ? getGoogleTagKind(candidateId) : null
    const googleTag: GoogleTag | null = kind ? { kind, id: candidateId } : null

    // UTM cookies
    const requestedLifetime = Number(settings.cookieLifetime)
    const cookieLifetimeDays =
      Number.isInteger(requestedLifetime) && requestedLifetime >= 1 && requestedLifetime <= 365
        ? requestedLifetime
        : DEFAULT_COOKIE_LIFETIME_DAYS

    // Custom scripts: parsed once per cache fill, not on every request.
    const customScripts: AnalyticsData['customScripts'] = {
      category: toCategory(settings.customScriptsCategory),
      head: [],
      body: [],
      noscript: [],
    }

    if (settings.enableCustomScripts) {
      const { scripts, noscripts, ignoredTags } = parseSnippet(
        typeof settings.customJavaScript === 'string' ? settings.customJavaScript : null,
      )

      if (ignoredTags.length > 0) {
        payload.logger.warn(
          `Analytics: custom snippet contains tags other than <script>/<noscript> that are ignored: ${ignoredTags.join(', ')}`,
        )
      }

      if (settings.customJavaScriptPlacement === 'head') {
        customScripts.head = scripts
      } else {
        customScripts.body = scripts
      }

      customScripts.noscript = noscripts
    }

    return {
      googleTag,
      googleTagCategory: toCategory(settings.googleTagCategory),
      // UTM tracking is opt-in: a missing value means off, and a missing category means "not required".
      enableUTM: settings.enableUTM === true,
      utmCategory: toCategory(settings.utmCategory ?? 'none'),
      cookieLifetimeDays,
      customScripts,
    }
  } catch {
    // The global does not exist (plugin not installed) or the database is unreachable.
    return EMPTY
  }
}

/**
 * Cached, normalized analytics settings.
 * Invalidated by the `global_analytics` tag (see hooks/revalidateAnalytics.ts),
 * the same tag convention that getCachedGlobal uses.
 *
 * The config is passed in by the project (`import config from '@payload-config'`)
 * because a package cannot import it itself.
 */
export const getAnalyticsData = (config: PayloadConfigInput): Promise<AnalyticsData> =>
  unstable_cache(() => loadAnalyticsData(config), ['analytics-data'], {
    tags: [ANALYTICS_CACHE_TAG],
  })()
