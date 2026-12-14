import type { Access, FieldAccess, PayloadRequest } from 'payload'

/**
 * Who may read and change the settings of an integration: bot tokens, webhook URLs.
 *
 * Payload's "is logged in" is not enough here. In a shop the buyers are users of the same
 * collection as the staff, so a registered buyer would be able to read the secrets. The
 * project says who is allowed, for example with its own `isAdmin`:
 *
 *   telegramPlugin({ access: { read: isAdmin, update: isAdmin } })
 */
export type SettingsAccess = { read: Access; update: Access }

/**
 * An access function of a collection or global, as the access of a single field. The slug of
 * the collection or global the field belongs to is passed on, as the access function expects.
 */
export const asFieldAccess =
  (access: Access): FieldAccess =>
  async (args) => {
    const { id, data, req } = args
    const slug = args.collection?.slug ?? args.global?.slug ?? ''

    return (await access({ req, id, data, slug })) === true
  }

/**
 * For endpoints: the same access function, asked directly. Only `true` lets the request in.
 * `slug` is the collection or global the request is about.
 */
export const isAllowed = async (
  access: Access,
  req: PayloadRequest,
  slug: string,
): Promise<boolean> => (await access({ req, slug })) === true
