'use client'

import { useId } from 'react'

import { PERSONAL_DATA_DEFAULTS, PERSONAL_DATA_FIELD_NAME } from './personalDataShared.js'

import './consent-form.css'

type Props = {
  name?: string
  text?: string
  linkLabel?: string
  linkUrl?: string
  errorMessage?: string
  /** react-hook-form `register` and `errors`, as the form builder passes them to every field. */
  register: (name: string, options?: { required?: string | boolean }) => Record<string, unknown>
  errors?: Record<string, { message?: unknown } | undefined>
}

/**
 * Form-builder field "Personal data consent": a required checkbox with a link.
 * Register it in the project's field map:
 *
 *   personalDataConsent: PersonalDataConsentField
 */
export function PersonalDataConsentField({
  name = PERSONAL_DATA_FIELD_NAME,
  text,
  linkLabel,
  linkUrl,
  errorMessage,
  register,
  errors,
}: Props) {
  const id = useId()
  const message = errorMessage?.trim() || PERSONAL_DATA_DEFAULTS.ru.errorMessage
  const error = errors?.[name]

  return (
    <div className="cc-field">
      <label className="cc-field-row" htmlFor={id}>
        <input
          aria-describedby={error ? `${id}-error` : undefined}
          aria-invalid={Boolean(error)}
          className="cc-field-box"
          id={id}
          type="checkbox"
          {...register(name, { required: message })}
        />
        <span>
          {text}
          {linkUrl && (
            <>
              {' '}
              <a href={linkUrl} rel="noopener noreferrer" target="_blank">
                {linkLabel || linkUrl}
              </a>
            </>
          )}
        </span>
      </label>
      {error && (
        <p className="cc-field-error" id={`${id}-error`} role="alert">
          {typeof error.message === 'string' && error.message ? error.message : message}
        </p>
      )}
    </div>
  )
}
