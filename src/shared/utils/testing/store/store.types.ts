import type { openStore, Store } from '../../../../db'

export type WithStore = <Result>(
  projectDir: Parameters<typeof openStore>[0],
  callback: (store: Store) => Result
) => Result
