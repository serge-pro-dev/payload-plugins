# @serge-pro-dev/payload-plugin-email-queue

[English version](./README.md)

Переносит письма плагина form builder для **Payload CMS 4** в Payload Jobs.

Form builder отправляет письма прямо в запросе, который создаёт заявку: посетитель ждёт SMTP, а
ошибка только пишется в лог. С этим плагином каждое письмо становится заданием, посетитель
получает ответ сразу, а неотправленные письма повторяются. Файлы в `node_modules` не правятся:
плагин использует штатную опцию form builder `beforeEmail`.

## Установка

```bash
pnpm add @serge-pro-dev/payload-plugin-email-queue
```

```ts
import { formBuilderPlugin } from '@payloadcms/plugin-form-builder'
import { resolveDeliveryMode } from '@serge-pro-dev/payload-plugins-shared/delivery'
import {
  createQueueBeforeEmail,
  emailQueuePlugin,
} from '@serge-pro-dev/payload-plugin-email-queue'

// FORM_DELIVERY=queue включает очередь, по умолчанию ("sync") ничего не меняется.
const delivery = resolveDeliveryMode(process.env.FORM_DELIVERY)

plugins: [
  formBuilderPlugin({ beforeEmail: createQueueBeforeEmail({ delivery }) }),
  emailQueuePlugin({ delivery }),
]
```

`resolveDeliveryMode` берётся из `@serge-pro-dev/payload-plugins-shared`, он ставится
автоматически вместе с плагином.

## Как работает

- `sync` (по умолчанию): плагин ничего не делает, form builder работает как обычно.
- `queue`: каждое письмо ставится одним заданием (`sendFormEmail`), поэтому повтор не дублирует
  уже отправленное письмо. Письма, которые не удалось поставить в очередь (например, не применена
  миграция), отправляются напрямую, а в лог пишется ошибка.

Для режима queue нужны раннер заданий и миграция БД, см.
[доставку](https://github.com/serge-pro-dev/payload-plugins/blob/main/packages/shared/DELIVERY.ru.md).
Задания писем содержат текст письма; выполненные задания Payload удаляет, упавшие остаются в
`payload-jobs`.

## Опции

| Опция | Назначение |
|---|---|
| `delivery` | `'sync'` (по умолчанию) или `'queue'` |
| `queue` | Имя очереди Payload Jobs, по умолчанию `default` |

MIT
