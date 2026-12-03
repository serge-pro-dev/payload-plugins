import {
  DEFAULT_QUEUE,
  DEFAULT_RETRIES,
  DEFAULT_TIMEOUT_MS,
  fetchWithTimeout,
  queueTask,
  resolveDeliveryMode,
} from '@serge-pro-dev/payload-plugins-shared/delivery'
import { isEnabled } from '@serge-pro-dev/payload-plugins-shared/enabled'
import {
  readAttributionTouch,
  sanitizeTouch,
  type AttributionTouch,
} from '@serge-pro-dev/payload-plugins-shared/utm'
import type { CollectionAfterChangeHook, TaskConfig } from 'payload'

import { Bitrix24ConfigError, parseBitrix24Webhook, resolveAllowedHosts } from './allowedHosts.js'
import type {
  Bitrix24FormConfig,
  Bitrix24FormDoc,
  Bitrix24JobInput,
  Bitrix24PluginOptions,
  Bitrix24RowConfig,
  Bitrix24SubmissionItem,
} from './types.js'

export const BITRIX24_TASK_SLUG = 'sendBitrix24Lead'

/** Marks CRM items created by this plugin; together with ORIGIN_ID it prevents duplicates on retries. */
const ORIGINATOR_ID = 'payload-form-submission'

type Bitrix24Response = {
  result?: unknown
  error?: string
  error_description?: string
}

type CRMFields = Record<string, unknown>

const getErrorMessage = (error: unknown) =>
  error instanceof Error ? error.message : 'Unknown error'

const isActive = (row: Bitrix24RowConfig) =>
  isEnabled(row.bitrix24Enabled) && Boolean(row.bitrix24WebhookUrl)

/** Stable key of a row: its id, or the position when the row has no id. */
const rowKey = (row: Bitrix24RowConfig, index: number) => row.id || String(index)

const getValue = (value: unknown): string => {
  if (value === null || value === undefined) return ''

  if (Array.isArray(value)) {
    return value.map(getValue).filter(Boolean).join(', ')
  }

  if (typeof value === 'object') {
    return JSON.stringify(value)
  }

  return String(value).trim()
}

const getMultifield = (value: string, type: string) => [
  {
    VALUE: value,
    VALUE_TYPE: type,
  },
]

// The cookie is parsed and sanitized by the shared reader (shared/utm):
// unknown keys are dropped and values are trimmed and length-limited.
const getUTMFields = (touch: AttributionTouch | null): CRMFields => {
  if (!touch) return {}

  const fieldMap = {
    utm_source: 'UTM_SOURCE',
    utm_medium: 'UTM_MEDIUM',
    utm_campaign: 'UTM_CAMPAIGN',
    utm_content: 'UTM_CONTENT',
    utm_term: 'UTM_TERM',
  } as const

  const fields: CRMFields = {}

  for (const [source, target] of Object.entries(fieldMap)) {
    const value = touch[source as keyof typeof fieldMap]

    if (value) fields[target] = value
  }

  return fields
}

const standardFields: Record<string, { lead?: string; contact?: string; type?: string }> = {
  name: { lead: 'NAME', contact: 'NAME' },
  firstName: { lead: 'NAME', contact: 'NAME' },
  lastName: { lead: 'LAST_NAME', contact: 'LAST_NAME' },
  secondName: { lead: 'SECOND_NAME', contact: 'SECOND_NAME' },
  email: { lead: 'EMAIL', contact: 'EMAIL', type: 'EMAIL' },
  phone: { lead: 'PHONE', contact: 'PHONE', type: 'PHONE' },
  company: { lead: 'COMPANY_TITLE' },
  website: { lead: 'WEB', contact: 'WEB', type: 'WEB' },
}

const callBitrix24 = async (
  webhook: URL,
  method: string,
  params: Record<string, unknown>,
  timeoutMs: number,
): Promise<Bitrix24Response> => {
  const url = new URL(webhook)

  url.pathname = `${url.pathname.replace(/\/+$/, '')}/${method}.json`

  const response = await fetchWithTimeout(
    url,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(params),
    },
    timeoutMs,
  )

  const result = (await response.json().catch(() => ({}))) as Bitrix24Response

  if (!response.ok || result.error || result.result === undefined) {
    throw new Error(
      result.error_description ||
        result.error ||
        response.statusText ||
        `Bitrix24 responded with HTTP ${response.status}`,
    )
  }

  return result
}

const addEntity = (webhook: URL, method: string, fields: CRMFields, timeoutMs: number) =>
  callBitrix24(webhook, method, { fields }, timeoutMs)

/**
 * Looks for a CRM item created earlier for the same submission. Used before
 * creating anything on a queued (retried) delivery: a request that timed out
 * may still have created the item. Failures here are not fatal.
 */
const findExisting = async (
  webhook: URL,
  entity: 'lead' | 'deal' | 'contact',
  originID: string,
  timeoutMs: number,
): Promise<number | undefined> => {
  try {
    const response = await callBitrix24(
      webhook,
      `crm.${entity}.list`,
      {
        filter: { ORIGINATOR_ID, ORIGIN_ID: originID },
        select: ['ID'],
      },
      timeoutMs,
    )

    const first = Array.isArray(response.result) ? response.result[0] : undefined
    const id = Number((first as { ID?: string | number } | undefined)?.ID)

    return Number.isFinite(id) && id > 0 ? id : undefined
  } catch {
    return undefined
  }
}

