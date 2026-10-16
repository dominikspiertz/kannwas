export const convertToError = (thrown: unknown) =>
  thrown instanceof Error ? thrown : new Error(String(thrown))
