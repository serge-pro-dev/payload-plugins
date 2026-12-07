# @serge-pro-dev/payload-ecommerce-delivery

[![English](https://img.shields.io/badge/English-read-2ea44f)](./README.md) [![Русский](https://img.shields.io/badge/%D0%A0%D1%83%D1%81%D1%81%D0%BA%D0%B8%D0%B9-%D0%B2%D1%8B%20%D0%B7%D0%B4%D0%B5%D1%81%D1%8C-lightgrey)](./README.ru.md)

Доставка для интернет-магазина на Payload CMS 4 (`@payloadcms/plugin-ecommerce`). Способы доставки — с ценой, бесплатной доставкой от нужной суммы и списком стран — вы задаёте в админке. Покупатель выбирает способ при оформлении заказа, стоимость добавляется к оплате и попадает в чек по 54-ФЗ (в адаптере ЮKassa).

Если ни один способ не включён, магазин работает без доставки. Внутри: глобал настроек, эндпоинт расчёта для фронта, функция для платёжного адаптера и поле заказа.

## Установка

```bash
pnpm add @serge-pro-dev/payload-ecommerce-delivery
```

## Сервер

```ts
import {
  deliveryOptionsEndpoint,
  deliveryOrderField,
  deliveryResolver,
  deliverySettingsGlobal,
} from '@serge-pro-dev/payload-ecommerce-delivery'
import { yookassaAdapter } from '@serge-pro-dev/payload-payment-yookassa'

buildConfig({
  // расчёт для страницы оформления: POST /api/delivery/options
  endpoints: [deliveryOptionsEndpoint()],
  // access обязателен: покупатели тоже пользователи, передайте функцию «только админ»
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

Параметры `deliveryOptionsEndpoint` и `deliveryResolver`: `slug` (по умолчанию `delivery-settings`), `decimals` валюты магазина (по умолчанию `2`).

После подключения выполните `pnpm payload generate:types` и `pnpm payload generate:importmap`.

## Настройки (Ecommerce → Доставка)

Список способов, у каждого:

| Поле | Значение |
| --- | --- |
| Название, Описание | Показываются покупателю |
| Код | Уникальный, латиницей; сохраняется в заказе |
| Активен | Выключен — способ скрыт |
| Стоимость | В валюте магазина (основные единицы, например рубли) |
| Бесплатно от суммы заказа | Сумма товаров, с которой доставка бесплатна; пусто — всегда платная |
| Страны | Коды ISO через запятую (RU, BY, KZ); пусто — во все страны |

## Как это работает

1. Страница оформления вызывает `POST /api/delivery/options` с суммой товаров и страной адреса и показывает способы с ценами.
2. Выбор покупателя уходит вместе с платежом как `deliveryMethod`.
3. `deliveryResolver` заново считает цену на сервере (подмена цены в браузере ничего не меняет), адаптер добавляет её к сумме.
4. В заказ записывается `delivery { methodID, title, amount }` (`amount` в минимальных единицах, уже входит в сумму заказа).

Если выбран способ, который не работает для страны адреса, платёж не создаётся.

## С другим платёжным адаптером

Адаптеру нужна одна функция: `({ req, currency, subtotal, shippingAddress }) => { methodID, title, amount } | null`. Это и есть `deliveryResolver()`; данные покупателя лежат в `req.data`.

## Пока не поддерживается

Доставка по весу и габаритам, API служб доставки (СДЭК, Почта России), выбор пункта выдачи.