type DeliverArgs = {
  form: Bitrix24FormConfig
  submissionData: Bitrix24SubmissionItem[]
  /** Attribution touch that was selected for this form, or null. */
  touch: AttributionTouch | null
  /** Set for queued deliveries: enables duplicate protection. */
  originID?: string
  allowedHosts: string[]
  timeoutMs: number
}

/**
 * Creates the lead (or contact + deal) in Bitrix24. Throws on failure:
 * Bitrix24ConfigError when the webhook is invalid or not allowed (retrying is
 * pointless), any other error when the request failed.
 */
export async function deliverToBitrix24({
  form,
  submissionData,
  touch,
  originID,
  allowedHosts,
  timeoutMs,
}: DeliverArgs): Promise<void> {
  const webhook = parseBitrix24Webhook(form.bitrix24WebhookUrl ?? '', allowedHosts)

  const entityType = form.bitrix24EntityType === 'deal' ? 'deal' : 'lead'
  const autoMap = form.bitrix24AutoMapFields !== false

  const labels = new Map(
    (form.fields || [])
      .filter((field) => typeof field.name === 'string')
      .map((field) => [field.name!, field.label || field.name!]),
  )

  const leadFields: CRMFields = {}
  const contactFields: CRMFields = {}
  const comments: string[] = []
  const mappedFields = new Set<string>()

  const customMappings = form.bitrix24FieldMappings || []

  // Manual mappings have priority over automatic mappings.
  for (const mapping of customMappings) {
    if (!mapping.payloadField || !mapping.bitrix24Field) continue

    const item = submissionData.find((entry) => entry.field === mapping.payloadField)

    if (!item) continue

    const value = getValue(item.value)
    if (!value) continue

    leadFields[mapping.bitrix24Field] = value
    mappedFields.add(item.field)
  }

  // Automatically map standard fields.
  if (autoMap) {
    for (const item of submissionData) {
      if (mappedFields.has(item.field)) continue

      const mapping = standardFields[item.field]
      if (!mapping) continue

      const value = getValue(item.value)
      if (!value) continue

      const target = entityType === 'deal' ? mapping.contact : mapping.lead

      if (!target) continue

      const destination = entityType === 'deal' ? contactFields : leadFields

      destination[target] = mapping.type ? getMultifield(value, mapping.type) : value

      mappedFields.add(item.field)
    }
  }

  // Keep all values that were not mapped in CRM comments.
  for (const item of submissionData) {
    if (mappedFields.has(item.field)) continue

    const value = getValue(item.value)
    if (!value) continue

    comments.push(`${labels.get(item.field) || item.field}: ${value}`)
  }

  const utmFields = form.bitrix24SendUTM ? getUTMFields(touch) : {}

  const origin: CRMFields = originID ? { ORIGINATOR_ID, ORIGIN_ID: originID } : {}

  // Retried delivery: do nothing when the item already exists.
  if (originID && (await findExisting(webhook, entityType, originID, timeoutMs))) return

  const title = `Website submission: ${form.title || 'Form'}`
  const commentText = comments.join('\n')

  let contactID: number | undefined

  // A deal stores contact details in a separate CRM contact.
  if (entityType === 'deal' && Object.keys(contactFields).length > 0) {
    // Bitrix24 requires a first or last name to create a contact.
    if (!contactFields.NAME && !contactFields.LAST_NAME) {
      contactFields.LAST_NAME = 'Website visitor'
    }

    if (commentText) {
      contactFields.COMMENTS = commentText
    }

    if (originID) {
      contactID = await findExisting(webhook, 'contact', originID, timeoutMs)
    }

    if (!contactID) {
      const contactResult = await addEntity(
        webhook,
        'crm.contact.add',
        { ...contactFields, ...origin },
        timeoutMs,
      )

      contactID = Number(contactResult.result)
    }
  }

  const entityFields: CRMFields = {
    TITLE: title,
    ...utmFields,
    ...leadFields,
    ...origin,
  }

  if (commentText) {
    entityFields.COMMENTS = commentText
  }

  if (contactID) {
    entityFields.CONTACT_ID = contactID
  }

  await addEntity(
    webhook,
    entityType === 'deal' ? 'crm.deal.add' : 'crm.lead.add',
    entityFields,
    timeoutMs,
  )
}

