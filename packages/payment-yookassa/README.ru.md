# @serge-pro-dev/payload-payment-yookassa

[![English](https://img.shields.io/badge/English-read-2ea44f)](./README.md) [![Русский](https://img.shields.io/badge/%D0%A0%D1%83%D1%81%D1%81%D0%BA%D0%B8%D0%B9-%D0%B2%D1%8B%20%D0%B7%D0%B4%D0%B5%D1%81%D1%8C-lightgrey)](./README.ru.md)

Приём платежей через ЮKassa для интернет-магазина на Payload CMS 4 (плагин `@payloadcms/plugin-ecommerce`).
Покупатель оплачивает заказ на странице ЮKassa и возвращается на сайт. Заказ создаётся сразу после оплаты, даже если покупатель закрыл страницу. Есть чеки по 54-ФЗ, доставка и проверка зависших платежей.

## Установка

```bash
pnpm add @serge-pro-dev/payload-payment-yookassa
```

## Сервер

```ts
import { ecommercePlugin } from '@payloadcms/plugin-ecommerce'
import { yookassaAdapter } from '@serge-pro-dev/payload-payment-yookassa'

ecommercePlugin({
  currencies: {
    defaultCurrency: 'RUB',
    supportedCurrencies: [{ code: 'RUB', decimals: 2, label: 'Российский рубль', symbol: '₽' }],
  },
  payments: {
    paymentMethods: [
      yookassaAdapter({
        shopId: process.env.YOOKASSA_SHOP_ID!,
        secretKey: process.env.YOOKASSA_SECRET_KEY!,
        returnBaseUrl: process.env.NEXT_PUBLIC_SERVER_URL!,
        // чеки (54-ФЗ) по умолчанию выключены; см. «Настройки чеков» ниже
        receipt: false,
      }),
    ],
  },
})
```

### Параметры

| Параметр | По умолчанию | Описание |
| --- | --- | --- |
| `shopId`, `secretKey` | обязательны | Данные магазина |
| `returnBaseUrl` | обязателен | Публичный адрес сайта (в разработке — адрес ngrok) |
| `returnPath` | `/checkout/confirm-order` | Куда возвращается покупатель |
| `receipt` | `false` | `false`, `{ taxSystemCode?, defaultVatCode?, deliveryVatCode?, paymentSubject?, paymentMode? }` или `receiptFromSettings()` |
| `delivery` | нет | `deliveryResolver()` из `@serge-pro-dev/payload-ecommerce-delivery`, см. «Доставка» |
| `vatCodeField` | `vatCode` | Поле товара со ставкой НДС |
| `productsSlug`, `variantsSlug` | `products`, `variants` | Коллекции |
| `ordersSlug`, `cartsSlug` | `orders`, `carts` | Нужны, только если вы переименовали коллекции |
| `currency` | `RUB` | Валюта платежа |
| `decimals` | `2` | Минимальные единицы |
| `timeoutMs` | | Таймаут запросов |

Добавьте `vatCodeField()` в коллекцию товаров, чтобы задавать НДС у каждого товара (коды 1–12, 11 = 22%, 12 = 22/122).

## Настройки чеков (54-ФЗ)

`receipt` принимает `false`, фиксированные параметры или `receiptFromSettings()`: тогда параметры читаются из вкладки «Чеки (54-ФЗ)» настроек магазина, которая редактируется в админке (изменение действует со следующего платежа, перезапуск не нужен).

```ts
import {
  receiptFromSettings,
  yookassaAdapter,
  yookassaSettingsPlugin,
} from '@serge-pro-dev/payload-payment-yookassa'

buildConfig({
  plugins: [
    // Добавляет вкладку «Чеки (54-ФЗ)» в «Настройки» магазина. access обязателен: покупатели
    // тоже пользователи, передайте функции «только админ».
    yookassaSettingsPlugin({ access: { read: isAdmin, update: isAdmin } }),
  ],
})

yookassaAdapter({ /* ... */ receipt: receiptFromSettings() })
```

Глобал настроек общий с другими плагинами (каждый подключённый добавляет свою вкладку; имя глобала задаётся `slug` у `yookassaSettingsPlugin` и `receiptFromSettings`, по умолчанию `settings`). Во вкладке (`Ecommerce → Настройки → Чеки (54-ФЗ)`): отправлять ли чеки, система налогообложения, ставка НДС по умолчанию, ставка НДС доставки, признак предмета расчёта и признак способа расчёта. Для товара (или вариации) ставку НДС можно переопределить через `vatCodeField()`. Включайте чеки, только если в магазине ЮKassa подключены «Чеки от ЮKassa», иначе ЮKassa отклонит платёж.

## Доставка

Опционально. Передайте `delivery: deliveryResolver()` из [`@serge-pro-dev/payload-ecommerce-delivery`](../ecommerce-delivery/README.ru.md). Стоимость доставки прибавляется к сумме платежа и становится строкой чека (предмет расчёта «услуга», ставка НДС `deliveryVatCode` из настроек чеков). В заказ записывается `delivery { title, amount, date, comment }` (код способа тоже сохраняется, но скрыт), а `amount` заказа включает доставку; `date` и `comment` — желаемая дата и комментарий покупателя. Без этого параметра ничего не меняется.

## Клиент

```tsx
import { yookassaAdapterClient, getConfirmationUrl, confirmWithRetry } from '@serge-pro-dev/payload-payment-yookassa/client'

<EcommerceProvider paymentMethods={[yookassaAdapterClient()]} />
```

1. Вызовите `initiatePayment('yookassa', ...)` и перенаправьте покупателя на `getConfirmationUrl(result)`.
2. На странице возврата вызовите `confirmWithRetry(() => confirmOrder('yookassa', { additionalData: { transactionID, email } }))`.

## Вебхук

В личном кабинете ЮKassa (Интеграция → HTTP-уведомления) укажите:

```
<сайт>/api/payments/yookassa/webhooks
```

События: `payment.succeeded`, `payment.canceled`. Уведомления не подписываются, поэтому платёж всегда заново запрашивается через API по id.

На `payment.succeeded` вебхук сам создаёт заказ, так что покупатель, закрывший страницу оплаты, всё равно получит заказ. Страница возврата делает то же самое, если успела раньше; кто пришёл вторым, находит готовый заказ (транзакция захватывается атомарно, дубля не будет). Если вебхук упал, он отвечает 500, и ЮKassa повторит уведомление.

Вебхук повторяет шаги «закрытия» заказа из плагина (захват транзакции, создание заказа, корзина «куплена», списание остатков), потому что плагин не отдаёт эту функцию наружу.

## Зависшие платежи (задача сверки)

Страховка на случай пропущенного уведомления. Каждые 5 минут задача берёт транзакции, которые остались `pending` дольше 10 минут, запрашивает платёж в ЮKassa, создаёт заказ для оплаченного и отменяет транзакцию отменённого (неоплаченный платёж ЮKassa отменяет сама по своему таймауту). Работает безопасно вместе с вебхуком и страницей возврата.

Используйте `createYooKassa` вместо `yookassaAdapter`, чтобы адаптер и задача делили одну конфигурацию:

```ts
const yookassa = createYooKassa({ /* те же параметры, что у yookassaAdapter */ })

ecommercePlugin({ payments: { paymentMethods: [yookassa.adapter] } })

buildConfig({
  jobs: {
    access: { run: ({ req }) => Boolean(req.user) || req.headers.get('authorization') === `Bearer ${process.env.CRON_SECRET}` },
    // VPS: задачи выполняются внутри процесса сервера
    autoRun: [{ cron: '* * * * *', limit: 20 }],
    tasks: [yookassa.reconcileTask({ cron: '*/5 * * * *', minAgeMinutes: 10, limit: 50 })],
  },
})
```

На serverless-хостинге уберите `autoRun` и вызывайте по крону `GET /api/payload-jobs/handle-schedules`, а затем `GET /api/payload-jobs/run` с заголовком `Authorization: Bearer <CRON_SECRET>`. Задача добавляет новый slug, поэтому для базы с миграциями нужна новая миграция.

## Отменённые платежи

`GET /api/payments/yookassa/status?transaction=<id>&email=<email гостя>` отвечает `{ status: 'succeeded' | 'canceled' | 'pending', cancellation?: { reason, party } }` и доступен только покупателю этой транзакции. Причина также сохраняется в транзакции (`yookassa.cancellation`). На клиенте:

```ts
import { cancellationMessage, getPaymentStatus } from '@serge-pro-dev/payload-payment-yookassa/client'

const { status, cancellation } = await getPaymentStatus({ transaction, email })
if (status === 'canceled') show(cancellationMessage(cancellation?.reason, 'ru')) // или 'en'
```

`confirmWithRetry(run, { shouldStop })` перестаёт повторять попытки, как только `shouldStop()` вернёт true (например, платёж отменён). Покажите сообщение и ссылку «Попробовать снова» на оформление заказа.

## Безопасность

- Сумма считается по ценам из базы (плюс доставка, рассчитанная на сервере), а товары должны совпасть с `cart.subtotal`.
- При подтверждении проверяются транзакция, корзина, покупатель, сумма, валюта и статус платежа.
- Остаток на складе тоже проверяется (ядро проверяет его только у товаров без вариантов). Нехватка отдаётся обычным ответом с `cause.code: 'OutOfStock'`, а не ошибкой, чтобы страница оформления могла сказать покупателю, что товар закончился.

## Пока не поддерживается

Возвраты, двухстадийные платежи.
