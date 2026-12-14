# @serge-pro-dev/payload-ecommerce-delivery

[![English](https://img.shields.io/badge/English-you%20are%20here-lightgrey)](./README.md) [![Русский](https://img.shields.io/badge/%D0%A0%D1%83%D1%81%D1%81%D0%BA%D0%B8%D0%B9-%D1%87%D0%B8%D1%82%D0%B0%D1%82%D1%8C-2ea44f)](./README.ru.md)

Delivery for a Payload CMS 4 online shop (`@payloadcms/plugin-ecommerce`). You set the delivery methods in the admin panel: a price, free delivery from a given amount, and the countries each one is available in. The buyer picks a method at checkout, the cost is added to the payment and goes into the 54-FZ receipt (in the YooKassa adapter).

If no method is enabled, the shop works without delivery. Inside: a tab in the shop settings, a quote endpoint for the storefront, a resolver for the payment adapter and an order field.

## Install

```bash
pnpm add @serge-pro-dev/payload-ecommerce-delivery
```

## Server

```ts
import {
  deliveryOrderField,
  deliveryPlugin,
  deliveryResolver,
} from '@serge-pro-dev/payload-ecommerce-delivery'
import { yookassaAdapter } from '@serge-pro-dev/payload-payment-yookassa'

buildConfig({
  plugins: [
    // Adds the tab "Delivery" to the shop "Settings" and the endpoint for the checkout page:
    // POST /api/delivery/options. access is required: customers are users too, pass your
    // admin-only functions.
    deliveryPlugin({ access: { read: isAdmin, update: isAdmin } }),
  ],
})

ecommercePlugin({
  orders: {
    ordersCollectionOverride: ({ defaultCollection }) => ({
      ...defaultCollection,
      fields: [...defaultCollection.fields, deliveryOrderField()],
    }),
  },
  payments: {
    paymentMethods: [yookassaAdapter({ /* ... */ delivery: deliveryResolver() })],
  },
})
```

Options of `deliveryPlugin`: `access` (required), `slug` of the settings global (default `settings`), `group` of the admin menu (used when the plugin has to create the global), `decimals` of the shop currency (default `2`), `tab: false` (do not add the tab: put `deliveryFields()` in a tab of your own, for example next to your own checkout settings; the endpoint is still added). Pass the same `slug` and `decimals` to `deliveryResolver`.

The settings global is **shared** with the other plugins (Telegram, YooKassa receipts...): each one that is installed adds its own tab, so only what you install is there. If the project defines the global itself, it must be made with `settingsGlobal()` of `@serge-pro-dev/payload-plugins-shared/settings`.

## Settings (Ecommerce → Settings → Delivery)

A list of methods; for each one:

| Field | Meaning |
| --- | --- |
| Title, Description | Shown to the buyer |
| Code | Hidden: made from the title when the method is added and never changed; saved in the order |
| Active | Off = hidden |
| Price | In the shop currency (major units, e.g. rubles) |
| Free from the order amount | Goods total from which the delivery is free; empty = never |
| Show delivery address | On by default. Turn off for pickup. A shown address is required |
| Ask for the delivery date | Shows a date field at checkout |
| Countries | ISO codes separated by commas (RU, BY, KZ); empty = every country |

## How it works

1. The checkout page calls `POST /api/delivery/options` with the goods total and the country of the address, and shows the methods with prices.
2. The buyer's choice is sent with the payment as `deliveryMethod`.
3. `deliveryResolver` prices the method again on the server (a forged price in the browser changes nothing) and the adapter adds it to the amount.
4. The order gets `delivery { methodID, title, amount, details }` (`amount` in minor units, already included in the order amount; `details` holds the wanted date and the buyer's comment).

If a method is chosen that does not serve the country, the payment is not started.

## Using it with another payment adapter

An adapter needs one function: `({ req, currency, subtotal, shippingAddress }) => { methodID, title, amount } | null`. `deliveryResolver()` is that function; the buyer's data is in `req.data`.

## Not yet supported

Delivery by weight or size, carrier APIs (CDEK, Russian Post), pickup point selection.
