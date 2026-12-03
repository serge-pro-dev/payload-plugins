import { GATE_ATTRIBUTE, type ConsentCategory } from '@serge-pro-dev/payload-plugins-shared/consent'
import { getConsentSettings } from '@serge-pro-dev/payload-plugins-shared/consent/next'
import type { PayloadConfigInput } from '@serge-pro-dev/payload-plugins-shared/payload-config'
import { getUtmTrackerScript } from '@serge-pro-dev/payload-plugins-shared/utm'
import { UtmTracker } from '@serge-pro-dev/payload-plugins-shared/utm/next'
import Script from 'next/script.js'

import { getAnalyticsData } from './lib/getAnalyticsData.js'

const gtmLoader = (id: string) => `
  (function(w,d,s,l,i){
    w[l]=w[l]||[];
    w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});
    var f=d.getElementsByTagName(s)[0],
    j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';
    j.async=true;
    j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;
    f.parentNode.insertBefore(j,f);
  })(window,document,'script','dataLayer','${id}');
`

const gtagInit = (id: string) => `
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
  gtag('config', '${id}');
`

/**
 * Google tag (GTM, GA4, Google tag, Google Ads) and UTM attribution cookies.
 * Custom scripts are rendered separately by AnalyticsHead / AnalyticsBody.
 * Pass the project's Payload config: <Analytics config={config} />
 *
 * With Consent Settings mode Notice or Opt-in, scripts with a consent category
 * are rendered inert (type="text/plain") and started by the consent runtime
 * once the category is allowed. With mode Off they run as before.
 */
export async function Analytics({ config }: { config: PayloadConfigInput }) {
  const [{ googleTag, googleTagCategory, enableUTM, utmCategory, cookieLifetimeDays }, consent] =
    await Promise.all([getAnalyticsData(config), getConsentSettings(config)])

  const gate = (category: ConsentCategory | null): ConsentCategory | null =>
    consent.mode === 'off' ? null : category

  const googleGate = gate(googleTagCategory)
  const utmGate = gate(utmCategory)

  return (
    <>
      {/* Google Tag Manager */}
      {googleTag?.kind === 'gtm' &&
        (googleGate ? (
          // The <noscript> iframe is left out: it cannot wait for consent.
          <script
            {...{ [GATE_ATTRIBUTE]: googleGate }}
            dangerouslySetInnerHTML={{ __html: gtmLoader(googleTag.id) }}
            id="google-tag-manager"
            type="text/plain"
          />
        ) : (
          <>
            <Script
              dangerouslySetInnerHTML={{ __html: gtmLoader(googleTag.id) }}
              id="google-tag-manager"
              strategy="afterInteractive"
            />

            <noscript>
              <iframe
                height="0"
                src={`https://www.googletagmanager.com/ns.html?id=${googleTag.id}`}
                style={{ display: 'none', visibility: 'hidden' }}
                title="Google Tag Manager"
                width="0"
              />
            </noscript>
          </>
        ))}

      {/* gtag.js: GA4 (G-), Google tag (GT-), Google Ads (AW-) */}
      {googleTag?.kind === 'gtag' &&
        (googleGate ? (
          <>
            <script
              {...{ [GATE_ATTRIBUTE]: googleGate }}
              data-src={`https://www.googletagmanager.com/gtag/js?id=${googleTag.id}`}
              id="google-tag-src"
              type="text/plain"
            />
            <script
              {...{ [GATE_ATTRIBUTE]: googleGate }}
              dangerouslySetInnerHTML={{ __html: gtagInit(googleTag.id) }}
              id="google-tag-init"
              type="text/plain"
            />
          </>
        ) : (
          <>
            <Script
              id="google-tag-src"
              src={`https://www.googletagmanager.com/gtag/js?id=${googleTag.id}`}
              strategy="afterInteractive"
            />
            <Script
              dangerouslySetInnerHTML={{ __html: gtagInit(googleTag.id) }}
              id="google-tag-init"
              strategy="afterInteractive"
            />
          </>
        ))}

      {/* UTM attribution cookies (shared contract, see @serge-pro-dev/payload-plugins-shared/utm) */}
      {enableUTM &&
        (utmGate ? (
          <script
            {...{ [GATE_ATTRIBUTE]: utmGate }}
            dangerouslySetInnerHTML={{ __html: getUtmTrackerScript({ cookieLifetimeDays }) }}
            id="utm-attribution"
            type="text/plain"
          />
        ) : (
          <UtmTracker cookieLifetimeDays={cookieLifetimeDays} />
        ))}
    </>
  )
}
