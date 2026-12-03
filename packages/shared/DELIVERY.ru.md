# Доставка форм: sync и queue

[English version](./DELIVERY.md)

Telegram, Bitrix24 и письма form builder отправляются при отправке формы. Два режима, выбираются
одной переменной окружения и передаются плагинам:

```ts
import { resolveDeliveryMode } from '@serge-pro-dev/payload-plugins-shared/delivery'

const delivery = resolveDeliveryMode(process.env.FORM_DELIVERY) // 'sync' | 'queue'

formBuilderPlugin({ beforeEmail: createQueueBeforeEmail({ delivery }) }),
telegramPlugin({ delivery }),
bitrix24Plugin({ delivery }),
emailQueuePlugin({ delivery }),
```

| `FORM_DELIVERY` | Что происходит | Что нужно |
|---|---|---|
| `sync` (по умолчанию) | отправка прямо в запросе формы; у каждого вызова есть таймаут | ничего |
| `queue` | ставится задача Payload Jobs, посетитель получает ответ сразу, ошибки повторяются | раннер заданий (ниже) |

## Таймауты (оба режима)

- Запросы Telegram и Bitrix24: 8 с (опция плагина `timeoutMs`), редиректы запрещены.
- SMTP настраивается в адаптере почты. Задайте там короткие таймауты: у nodemailer по умолчанию
  они измеряются минутами (`connectionTimeout: 10_000`, `greetingTimeout: 10_000`,
  `socketTimeout: 20_000`).
- В режиме sync уведомления Telegram одной формы отправляются параллельно.

## Список разрешённых хостов Bitrix24

Адрес вебхука вводится в админке, а вызывает его сервер. Принимаются только https-адреса облачных
доменов Bitrix24 (`*.bitrix24.ru`, `.com`, `.by`, `.kz`, ...). Для собственного Bitrix24 или других
доменов задайте `BITRIX24_ALLOWED_HOSTS` (через запятую, `crm.example.com` или `*.example.com`)
либо `bitrix24Plugin({ allowedHosts: [...] })`. Та же проверка защищает endpoint списка полей
(`/api/bitrix24/fields`).

## Режим queue

1. Задайте `FORM_DELIVERY=queue`.
2. Создайте миграцию БД: задачи — новые значения `payload-jobs.taskSlug`
   (`pnpm payload migrate:create`, затем `pnpm payload migrate`). В разработке это делает
   schema push. После этого выполните `pnpm generate:types`.
3. Разрешите Payload выполнять задания. Добавьте в `buildConfig` правило доступа и, для
   постоянно работающего сервера, автозапуск:

```ts
jobs: {
  access: {
    run: ({ req }) => {
      if (req.user) return true

      const secret = process.env.CRON_SECRET
      if (!secret) return false

      return req.headers.get('authorization') === `Bearer ${secret}`
    },
  },
  // Только VPS / Docker, см. ниже.
  ...(process.env.JOBS_AUTORUN === 'true'
    ? { autoRun: [{ cron: process.env.JOBS_CRON || '*/10 * * * * *', limit: 10, queue: 'default' }] }
    : {}),
  tasks: [],
},
```

Свои задачи плагины регистрируют сами; оставьте `tasks: []` или добавьте свои.

### VPS / Docker (один постоянно работающий процесс Node)

```env
FORM_DELIVERY=queue
JOBS_AUTORUN=true
# JOBS_CRON=*/10 * * * * *   (по умолчанию: каждые 10 секунд)
```

Раннер — это cron внутри процесса Payload, системный cron не нужен (одинаково на Windows и Linux).
При нескольких экземплярах аренда задания в Payload не даёт выполнить его дважды.

### Vercel / serverless

`JOBS_AUTORUN` там должен быть выключен. Вызывайте endpoint запуска по расписанию с `CRON_SECRET`
(правило `jobs.access.run` выше его принимает):

```json
{ "crons": [{ "path": "/api/payload-jobs/run", "schedule": "* * * * *" }] }
```

Vercel Cron отправляет `Authorization: Bearer $CRON_SECRET`, если задана переменная `CRON_SECRET`.
Допустимое расписание зависит от тарифа Vercel; на тарифах с низким лимитом частоты оставайтесь
на `sync`. Подойдёт и любой другой планировщик (GitHub Actions, внешний cron-сервис):
`GET /api/payload-jobs/run` с тем же заголовком.

## Поведение в режиме queue

- Одно задание на одно уведомление Telegram, одну отправку в Bitrix24 и одно письмо, поэтому
  повтор не дублирует уже отправленное.
- Повторы: 5 попыток, первая через 15 с, дальше интервал удваивается. Постоянные ошибки (неверный
  токен Telegram, неверный или неразрешённый вебхук Bitrix24) пишутся в лог и не повторяются.
- Bitrix24: каждый элемент создаётся с `ORIGINATOR_ID` / `ORIGIN_ID` (id заявки и строки
  интеграции), и каждая попытка сначала ищет уже созданный элемент, поэтому запрос, который завис,
  но дошёл до Bitrix24, не создаёт дубль лида.
- UTM читается из cookie посетителя в момент отправки формы и сохраняется в задании: у фонового
  задания собственных cookie нет.
- Секреты (токен бота, адрес вебхука) в задания не попадают: форма загружается заново при запуске
  задания. Задания писем содержат текст письма; выполненные задания Payload удаляет, упавшие
  остаются в `payload-jobs` для разбора.
- Если не удалось поставить в очередь (например, не применена миграция), элемент отправляется
  напрямую, а в лог пишется ошибка.
- Выключенные чекбоксом **Enabled** интеграции пропускаются, в том числе уже стоящие в очереди.
