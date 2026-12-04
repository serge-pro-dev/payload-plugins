# @serge-pro-dev/payload-plugin-analytics

[English version](./README.md)

Глобал Payload 4 (**Analytics Settings**), который добавляет на сайт на Next.js аналитику без
правок кода: теги Google, свои скрипты и пиксели, UTM-cookie. У каждой группы скриптов есть
категория согласия, которую учитывает плагин consent.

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
| `Analytics` | Google tag и writer UTM |
| `AnalyticsBody` | пользовательские `<script>` перед `</body>` и все блоки `<noscript>` |

## Возможности

- **Google tag** в одном поле: `GTM-…` (Tag Manager), `G-…` (GA4), `GT-…` (Google tag) или
  `AW-…` (Google Ads). Указывайте один ID; если GA4 уже внутри Tag Manager, вводите только контейнер.
- **Custom JavaScript**: вставка сниппетов провайдеров. Теги `<script>` (inline и внешние,
  атрибуты `data-*` сохраняются) выводятся в `<head>` или перед `</body>`; запасные `<noscript>` и
  пиксели всегда выводятся в конце `<body>`. Остальная разметка игнорируется.
- **UTM-трекинг**: пишет cookie `utm_first_touch` / `utm_last_touch`, которые читают плагины
  Telegram и Bitrix24. Срок хранения 1–365 дней.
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
