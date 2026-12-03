import { getConsentDefaultScript } from '@serge-pro-dev/payload-plugins-shared/consent/client'
import { getConsentSettings } from '@serge-pro-dev/payload-plugins-shared/consent/next'
import type { PayloadConfigInput } from '@serge-pro-dev/payload-plugins-shared/payload-config'

/**
 * Server component for <head>, before any Google tag. Sets Google Consent Mode
 * defaults from the visitor's stored choice. Renders nothing when consent is off.
 *
 *   <ConsentHead config={config} />
 */
export async function ConsentHead({ config }: { config: PayloadConfigInput }) {
  const { mode, version, googleConsentMode } = await getConsentSettings(config)

  if (mode === 'off' || !googleConsentMode) return null

  return (
    <script
      dangerouslySetInnerHTML={{ __html: getConsentDefaultScript({ mode, version }) }}
      id="consent-default"
    />
  )
}
