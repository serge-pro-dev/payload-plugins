import { getConsentSettings } from '@serge-pro-dev/payload-plugins-shared/consent/next'
import type { PayloadConfigInput } from '@serge-pro-dev/payload-plugins-shared/payload-config'

import { CustomNoscriptTags, CustomScriptTags } from './CustomScriptTags.js'
import { getAnalyticsData } from './lib/getAnalyticsData.js'

/**
 * Custom scripts with "Before </body>" placement, plus all <noscript> blocks.
 * Render as the last child of <body>: <AnalyticsBody config={config} />
 */
export async function AnalyticsBody({ config }: { config: PayloadConfigInput }) {
  const [{ customScripts }, { mode }] = await Promise.all([
    getAnalyticsData(config),
    getConsentSettings(config),
  ])

  if (customScripts.body.length === 0 && customScripts.noscript.length === 0) return null

  const category = mode === 'off' ? null : customScripts.category

  return (
    <>
      <CustomScriptTags category={category} scripts={customScripts.body} />
      {/* A <noscript> pixel cannot wait for consent: not output while consent is active. */}
      {!category && <CustomNoscriptTags noscripts={customScripts.noscript} />}
    </>
  )
}
