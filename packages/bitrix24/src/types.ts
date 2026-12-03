import type { DeliveryMode } from '@serge-pro-dev/payload-plugins-shared/delivery'
import type { AttributionTouch } from '@serge-pro-dev/payload-plugins-shared/utm'

export type Bitrix24EntityType = 'lead' | 'deal'

export type Bitrix24FormField = {
  name?: string
  label?: string
}

export type Bitrix24SubmissionItem = {
  field: string
  value: unknown
}

export type Bitrix24FieldMapping = {
  payloadField?: string
  bitrix24Field?: string
}

/** One Bitrix24 integration row of a form. */
export type Bitrix24RowConfig = {
  id?: string | null
  /** Off = paused. Missing counts as on. */
  bitrix24Enabled?: boolean | null
  bitrix24WebhookUrl?: string
  bitrix24EntityType?: Bitrix24EntityType
  bitrix24AutoMapFields?: boolean
  bitrix24SendUTM?: boolean
  bitrix24UTMAttribution?: 'first_touch' | 'last_touch'
  bitrix24FieldMappings?: Bitrix24FieldMapping[]
}

/** The form document as far as this plugin cares. */
export type Bitrix24FormDoc = {
  title?: string
  fields?: Bitrix24FormField[]
  bitrix24?: Bitrix24RowConfig[] | null
}

/** Row settings plus the form data needed to build the CRM item. */
export type Bitrix24FormConfig = Bitrix24RowConfig & {
  title?: string
  fields?: Bitrix24FormField[]
}

export type Bitrix24PluginOptions = {
  /** "sync" (default) calls Bitrix24 during the form request, "queue" uses Payload Jobs. */
  delivery?: DeliveryMode
  /** Payload Jobs queue name. Defaults to "default". */
  queue?: string
  /**
   * Extra allowed webhook hosts (self-hosted Bitrix24, other domains):
   * exact hosts or "*.example.com". BITRIX24_ALLOWED_HOSTS is merged in.
   */
  allowedHosts?: string[]
  /** Timeout of every Bitrix24 request in ms. Defaults to 8000. */
  timeoutMs?: number
}

export type Bitrix24JobInput = {
  submissionID: string | number
  formID: string | number
  /** Id of the integration row; the index is the fallback. */
  rowID?: string | null
  rowIndex?: number
  /** Attribution touch read from the visitor's cookies when the form was submitted. */
  touch: AttributionTouch | null
}
