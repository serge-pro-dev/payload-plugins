'use client'

import {
  CONSENT_OPEN_EVENT,
  initConsent,
  type ConsentApi,
} from '@serge-pro-dev/payload-plugins-shared/consent/client'
import type { ConsentChoice } from '@serge-pro-dev/payload-plugins-shared/consent'
import type { ConsentSettings } from '@serge-pro-dev/payload-plugins-shared/consent/next'
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'

import './consent.css'

type View = 'hidden' | 'banner' | 'settings'

const FOCUSABLE = 'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'

function CookieIcon() {
  return (
    <svg
      aria-hidden="true"
      className="cc-icon"
      fill="none"
      height="34"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.75"
      viewBox="0 0 24 24"
      width="34"
    >
      <path d="M12 2a10 10 0 1 0 10 10 4 4 0 0 1-5-5 4 4 0 0 1-5-5" />
      <path d="M8.5 8.5v.01" />
      <path d="M16 15.5v.01" />
      <path d="M12 12v.01" />
      <path d="M11 17v.01" />
      <path d="M7 14v.01" />
    </svg>
  )
}

function Switch({
  checked,
  disabled,
  labelledBy,
  onChange,
}: {
  checked: boolean
  disabled?: boolean
  labelledBy: string
  onChange?: (checked: boolean) => void
}) {
  return (
    <button
      aria-checked={checked}
      aria-labelledby={labelledBy}
      className="cc-switch"
      disabled={disabled}
      onClick={() => onChange?.(!checked)}
      role="switch"
      type="button"
    >
      <span className="cc-switch-thumb" />
    </button>
  )
}

/**
 * Cookie banner and settings dialog. The visitor's decision is read in the
 * browser after hydration, so pages stay statically rendered.
 */
