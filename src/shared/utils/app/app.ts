/**
 * The name of the app as a person reads it, in a sentence and in a heading.
 */
export const appName = 'Kannwas'

/**
 * The name of the app where a machine reads it: the command a person types, the folder in a
 * project and the name of a file.
 */
export const appCommandName = appName.toLowerCase()

/**
 * The version of the app: `build.ts` replaces `Bun.env.KANNWAS_VERSION` with the version it embeds,
 * so the binary reads no environment; from source the variable is absent and the development
 * version applies.
 */
export const appVersion = Bun.env.KANNWAS_VERSION ?? '0.0.0-dev'
