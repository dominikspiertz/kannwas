export interface MissingConfigFile {
  exists: false
  path: string
}

export interface ReadableConfigFile {
  exists: true
  path: string
  text: string
}

export interface UnreadableConfigFile {
  error: unknown
  exists: true
  path: string
}

export type ConfigFileRead = MissingConfigFile | ReadableConfigFile | UnreadableConfigFile
