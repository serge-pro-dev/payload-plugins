# @serge-pro-dev/payload-plugins-shared

Shared code of the [serge-pro-dev Payload plugins](https://github.com/serge-pro-dev/payload-plugins).

**You do not install it yourself:** the plugins list it as a dependency and your
package manager adds it. Install it directly only if you write your own plugin
on top of the same contracts.

| Module | What it is |
|---|---|
| `/utm` | UTM cookie contract (one cookie, the first campaign visit), server reader, browser script; `/utm/next` has the `<UtmTracker />` component; `/utm/fields` has the read-only "Traffic source" tab of a transaction |
| `/delivery` | "sync" or "queue" (Payload Jobs) delivery of form notifications |
| `/consent` | Consent cookie contract, rules and default texts; `/consent/client` is the browser runtime, `/consent/next` the cached settings reader |
| `/enabled` | The "Enabled" checkbox of integrations |
| `/i18n` | `{ en, ru }` labels for the admin |
| `/settings` | One admin section "Settings" with a tab for every plugin that is installed: `settingsGlobal()`, `withSettingsTab()`, `readSettingsTab()` |
| `/access` | Who may open settings that hold secrets (tokens, webhooks): `SettingsAccess`, `asFieldAccess()`, `isAllowed()` |
| `/cart` | For payment adapters: prices and stock read from the database, ids of documents |
| `/contact` | Name and phone of the buyer: normalizing and the fields of an order |
| `/order` | The status of an order and its payment status (paid or not) as separate fields |
| `/order-delivery` | The wanted delivery date and the comment of the buyer as readable fields of an order |
| `/order-summary` | A new order in plain words for notifications (Telegram, CRM): `summarizeOrder()` |
| `/payload-config` | The type of the project's Payload config that server components receive |

Plugins never import each other: they only share these contracts.

MIT
