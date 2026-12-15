import fs from 'node:fs'
import dotenv from 'dotenv'

// Load fallback environment values for the desktop app.
//
// In dev mode the project-root .env is picked up by `import 'dotenv/config'`
// in main.mjs, but a packaged install has no .env next to the executable, so
// keys such as STRAVA_CLIENT_ID were always empty and Strava could never be
// connected. To fix that, the app also reads a machine-local .env from its
// data directory (%APPDATA%\fitness-dashboard\.env on Windows), which the user
// can edit without reinstalling, plus a .env shipped next to the app resources.
//
// Existing process.env values always win: a key exported by the shell or
// already loaded from the project .env is never replaced.
export function loadDesktopEnv(candidatePaths = [], env = process.env) {
  const loadedFiles = []
  for (const filePath of candidatePaths) {
    if (!filePath) continue
    let parsed
    try {
      if (!fs.existsSync(filePath)) continue
      parsed = dotenv.parse(fs.readFileSync(filePath))
    } catch {
      continue
    }
    for (const [key, value] of Object.entries(parsed)) {
      if (env[key] === undefined) env[key] = value
    }
    loadedFiles.push(filePath)
  }
  return loadedFiles
}
