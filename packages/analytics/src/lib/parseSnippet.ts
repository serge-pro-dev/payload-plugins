import { parseFragment } from 'parse5'

/**
 * A single <script> element extracted from an admin-provided snippet.
 * Plain JSON on purpose: it is stored in the Next.js data cache.
 */
export type SnippetScript = {
  attrs: Record<string, string>
  content: string
}

export type ParsedSnippet = {
  scripts: SnippetScript[]
  /** Inner HTML of every <noscript> block (tracking pixels and similar fallbacks). */
  noscripts: string[]
  /** Top-level tags that are neither <script> nor <noscript> and are therefore not rendered. */
  ignoredTags: string[]
}

// Minimal structural view of parse5's default tree adapter nodes.
type ParsedNode = {
  nodeName: string
  attrs?: { name: string; value: string }[]
  childNodes?: ParsedNode[]
  value?: string
}

const ALLOWED_ATTRIBUTES = new Set([
  'src',
  'type',
  'async',
  'defer',
  'crossorigin',
  'integrity',
  'referrerpolicy',
  'nomodule',
  'id',
])

const isAllowedAttribute = (name: string) =>
  ALLOWED_ATTRIBUTES.has(name) || name.startsWith('data-')

const getTextContent = (node: ParsedNode): string =>
  (node.childNodes ?? [])
    .map((child) => (child.nodeName === '#text' ? (child.value ?? '') : ''))
    .join('')

const isElement = (node: ParsedNode) => !node.nodeName.startsWith('#')

/**
 * Extracts <script> and <noscript> elements from an HTML snippet using the
 * spec-compliant parse5 parser. Runs on the server only.
 *
 * - Script attributes are limited to an allowlist plus data-* (needed by
 *   Plausible, Umami and similar snippets).
 * - parse5 parses with scripting enabled (like a browser with JS on), so the
 *   content of <noscript> arrives as raw text. That is exactly the HTML we
 *   want to output again, so it is kept verbatim as a string.
 * - Elements nested inside other elements are found as well.
 * - <template> contents are not inspected.
 */
export function parseSnippet(html: string | null | undefined): ParsedSnippet {
  if (!html?.trim()) return { scripts: [], noscripts: [], ignoredTags: [] }

  const fragment = parseFragment(html) as unknown as ParsedNode
  const scripts: SnippetScript[] = []
  const noscripts: string[] = []

  const visit = (node: ParsedNode) => {
    for (const child of node.childNodes ?? []) {
      if (!isElement(child)) continue

      if (child.nodeName === 'script') {
        const attrs: Record<string, string> = {}

        for (const { name, value } of child.attrs ?? []) {
          if (isAllowedAttribute(name)) attrs[name] = value
        }

        const content = getTextContent(child)

        // A script without src and without code does nothing.
        if (attrs.src || content.trim()) {
          scripts.push({ attrs, content })
        }

        continue
      }

      if (child.nodeName === 'noscript') {
        const inner = getTextContent(child).trim()

        if (inner) noscripts.push(inner)

        continue
      }

      if (child.nodeName !== 'template') {
        visit(child)
      }
    }
  }

  visit(fragment)

  const ignoredTags = Array.from(
    new Set(
      (fragment.childNodes ?? [])
        .filter(
          (child) =>
            isElement(child) && child.nodeName !== 'script' && child.nodeName !== 'noscript',
        )
        .map((child) => child.nodeName),
    ),
  )

  return { scripts, noscripts, ignoredTags }
}
