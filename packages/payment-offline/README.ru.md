# @serge-pro-dev/payload-payment-offline

[English version](./README.md)

Оплата при получении для магазина на Payload CMS 4 и `@payloadcms/plugin-ecommerce`: покупатель платит наличными или картой курьеру (или в пункте самовывоза). Онлайн ничего не списывается. Заказ создаётся сразу и остаётся **неоплаченным**, пока менеджер не отметит оплату.

## Установка

```bash
pnpm add @serge-pro-dev/payload-payment-offline@beta
```

## Подключение

```ts
import { offlineAdapter } from '@serge-pro-dev/payload-payment-offline'
import { withOrderStatuses } from '@serge-pro-dev/payload-plugins-shared/order'

ecommercePlugin({
  orders: {
    // Добавляет в заказ статус оплаты («не оплачен» / «оплачен») и способ оплаты.
    ordersCollectionOverride: ({ defaultCollection }) => withOrderStatuses(defaultCollection),
  },
  payments: {
    paymentMethods: [offlineAdapter({ requirePhone: true })],
  },
})
```

## Сторона браузера

Зарегистрируйте адаптер в провайдере корзины, иначе код магазина в браузере не сможет его вызвать:

```tsx
import { offlineAdapterClient } from '@serge-pro-dev/payload-payment-offline/client'

<EcommerceProvider paymentMethods={[offlineAdapterClient()]}>...</EcommerceProvider>
```

## Как это работает

Браузер делает два обычных вызова плагина ecommerce, один за другим:

1. `initiatePayment('offline', { additionalData: { offlineMethod: 'cod_cash', customerPhone, customerName } })`
   проверяет выбор, считает сумму **на сервере** (цены из базы плюс доставка) и сохраняет транзакцию в статусе «ожидает».
2. `confirmOrder('offline', { additionalData: { transactionID } })` проверяет, что транзакция принадлежит этому покупателю и этой корзине, и создаёт заказ через ядро. Ядро закрывает корзину и списывает товар со склада. Повторный вызов вернёт тот же заказ.

Заказ получает статус `processing`, статус оплаты `unpaid` и способ оплаты `cod_cash` (наличные) или `cod_card` (картой курьеру). Сам адаптер называется `offline`.

Третий способ, `one_click`, нужен для быстрого заказа («Купить в 1 клик»): оплату согласует менеджер по телефону. Окно быстрого заказа может создать отдельную корзину с одним товаром, чтобы не трогать корзину покупателя, и вызвать те же два эндпоинта с `cartID` и `secret` этой корзины. Скрытое поле `website` в запросе отсекает роботов: человек его не заполняет.

Остаток на складе тоже проверяется здесь (ядро проверяет его только у товаров без вариантов). Нехватка отдаётся обычным ответом с `cause.code: 'OutOfStock'` (как у ядра в его собственной проверке), а не исключением: ядро превращает брошенную ошибку в обычный 500, и покупатель не узнал бы, что товар закончился.

## Параметры

| Параметр | По умолчанию | |
| --- | --- | --- |
| `allowed` | все способы | `({ req, method, country }) => boolean`. Вызывается на сервере для каждого заказа: отключённый способ нельзя использовать запросом «вручную». |
| `delivery` | нет | `deliveryResolver()` из `@serge-pro-dev/payload-ecommerce-delivery`. Стоимость доставки добавляется к сумме. |
| `requirePhone` | `false` | Не принимать заказ без корректного телефона. |
| `productsSlug`, `variantsSlug` | `products`, `variants` | Слаги коллекций. |
| `label`, `groupOverrides` | | Как у остальных платёжных адаптеров. |

## Полезно знать

- Принимается любая валюта магазина (сумма считается в её минимальных единицах).
- Начатая, но не подтверждённая транзакция остаётся `pending`; товар она не резервирует.
- Быстрому заказу доставка не нужна: без `deliveryMethod` доставка не считается. Комментарий покупателя (`deliveryComment`) сохраняется в любом случае.
- Отметить заказ оплаченным и оформить возврат менеджер может в админке.