export function ConsentBanner({ settings }: { settings: ConsentSettings }) {
  const { texts } = settings
  const uid = useId()

  const [view, setView] = useState<View>('hidden')
  const [choice, setChoice] = useState<ConsentChoice>({ analytics: false, marketing: false })

  const apiRef = useRef<ConsentApi | null>(null)
  const dialogRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const api = initConsent({
      mode: settings.mode,
      version: settings.version,
      cookieLifetimeDays: settings.cookieLifetimeDays,
      googleConsentMode: settings.googleConsentMode,
    })

    apiRef.current = api

    const current = api.get()

    setChoice({ analytics: current.analytics, marketing: current.marketing })

    if (!current.decided) setView('banner')

    const onOpen = () => {
      const snapshot = api.get()

      setChoice({ analytics: snapshot.analytics, marketing: snapshot.marketing })
      setView('settings')
    }

    window.addEventListener(CONSENT_OPEN_EVENT, onOpen)

    return () => window.removeEventListener(CONSENT_OPEN_EVENT, onOpen)
  }, [settings.mode, settings.version, settings.cookieLifetimeDays, settings.googleConsentMode])

  useEffect(() => {
    if (view === 'settings') dialogRef.current?.focus()
  }, [view])

  const closeSettings = () => {
    setView(apiRef.current?.get().decided ? 'hidden' : 'banner')
  }

  const acceptAll = () => {
    apiRef.current?.acceptAll()
    setView('hidden')
  }

  const rejectAll = () => {
    apiRef.current?.rejectAll()
    setView('hidden')
  }

  const save = () => {
    apiRef.current?.set(choice)
    setView('hidden')
  }

  const onDialogKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.stopPropagation()
      closeSettings()

      return
    }

    if (event.key !== 'Tab' || !dialogRef.current) return

    const items = Array.from(dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE))

    if (items.length === 0) return

    const first = items[0]!
    const last = items[items.length - 1]!

    if (event.shiftKey && (document.activeElement === first || document.activeElement === dialogRef.current)) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  if (view === 'hidden') return null

  const titleId = `${uid}-title`

  const policyLink = (label: string) =>
    settings.policyUrl ? (
      <a className="cc-link" href={settings.policyUrl}>
        {label}
      </a>
    ) : (
      label
    )

  // "We use {link} for ...": the marker is replaced by the policy link.
  const [compactBefore = '', compactAfter] = texts.compactText.split('{link}')

  return (
    <div className="cc-root">
      {view === 'banner' && settings.compact && (
        <section
          aria-label={texts.compactLinkLabel}
          className={`cc-banner cc-compact cc-pos-${settings.position}`}
        >
          <p className="cc-text cc-compact-text">
            {compactBefore}
            {compactAfter === undefined ? null : policyLink(texts.compactLinkLabel)}
            {compactAfter}
          </p>
          <div className="cc-actions">
            {settings.showRejectButton && (
              <button className="cc-btn cc-btn-secondary" onClick={rejectAll} type="button">
                {texts.rejectAll}
              </button>
            )}
            {settings.showManageButton && (
              <button className="cc-btn cc-btn-secondary" onClick={() => setView('settings')} type="button">
                {texts.manage}
              </button>
            )}
            <button className="cc-btn cc-btn-primary" onClick={acceptAll} type="button">
              {texts.compactAccept}
            </button>
          </div>
        </section>
      )}

      {view === 'banner' && !settings.compact && (
        <section aria-labelledby={titleId} className={`cc-banner cc-pos-${settings.position}`}>
          <CookieIcon />
          <div className="cc-body">
            <h2 className="cc-title" id={titleId}>
              {texts.title}
            </h2>
            <p className="cc-text">
              {texts.description}
              {settings.policyUrl && (
                <>
                  {' '}
                  <a className="cc-link" href={settings.policyUrl}>
                    {texts.policyLabel}
                  </a>
                </>
              )}
            </p>
            <div className="cc-actions">
              <button className="cc-btn cc-btn-primary" onClick={acceptAll} type="button">
                {texts.acceptAll}
              </button>
              {settings.showManageButton && (
                <button className="cc-btn cc-btn-secondary" onClick={() => setView('settings')} type="button">
                  {texts.manage}
                </button>
              )}
              {settings.showRejectButton && (
                <button className="cc-btn cc-btn-outline" onClick={rejectAll} type="button">
                  {texts.rejectAll}
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {view === 'settings' && (
        <div
          className="cc-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeSettings()
          }}
        >
          <div
            aria-labelledby={titleId}
            aria-modal="true"
            className="cc-dialog"
            onKeyDown={onDialogKeyDown}
            ref={dialogRef}
            role="dialog"
            tabIndex={-1}
          >
            <div className="cc-dialog-head">
              <h2 className="cc-title cc-title-sm" id={titleId}>
                {texts.settingsTitle}
              </h2>
              <button aria-label={texts.close} className="cc-close" onClick={closeSettings} type="button">
                <svg aria-hidden="true" fill="none" height="18" stroke="currentColor" strokeLinecap="round" strokeWidth="2" viewBox="0 0 24 24" width="18">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            </div>
            <p className="cc-text">{texts.settingsDescription}</p>

            <div className="cc-category">
              <div>
                <div className="cc-category-title" id={`${uid}-necessary`}>
                  {texts.necessaryTitle}
                </div>
                <div className="cc-category-text">{texts.necessaryDescription}</div>
              </div>
              <Switch checked disabled labelledBy={`${uid}-necessary`} />
            </div>

            <div className="cc-category">
              <div>
                <div className="cc-category-title" id={`${uid}-analytics`}>
                  {texts.analyticsTitle}
                </div>
                <div className="cc-category-text">{texts.analyticsDescription}</div>
              </div>
              <Switch
                checked={choice.analytics}
                labelledBy={`${uid}-analytics`}
                onChange={(analytics) => setChoice((previous) => ({ ...previous, analytics }))}
              />
            </div>

            <div className="cc-category">
              <div>
                <div className="cc-category-title" id={`${uid}-marketing`}>
                  {texts.marketingTitle}
                </div>
                <div className="cc-category-text">{texts.marketingDescription}</div>
              </div>
              <Switch
                checked={choice.marketing}
                labelledBy={`${uid}-marketing`}
                onChange={(marketing) => setChoice((previous) => ({ ...previous, marketing }))}
              />
            </div>

            <div className="cc-actions">
              <button className="cc-btn cc-btn-primary" onClick={acceptAll} type="button">
                {texts.acceptAll}
              </button>
              <button className="cc-btn cc-btn-secondary" onClick={save} type="button">
                {texts.save}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
