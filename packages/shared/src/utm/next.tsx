import Script from 'next/script.js'

import { getUtmTrackerScript, type UtmTrackerOptions } from './client.js'

/**
 * Next.js server component. Add it once to the root layout to write the UTM
 * attribution cookies. It does not need any other plugin or CMS settings.
 *
 *   <UtmTracker cookieLifetimeDays={60} />
 */
export function UtmTracker(props: UtmTrackerOptions) {
  return (
    <Script id="utm-attribution" strategy="afterInteractive">
      {getUtmTrackerScript(props)}
    </Script>
  )
}
