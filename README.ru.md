# Плагины для Payload

[![CI](https://img.shields.io/github/actions/workflow/status/serge-pro-dev/payload-plugins/ci.yml?branch=main&label=CI&logo=github)](https://github.com/serge-pro-dev/payload-plugins/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/github/license/serge-pro-dev/payload-plugins?color=blue)](./LICENSE)
[![Payload](https://img.shields.io/badge/Payload-4%20beta-ffa600?logo=payloadcms&logoColor=white)](https://payloadcms.com)
[![Языки](https://img.shields.io/badge/админка-RU%20%7C%20EN-2ea44f)](#требования)

[![English](https://img.shields.io/badge/English-read-2ea44f)](./README.md) [![Русский](https://img.shields.io/badge/%D0%A0%D1%83%D1%81%D1%81%D0%BA%D0%B8%D0%B9-%D0%B2%D1%8B%20%D0%B7%D0%B4%D0%B5%D1%81%D1%8C-lightgrey)](./README.ru.md)

Плагины для [Payload CMS](https://payloadcms.com) 4 (beta) и Next.js: аналитика и согласие на
cookie, уведомления и CRM для заявок из форм, оплата и доставка для интернет-магазина.

Каждый плагин работает отдельно, поэтому ставьте только нужные. Общий код вынесен в пакет
`@serge-pro-dev/payload-plugins-shared`, он устанавливается автоматически.

> Payload 4 пока в бете, поэтому пакеты публикуются как `0.1.0-beta.x`.

| Пакет | Версия | Что делает | Документация |
|---|---|---|---|
| [`payload-plugin-analytics`](./packages/analytics) | [![npm](https://img.shields.io/npm/v/@serge-pro-dev/payload-plugin-analytics/beta?label=npm)](https://www.npmjs.com/package/@serge-pro-dev/payload-plugin-analytics) | Тег Google, свои скрипты и пиксели, UTM-метки: настройка в админке | [en](./packages/analytics/README.md) · [ru](./packages/analytics/README.ru.md) |
| [`payload-plugin-consent`](./packages/consent) | [![npm](https://img.shields.io/npm/v/@serge-pro-dev/payload-plugin-consent/beta?label=npm)](https://www.npmjs.com/package/@serge-pro-dev/payload-plugin-consent) | Cookie-баннер, управление согласием, согласие на обработку персональных данных в формах | [en](./packages/consent/README.md) · [ru](./packages/consent/README.ru.md) |
| [`payload-plugin-telegram`](./packages/telegram) | [![npm](https://img.shields.io/npm/v/@serge-pro-dev/payload-plugin-telegram/beta?label=npm)](https://www.npmjs.com/package/@serge-pro-dev/payload-plugin-telegram) | Сообщение в Telegram о каждой заявке из формы | [en](./packages/telegram/README.md) · [ru](./packages/telegram/README.ru.md) |
| [`payload-plugin-bitrix24`](./packages/bitrix24) | [![npm](https://img.shields.io/npm/v/@serge-pro-dev/payload-plugin-bitrix24/beta?label=npm)](https://www.npmjs.com/package/@serge-pro-dev/payload-plugin-bitrix24) | Заявки из форм как лиды и сделки в Bitrix24 | [en](./packages/bitrix24/README.md) · [ru](./packages/bitrix24/README.ru.md) |
| [`payload-plugin-email-queue`](./packages/email-queue) | [![npm](https://img.shields.io/npm/v/@serge-pro-dev/payload-plugin-email-queue/beta?label=npm)](https://www.npmjs.com/package/@serge-pro-dev/payload-plugin-email-queue) | Письма форм отправляются в фоне, с повторами при ошибке | [en](./packages/email-queue/README.md) · [ru](./packages/email-queue/README.ru.md) |
| [`payload-payment-yookassa`](./packages/payment-yookassa) | [![npm](https://img.shields.io/npm/v/@serge-pro-dev/payload-payment-yookassa/beta?label=npm)](https://www.npmjs.com/package/@serge-pro-dev/payload-payment-yookassa) | Приём платежей через ЮKassa: заказ создаётся сразу после оплаты, чеки 54-ФЗ, проверка зависших платежей | [en](./packages/payment-yookassa/README.md) · [ru](./packages/payment-yookassa/README.ru.md) |
| [`payload-ecommerce-delivery`](./packages/ecommerce-delivery) | [![npm](https://img.shields.io/npm/v/@serge-pro-dev/payload-ecommerce-delivery/beta?label=npm)](https://www.npmjs.com/package/@serge-pro-dev/payload-ecommerce-delivery) | Доставка для магазина: способы, цены, бесплатная доставка от суммы, страны | [en](./packages/ecommerce-delivery/README.md) · [ru](./packages/ecommerce-delivery/README.ru.md) |
| [`payload-plugins-shared`](./packages/shared) | [![npm](https://img.shields.io/npm/v/@serge-pro-dev/payload-plugins-shared/beta?label=npm)](https://www.npmjs.com/package/@serge-pro-dev/payload-plugins-shared) | Общий код, ставится автоматически | [доставка форм](./packages/shared/DELIVERY.ru.md) |

Все пакеты лежат в скоупе `@serge-pro-dev`.

## Установка

Добавьте нужные пакеты:

```bash
# аналитика и согласие на cookie
pnpm add @serge-pro-dev/payload-plugin-analytics
pnpm add @serge-pro-dev/payload-plugin-consent

# заявки из форм (нужен @payloadcms/plugin-form-builder)
pnpm add @serge-pro-dev/payload-plugin-telegram
pnpm add @serge-pro-dev/payload-plugin-bitrix24
pnpm add @serge-pro-dev/payload-plugin-email-queue

# интернет-магазин (нужен @payloadcms/plugin-ecommerce)
pnpm add @serge-pro-dev/payload-payment-yookassa
pnpm add @serge-pro-dev/payload-ecommerce-delivery
```

Затем добавьте плагин в `payload.config.ts` и выполните `pnpm payload generate:importmap` и
`pnpm payload generate:types`. Точные шаги описаны в README каждого пакета.

## Требования

- Payload `^4.0.0-beta.12`.
- Next.js 15+ и React 19 для пакетов, которые выводят компоненты (analytics, consent).
- Telegram, Bitrix24 и очередь писем работают вместе с плагином form builder
  (`@payloadcms/plugin-form-builder`).
- ЮKassa и доставка работают вместе с плагином ecommerce (`@payloadcms/plugin-ecommerce`).
- Тексты в админке есть на русском и английском.

В pnpm 11 новый релиз не устанавливается в течение первых суток (`minimumReleaseAge`). Чтобы
поставить свежую версию сразу, добавьте пакет в `minimumReleaseAgeExclude` в `pnpm-workspace.yaml`.

## Разработка

```bash
pnpm install
pnpm build       # dist/ каждого пакета (плагины используют собранный пакет shared)
pnpm test        # юнит-тесты всех пакетов
pnpm typecheck
```

Чтобы проверить изменение в настоящем проекте, подключите пакет ссылкой (например, в
`pnpm-workspace.yaml` проекта: `overrides` с `link:../payload-plugins/packages/<имя>`) и, для
Turbopack в Next.js, разрешите ему читать папку вне проекта (`turbopack.root`).

### Релиз

Релизы автоматические (GitHub Actions, [changesets](https://github.com/changesets/changesets)):

1. Опишите изменение: `pnpm changeset` (выберите пакеты и тип версии).
2. Запушьте в `main`. Появится pull request «chore: version packages» с новыми версиями и списком изменений.
3. Примите его (Merge). Workflow соберёт, проверит и опубликует новые версии на npm с тегом `beta`.

Пакет, версии которого ещё нет на npm, публикуется при следующем пуше в `main`.
Для этого в репозитории нужен секрет `Automation` (токен npm с правом записи в скоуп `@serge-pro-dev`).

## Лицензия

[MIT](./LICENSE)
