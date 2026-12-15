import fs from 'node:fs/promises'
import path from 'node:path'

// Older desktop builds stored the multi-provider (v2) schema in credentials.json,
// the same file the embedded server uses for Intervals.icu (v1). Copying the v2
// file to its own providers.json keeps already-connected Strava tokens working
// after the fix. Non-destructive: it only seeds providers.json when it does not
// exist yet and never rewrites credentials.json.
export async function migrateProvidersFile({ credentialsFilePath, providersFilePath } = {}) {
  if (!credentialsFilePath || !providersFilePath) return false
  try {
    await fs.access(providersFilePath)
    return false // new file already exists
  } catch {
    // providers.json does not exist yet
  }
  try {
    const raw = await fs.readFile(credentialsFilePath, 'utf8')
    const parsed = JSON.parse(raw)
    if (parsed?.version !== 2 || !parsed?.providers || Object.keys(parsed.providers).length === 0) {
      return false
    }
    await fs.mkdir(path.dirname(providersFilePath), { recursive: true })
    await fs.writeFile(providersFilePath, raw, { encoding: 'utf8', mode: 0o600 })
    return true
  } catch {
    return false
  }
}
