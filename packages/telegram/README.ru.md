# @serge-pro-dev/payload-plugin-telegram

[![English](https://img.shields.io/badge/English-read-2ea44f)](./README.md) [![Русский](https://img.shields.io/badge/%D0%A0%D1%83%D1%81%D1%81%D0%BA%D0%B8%D0%B9-%D0%B2%D1%8B%20%D0%B7%D0%B4%D0%B5%D1%81%D1%8C-lightgrey)](./README.ru.md)

Отправляет сообщение в Telegram при отправке формы **Payload CMS 4** (плагин form builder).
На одну форму можно добавить несколько уведомлений (разные боты или чаты).

![Telegram Notification](https://raw.githubusercontent.com/serge-pro-dev/payload-plugins/main/packages/telegram/docs/banner_telegram.png)

## Установка

```bash
pnpm add @serge-pro-dev/payload-plugin-telegram
```

```ts
// payload.config.ts: после formBuilderPlugin
import { telegramPlugin } from '@serge-pro-dev/payload-plugin-telegram'

plugins: [formBuilderPlugin(/* ... */), telegramPlugin()]
```

Затем выполните `pnpm payload generate:types`. Отправка через очередь необязательна:
`telegramPlugin({ delivery: 'queue' })`, см. [доставку](https://github.com/serge-pro-dev/payload-plugins/blob/main/packages/shared/DELIVERY.ru.md).

## Настройка

1. Создайте бота через [@BotFather](https://t.me/BotFather) и скопируйте токен.
2. Добавьте бота в чат или группу (или нажмите Start в личной переписке с ним) и узнайте ID чата.
3. Форма → блок **Telegram** → **+ Add Telegram Notification**.

| Поле | Назначение |
|---|---|
| Enabled | По умолчанию включено. Выключите, чтобы приостановить уведомление, не удаляя его |
| Telegram Bot Token / Chat ID | Бот и получатель (оба обязательные) |
| Message | Шаблон сообщения |
| Send UTM | Добавить UTM-данные первого перехода посетителя |

## Шаблон сообщения

- `{{fieldName}}` — значение поля формы.
- `{{*}}` — все ответы, `{{*:table}}` — все ответы списком.
- UTM (при включённом **Send UTM**): `{{utm.source}}`, `{{utm.medium}}`, `{{utm.campaign}}`,
  `{{utm.term}}`, `{{utm.content}}`, `{{utm.landing_page}}`, `{{utm.referrer}}` и идентификаторы
  кликов `{{utm.gclid}}`, `{{utm.yclid}}`, `{{utm.fbclid}}`, `{{utm.msclkid}}`.
- Если в шаблоне нет ни одного `{{utm.*}}`, блок UTM добавляется в конец автоматически.
- Обычный текст, до 4096 символов (длиннее обрезается).

UTM читается из cookie `utm_first_touch`; записывать её должно что-то на сайте:
`<UtmTracker />` из `@serge-pro-dev/payload-plugins-shared/utm/next`,
[плагин аналитики](https://github.com/serge-pro-dev/payload-plugins) или ваш скрипт.

## Опции

| Опция | Назначение |
|---|---|
| `delivery` | `'sync'` (по умолчанию) отправляет в запросе формы, `'queue'` — через Payload Jobs |
| `queue` | Имя очереди Payload Jobs, по умолчанию `default` |
| `timeoutMs` | Таймаут каждого запроса к Telegram, по умолчанию 8000 |

## Доставка

`sync` отправляет прямо в запросе формы (таймаут 8 с), `queue` — через Payload Jobs с повторами;
одно задание на одно уведомление. Неверный токен или чат пишется в лог и не повторяется.

## Безопасность

Токен бота хранится в форме (в базе) открытым текстом. Поле `telegram` доступно для чтения и
изменения только авторизованным пользователям; токен не логируется и не попадает в задания.

## Язык админки

Подписи есть на русском и английском. Включите оба языка в проекте:
`i18n: { supportedLanguages: { en, ru } }`.

## База данных

Массив `telegram` хранится в `forms_telegram`. В продакшене после установки или обновления плагина
выполните `pnpm payload migrate:create` и `migrate`.

MIT
