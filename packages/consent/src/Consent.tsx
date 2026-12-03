import { getConsentSettings } from '@serge-pro-dev/payload-plugins-shared/consent/next'
import type { PayloadConfigInput } from '@serge-pro-dev/payload-plugins-shared/payload-config'

import { ConsentBanner } from './ConsentBanner.js'

/**
 * Server component: renders the banner and runtime. Place it once in the root
 * layout and pass the project's Payload config. Renders nothing when the mode
 * is "Off".
 *
 *   import config from '@payload-config'
 *   <Consent config={config} />
 */
export async function Consent({ config }: { config: PayloadConfigInput }) {
  const settings = await getConsentSettings(config)

  if (settings.mode === 'off') return null

  return <ConsentBanner settings={settings} />
}
