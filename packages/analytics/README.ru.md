# @serge-pro-dev/payload-plugin-analytics

[![English](https://img.shields.io/badge/English-read-2ea44f)](./README.md) [![Русский](https://img.shields.io/badge/%D0%A0%D1%83%D1%81%D1%81%D0%BA%D0%B8%D0%B9-%D0%B2%D1%8B%20%D0%B7%D0%B4%D0%B5%D1%81%D1%8C-lightgrey)](./README.ru.md)

Подключает аналитику к сайту на Next.js из админки Payload: тег Google, свои скрипты и пиксели, UTM-метки.
Настройки находятся в разделе **Analytics Settings**. Для каждой группы скриптов можно выбрать
категорию согласия, её учитывает плагин consent.

Код сайта придётся изменить один раз, при установке. Дальше всё меняется в админке.

![Analytics Settings](https://raw.githubusercontent.com/serge-pro-dev/payload-plugins/main/packages/analytics/docs/banner.png)

## Установка

```bash
pnpm add @serge-pro-dev/payload-plugin-analytics
```

```ts
// payload.config.ts
import { analyticsPlugin } from '@serge-pro-dev/payload-plugin-analytics'

plugins: [analyticsPlugin()]
```

```tsx
// src/app/(frontend)/layout.tsx  (в некоторых шаблонах папка называется (app))
import config from '@payload-config'
import { Analytics, AnalyticsBody, AnalyticsHead } from '@serge-pro-dev/payload-plugin-analytics/rsc'
import { draftMode } from 'next/headers'

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { isEnabled } = await draftMode()

  return (
    <html>
      <head>{!isEnabled && <AnalyticsHead config={config} />}</head>
      <body>
        <Providers>
          {!isEnabled && <Analytics config={config} />}
          {children}
        </Providers>
        {!isEnabled && <AnalyticsBody config={config} />}
      </body>
    </html>
  )
}
```

`isEnabled` — это режим черновика Next.js (live preview Payload), в нём скрипты не выводятся.
`{children}` выводите только один раз. Затем выполните `pnpm payload generate:types`.

| Компонент | Что выводит |
|---|---|
| `AnalyticsHead` | пользовательские `<script>` с размещением в head |
| `Analytics` | Google tag и запись UTM-меток |
| `AnalyticsBody` | пользовательские `<script>` перед `</body>` и все блоки `<noscript>` |

## Возможности

- **Google tag** в одном поле: `GTM-…` (Tag Manager), `G-…` (GA4), `GT-…` (Google tag) или
  `AW-…` (Google Ads). Указывайте один ID; если GA4 уже внутри Tag Manager, вводите только контейнер.
- **Custom JavaScript**: вставка сниппетов провайдеров. Теги `<script>` (inline и внешние,
  атрибуты `data-*` сохраняются) выводятся в `<head>` или перед `</body>`; запасные `<noscript>` и
  пиксели всегда выводятся в конце `<body>`. Остальная разметка игнорируется.
- **UTM-трекинг**: пишет одну cookie `utm_first_touch` (первый переход по рекламе, не
  перезаписывается), которую читают плагины Telegram, Bitrix24 и YooKassa. Срок хранения 1–365 дней.
- **Категории согласия**: каждая группа (Google tag, свои скрипты, UTM) может быть *не
  требуется*, *аналитика* или *маркетинг*. Они ждут согласия, когда
  [плагин consent](https://github.com/serge-pro-dev/payload-plugins) работает в режиме Notice или
  Opt-in; без плагина consent или в режиме Off скрипты работают как обычно.

Скрипты формируются на сервере и кэшируются; сохранение глобала сбрасывает кэш
(`revalidateTag('global_analytics')`). В режиме черновика Next.js (draft mode) ничего не выводится.

## Безопасность

- Custom JavaScript выполняется на каждой странице у каждого посетителя. Менять его могут все, кто
  может редактировать глобал (любой авторизованный пользователь), поэтому доступ в админку
  выдавайте осторожно.
- Глобал доступен для чтения всем (`read: () => true`), так как его читает сайт.
- Сниппеты разбираются `parse5` на сервере; максимальный размер 50 000 символов.

## Язык админки

Подписи и описания есть на русском и английском. Включите оба языка в проекте:
`i18n: { supportedLanguages: { en, ru } }`.

## База данных

Новый глобал `analytics`. В разработке schema push, в продакшене `pnpm payload migrate:create` и
`migrate`.

MIT