export const createSendBitrix24Lead = (
  options: Bitrix24PluginOptions = {},
): CollectionAfterChangeHook => {
  const delivery = resolveDeliveryMode(options.delivery)
  const queue = options.queue ?? DEFAULT_QUEUE
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS
  const allowedHosts = resolveAllowedHosts(options.allowedHosts)

  return async ({ doc, operation, req }) => {
    if (operation !== 'create') return doc

    const submission = doc as {
      form?: string | number | { id?: string | number }
      id: string | number
      submissionData?: Bitrix24SubmissionItem[]
    }

    const formID =
      typeof submission.form === 'object' && submission.form !== null
        ? submission.form.id
        : submission.form

    if (!formID) return doc

    try {
      const form = (await req.payload.findByID({
        collection: 'forms',
        id: formID,
        depth: 1,
        overrideAccess: true,
      })) as unknown as Bitrix24FormDoc

      const rows = form.bitrix24 || []

      for (const [index, row] of rows.entries()) {
        if (!isActive(row)) continue

        try {
          // Read the selected attribution cookie now: a queued job has no cookies.
          const touch = row.bitrix24SendUTM
            ? readAttributionTouch(
                req.headers.get('cookie'),
                row.bitrix24UTMAttribution === 'last_touch' ? 'last_touch' : 'first_touch',
              )
            : null

          if (delivery === 'queue') {
            try {
              await queueTask(
                req,
                BITRIX24_TASK_SLUG,
                {
                  submissionID: submission.id,
                  formID,
                  rowID: row.id ?? null,
                  rowIndex: index,
                  touch,
                } satisfies Bitrix24JobInput,
                queue,
              )

              continue
            } catch (error) {
              req.payload.logger.error({
                msg: `Bitrix24: could not queue the delivery (${getErrorMessage(error)}). Sending it directly.`,
              })
            }
          }

          await deliverToBitrix24({
            form: { ...row, title: form.title, fields: form.fields },
            submissionData: submission.submissionData || [],
            touch,
            allowedHosts,
            timeoutMs,
          })
        } catch (error) {
          req.payload.logger.error({
            msg: `Bitrix24 integration error (row ${index + 1}): ${getErrorMessage(error)}`,
          })
        }
      }
    } catch (error) {
      req.payload.logger.error({ msg: `Bitrix24 integration error: ${getErrorMessage(error)}` })
    }

    return doc
  }
}

/** Default hook (sync delivery). */
export const sendBitrix24Lead = createSendBitrix24Lead()

/**
 * Payload Jobs task. The webhook (a secret) is not stored in the job: the form
 * is loaded again when the job runs. Retries are safe because every attempt
 * first looks for an item created earlier for the same submission.
 */
export const createBitrix24Task = (
  options: Bitrix24PluginOptions = {},
): TaskConfig<{ input: Bitrix24JobInput; output: { status: string } }> => {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS
  const allowedHosts = resolveAllowedHosts(options.allowedHosts)

  return {
    slug: BITRIX24_TASK_SLUG,
    label: 'Send submission to Bitrix24',
    inputSchema: [
      { name: 'submissionID', type: 'json', required: true },
      { name: 'formID', type: 'json', required: true },
      { name: 'rowID', type: 'text' },
      { name: 'rowIndex', type: 'number' },
      { name: 'touch', type: 'json' },
    ],
    outputSchema: [{ name: 'status', type: 'text' }],
    retries: DEFAULT_RETRIES,
    handler: async ({ input, req }) => {
      const [submission, form] = await Promise.all([
        req.payload
          .findByID({
            collection: 'form-submissions',
            id: input.submissionID,
            depth: 0,
            overrideAccess: true,
          })
          .catch(() => null),
        req.payload
          .findByID({
            collection: 'forms',
            id: input.formID,
            depth: 0,
            overrideAccess: true,
          })
          .catch(() => null),
      ])

      const formDoc = form as unknown as Bitrix24FormDoc | null
      const rows = formDoc?.bitrix24 || []

      const rowIndex = input.rowID
        ? rows.findIndex((item) => item.id === input.rowID)
        : (input.rowIndex ?? -1)

      const row = rows[rowIndex >= 0 ? rowIndex : (input.rowIndex ?? -1)]

      // Paused after it was queued: nothing to do.
      if (row && !isEnabled(row.bitrix24Enabled)) {
        return { output: { status: 'skipped' } }
      }

      const formConfig: Bitrix24FormConfig | null =
        formDoc && row ? { ...row, title: formDoc.title, fields: formDoc.fields } : null

      if (!submission || !formConfig?.bitrix24WebhookUrl) {
        req.payload.logger.warn({
          msg: `Bitrix24: submission ${input.submissionID} or its webhook no longer exists. Skipped.`,
        })

        return { output: { status: 'skipped' } }
      }

      try {
        await deliverToBitrix24({
          form: formConfig,
          submissionData:
            (submission as unknown as { submissionData?: Bitrix24SubmissionItem[] }).submissionData ||
            [],
          touch: sanitizeTouch(input.touch),
          // One CRM item per submission and row, so several rows never collide.
          originID: `${input.submissionID}:${rowKey(row!, rowIndex >= 0 ? rowIndex : (input.rowIndex ?? 0))}`,
          allowedHosts,
          timeoutMs,
        })
      } catch (error) {
        if (error instanceof Bitrix24ConfigError) {
          req.payload.logger.error({ msg: `Bitrix24 delivery skipped: ${error.message}` })

          return { output: { status: 'skipped' } }
        }

        // Any other error: let Payload retry the job.
        throw error
      }

      return { output: { status: 'delivered' } }
    },
  }
}
