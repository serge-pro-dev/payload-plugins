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
| `/payload-config` | The type of the project's Payload config that server components receive |

Plugins never import each other: they only share these contracts.

MIT
