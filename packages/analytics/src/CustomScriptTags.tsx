import { GATE_ATTRIBUTE, type ConsentCategory } from '@serge-pro-dev/payload-plugins-shared/consent'
import type { ComponentPropsWithoutRef } from 'react'

import type { SnippetScript } from './lib/parseSnippet.js'

type ScriptProps = ComponentPropsWithoutRef<'script'>

const BOOLEAN_ATTRIBUTES: Record<string, string> = {
  async: 'async',
  defer: 'defer',
  nomodule: 'noModule',
}

const toScriptProps = (
  { attrs, content }: SnippetScript,
  category: ConsentCategory | null,
): ScriptProps => {
  const props: Record<string, unknown> = {}

  for (const [name, value] of Object.entries(attrs)) {
    if (name in BOOLEAN_ATTRIBUTES) {
      props[BOOLEAN_ATTRIBUTES[name]!] = true
    } else if (name === 'crossorigin') {
      props.crossOrigin = value
    } else if (name === 'referrerpolicy') {
      props.referrerPolicy = value
    } else {
      // src, type, integrity, id and data-* pass through unchanged.
      props[name] = value
    }
  }

  if (content) {
    props.dangerouslySetInnerHTML = { __html: content }
  }

  // Inert until the visitor agrees: the browser ignores type="text/plain" and
  // the consent runtime turns the tag into a real script afterwards.
  if (category) {
    if (typeof props.src === 'string') {
      props['data-src'] = props.src
      delete props.src
    }

    if (typeof props.type === 'string') props['data-type'] = props.type

    props.type = 'text/plain'
    props[GATE_ATTRIBUTE] = category
  }

  return props as ScriptProps
}

/**
 * Server component. Renders plain <script> tags into the initial HTML so the
 * browser executes them during parsing, in document order, without waiting
 * for React hydration.
 */
export function CustomScriptTags({
  category = null,
  scripts,
}: {
  /** Consent category to wait for; null renders normal scripts. */
  category?: ConsentCategory | null
  scripts: SnippetScript[]
}) {
  return (
    <>
      {scripts.map((script, index) => (
        <script key={index} {...toScriptProps(script, category)} />
      ))}
    </>
  )
}

/**
 * Server component. Renders <noscript> fallbacks (e.g. tracking pixels).
 * The HTML comes from the admin-only Analytics global, the same trust level
 * as the scripts above. suppressHydrationWarning: browsers with JS enabled
 * parse <noscript> content as text, so React would otherwise report a
 * mismatch in development.
 */
export function CustomNoscriptTags({ noscripts }: { noscripts: string[] }) {
  return (
    <>
      {noscripts.map((html, index) => (
        <noscript key={index} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: html }} />
      ))}
    </>
  )
}
