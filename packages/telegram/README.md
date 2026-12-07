# @serge-pro-dev/payload-plugin-telegram

[![English](https://img.shields.io/badge/English-you%20are%20here-lightgrey)](./README.md) [![Русский](https://img.shields.io/badge/%D0%A0%D1%83%D1%81%D1%81%D0%BA%D0%B8%D0%B9-%D1%87%D0%B8%D1%82%D0%B0%D1%82%D1%8C-2ea44f)](./README.ru.md)

Sends a Telegram message when a **Payload CMS 4** form (form builder plugin) is submitted.
Several notifications per form are possible (different bots or chats).

![Telegram Notification](https://raw.githubusercontent.com/serge-pro-dev/payload-plugins/main/packages/telegram/docs/banner_telegram.png)

## Install

```bash
pnpm add @serge-pro-dev/payload-plugin-telegram
```

```ts
// payload.config.ts: after formBuilderPlugin
import { telegramPlugin } from '@serge-pro-dev/payload-plugin-telegram'

plugins: [formBuilderPlugin(/* ... */), telegramPlugin()]
```

Then run `pnpm payload generate:types`. Queue delivery is optional:
`telegramPlugin({ delivery: 'queue' })`, see [delivery](https://github.com/serge-pro-dev/payload-plugins/blob/main/packages/shared/DELIVERY.md).

## Setup

1. Create a bot with [@BotFather](https://t.me/BotFather) and copy the token.
2. Add the bot to the chat or group (or press Start in a private chat with it) and get the chat ID.
3. Open a form → block **Telegram** → **+ Add Telegram Notification**.

| Field | Purpose |
|---|---|
| Enabled | On by default. Switch off to pause the notification without deleting it |
| Telegram Bot Token / Chat ID | Bot and destination (both required) |
| Message | Message template |
| Send UTM | Add the UTM data of the visitor's first campaign visit |

## Message template

- `{{fieldName}}` — value of a form field.
- `{{*}}` — all answers, `{{*:table}}` — all answers as a formatted list.
- UTM (when **Send UTM** is on): `{{utm.source}}`, `{{utm.medium}}`, `{{utm.campaign}}`,
  `{{utm.term}}`, `{{utm.content}}`, `{{utm.landing_page}}`, `{{utm.referrer}}` and the click IDs
  `{{utm.gclid}}`, `{{utm.yclid}}`, `{{utm.fbclid}}`, `{{utm.msclkid}}`.
- If the template has no `{{utm.*}}` placeholder, a UTM block is appended automatically.
- Plain text, up to 4096 characters (longer messages are cut).

UTM is read from the `utm_first_touch` cookie, which something on the site must write: `<UtmTracker />` from `@serge-pro-dev/payload-plugins-shared/utm/next`, the
[analytics plugin](https://github.com/serge-pro-dev/payload-plugins) or your own script.

## Options

| Option | Purpose |
|---|---|
| `delivery` | `'sync'` (default) sends inside the form request, `'queue'` uses Payload Jobs |
| `queue` | Payload Jobs queue name, default `default` |
| `timeoutMs` | Timeout of every Telegram request, default 8000 |

## Delivery

`sync` sends inside the form request (8 s timeout), `queue` uses Payload Jobs with retries;
one job per notification. Wrong token or chat is logged and not retried.

## Security

The bot token is stored in the form (database) as plain text. The `telegram` field is readable and
editable only by logged-in users, and the token is never logged or stored in jobs.

## Admin language

Labels are available in English and Russian. Enable both in the project:
`i18n: { supportedLanguages: { en, ru } }`.

## Database

The `telegram` array is stored in `forms_telegram`. In production run
`pnpm payload migrate:create` and `migrate` after installing or updating the plugin.

MIT
