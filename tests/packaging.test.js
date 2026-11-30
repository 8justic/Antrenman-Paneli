import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function resolveLocalImport(fromFile, specifier) {
  let resolved = path.resolve(path.dirname(fromFile), specifier)
  if (!fs.existsSync(resolved)) {
    for (const extension of ['.js', '.mjs', '.cjs', '.json']) {
      if (fs.existsSync(resolved + extension)) {
        resolved += extension
        break
      }
    }
  }
  if (fs.existsSync(resolved) && fs.statSync(resolved).isDirectory()) {
    for (const entry of ['index.js', 'index.mjs', 'index.cjs']) {
      const candidate = path.join(resolved, entry)
      if (fs.existsSync(candidate)) return candidate
    }
  }
  return resolved
}

function collectLocalImports(entryFiles) {
  const visited = new Set()
  const missing = []

  function visit(file) {
    if (visited.has(file)) return
    visited.add(file)

    const source = fs.readFileSync(file, 'utf8')
    const patterns = [
      /\bimport\s+[^'"]*?\bfrom\s*['"]([^'"]+)['"]/g,
      /\bexport\s+[^'"]*?\bfrom\s*['"]([^'"]+)['"]/g,
      /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
      /\brequire\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
    ]

    for (const pattern of patterns) {
      let match
      while ((match = pattern.exec(source))) {
        const specifier = match[1]
        if (!specifier.startsWith('.')) continue

        const resolved = resolveLocalImport(file, specifier)
        if (!fs.existsSync(resolved)) {
          missing.push(`${path.relative(root, resolved)} (from ${path.relative(root, file)})`)
          continue
        }
        if (!resolved.includes(`${path.sep}node_modules${path.sep}`)) visit(resolved)
      }
    }
  }

  for (const entry of entryFiles) visit(path.join(root, entry))
  return {
    files: [...visited]
      .filter(file => !file.includes(`${path.sep}node_modules${path.sep}`))
      .map(file => path.relative(root, file).split(path.sep).join('/'))
      .sort(),
    missing,
  }
}

test('packaged build includes every local module imported by the desktop app', () => {
  const packageJson = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
  const patterns = packageJson.build?.files

  assert.ok(Array.isArray(patterns), 'package.json build.files must be an array')
  assert.ok(patterns.length > 0, 'package.json build.files must not be empty')

  const included = patterns.filter(pattern => !pattern.startsWith('!'))
  const excluded = patterns.filter(pattern => pattern.startsWith('!')).map(pattern => pattern.slice(1))
  const { files, missing } = collectLocalImports(['electron/main.mjs', 'server/index.js'])

  assert.deepEqual(missing, [], `Unresolved local imports: ${missing.join(', ')}`)

  const notPackaged = files.filter(file => {
    const isIncluded = included.some(pattern => path.posix.matchesGlob(file, pattern))
    const isExcluded = excluded.some(pattern => path.posix.matchesGlob(file, pattern))
    return !isIncluded || isExcluded
  })

  assert.deepEqual(
    notPackaged,
    [],
    `These source files are imported by the desktop app but not matched by build.files: ${notPackaged.join(', ')}`,
  )
})

test('Windows release builds the installer and portable executable expected by release preparation', () => {
  const packageJson = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
  const windowsTargets = packageJson.build?.win?.target

  assert.ok(Array.isArray(windowsTargets), 'package.json build.win.target must be an array')
  assert.ok(windowsTargets.includes('nsis'), 'Windows release must build the Setup installer')
  assert.ok(windowsTargets.includes('portable'), 'Windows release must build the portable executable')
})
