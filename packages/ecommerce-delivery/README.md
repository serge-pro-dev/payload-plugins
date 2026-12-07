# @serge-pro-dev/payload-ecommerce-delivery

[![English](https://img.shields.io/badge/English-you%20are%20here-lightgrey)](./README.md) [![Русский](https://img.shields.io/badge/%D0%A0%D1%83%D1%81%D1%81%D0%BA%D0%B8%D0%B9-%D1%87%D0%B8%D1%82%D0%B0%D1%82%D1%8C-2ea44f)](./README.ru.md)

Delivery for a Payload CMS 4 online shop (`@payloadcms/plugin-ecommerce`). You set the delivery methods in the admin panel: a price, free delivery from a given amount, and the countries each one is available in. The buyer picks a method at checkout, the cost is added to the payment and goes into the 54-FZ receipt (in the YooKassa adapter).

If no method is enabled, the shop works without delivery. Inside: a settings global, a quote endpoint for the storefront, a resolver for the payment adapter and an order field.

## Install

```bash
pnpm add @serge-pro-dev/payload-ecommerce-delivery
```

## Server

```ts
import {
  deliveryOptionsEndpoint,
  deliveryOrderField,
  deliveryResolver,
  deliverySettingsGlobal,
} from '@serge-pro-dev/payload-ecommerce-delivery'
import { yookassaAdapter } from '@serge-pro-dev/payload-payment-yookassa'

buildConfig({
  // quote for the checkout page: POST /api/delivery/options
  endpoints: [deliveryOptionsEndpoint()],
  // access is required: customers are users too, pass your admin-only function
  globals: [deliverySettingsGlobal({ access: { read: isAdmin, update: isAdmin } })],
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

Options of `deliveryOptionsEndpoint` and `deliveryResolver`: `slug` (default `delivery-settings`), `decimals` of the shop currency (default `2`).

## Settings (Ecommerce → Delivery)

A list of methods; for each one:

| Field | Meaning |
| --- | --- |
| Title, Description | Shown to the buyer |
| Code | Unique, Latin; saved in the order |
| Active | Off = hidden |
| Price | In the shop currency (major units, e.g. rubles) |
| Free from the order amount | Goods total from which the delivery is free; empty = never |
| Countries | ISO codes separated by commas (RU, BY, KZ); empty = every country |

## How it works

1. The checkout page calls `POST /api/delivery/options` with the goods total and the country of the address, and shows the methods with prices.
2. The buyer's choice is sent with the payment as `deliveryMethod`.
3. `deliveryResolver` prices the method again on the server (a forged price in the browser changes nothing) and the adapter adds it to the amount.
4. The order gets `delivery { methodID, title, amount }` (`amount` in minor units, already included in the order amount).

If a method is chosen that does not serve the country, the payment is not started.

## Using it with another payment adapter

An adapter needs one function: `({ req, currency, subtotal, shippingAddress }) => { methodID, title, amount } | null`. `deliveryResolver()` is that function; the buyer's data is in `req.data`.

## Not yet supported

Delivery by weight or size, carrier APIs (CDEK, Russian Post), pickup point selection.
