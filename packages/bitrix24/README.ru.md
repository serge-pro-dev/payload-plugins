# @serge-pro-dev/payload-plugin-bitrix24

[![English](https://img.shields.io/badge/English-read-2ea44f)](./README.md) [![Русский](https://img.shields.io/badge/%D0%A0%D1%83%D1%81%D1%81%D0%BA%D0%B8%D0%B9-%D0%B2%D1%8B%20%D0%B7%D0%B4%D0%B5%D1%81%D1%8C-lightgrey)](./README.ru.md)

Отправляет заявки форм **Payload CMS 4** (плагин form builder) в **Bitrix24 CRM** через входящий
вебхук. Настройки хранятся отдельно для каждой формы.

![Bitrix24 Integration](https://raw.githubusercontent.com/serge-pro-dev/payload-plugins/main/packages/bitrix24/docs/banner_bitrix24.png)

## Установка

```bash
pnpm add @serge-pro-dev/payload-plugin-bitrix24
```

```ts
// payload.config.ts: после formBuilderPlugin
import { bitrix24Plugin } from '@serge-pro-dev/payload-plugin-bitrix24'

plugins: [
  formBuilderPlugin(/* ... */),
  // Кто может читать вебхуки. «Вошёл в систему» недостаточно: в магазине покупатели тоже пользователи.
  bitrix24Plugin({ access: { read: isAdmin, update: isAdmin } }),
]
```

Затем выполните `pnpm payload generate:importmap` (регистрирует выбор полей в админке) и
`pnpm payload generate:types`.

## Возможности

- Создание лидов (`Lead`) или сделок (`Deal`) с автоматическим созданием и привязкой контакта.
- Автоматическое сопоставление стандартных полей, ручное сопоставление любых других.
- Загрузка стандартных и пользовательских полей CRM (`UF_CRM_*`) прямо в админку.
- Передача UTM в стандартные UTM-поля.
- Несопоставленные значения попадают в комментарий CRM.
- Необязательная отправка через очередь с повторами и защитой от дублей, см.
  [доставку](https://github.com/serge-pro-dev/payload-plugins/blob/main/packages/shared/DELIVERY.ru.md).

## Настройка

### 1. Создайте вебхук в Bitrix24

Разработчикам → Другое → **Входящий вебхук**. В разделе **«Настройка прав»** обязательно
отметьте **CRM (`crm`)**. Без этого Bitrix24 отвечает
*«The request requires higher privileges than provided by the webhook token»*,
и список полей, и отправка не работают.

### 2. Настройте форму

Форма → блок **Bitrix24** → **+ Add Bitrix24 Integration** (одна интеграция на форму).

| Поле | Назначение |
|---|---|
| Enabled | По умолчанию включено. Выключите, чтобы приостановить отправку, не удаляя настройки |
| Bitrix24 Webhook URL | Входящий вебхук портала (обязательное) |
| CRM Entity Type | Lead (по умолчанию) или Deal |
| Automatically map standard fields | Автоматическое сопоставление стандартных полей |
| Send UTM | Передача UTM-данных первого перехода посетителя |
| Additional Settings | Ручное сопоставление полей |

### Автоматическое сопоставление

Имена полей формы: `name`, `firstName`, `lastName`, `secondName`, `email`, `phone`,
`company`, `website`. Для Email, Phone и Website используются соответствующие мультиполя Bitrix24.

### Ручное сопоставление

**Form Field Name** — системное имя поля формы, **Bitrix24 Field** выбирается из списка,
загруженного из API Bitrix24 (поля только для чтения исключены). Сначала сохраните форму:
для списка нужен сохранённый вебхук. Ручное сопоставление приоритетнее автоматического.

### UTM

Плагин читает cookie `utm_first_touch` и заполняет `UTM_SOURCE`,
`UTM_MEDIUM`, `UTM_CAMPAIGN`, `UTM_CONTENT`, `UTM_TERM`. Отсутствие cookie не считается ошибкой.

Плагин только **читает** cookie. Записывать её должно что-то на сайте: `<UtmTracker />` из
`@serge-pro-dev/payload-plugins-shared/utm/next`, плагин аналитики или ваш скрипт по тому же
контракту.

## Опции

| Опция | Назначение |
|---|---|
| `access` | **Обязательная.** Функции доступа `{ read, update }`: кто может читать и менять вебхуки и запрашивать у портала список полей |
| `delivery` | `'sync'` (по умолчанию) или `'queue'` (Payload Jobs) |
| `queue` | Имя очереди Payload Jobs, по умолчанию `default` |
| `allowedHosts` | Дополнительные разрешённые хосты вебхука (собственный Bitrix24): `crm.example.com` или `*.example.com` |
| `timeoutMs` | Таймаут каждого запроса к Bitrix24, по умолчанию 8000 |

`BITRIX24_ALLOWED_HOSTS` (через запятую) объединяется с `allowedHosts`.

## Доставка, таймауты, повторы

`sync` отправляет прямо в запросе формы, `queue` использует Payload Jobs с повторами. Таймаут
запроса — 8 с. В режиме очереди каждый элемент создаётся с `ORIGINATOR_ID` / `ORIGIN_ID`, поэтому
повтор не создаёт дубль лида.

## Безопасность

- Вебхук хранится в форме, используется только на сервере и не передаётся в браузер.
- Endpoint списка полей (`/api/bitrix24/fields`) требует доступа `update`, который вы передаёте в `access`.
- Принимаются только https-адреса облачных доменов Bitrix24; для собственного Bitrix24 задайте
  `BITRIX24_ALLOWED_HOSTS` или `bitrix24Plugin({ allowedHosts })`. Редиректы запрещены.
- Поля вебхука читаются и меняются только теми, кого разрешают ваши функции `access` (в магазине используйте проверку администратора: покупатели тоже пользователи).

## Язык админки

Подписи есть на русском и английском. Включите оба языка в проекте:
`i18n: { supportedLanguages: { en, ru } }`.

## База данных

Появляется таблица `forms_bitrix24` (строка интеграции). В разработке схема применяется сама,
в продакшене выполните `pnpm payload migrate:create` и `migrate`.

Отправка выполняется в `afterChange` коллекции `form-submissions` (только при создании).

## Не реализовано

Товары и каталог, заказы магазина, двусторонняя синхронизация, исходящие вебхуки Bitrix24.

MIT
