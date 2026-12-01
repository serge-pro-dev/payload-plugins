# Payload plugins

Plugins for [Payload CMS](https://payloadcms.com) 4 (beta) and Next.js, by [serge-pro-dev](https://github.com/serge-pro-dev).
They work on their own and do not depend on each other; they share only small
contracts (UTM cookies, consent cookie) through one helper package.

| Package | What it does |
|---|---|
| `@serge-pro-dev/payload-plugins-shared` | Shared helpers, installed automatically |

More packages (consent, analytics, Telegram, Bitrix24, email queue) are being moved here.

## Development

```bash
pnpm install
pnpm test        # unit tests of all packages
pnpm typecheck
pnpm build       # dist/ of every package
```

Releases use [changesets](https://github.com/changesets/changesets): `pnpm changeset`,
then `pnpm version-packages` and `pnpm release`.

MIT
