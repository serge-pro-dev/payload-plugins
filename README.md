# Payload plugins

Plugins for [Payload CMS](https://payloadcms.com) 4 (beta) and Next.js, by [serge-pro-dev](https://github.com/serge-pro-dev).
They work on their own and do not depend on each other; they share only small
contracts (UTM cookies, consent cookie) through one helper package.

| Package | What it does |
|---|---|
| `@serge-pro-dev/payload-plugin-analytics` | Google tag, custom scripts and pixels, UTM cookies |
| `@serge-pro-dev/payload-plugin-consent` | Cookie banner, consent control, personal data consent in forms |
| `@serge-pro-dev/payload-plugin-telegram` | Telegram notifications for form submissions |
| `@serge-pro-dev/payload-plugin-bitrix24` | Bitrix24 CRM leads and deals from form submissions |
| `@serge-pro-dev/payload-plugin-email-queue` | Form builder emails through Payload Jobs |
| `@serge-pro-dev/payload-plugins-shared` | Shared helpers, installed automatically |

## Development

```bash
pnpm install
pnpm build       # dist/ of every package (the plugins use the built shared package)
pnpm test        # unit tests of all packages
pnpm typecheck
```

Releases use [changesets](https://github.com/changesets/changesets): `pnpm changeset`,
then `pnpm version-packages` and `pnpm release`.

MIT
