# @serge-pro-dev/payload-plugin-bitrix24

[![English](https://img.shields.io/badge/English-you%20are%20here-lightgrey)](./README.md) [![Русский](https://img.shields.io/badge/%D0%A0%D1%83%D1%81%D1%81%D0%BA%D0%B8%D0%B9-%D1%87%D0%B8%D1%82%D0%B0%D1%82%D1%8C-2ea44f)](./README.ru.md)

Sends **Payload CMS 4** form submissions (form builder plugin) to **Bitrix24 CRM** through an
incoming webhook. Settings are stored per form.

![Bitrix24 Integration](https://raw.githubusercontent.com/serge-pro-dev/payload-plugins/main/packages/bitrix24/docs/banner_bitrix24.png)

## Install

```bash
pnpm add @serge-pro-dev/payload-plugin-bitrix24
```

```ts
// payload.config.ts: after formBuilderPlugin
import { bitrix24Plugin } from '@serge-pro-dev/payload-plugin-bitrix24'

plugins: [
  formBuilderPlugin(/* ... */),
  // Who may read the webhooks. "Logged in" is not enough: in a shop the buyers are users too.
  bitrix24Plugin({ access: { read: isAdmin, update: isAdmin } }),
]
```

Then run `pnpm payload generate:importmap` (registers the field picker of the admin panel) and
`pnpm payload generate:types`.

## Features

- Creates leads (`Lead`) or deals (`Deal`, with an automatically created and linked contact).
- Maps standard form fields automatically; any other field can be mapped by hand.
- Loads standard and custom CRM fields (`UF_CRM_*`) from Bitrix24 into the admin panel.
- Sends UTM data to the standard UTM fields.
- Puts all unmapped values into the CRM comments.
- Optional queue delivery with retries and duplicate protection, see
  [delivery](https://github.com/serge-pro-dev/payload-plugins/blob/main/packages/shared/DELIVERY.md).

## Setup

### 1. Create the webhook in Bitrix24

Developer resources → Other → **Inbound webhook** (in the Russian UI:
«Разработчикам → Другое → Входящий вебхук»). In **permission settings** («Настройка прав»)
you must enable **CRM (`crm`)**. Without it Bitrix24 answers
*"The request requires higher privileges than provided by the webhook token"* and
neither the field list nor the delivery works.

### 2. Configure the form

Open a form → block **Bitrix24** → **+ Add Bitrix24 Integration** (one integration per form).

| Field | Purpose |
|---|---|
| Enabled | On by default. Switch off to pause sending without deleting the settings |
| Bitrix24 Webhook URL | Incoming webhook of the portal (required) |
| CRM Entity Type | Lead (default) or Deal |
| Automatically map standard fields | Map standard field names automatically |
| Send UTM | Send the UTM data of the visitor's first campaign visit |
| Additional Settings | Manual field mapping |

### Automatic mapping

Form field names: `name`, `firstName`, `lastName`, `secondName`, `email`, `phone`,
`company`, `website`. Email, Phone and Website use the matching Bitrix24 multi-field types.

### Manual mapping

**Form Field Name** is the system name of the form field, **Bitrix24 Field** is picked from a
list loaded from the Bitrix24 API (read-only fields are excluded). Save the form first, the list
needs a saved webhook. Manual mappings win over automatic ones.

### UTM

Reads the `utm_first_touch` cookie and fills `UTM_SOURCE`, `UTM_MEDIUM`,
`UTM_CAMPAIGN`, `UTM_CONTENT`, `UTM_TERM`. A missing cookie is not an error.

The plugin only **reads** the cookie. Something on the site has to write it:
`<UtmTracker />` from `@serge-pro-dev/payload-plugins-shared/utm/next`, the analytics plugin, or
your own script that follows the contract.

## Options

| Option | Purpose |
|---|---|
| `access` | **Required.** `{ read, update }` access functions: who may read and change the webhooks and ask the portal for its fields |
| `delivery` | `'sync'` (default) or `'queue'` (Payload Jobs) |
| `queue` | Payload Jobs queue name, default `default` |
| `allowedHosts` | Extra allowed webhook hosts (self-hosted Bitrix24): `crm.example.com` or `*.example.com` |
| `timeoutMs` | Timeout of every Bitrix24 request, default 8000 |

`BITRIX24_ALLOWED_HOSTS` (comma separated) is merged with `allowedHosts`.

## Delivery, timeouts, retries

`sync` sends inside the form request, `queue` uses Payload Jobs with retries. Requests time out
after 8 s. In queue mode every item is created with `ORIGINATOR_ID` / `ORIGIN_ID`, so a retry does
not create a duplicate lead.

## Security

- The webhook is stored in the form, used only on the server and never sent to the browser.
- The field-list endpoint (`/api/bitrix24/fields`) requires the `update` access you pass in `access`.
- Only https URLs on Bitrix24 cloud domains are accepted; for self-hosted Bitrix24 use
  `BITRIX24_ALLOWED_HOSTS` or `bitrix24Plugin({ allowedHosts })`. Redirects are refused.
- Webhook fields are readable and editable only by the people your `access` functions allow (in a shop use an admin check: buyers are users too).

## Admin language

Labels are available in English and Russian. Enable both in the project:
`i18n: { supportedLanguages: { en, ru } }`.

## Database

New columns/tables appear with the schema: `forms_bitrix24` (the integration row). In development
schema push applies them; in production run `pnpm payload migrate:create` and `migrate`.

Sending runs in `afterChange` of `form-submissions` (only on create).

## Not implemented

Products and catalog, shop orders, two-way sync, outgoing webhooks from Bitrix24.

MIT
