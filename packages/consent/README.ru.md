# @serge-pro-dev/payload-plugin-consent

[English version](./README.md)

Баннер cookie и управление согласием для сайта на Next.js + Payload 4. Добавляет
глобал **Consent Settings** (группа меню *Analytics*), баннер с окном настроек и
блокирует аналитические скрипты до согласия посетителя. Сделан в первую очередь
для сайтов РФ и РБ (режим Notice); режим Opt-in и Google Consent Mode v2
рассчитаны на ЕС и США.

> Тексты по умолчанию и режимы — это механика, а не юридическая консультация.
> Тексты и политику должен проверить юрист.

![Consent Settings](https://raw.githubusercontent.com/serge-pro-dev/payload-plugins/main/packages/consent/docs/banner.png)

## Установка

```bash
pnpm add @serge-pro-dev/payload-plugin-consent
```

```ts
// payload.config.ts: после formBuilderPlugin
import { consentPlugin } from '@serge-pro-dev/payload-plugin-consent'

plugins: [formBuilderPlugin(/* ... */), consentPlugin({ defaultLanguage: 'ru' })]
```

```tsx
// src/app/(frontend)/layout.tsx
import config from '@payload-config'
import { Consent, ConsentHead } from '@serge-pro-dev/payload-plugin-consent/rsc'

<head>
  <ConsentHead config={config} />   {/* значения Google Consent Mode, до любых тегов Google */}
</head>
<body>
  ...
  <Consent config={config} />       {/* баннер и рантайм */}
</body>
```

Затем выполните `pnpm payload generate:importmap` и `pnpm payload generate:types`,
откройте **Analytics → Consent Settings**, выберите режим и сохраните. По
умолчанию стоит `Off`: пока вы его не включите, ничего не меняется.

## Режимы

| Режим | До выбора посетителя | Баннер |
|---|---|---|
| Off | всё работает | нет |
| Notice | всё работает, **Отклонить** останавливает | показывается, пока посетитель не выберет |
| Opt-in | необязательные скрипты не работают | показывается, пока посетитель не выберет |

Категории: *необходимые* (всегда включены), *аналитика*, *маркетинг*. Увеличьте
**Consent version**, чтобы спросить всех заново.

## Параметры баннера

- **Compact mode** — минималистичная строка-«таблетка» («Мы используем cookie для
  аналитики и рекламы. [Отклонить] [Настроить] [Принять]») вместо полной
  карточки. У неё свои тексты в разделе *Texts* (названия начинаются с
  «Compact banner»): текст с маркером `{link}` (заменяется ссылкой на политику),
  текст ссылки и кнопка «Принять». Для ссылки нужен URL политики; без него текст
  ссылки выводится обычным текстом.
- **Show reject button** / **Show manage button** — скрывают ненужные кнопки.
  Без кнопки *Настроить* посетитель всё равно откроет настройки через
  `<ConsentSettingsLink>` в футере. Если скрыты обе кнопки, остаётся только
  «Принять» — для Opt-in на сайтах ЕС/США так делать нельзя.

## Что ждёт согласия

Скрипты [плагина аналитики](https://github.com/serge-pro-dev/payload-plugins)
(Google tag, Custom JavaScript, запись UTM) имеют категорию и в режимах Notice и
Opt-in выводятся неактивными (`type="text/plain" data-consent-category="analytics"`);
рантайм в браузере запускает их, когда категория разрешена. Любой свой скрипт
можно оформить так же:

```html
<script type="text/plain" data-consent-category="marketing" data-src="https://example.com/pixel.js"></script>
```

- Пиксели `<noscript>` не могут ждать согласия, поэтому в режимах Notice и
  Opt-in их выводить не нужно.
- Если посетитель отозвал согласие на аналитику, cookie `utm_first_touch` и
  `utm_last_touch` удаляются. Cookie сторонних сервисов со страницы удалить
  нельзя; уже запущенные скрипты работают до перезагрузки страницы.

## API в браузере

```ts
window.__consent.get()        // { analytics, marketing, decided }
window.__consent.set({ analytics: true })
window.__consent.acceptAll() / rejectAll() / open()
window.__consent.subscribe((state) => ...)
// события: 'consent:change' (detail = состояние), 'consent:open'
// dataLayer: { event: 'consent_update', consent_analytics, consent_marketing }
```

`<ConsentSettingsLink>Настройки cookie</ConsentSettingsLink>` (клиентский
компонент, `@serge-pro-dev/payload-plugin-consent/client`) открывает окно
настроек из футера.

## Согласие на обработку персональных данных в формах

Плагин добавляет в конструктор форм тип поля **Personal data consent**
(обязательный чекбокс со ссылкой). Оно есть в форме, только если редактор его
добавил, поэтому по умолчанию выключено.

1. Зарегистрируйте компонент в карте полей проекта (одна строка, как для любого
   своего поля form-builder):
   ```ts
   import { PersonalDataConsentField } from '@serge-pro-dev/payload-plugin-consent/client'

   export const fields = { /* ... */ personalDataConsent: PersonalDataConsentField }
   ```
2. Плагин должен стоять в списке после `formBuilderPlugin`.
3. В форме: *Add field → Personal data consent*; задайте текст, текст ссылки и URL.
   Значения по умолчанию — `consentPlugin({ personalData: { text, linkLabel, linkUrl, errorMessage } })`.

Без галочки посетитель форму не отправит. Сервер проверяет это ещё раз и
отклоняет заявку без согласия (сообщение берётся из поля). У каждой принятой
заявки появляется запись **Personal data consent** только для чтения, которую
сервер собирает из самой формы: факт согласия, серверное время, короткий хэш
формулировки (текст + ссылка) и копия текста и ссылки. Всё, что браузер прислал
для этой записи, отбрасывается. IP-адрес не сохраняется.

Плагин даёт механику, а не юридические документы: текст согласия и страницу, на
которую он ссылается, нужно подготовить для вашей юрисдикции.

## Cookie

`consent` = `encodeURIComponent(JSON)` от
`{ v: 1, analytics, marketing, ts, version }`, `SameSite=Lax`, срок из настроек.
Читающий код обязан считать её недоверенным вводом: используйте
`readConsentFromHeader()` из `@serge-pro-dev/payload-plugins-shared/consent`.

## Оформление

Обычный CSS, его подключает сам баннер; цвета берутся из переменных `--cc-*`,
которые по умолчанию берут токены в стиле shadcn (`--popover`, `--foreground`,
`--primary`, ...), поэтому баннер следует теме сайта. Токены должны быть готовыми
цветами (`oklch()`, `hsl()`, hex). Чтобы изменить вид, переопределите `--cc-*`.

Выбор посетителя читается в браузере после гидратации, поэтому страницы остаются
статическими; баннер появляется сразу после загрузки.

## Язык админки

Подписи и описания в админке есть на русском и английском. В проекте нужно
включить оба языка: `i18n: { supportedLanguages: { en, ru } }` (из
`@payloadcms/translations/languages`). Тексты для посетителей — отдельные
(тексты глобала).

## База данных

Новый глобал `consent` и колонки `personal_data_consent_*` у заявок форм. В
разработке schema push, в продакшене `pnpm payload migrate:create` и `migrate`.

## Пока нет

Общий журнал согласий, локализуемые тексты баннера, внешние CMP (Klaro,
vanilla-cookieconsent) через API в браузере.

MIT
