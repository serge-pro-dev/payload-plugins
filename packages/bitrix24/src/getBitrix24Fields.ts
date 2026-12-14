import { isAllowed } from '@serge-pro-dev/payload-plugins-shared/access'
import { DEFAULT_TIMEOUT_MS, fetchWithTimeout } from '@serge-pro-dev/payload-plugins-shared/delivery'
import type { PayloadHandler } from 'payload'

import { Bitrix24ConfigError, parseBitrix24Webhook, resolveAllowedHosts } from './allowedHosts.js'
import type { Bitrix24PluginOptions } from './types.js'

type Bitrix24Field = {
  title?: string
  type?: string
  isRequired?: boolean
  isReadOnly?: boolean
  isImmutable?: boolean
  isMultiple?: boolean
  isDynamic?: boolean
}

type Bitrix24FieldsResponse = {
  result?: Record<string, Bitrix24Field>
  error?: string
  error_description?: string
}

export const createGetBitrix24Fields = (options: Bitrix24PluginOptions): PayloadHandler => {
  const allowedHosts = resolveAllowedHosts(options.allowedHosts)
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS

  return async (req) => {
    // Only the people who may change the settings can ask the portal for its fields.
    if (!(await isAllowed(options.access.update, req, 'forms'))) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 })
    }

    try {
      const body = (await req.json?.()) as
        | {
            formID?: string | number
            entityType?: 'lead' | 'deal'
            rowID?: string | null
            rowIndex?: number
          }
        | undefined

      if (!body || !body.formID || !['lead', 'deal'].includes(body.entityType || '')) {
        return Response.json({ error: 'Form ID and valid entity type are required' }, { status: 400 })
      }

      const form = (await req.payload.findByID({
        collection: 'forms',
        id: body.formID,
        depth: 0,
        overrideAccess: true,
      })) as {
        bitrix24?: { id?: string | null; bitrix24WebhookUrl?: string }[] | null
      }

      const rows = form.bitrix24 || []

      const row =
        (body.rowID ? rows.find((item) => item.id === body.rowID) : undefined) ??
        rows[body.rowIndex ?? 0]

      if (!row?.bitrix24WebhookUrl) {
        return Response.json(
          { error: 'Bitrix24 webhook URL is not configured for this form' },
          { status: 400 },
        )
      }

      // Only https URLs on allowed Bitrix24 hosts are requested (SSRF protection).
      const webhook = parseBitrix24Webhook(row.bitrix24WebhookUrl, allowedHosts)

      const method = body.entityType === 'deal' ? 'crm.deal.fields' : 'crm.lead.fields'

      webhook.pathname = `${webhook.pathname.replace(/\/+$/, '')}/${method}.json`

      const response = await fetchWithTimeout(webhook, { method: 'POST' }, timeoutMs)

      const result = (await response.json()) as Bitrix24FieldsResponse

      if (!response.ok || result.error || !result.result) {
        throw new Error(result.error_description || result.error || response.statusText)
      }

      const fields = Object.entries(result.result)
        .filter(([, field]) => !field.isReadOnly)
        .map(([code, field]) => ({
          code,
          title: field.title || code,
          type: field.type || 'unknown',
          required: Boolean(field.isRequired),
          multiple: Boolean(field.isMultiple),
          custom: Boolean(field.isDynamic),
        }))
        .sort((a, b) => a.title.localeCompare(b.title))

      return Response.json({ fields })
    } catch (error) {
      if (error instanceof Bitrix24ConfigError) {
        return Response.json({ error: error.message }, { status: 400 })
      }

      const isClientDisconnect =
        error instanceof Error &&
        (error.name === 'AbortError' || ('code' in error && error.code === 'ECONNRESET'))

      if (isClientDisconnect) {
        return new Response(null, { status: 499 })
      }

      req.payload.logger.error({
        err: error,
        msg: 'Failed to retrieve Bitrix24 fields',
      })

      return Response.json(
        {
          error: error instanceof Error ? error.message : 'Failed to retrieve Bitrix24 fields',
        },
        { status: 500 },
      )
    }
  }
}
