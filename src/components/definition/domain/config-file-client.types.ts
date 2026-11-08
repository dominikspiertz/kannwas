export interface ReadableConfigFile {
  path: string
  text: string
}

export interface UnreadableConfigFile {
  message: string
  path: string
}

export type ConfigFile = ReadableConfigFile | UnreadableConfigFile
