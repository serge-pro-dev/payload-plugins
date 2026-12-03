import type { Plugin } from 'payload'

import { createAnalyticsGlobal } from './config.js'

export { ANALYTICS_CACHE_TAG, ANALYTICS_GLOBAL_SLUG } from './lib/constants.js'
export { getGoogleTagKind, type GoogleTagKind } from './lib/googleTagId.js'

/**
 * Adds the "Analytics Settings" global: Google tag, custom scripts and pixels,
 * UTM attribution cookies. Render <AnalyticsHead />, <Analytics /> and
 * <AnalyticsBody /> (from `@serge-pro-dev/payload-plugin-analytics/rsc`) in the
 * root layout.
 */
export const analyticsPlugin = (): Plugin => (incomingConfig) => ({
  ...incomingConfig,
  globals: [...(incomingConfig.globals || []), createAnalyticsGlobal()],
})
