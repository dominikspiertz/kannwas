import type { CreateHarnessEnvInput } from './environment-service.types'

/**
 * What a harness needs from the environment of the daemon to find the login, the configuration and
 * the executables of the person, and nothing else: no keys or tokens. A key or token reaches a
 * harness only when forwardEnv of the harness is true.
 */
const baselineNames = [
  'HOME',
  'LANG',
  'LC_ALL',
  'LOGNAME',
  'PATH',
  'SHELL',
  'TERM',
  'TMPDIR',
  'TZ',
  'USER',
  'XDG_CACHE_HOME',
  'XDG_CONFIG_HOME',
  'XDG_DATA_HOME',
  'XDG_STATE_HOME',
  'HTTP_PROXY',
  'HTTPS_PROXY',
  'NO_PROXY',
  'http_proxy',
  'https_proxy',
  'no_proxy',
]

/**
 * The environment of a harness, each part winning over the one before: the baseline names that are
 * set in the daemon environment, the whole daemon environment when forwardEnv is true, the env of the harness options, and
 * last what the harness itself sets, so the variables Kannwas runs it with always win.
 */
export const createHarnessEnv = ({
  harnessEnv,
  options,
}: CreateHarnessEnvInput): Record<string, string> => ({
  // The whole environment holds the baseline, so it takes the place of the baseline.
  ...Object.fromEntries(
    (options?.forwardEnv ? Object.keys(Bun.env) : baselineNames).flatMap(name => {
      const envValue = Bun.env[name]

      return envValue === undefined ? [] : [[name, envValue]]
    })
  ),
  ...options?.env,
  ...harnessEnv,
})
