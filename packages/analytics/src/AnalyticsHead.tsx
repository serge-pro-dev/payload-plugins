import { getConsentSettings } from '@serge-pro-dev/payload-plugins-shared/consent/next'
import type { PayloadConfigInput } from '@serge-pro-dev/payload-plugins-shared/payload-config'

import { CustomScriptTags } from './CustomScriptTags.js'
import { getAnalyticsData } from './lib/getAnalyticsData.js'

/**
 * Custom scripts with "Head" placement. Render inside <head> and pass the
 * project's Payload config: <AnalyticsHead config={config} />
 */
export async function AnalyticsHead({ config }: { config: PayloadConfigInput }) {
  const [{ customScripts }, { mode }] = await Promise.all([
    getAnalyticsData(config),
    getConsentSettings(config),
  ])

  if (customScripts.head.length === 0) return null

  return (
    <CustomScriptTags
      category={mode === 'off' ? null : customScripts.category}
      scripts={customScripts.head}
    />
  )
}
