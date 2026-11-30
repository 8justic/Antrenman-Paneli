import os from 'node:os'
import path from 'node:path'

export function getAppDataDirectory({ platform = process.platform, env = process.env, homeDir = os.homedir() } = {}) {
  if (platform === 'win32') {
    const base = env.APPDATA || path.join(homeDir, 'AppData', 'Roaming')
    return path.join(base, 'fitness-dashboard')
  }
  if (platform === 'darwin') {
    return path.join(homeDir, 'Library', 'Application Support', 'fitness-dashboard')
  }
  const base = env.XDG_CONFIG_HOME || path.join(homeDir, '.config')
  return path.join(base, 'fitness-dashboard')
}

export function getCredentialPaths({
  rootDir = '',
  platform = process.platform,
  env = process.env,
  homeDir = os.homedir(),
} = {}) {
  const overrideDirectory = String(env.FITNESS_DASHBOARD_DATA_DIR || '').trim()
  const directory = overrideDirectory || getAppDataDirectory({ platform, env, homeDir })
  return {
    directory,
    filePath: path.join(directory, 'credentials.json'),
    keyPath: path.join(directory, 'credential.key'),
    legacyFilePath: overrideDirectory || !rootDir ? '' : path.join(rootDir, '.local', 'credentials.json'),
  }
}
