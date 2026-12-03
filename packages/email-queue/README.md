# @serge-pro-dev/payload-plugin-email-queue

[Русская версия](./README.ru.md)

Moves the emails of the **Payload CMS 4** form builder plugin into Payload Jobs.

The form builder sends its emails inside the request that creates the submission: the visitor
waits for SMTP and a failure is only logged. With this plugin each email becomes a job, the
visitor gets an immediate answer and failed emails are retried. Nothing in `node_modules` is
patched, the plugin uses the form builder's own `beforeEmail` option.

## Install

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

// FORM_DELIVERY=queue turns it on, the default ("sync") changes nothing.
const delivery = resolveDeliveryMode(process.env.FORM_DELIVERY)

plugins: [
  formBuilderPlugin({ beforeEmail: createQueueBeforeEmail({ delivery }) }),
  emailQueuePlugin({ delivery }),
]
```

`resolveDeliveryMode` comes from `@serge-pro-dev/payload-plugins-shared`, which is installed
automatically with the plugin.

## How it works

- `sync` (default): the plugin does nothing, the form builder behaves as usual.
- `queue`: every email is queued as one job (`sendFormEmail`), so a retry never repeats an email
  that was already sent. Emails that could not be queued (for example the migration was not
  applied) are sent directly and an error is logged.

Queue mode needs a job runner and a database migration, see
[delivery](https://github.com/serge-pro-dev/payload-plugins/blob/main/packages/shared/DELIVERY.md).
Email jobs contain the email text; completed jobs are deleted by Payload, failed ones stay in
`payload-jobs`.

## Options

| Option | Purpose |
|---|---|
| `delivery` | `'sync'` (default) or `'queue'` |
| `queue` | Payload Jobs queue name, default `default` |

MIT
