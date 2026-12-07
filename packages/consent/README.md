# @serge-pro-dev/payload-plugin-consent

[![English](https://img.shields.io/badge/English-you%20are%20here-lightgrey)](./README.md) [![Русский](https://img.shields.io/badge/%D0%A0%D1%83%D1%81%D1%81%D0%BA%D0%B8%D0%B9-%D1%87%D0%B8%D1%82%D0%B0%D1%82%D1%8C-2ea44f)](./README.ru.md)

Cookie banner for a Next.js and Payload 4 site. The visitor chooses which cookies to allow, and
analytics scripts do not run without their consent. The settings are in **Consent Settings**
(menu group *Analytics*). The plugin is built first of all for sites in Russia and Belarus
(Notice mode); Opt-in mode and Google Consent Mode v2 suit the EU and the US.

> The default texts and the modes are mechanics, not legal advice. Have a lawyer
> review the texts and your policy.

![Consent Settings](https://raw.githubusercontent.com/serge-pro-dev/payload-plugins/main/packages/consent/docs/banner.png)

## Install

```bash
pnpm add @serge-pro-dev/payload-plugin-consent
```

```ts
// payload.config.ts: after formBuilderPlugin
import { consentPlugin } from '@serge-pro-dev/payload-plugin-consent'

plugins: [formBuilderPlugin(/* ... */), consentPlugin({ defaultLanguage: 'en' })]
```

```tsx
// src/app/(frontend)/layout.tsx
import config from '@payload-config'
import { Consent, ConsentHead } from '@serge-pro-dev/payload-plugin-consent/rsc'

<head>
  {/* Google Consent Mode defaults, before any Google tag */}
  <ConsentHead config={config} />
</head>
<body>
  ...
  {/* banner and runtime */}
  <Consent config={config} />
</body>
```

Then run `pnpm payload generate:importmap` and `pnpm payload generate:types`, open
**Analytics → Consent Settings**, choose a mode and save. Default is `Off`:
nothing changes until you switch it on.

## Modes

| Mode | Before a choice | Banner |
|---|---|---|
| Off | everything runs | none |
| Notice | everything runs, **Reject** stops it | shown until the visitor chooses |
| Opt-in | optional scripts do not run | shown until the visitor chooses |

Categories: *necessary* (always on), *analytics*, *marketing*. Raise **Consent
version** to ask everybody again.

## Banner options

- **Compact mode**: a minimal one-line pill ("We use cookies for analytics and
  ads. [Reject] [Manage] [Accept]") instead of the full card. It has its own
  texts in the *Texts* section (names start with "Compact banner"): text with a
  `{link}` marker (replaced by the policy link), link text and the accept
  button. Needs the policy URL for the link; without it the link text is shown
  as plain text.
- **Show reject button** / **Show manage button**: hide the buttons you do not
  want. Without *Manage*, visitors can still open the settings from
  `<ConsentSettingsLink>` in the footer. If both are hidden only *Accept* is
  left, which is not suitable for Opt-in on EU/US sites.

## What waits for consent

Scripts of the [analytics plugin](https://github.com/serge-pro-dev/payload-plugins)
(Google tag, custom JavaScript, UTM writer) have a category and are rendered
inert (`type="text/plain" data-consent-category="analytics"`) while the mode is
Notice or Opt-in; the browser runtime starts them once their category is
allowed. Any script of your own can use the same markup:

```html
<script type="text/plain" data-consent-category="marketing" data-src="https://example.com/pixel.js"></script>
```

- `<noscript>` pixels cannot wait for consent, so they should not be output
  while the mode is Notice or Opt-in.
- If the visitor withdraws analytics consent, the `utm_first_touch` cookie
  is removed. Cookies of third-party services cannot
  be removed from the page; scripts that already ran keep running until reload.

## Browser API

```ts
window.__consent.get()        // { analytics, marketing, decided }
window.__consent.set({ analytics: true })
window.__consent.acceptAll() / rejectAll() / open()
window.__consent.subscribe((state) => ...)
// events: 'consent:change' (detail = state), 'consent:open'
// dataLayer: { event: 'consent_update', consent_analytics, consent_marketing }
```

`<ConsentSettingsLink>Cookie settings</ConsentSettingsLink>` (client component,
`@serge-pro-dev/payload-plugin-consent/client`) reopens the dialog from the footer.

## Personal data consent in forms

The plugin adds a field type to the form builder: **Personal data consent**
(a required checkbox with a link). A form has it only if an editor adds it, so
it is off by default.

1. Register the component in the project's field map (one line, like any custom
   form-builder field):
   ```ts
   import { PersonalDataConsentField } from '@serge-pro-dev/payload-plugin-consent/client'

   export const fields = { /* ... */ personalDataConsent: PersonalDataConsentField }
   ```
2. The plugin must be listed after `formBuilderPlugin`.
3. In a form: *Add field → Personal data consent*; set the text, link text and URL.
   Defaults come from `consentPlugin({ personalData: { text, linkLabel, linkUrl, errorMessage } })`.

The visitor cannot send the form without ticking the box. The server checks it
again and refuses a submission without consent (message from the field). Every
accepted submission gets a read-only **Personal data consent** record, built on
the server from the form itself: consent given, server time, a short hash of
the wording (text + link) and a copy of the text and link. Whatever the browser
sends for that record is discarded. No IP address is stored.

The plugin provides the mechanics, not the legal documents: the consent text
and the page it links to must be prepared for your jurisdiction.

## Cookie

`consent` = `encodeURIComponent(JSON)` of
`{ v: 1, analytics, marketing, ts, version }`, `SameSite=Lax`, lifetime from the
settings. Readers must treat it as untrusted input: use `readConsentFromHeader()`
from `@serge-pro-dev/payload-plugins-shared/consent`.

## Styling

Plain CSS, imported by the banner itself; colors come from `--cc-*` variables
that fall back to shadcn-style tokens (`--popover`, `--foreground`, `--primary`,
...), so the banner follows the site theme. Tokens must be complete colors
(`oklch()`, `hsl()`, hex). Override any `--cc-*` variable to restyle it.

The visitor's choice is read in the browser after hydration, so pages stay
statically rendered; the banner appears just after load.

## Admin language

Labels and descriptions in the admin are available in English and Russian.
Enable both languages in the project: `i18n: { supportedLanguages: { en, ru } }`
(from `@payloadcms/translations/languages`). The texts shown to visitors are
separate (the texts of the global).

## Database

New global `consent` and the `personal_data_consent_*` columns of form
submissions. Development: schema push. Production: `pnpm payload migrate:create`
and `migrate`.

## Not yet

A site-wide consent log, localized banner texts, external CMPs (Klaro,
vanilla-cookieconsent) through the browser API.

MIT
