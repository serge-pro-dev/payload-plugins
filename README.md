# Payload plugins

[![CI](https://img.shields.io/github/actions/workflow/status/serge-pro-dev/payload-plugins/ci.yml?branch=main&label=CI&logo=github)](https://github.com/serge-pro-dev/payload-plugins/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/github/license/serge-pro-dev/payload-plugins?color=blue)](./LICENSE)
[![Payload](https://img.shields.io/badge/Payload-4%20beta-ffa600?logo=payloadcms&logoColor=white)](https://payloadcms.com)
[![Languages](https://img.shields.io/badge/admin-EN%20%7C%20RU-2ea44f)](#requirements)

[![English](https://img.shields.io/badge/English-you%20are%20here-lightgrey)](./README.md) [![Русский](https://img.shields.io/badge/%D0%A0%D1%83%D1%81%D1%81%D0%BA%D0%B8%D0%B9-%D1%87%D0%B8%D1%82%D0%B0%D1%82%D1%8C-2ea44f)](./README.ru.md)

Plugins for [Payload CMS](https://payloadcms.com) 4 (beta) and Next.js: analytics and cookie
consent, notifications and CRM for form submissions, payments and delivery for an online shop.

Each plugin works on its own, so install only what you need. The code they have in common is in
`@serge-pro-dev/payload-plugins-shared`, which is installed automatically.

> Payload 4 is still in beta, so the packages are published as `0.1.0-beta.x`.

| Package | Version | What it does | Docs |
|---|---|---|---|
| [`payload-plugin-analytics`](./packages/analytics) | [![npm](https://img.shields.io/npm/v/@serge-pro-dev/payload-plugin-analytics/beta?label=npm)](https://www.npmjs.com/package/@serge-pro-dev/payload-plugin-analytics) | Google tag, your own scripts and pixels, UTM tags, set up in the admin panel | [en](./packages/analytics/README.md) · [ru](./packages/analytics/README.ru.md) |
| [`payload-plugin-consent`](./packages/consent) | [![npm](https://img.shields.io/npm/v/@serge-pro-dev/payload-plugin-consent/beta?label=npm)](https://www.npmjs.com/package/@serge-pro-dev/payload-plugin-consent) | Cookie banner, consent management, consent to personal data processing in forms | [en](./packages/consent/README.md) · [ru](./packages/consent/README.ru.md) |
| [`payload-plugin-telegram`](./packages/telegram) | [![npm](https://img.shields.io/npm/v/@serge-pro-dev/payload-plugin-telegram/beta?label=npm)](https://www.npmjs.com/package/@serge-pro-dev/payload-plugin-telegram) | A Telegram message for every form submission | [en](./packages/telegram/README.md) · [ru](./packages/telegram/README.ru.md) |
| [`payload-plugin-bitrix24`](./packages/bitrix24) | [![npm](https://img.shields.io/npm/v/@serge-pro-dev/payload-plugin-bitrix24/beta?label=npm)](https://www.npmjs.com/package/@serge-pro-dev/payload-plugin-bitrix24) | Form submissions as leads and deals in Bitrix24 | [en](./packages/bitrix24/README.md) · [ru](./packages/bitrix24/README.ru.md) |
| [`payload-plugin-email-queue`](./packages/email-queue) | [![npm](https://img.shields.io/npm/v/@serge-pro-dev/payload-plugin-email-queue/beta?label=npm)](https://www.npmjs.com/package/@serge-pro-dev/payload-plugin-email-queue) | Form emails sent in the background, with retries | [en](./packages/email-queue/README.md) · [ru](./packages/email-queue/README.ru.md) |
| [`payload-payment-yookassa`](./packages/payment-yookassa) | [![npm](https://img.shields.io/npm/v/@serge-pro-dev/payload-payment-yookassa/beta?label=npm)](https://www.npmjs.com/package/@serge-pro-dev/payload-payment-yookassa) | Accept payments with YooKassa: order created right after payment, 54-FZ receipts, stuck payment check | [en](./packages/payment-yookassa/README.md) · [ru](./packages/payment-yookassa/README.ru.md) |
| [`payload-ecommerce-delivery`](./packages/ecommerce-delivery) | [![npm](https://img.shields.io/npm/v/@serge-pro-dev/payload-ecommerce-delivery/beta?label=npm)](https://www.npmjs.com/package/@serge-pro-dev/payload-ecommerce-delivery) | Delivery for the shop: methods, prices, free delivery from an amount, countries | [en](./packages/ecommerce-delivery/README.md) · [ru](./packages/ecommerce-delivery/README.ru.md) |
| [`payload-plugins-shared`](./packages/shared) | [![npm](https://img.shields.io/npm/v/@serge-pro-dev/payload-plugins-shared/beta?label=npm)](https://www.npmjs.com/package/@serge-pro-dev/payload-plugins-shared) | Shared code, installed automatically | [form delivery](./packages/shared/DELIVERY.md) |

All packages are in the `@serge-pro-dev` scope.

## Install

Add the packages you need:

```bash
# analytics and cookie consent
pnpm add @serge-pro-dev/payload-plugin-analytics
pnpm add @serge-pro-dev/payload-plugin-consent

# form submissions (needs @payloadcms/plugin-form-builder)
pnpm add @serge-pro-dev/payload-plugin-telegram
pnpm add @serge-pro-dev/payload-plugin-bitrix24
pnpm add @serge-pro-dev/payload-plugin-email-queue

# online shop (needs @payloadcms/plugin-ecommerce)
pnpm add @serge-pro-dev/payload-payment-yookassa
pnpm add @serge-pro-dev/payload-ecommerce-delivery
```

Then add the plugin to `payload.config.ts` and run `pnpm payload generate:importmap` and
`pnpm payload generate:types`. The exact steps are in the README of each package.

## Requirements

- Payload `^4.0.0-beta.12`.
- Next.js 15+ and React 19 for the packages that render components (analytics, consent).
- Telegram, Bitrix24 and the email queue work with the form builder plugin
  (`@payloadcms/plugin-form-builder`).
- YooKassa and delivery work with the ecommerce plugin (`@payloadcms/plugin-ecommerce`).
- The admin panel texts are in English and Russian.

pnpm 11 does not install a new release during its first day (`minimumReleaseAge`). To install a
fresh version right away, add the package to `minimumReleaseAgeExclude` in `pnpm-workspace.yaml`.

## Development

```bash
pnpm install
pnpm build       # dist/ of every package (the plugins use the built shared package)
pnpm test        # unit tests of all packages
pnpm typecheck
```

To try a change in a real project, link the package (for example in the project's
`pnpm-workspace.yaml`: `overrides` with `link:../payload-plugins/packages/<name>`) and, for Next.js
Turbopack, let it read the folder outside the project (`turbopack.root`).

### Release

Releases are automatic (GitHub Actions, [changesets](https://github.com/changesets/changesets)):

1. Describe the change: `pnpm changeset` (choose the packages and the bump).
2. Push to `main`. A "chore: version packages" pull request appears with the new versions and changelogs.
3. Merge it. The workflow builds, tests and publishes the new versions to npm with the `beta` tag.

A package whose version is not on npm yet is published on the next push to `main`.
The workflow needs the `Automation` repository secret (an npm token with write access to the
`@serge-pro-dev` scope).

## License

[MIT](./LICENSE)
