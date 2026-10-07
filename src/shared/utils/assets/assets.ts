import { isStandaloneExecutable } from 'bun'

export const assetsDir = isStandaloneExecutable
  ? `${import.meta.dir}/assets`
  : `${import.meta.dir}/../../../assets`
