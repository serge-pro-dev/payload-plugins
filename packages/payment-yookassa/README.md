# @serge-pro-dev/payload-payment-yookassa

[![English](https://img.shields.io/badge/English-you%20are%20here-lightgrey)](./README.md) [![Русский](https://img.shields.io/badge/%D0%A0%D1%83%D1%81%D1%81%D0%BA%D0%B8%D0%B9-%D1%87%D0%B8%D1%82%D0%B0%D1%82%D1%8C-2ea44f)](./README.ru.md)

Accept payments with YooKassa in a Payload CMS 4 online shop (`@payloadcms/plugin-ecommerce`).
The buyer pays on the YooKassa page and returns to your site. The order is created as soon as the payment goes through, even if the buyer closes the page. Includes 54-FZ receipts, delivery and a check for stuck payments.

## Install

```bash
pnpm add @serge-pro-dev/payload-payment-yookassa
```

## Server

```ts
import { ecommercePlugin } from '@payloadcms/plugin-ecommerce'
import { yookassaAdapter } from '@serge-pro-dev/payload-payment-yookassa'

ecommercePlugin({
  currencies: {
    defaultCurrency: 'RUB',
    supportedCurrencies: [{ code: 'RUB', decimals: 2, label: 'Russian ruble', symbol: '₽' }],
  },
  payments: {
    paymentMethods: [
      yookassaAdapter({
        shopId: process.env.YOOKASSA_SHOP_ID!,
        secretKey: process.env.YOOKASSA_SECRET_KEY!,
        returnBaseUrl: process.env.NEXT_PUBLIC_SERVER_URL!,
        // receipts (54-FZ) are off by default; see "Receipt settings" below
        receipt: false,
      }),
    ],
  },
})
```

### Options

| Option | Default | Description |
| --- | --- | --- |
| `shopId`, `secretKey` | required | Shop credentials |
| `returnBaseUrl` | required | Public site address (ngrok in development) |
| `returnPath` | `/checkout/confirm-order` | Where the buyer returns |
| `receipt` | `false` | `false`, `{ taxSystemCode?, defaultVatCode?, deliveryVatCode?, paymentSubject?, paymentMode? }` or `receiptFromSettings()` |
| `delivery` | none | `deliveryResolver()` of `@serge-pro-dev/payload-ecommerce-delivery`, see "Delivery" |
| `vatCodeField` | `vatCode` | Product field with the VAT code |
| `productsSlug`, `variantsSlug` | `products`, `variants` | Collections |
| `currency` | `RUB` | Payment currency |
| `decimals` | `2` | Minor units |
| `timeoutMs` | | Request timeout |

Add `vatCodeField()` to your products collection to set VAT per product (codes 1–12, 11 = 22%, 12 = 22/122).

## Receipt settings (54-FZ)

`receipt` takes `false`, fixed options, or `receiptFromSettings()`, which reads them from the tab "Receipts (54-FZ)" of the shop settings, edited in the admin panel (a change applies to the next payment, no restart).

```ts
import {
  receiptFromSettings,
  yookassaAdapter,
  yookassaSettingsPlugin,
} from '@serge-pro-dev/payload-payment-yookassa'

buildConfig({
  plugins: [
    // Adds the tab "Receipts (54-FZ)" to the shop "Settings". access is required: customers
    // are users too, pass your admin-only functions.
    yookassaSettingsPlugin({ access: { read: isAdmin, update: isAdmin } }),
  ],
})

yookassaAdapter({ /* ... */ receipt: receiptFromSettings() })
```

The settings global is shared with the other plugins (each installed one adds its own tab; `slug` of `yookassaSettingsPlugin` and `receiptFromSettings` changes its name, default `settings`). The tab (`Ecommerce → Settings → Receipts (54-FZ)`) has: send receipts on/off, tax system, default VAT rate, subject and method of payment. A product (or variant) can override the VAT rate with `vatCodeField()`. Turn receipts on only when "Receipts from YooKassa" is connected in the shop, otherwise YooKassa rejects the payment.

## Delivery

Optional. Pass `delivery: deliveryResolver()` from [`@serge-pro-dev/payload-ecommerce-delivery`](../ecommerce-delivery/README.md). The delivery cost is added to the payment amount and becomes a line of the receipt (subject "service", VAT rate `deliveryVatCode` of the receipt settings). The order gets `delivery { title, amount, date, comment }` (the code of the method is saved too, hidden) and its `amount` includes the delivery; `date` and `comment` are the wanted date and the comment of the buyer. Without the option nothing changes.

## Client

```tsx
import { yookassaAdapterClient, getConfirmationUrl, confirmWithRetry } from '@serge-pro-dev/payload-payment-yookassa/client'

<EcommerceProvider paymentMethods={[yookassaAdapterClient()]} />
```

1. Call `initiatePayment('yookassa', ...)` and redirect to `getConfirmationUrl(result)`.
2. On the return page, call `confirmWithRetry(() => confirmOrder('yookassa', { additionalData: { transactionID, email } }))`.

## Webhook

In the YooKassa dashboard (Integration → HTTP notifications) set:

```
<site>/api/payments/yookassa/webhooks
```

Events: `payment.succeeded`, `payment.canceled`. Notifications are not signed, so the payment is always re-fetched from the API by id.

On `payment.succeeded` the webhook creates the order itself, so a buyer who closes the payment page still gets an order. The return page does the same when it gets there first; whichever comes second finds the finished order (the transaction is claimed atomically, so there is never a duplicate). If the webhook fails it answers 500 and YooKassa retries.

The webhook repeats the steps of the plugin's order finalizer (claim the transaction, create the order, mark the cart purchased, decrement inventory) because the plugin does not export it. Options `ordersSlug` and `cartsSlug` (defaults `orders`, `carts`) are needed only if you renamed those collections.

## Unpaid transactions (reconcile job)

A safety net for missed notifications. Every 5 minutes the job takes transactions that are still `pending` after 10 minutes, asks YooKassa for each payment, creates the order of a paid one and cancels the transaction of a canceled one (YooKassa cancels an unpaid payment by itself after its timeout). It is safe next to the webhook and the return page.

Use `createYooKassa` instead of `yookassaAdapter` so the adapter and the job share one configuration:

```ts
const yookassa = createYooKassa({ /* same options as yookassaAdapter */ })

ecommercePlugin({ payments: { paymentMethods: [yookassa.adapter] } })

buildConfig({
  jobs: {
    access: { run: ({ req }) => Boolean(req.user) || req.headers.get('authorization') === `Bearer ${process.env.CRON_SECRET}` },
    // VPS: run the jobs inside the server process
    autoRun: [{ cron: '* * * * *', limit: 20 }],
    tasks: [yookassa.reconcileTask({ cron: '*/5 * * * *', minAgeMinutes: 10, limit: 50 })],
  },
})
```

On serverless hosting leave out `autoRun` and call `GET /api/payload-jobs/handle-schedules` and then `GET /api/payload-jobs/run` from a cron with `Authorization: Bearer <CRON_SECRET>`. The task adds a task slug, so a database that uses migrations needs a new migration.

## Canceled payments

`GET /api/payments/yookassa/status?transaction=<id>&email=<guest email>` answers `{ status: 'succeeded' | 'canceled' | 'pending', cancellation?: { reason, party } }` and is available only to the buyer of the transaction. The reason is also saved in the transaction (`yookassa.cancellation`). On the client:

```ts
import { cancellationMessage, getPaymentStatus } from '@serge-pro-dev/payload-payment-yookassa/client'

const { status, cancellation } = await getPaymentStatus({ transaction, email })
if (status === 'canceled') show(cancellationMessage(cancellation?.reason, 'en')) // or 'ru'
```

`confirmWithRetry(run, { shouldStop })` stops retrying as soon as `shouldStop()` returns true (for example when the payment is canceled). Show the message with a "Try again" link to the checkout.

## Security

- The amount is computed from database prices (plus the delivery priced on the server) and the goods must equal `cart.subtotal`.
- On confirmation, the transaction, cart, customer, amount, currency and payment status are all validated.
- The stock is checked too (the core checks it only for products without variants). A shortage is answered as a normal reply with `cause.code: 'OutOfStock'`, not as an error, so the checkout can tell the buyer that the goods ran out.

## Not yet supported

Refunds, two-stage payments.
