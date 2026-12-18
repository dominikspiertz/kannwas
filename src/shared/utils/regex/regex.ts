/**
 * The regular expressions of the app, named for what they match. A pattern with the `g` flag finds
 * every match in a text and is only passed to `replace`, `replaceAll`, `split` or `matchAll`, which
 * reset its `lastIndex`; `test` and `exec` would carry that position from one call to the next.
 */
export const whitespacePattern = /\s+/gu

export const trailingSpacesPattern = / +$/gmu

export const uuidPattern = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gu

/**
 * A run of non-space characters that holds a slash, such as a file path or a url.
 */
export const pathPattern = /\S*\/\S*/gu

export const numberPattern = /\d+/gu

export const threeDashLinePattern = /^---$/gmu

/**
 * A full stop that ends the text, not one that ends a line inside it.
 */
export const trailingStopPattern = /\.$/u

/**
 * The last part of a path: the file or folder it names.
 */
export const lastPathSegmentPattern = /[^/]+$/u

/**
 * The last part of a path with the slash before it.
 */
export const lastPathSegmentWithSlashPattern = /\/[^/]*$/u

/**
 * A parenthesised part at the end of a text, from its first opening parenthesis on.
 */
export const trailingParenthesesPattern = /\(.*\)$/u

/**
 * Lower-case letters, digits and hyphens that start with a letter or a digit.
 */
export const lowercaseSlugPattern = /^[a-z0-9][a-z0-9-]*$/u

export const sha256HexPattern = /^[0-9a-f]{64}$/u

export const lineStartPattern = /^/gmu
