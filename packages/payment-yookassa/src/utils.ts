export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** Raw id of a relationship value (populated document or plain id). Keeps the id type. */
export const getDocumentID = (value: unknown): number | string | undefined => {
  const id = isRecord(value) ? value.id : value

  if (typeof id === 'number' && Number.isFinite(id)) return id

  if (typeof id === 'string' && id.trim()) return id

  return undefined
}

/** Relationship id as a string, for comparisons. */
export const getRelationshipID = (value: unknown): string | undefined => {
  const id = getDocumentID(value)

  return id === undefined ? undefined : String(id)
}

export const normalizeEmail = (value: unknown): string | undefined => {
  if (typeof value !== 'string') return undefined

  const email = value.trim().toLowerCase()

  return email || undefined
}

/** `base` + `path` with query parameters; empty values are skipped. */
export const buildReturnUrl = (
  base: string,
  path: string,
  params: Record<string, string | undefined>,
): string => {
  const url = new URL(path, base)

  for (const [key, value] of Object.entries(params)) {
    if (value) url.searchParams.set(key, value)
  }

  return url.toString()
}
