# @serge-pro-dev/payload-payment-offline

[Русская версия](./README.ru.md)

Pay on delivery for a Payload CMS 4 shop built on `@payloadcms/plugin-ecommerce`: the buyer pays cash or by card to the courier (or at the pickup point). Nothing is charged online. The order is created at once and stays **unpaid** until the manager marks it paid.

## Install

```bash
pnpm add @serge-pro-dev/payload-payment-offline@beta
```

## Use

```ts
import { offlineAdapter } from '@serge-pro-dev/payload-payment-offline'
import { withOrderStatuses } from '@serge-pro-dev/payload-plugins-shared/order'

ecommercePlugin({
  orders: {
    // Adds the payment status ("unpaid" / "paid") and the payment method to the order.
    ordersCollectionOverride: ({ defaultCollection }) => withOrderStatuses(defaultCollection),
  },
  payments: {
    paymentMethods: [offlineAdapter({ requirePhone: true })],
  },
})
```

## Browser side

Register the adapter in the cart provider, otherwise the shop's browser code cannot call it:

```tsx
import { offlineAdapterClient } from '@serge-pro-dev/payload-payment-offline/client'

<EcommerceProvider paymentMethods={[offlineAdapterClient()]}>...</EcommerceProvider>
```

## How it works

The browser makes the two usual calls of the ecommerce plugin, one after the other:

1. `initiatePayment('offline', { additionalData: { offlineMethod: 'cod_cash', customerPhone, customerName } })`
   checks the choice, counts the amount **on the server** (prices from the database, plus the delivery) and saves a pending transaction.
2. `confirmOrder('offline', { additionalData: { transactionID } })` checks that the transaction belongs to this buyer and this cart, then creates the order through the core. The core closes the cart and takes the goods off the stock. Calling it twice returns the same order.

The order gets the status `processing`, the payment status `unpaid` and the payment method `cod_cash` (cash) or `cod_card` (card to the courier). The adapter itself is named `offline`.

The third method, `one_click`, is for a quick order ("Buy in 1 click"): the payment is agreed by phone. The quick-order window can create a cart of its own with one product, so the buyer's cart is not touched, and call the same two endpoints with that cart's `cartID` and `secret`. A hidden field `website` in the request rejects robots: a person never fills it.

The stock is checked here too (the core checks it only for products without variants). A shortage is answered as a normal reply with `cause.code: 'OutOfStock'` (like the core does for its own check), not thrown: the core turns a thrown error into a plain 500, and the buyer would not learn that the goods ran out.

## Options

| Option | Default | |
| --- | --- | --- |
| `allowed` | every method | `({ req, method, country }) => boolean`. Called on the server for every order: a method that is turned off cannot be used by a hand-made request. |
| `delivery` | none | `deliveryResolver()` of `@serge-pro-dev/payload-ecommerce-delivery`. The delivery cost is added to the amount. |
| `requirePhone` | `false` | Refuse an order without a valid phone number. |
| `productsSlug`, `variantsSlug` | `products`, `variants` | Collection slugs. |
| `label`, `groupOverrides` | | As in the other payment adapters. |

## Good to know

- Any currency of the shop is accepted (the amount is counted in its minor units).
- A transaction that was started but never confirmed stays `pending`; it holds no goods.
- A quick order needs no delivery: without `deliveryMethod` the delivery is not priced. The comment of the buyer (`deliveryComment`) is kept anyway.
- Returns and marking an order paid are done by the manager in the admin panel.
