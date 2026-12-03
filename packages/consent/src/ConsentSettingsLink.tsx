'use client'

import { CONSENT_OPEN_EVENT } from '@serge-pro-dev/payload-plugins-shared/consent/client'
import type { ButtonHTMLAttributes } from 'react'

/** A button for the footer that reopens the cookie settings. */
export function ConsentSettingsLink({
  children = 'Cookie settings',
  onClick,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      {...props}
      onClick={(event) => {
        onClick?.(event)
        window.dispatchEvent(new CustomEvent(CONSENT_OPEN_EVENT))
      }}
    >
      {children}
    </button>
  )
}
