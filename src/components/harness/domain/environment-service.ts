/**
 * What a harness needs from the environment Kannwas runs in to find the login, the configuration
 * and the executables of the person, and nothing else: no keys or tokens that the person did not
 * choose to give it. A key a harness needs is named by its registry entry, not passed on by default.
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
 * The environment of a harness: the baseline names that exist in the source, then what the harness
 * adds, which wins.
 */
export const createHarnessEnv = (
  source: Record<string, string | undefined>,
  harnessEnv: Record<string, string> = {}
) => ({
  ...Object.fromEntries(
    baselineNames.flatMap(name => {
      const envValue = source[name]

      return envValue === undefined ? [] : [[name, envValue]]
    })
  ),
  ...harnessEnv,
})
