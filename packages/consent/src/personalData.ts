import { createHash } from 'node:crypto'

import { l } from '@serge-pro-dev/payload-plugins-shared/i18n'
import { APIError, type CollectionBeforeChangeHook, type Field } from 'payload'

import {
  PERSONAL_DATA_DEFAULTS,
  PERSONAL_DATA_FIELD_NAME,
  findPersonalDataBlock,
  isConsentValue,
  type PersonalDataBlock,
} from './personalDataShared.js'

export type PersonalDataRecord = {
  given: true
  /** Server time of the submission (ISO 8601). */
  at: string
  /** Short hash of the text and link the visitor saw. */
  textVersion: string
  text: string
  linkLabel: string
  linkUrl: string
}

/** Identifies the exact wording: it changes whenever the text or the link changes. */
export const hashConsentText = ({
  linkLabel = '',
  linkUrl = '',
  text = '',
}: Pick<PersonalDataBlock, 'linkLabel' | 'linkUrl' | 'text'>): string =>
  createHash('sha256').update(`${text}\n${linkLabel}\n${linkUrl}`).digest('hex').slice(0, 12)

export const buildPersonalDataRecord = (
  block: PersonalDataBlock,
  now: Date = new Date(),
): PersonalDataRecord => ({
  given: true,
  at: now.toISOString(),
  textVersion: hashConsentText(block),
  text: block.text ?? '',
  linkLabel: block.linkLabel ?? '',
  linkUrl: block.linkUrl ?? '',
})

type SubmissionItem = { field?: string; value?: unknown }

/**
 * form-submissions, beforeChange (create).
 * Forms without the consent field are untouched. Otherwise the submission is
 * refused without consent and gets a record built on the server from the form
 * itself; whatever the browser sent for that record is discarded.
 */
export const personalDataBeforeChange: CollectionBeforeChangeHook = async ({
  data,
  operation,
  req,
}) => {
  if (operation !== 'create') return data

  const next = { ...data } as Record<string, unknown>

  delete next.personalDataConsent

  const rawForm = next.form as string | number | { id?: string | number } | undefined
  const formID = typeof rawForm === 'object' && rawForm !== null ? rawForm.id : rawForm

  if (!formID) return next

  const form = await req.payload.findByID({
    collection: 'forms',
    id: formID,
    depth: 0,
    overrideAccess: true,
  })

  const block = findPersonalDataBlock(form)

  if (!block) return next

  const name = block.name || PERSONAL_DATA_FIELD_NAME
  const item = (next.submissionData as SubmissionItem[] | undefined)?.find(
    (entry) => entry.field === name,
  )

  if (!isConsentValue(item?.value)) {
    throw new APIError(
      block.errorMessage?.trim() || PERSONAL_DATA_DEFAULTS.ru.errorMessage,
      400,
      undefined,
      true,
    )
  }

  next.personalDataConsent = buildPersonalDataRecord(block)

  return next
}

const readOnly = { readOnly: true }

/** Read-only record on every form submission (visible to logged-in users only). */
export const personalDataRecordField: Field = {
  name: 'personalDataConsent',
  type: 'group',
  label: l('Personal data consent', 'Согласие на обработку персональных данных'),
  access: {
    read: ({ req }) => Boolean(req.user),
    update: () => false,
  },
  admin: {
    condition: (data) => Boolean(data?.personalDataConsent?.given),
  },
  fields: [
    { name: 'given', type: 'checkbox', label: l('Consent given', 'Согласие дано'), admin: readOnly },
    {
      name: 'at',
      type: 'date',
      label: l('Given at', 'Дата согласия'),
      admin: { ...readOnly, date: { pickerAppearance: 'dayAndTime' } },
    },
    { name: 'textVersion', type: 'text', label: l('Text version', 'Версия текста'), admin: readOnly },
    { name: 'text', type: 'textarea', label: l('Text shown', 'Показанный текст'), admin: readOnly },
    { name: 'linkLabel', type: 'text', label: l('Link text', 'Текст ссылки'), admin: readOnly },
    { name: 'linkUrl', type: 'text', label: l('Link URL', 'URL ссылки'), admin: readOnly },
  ],
}
