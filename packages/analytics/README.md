# @serge-pro-dev/payload-plugin-analytics

[Русская версия](./README.ru.md)

A Payload 4 global (**Analytics Settings**) that adds analytics to a Next.js site without code
changes: Google tags, your own scripts and pixels, and UTM attribution cookies. Every group of
scripts has a consent category that the consent plugin respects.

![Analytics Settings](https://raw.githubusercontent.com/serge-pro-dev/payload-plugins/main/packages/analytics/docs/banner.png)

## Install

```bash
pnpm add @serge-pro-dev/payload-plugin-analytics
```

```ts
// payload.config.ts
import { analyticsPlugin } from '@serge-pro-dev/payload-plugin-analytics'

plugins: [analyticsPlugin()]
```

```tsx
// src/app/(frontend)/layout.tsx  (the folder may be named (app) in some templates)
import config from '@payload-config'
import { Analytics, AnalyticsBody, AnalyticsHead } from '@serge-pro-dev/payload-plugin-analytics/rsc'
import { draftMode } from 'next/headers'

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { isEnabled } = await draftMode()

  return (
    <html>
      <head>{!isEnabled && <AnalyticsHead config={config} />}</head>
      <body>
        <Providers>
          {!isEnabled && <Analytics config={config} />}
          {children}
        </Providers>
        {!isEnabled && <AnalyticsBody config={config} />}
      </body>
    </html>
  )
}
```

`isEnabled` is Next.js draft mode (Payload live preview); the scripts are skipped there. Render
`{children}` only once. Then run `pnpm payload generate:types`.

| Component | Renders |
|---|---|
| `AnalyticsHead` | custom `<script>` tags placed in the head |
| `Analytics` | Google tag and the UTM writer |
| `AnalyticsBody` | custom `<script>` tags placed before `</body>` and all `<noscript>` blocks |

## Features

- **Google tag** in one field: `GTM-…` (Tag Manager), `G-…` (GA4), `GT-…` (Google tag) or
  `AW-…` (Google Ads). Use one ID; if GA4 already lives in Tag Manager, enter only the container.
- **Custom JavaScript**: paste provider snippets. `<script>` tags (inline and external, `data-*`
  attributes kept) go to `<head>` or before `</body>`; `<noscript>` fallbacks and tracking pixels
  always go to the end of `<body>`. Other markup is ignored.
- **UTM tracking**: writes the `utm_first_touch` / `utm_last_touch` cookies that the Telegram and
  Bitrix24 plugins read. Lifetime 1–365 days.
- **Consent categories**: each group (Google tag, custom scripts, UTM) can be *not required*,
  *analytics* or *marketing*. They wait for consent when the
  [consent plugin](https://github.com/serge-pro-dev/payload-plugins) runs in Notice or Opt-in
  mode; with the consent plugin missing or Off, scripts run as usual.

Scripts are rendered on the server and cached; saving the global revalidates the cache
(`revalidateTag('global_analytics')`). Nothing is rendered in Next.js draft mode.

## Security notes

- Custom JavaScript runs on every page for every visitor. Only users who can edit the global
  (any logged-in user) can change it, so give admin access carefully.
- The global is publicly readable (`read: () => true`) because the site reads it.
- Snippets are parsed with `parse5` on the server; max size 50 000 characters.

## Admin language

Labels and descriptions are available in English and Russian. Enable both in the project:
`i18n: { supportedLanguages: { en, ru } }`.

## Database

New global `analytics`. Development: schema push. Production: `pnpm payload migrate:create` and
`migrate`.

MIT
