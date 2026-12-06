# Плагины для Payload

[English version](./README.md)

Плагины для [Payload CMS](https://payloadcms.com) 4 (beta) и Next.js от [serge-pro-dev](https://github.com/serge-pro-dev).
Каждый работает сам по себе и не зависит от других; общими у них остаются только небольшие
контракты (cookie UTM, cookie согласия), которые лежат в одном вспомогательном пакете.

> Payload 4 пока в бете, поэтому плагины публикуются как `0.1.0-beta.x`.

| Пакет | Что делает | Документация |
|---|---|---|
| [`@serge-pro-dev/payload-plugin-analytics`](https://www.npmjs.com/package/@serge-pro-dev/payload-plugin-analytics) | Google tag, свои скрипты и пиксели, UTM-cookie | [en](./packages/analytics/README.md) · [ru](./packages/analytics/README.ru.md) |
| [`@serge-pro-dev/payload-plugin-consent`](https://www.npmjs.com/package/@serge-pro-dev/payload-plugin-consent) | Баннер cookie, управление согласием, согласие на персональные данные в формах | [en](./packages/consent/README.md) · [ru](./packages/consent/README.ru.md) |
| [`@serge-pro-dev/payload-plugin-telegram`](https://www.npmjs.com/package/@serge-pro-dev/payload-plugin-telegram) | Уведомления в Telegram о заявках из форм | [en](./packages/telegram/README.md) · [ru](./packages/telegram/README.ru.md) |
| [`@serge-pro-dev/payload-plugin-bitrix24`](https://www.npmjs.com/package/@serge-pro-dev/payload-plugin-bitrix24) | Лиды и сделки Bitrix24 CRM из заявок форм | [en](./packages/bitrix24/README.md) · [ru](./packages/bitrix24/README.ru.md) |
| [`@serge-pro-dev/payload-plugin-email-queue`](https://www.npmjs.com/package/@serge-pro-dev/payload-plugin-email-queue) | Письма form builder через Payload Jobs | [en](./packages/email-queue/README.md) · [ru](./packages/email-queue/README.ru.md) |
| [`@serge-pro-dev/payload-payment-yookassa`](https://www.npmjs.com/package/@serge-pro-dev/payload-payment-yookassa) | Платёжный адаптер ЮKassa для `@payloadcms/plugin-ecommerce`: чеки 54-ФЗ, вебхук создаёт заказ | [en](./packages/payment-yookassa/README.md) · [ru](./packages/payment-yookassa/README.ru.md) |
| [`@serge-pro-dev/payload-ecommerce-delivery`](https://www.npmjs.com/package/@serge-pro-dev/payload-ecommerce-delivery) | Опциональная доставка для магазина: способы, цены, бесплатная доставка от суммы | [en](./packages/ecommerce-delivery/README.md) · [ru](./packages/ecommerce-delivery/README.ru.md) |
| [`@serge-pro-dev/payload-plugins-shared`](https://www.npmjs.com/package/@serge-pro-dev/payload-plugins-shared) | Общие помощники, ставится автоматически | [доставка форм](./packages/shared/DELIVERY.ru.md) |

## Установка

Ставьте только то, что нужно проекту. Общий пакет подтянется сам.

```bash
pnpm add @serge-pro-dev/payload-plugin-analytics
pnpm add @serge-pro-dev/payload-plugin-consent
pnpm add @serge-pro-dev/payload-plugin-telegram
pnpm add @serge-pro-dev/payload-plugin-bitrix24
pnpm add @serge-pro-dev/payload-plugin-email-queue
# интернет-магазин (вместе с @payloadcms/plugin-ecommerce)
pnpm add @serge-pro-dev/payload-payment-yookassa
pnpm add @serge-pro-dev/payload-ecommerce-delivery
```

Затем добавьте плагин в `payload.config.ts` и выполните `pnpm payload generate:importmap` и
`pnpm payload generate:types`. Точные шаги описаны в README каждого пакета.

Требования: Payload `^4.0.0-beta.12`, Next.js 15+ и React 19 для пакетов, которые выводят
компоненты. Telegram, Bitrix24 и очередь писем работают вместе с плагином form builder
(`@payloadcms/plugin-form-builder`). Подписи в админке есть на русском и английском.

В pnpm 11 новый релиз по умолчанию не ставится в течение суток (`minimumReleaseAge`). Если свежая
версия нужна сразу, добавьте пакет в `minimumReleaseAgeExclude` в `pnpm-workspace.yaml`.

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

Версиями управляет [changesets](https://github.com/changesets/changesets):

```bash
pnpm changeset            # описать изменение, выбрать пакеты и тип версии
pnpm version-packages     # поднять версии, обновить changelog
pnpm build
pnpm release              # публикация (сначала npm login, может запросить код 2FA)
```

Пока Payload 4 в бете, публикуйте с тегом `beta`
(`pnpm -r --filter "./packages/*" publish --access public --tag beta --no-git-checks`).

MIT
