/**
 * Whether options.binary is a path, taken from the project folder or the root, and not a name
 * looked up on the PATH: a path has a slash, as Bun.which tells them apart.
 */
export const isBinaryPath = (binary: string) => binary.includes('/')
