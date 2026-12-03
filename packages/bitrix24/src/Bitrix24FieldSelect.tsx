'use client'

import {
  FieldLabel,
  ReactSelect,
  useDocumentInfo,
  useField,
  useFormFields,
  useTranslation,
} from '@payloadcms/ui'
import { l, pick } from '@serge-pro-dev/payload-plugins-shared/i18n'
import type { TextFieldClientProps } from 'payload'
import { useEffect, useState, type FC } from 'react'

const TEXT = {
  label: l('Bitrix24 Field', 'Поле Bitrix24'),
  saveFirst: l(
    'Save the form first to load Bitrix24 fields.',
    'Сначала сохраните форму, чтобы загрузить поля Bitrix24.',
  ),
  placeholder: l('Select a Bitrix24 field...', 'Выберите поле Bitrix24...'),
  required: l('Required', 'Обязательное'),
  loadFailed: l('Failed to load Bitrix24 fields', 'Не удалось загрузить поля Bitrix24'),
  description: l(
    'The Bitrix24 CRM field code. The list updates when CRM Entity Type changes.',
    'Код поля CRM Bitrix24. Список обновляется при смене типа сущности CRM.',
  ),
}

type CRMFieldOption = {
  code: string
  title: string
  type: string
  required: boolean
  multiple: boolean
  custom: boolean
}

type SelectOption = {
  label: string
  value: string
}

export const Bitrix24FieldSelect: FC<TextFieldClientProps> = ({ path, field, readOnly }) => {
  const { value, setValue } = useField<string>({ path })
  const { id } = useDocumentInfo()
  const { i18n } = useTranslation()
  const language = i18n.language

  // path: bitrix24.<row>.bitrix24FieldMappings.<n>.bitrix24Field -> the integration row
  const rowPath = path.split('.').slice(0, -3).join('.')
  const rowIndex = Number(rowPath.split('.').pop())

  const entityType = useFormFields(([fields]) => fields[`${rowPath}.bitrix24EntityType`]?.value)

  const rowID = useFormFields(([fields]) => fields[`${rowPath}.id`]?.value) as string | undefined

  const [fields, setFields] = useState<CRMFieldOption[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!id || (entityType !== 'lead' && entityType !== 'deal')) {
      setFields([])
      return
    }

    const controller = new AbortController()

    const loadFields = async () => {
      setLoading(true)
      setError('')

      try {
        const response = await fetch('/api/bitrix24/fields', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            formID: id,
            entityType,
            rowID: rowID || null,
            rowIndex: Number.isFinite(rowIndex) ? rowIndex : 0,
          }),
          signal: controller.signal,
        })

        const result = await response.json()

        if (!response.ok) {
          throw new Error(result.error || pick(TEXT.loadFailed, language))
        }

        setFields(result.fields || [])
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return

        setError(err instanceof Error ? err.message : pick(TEXT.loadFailed, language))
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    void loadFields()

    return () => controller.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, entityType, rowID, rowIndex])

  const options: SelectOption[] = fields.map((item) => ({
    label: `${item.title} — ${item.code} · ${item.type}${item.required ? ` · ${pick(TEXT.required, language)}` : ''}`,
    value: item.code,
  }))

  // The label and the select input must share one id, otherwise the browser
  // reports "label for doesn't match any element id".
  const inputId = `bitrix24-field-${path.replace(/[^\w-]/g, '__')}`

  const selectedOption =
    options.find((option) => option.value === value) || (value ? { label: value, value } : undefined)

  return (
    // A custom Field component has to apply the row width itself.
    <div className="field-type" style={{ flex: '1 1 0', minWidth: 0 }}>
      <FieldLabel
        htmlFor={id ? inputId : undefined}
        label={field?.label || pick(TEXT.label, language)}
        path={path}
        required={field?.required}
      />

      {!id ? (
        <p>{pick(TEXT.saveFirst, language)}</p>
      ) : (
        <>
          <ReactSelect
            inputId={inputId}
            options={options}
            value={selectedOption}
            onChange={(option) => {
              const selected = option as SelectOption | null
              setValue(selected?.value || '')
            }}
            placeholder={pick(TEXT.placeholder, language)}
            isClearable
            isSearchable={false}
            isLoading={loading}
            disabled={readOnly || loading || options.length === 0}
          />

          {error && <p style={{ color: 'var(--theme-error-500)', marginTop: '8px' }}>{error}</p>}
        </>
      )}

      <div className="field-description">{pick(TEXT.description, language)}</div>
    </div>
  )
}
