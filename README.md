# Payload plugins

[Русская версия](./README.ru.md)

Plugins for [Payload CMS](https://payloadcms.com) 4 (beta) and Next.js, by [serge-pro-dev](https://github.com/serge-pro-dev).
They work on their own and do not depend on each other; they share only small
contracts (UTM cookies, consent cookie) through one helper package.

> Payload 4 is in beta, so the plugins are published as `0.1.0-beta.x` for now.

| Package | What it does | Docs |
|---|---|---|
| [`@serge-pro-dev/payload-plugin-analytics`](https://www.npmjs.com/package/@serge-pro-dev/payload-plugin-analytics) | Google tag, custom scripts and pixels, UTM cookies | [en](./packages/analytics/README.md) · [ru](./packages/analytics/README.ru.md) |
| [`@serge-pro-dev/payload-plugin-consent`](https://www.npmjs.com/package/@serge-pro-dev/payload-plugin-consent) | Cookie banner, consent control, personal data consent in forms | [en](./packages/consent/README.md) · [ru](./packages/consent/README.ru.md) |
| [`@serge-pro-dev/payload-plugin-telegram`](https://www.npmjs.com/package/@serge-pro-dev/payload-plugin-telegram) | Telegram notifications for form submissions | [en](./packages/telegram/README.md) · [ru](./packages/telegram/README.ru.md) |
| [`@serge-pro-dev/payload-plugin-bitrix24`](https://www.npmjs.com/package/@serge-pro-dev/payload-plugin-bitrix24) | Bitrix24 CRM leads and deals from form submissions | [en](./packages/bitrix24/README.md) · [ru](./packages/bitrix24/README.ru.md) |
| [`@serge-pro-dev/payload-plugin-email-queue`](https://www.npmjs.com/package/@serge-pro-dev/payload-plugin-email-queue) | Form builder emails through Payload Jobs | [en](./packages/email-queue/README.md) · [ru](./packages/email-queue/README.ru.md) |
| [`@serge-pro-dev/payload-payment-yookassa`](https://www.npmjs.com/package/@serge-pro-dev/payload-payment-yookassa) | YooKassa payment adapter for `@payloadcms/plugin-ecommerce`: 54-FZ receipts, webhook creates the order | [en](./packages/payment-yookassa/README.md) · [ru](./packages/payment-yookassa/README.ru.md) |
| [`@serge-pro-dev/payload-ecommerce-delivery`](https://www.npmjs.com/package/@serge-pro-dev/payload-ecommerce-delivery) | Optional delivery for the shop: methods, prices, free-delivery threshold | [en](./packages/ecommerce-delivery/README.md) · [ru](./packages/ecommerce-delivery/README.ru.md) |
| [`@serge-pro-dev/payload-plugins-shared`](https://www.npmjs.com/package/@serge-pro-dev/payload-plugins-shared) | Shared helpers, installed automatically | [form delivery](./packages/shared/DELIVERY.md) |

## Install

Install only what the project needs. The shared package comes with them automatically.

```bash
pnpm add @serge-pro-dev/payload-plugin-analytics
pnpm add @serge-pro-dev/payload-plugin-consent
pnpm add @serge-pro-dev/payload-plugin-telegram
pnpm add @serge-pro-dev/payload-plugin-bitrix24
pnpm add @serge-pro-dev/payload-plugin-email-queue
# online shop (with @payloadcms/plugin-ecommerce)
pnpm add @serge-pro-dev/payload-payment-yookassa
pnpm add @serge-pro-dev/payload-ecommerce-delivery
```

Then add the plugin to `payload.config.ts` and run `pnpm payload generate:importmap` and
`pnpm payload generate:types`. Each package README has the exact steps.

Requirements: Payload `^4.0.0-beta.12`, Next.js 15+ and React 19 for the packages that render
components. Telegram, Bitrix24 and the email queue work with the form builder plugin
(`@payloadcms/plugin-form-builder`). The admin labels are available in English and Russian.

With pnpm 11 a new release is not installed for a day by default (`minimumReleaseAge`). Add the
package to `minimumReleaseAgeExclude` in `pnpm-workspace.yaml` if you need a fresh version at once.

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

Versions are managed with [changesets](https://github.com/changesets/changesets):

```bash
pnpm changeset            # describe the change, choose the packages and the bump
pnpm version-packages     # bump versions, update changelogs
pnpm build
pnpm release              # publish (npm login first, 2FA code may be asked)
```

While Payload 4 is in beta, publish with the `beta` tag
(`pnpm -r --filter "./packages/*" publish --access public --tag beta --no-git-checks`).

MIT
