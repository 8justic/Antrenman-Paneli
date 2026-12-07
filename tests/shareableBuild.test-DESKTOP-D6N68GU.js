import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { createShareableHtmlFromDist } from '../scripts/build-shareable.mjs'

test('builds shareable html from Vite output with crossorigin attributes', async t => {
  const distDir = await fs.mkdtemp(path.join(os.tmpdir(), 'shareable-build-'))
  t.after(() => fs.rm(distDir, { recursive: true, force: true }))

  await fs.mkdir(path.join(distDir, 'assets'), { recursive: true })
  await fs.writeFile(
    path.join(distDir, 'index.html'),
    [
      '<script type="module" crossorigin src="/assets/app.js"></script>',
      '<link rel="stylesheet" crossorigin href="/assets/app.css">',
    ].join('\n'),
  )
  await fs.writeFile(path.join(distDir, 'assets', 'app.js'), 'console.log("embedded-app")')
  await fs.writeFile(path.join(distDir, 'assets', 'app.css'), '.embedded-app{color:red}')

  const html = await createShareableHtmlFromDist({ distDir })

  assert.ok(html.includes('console.log("embedded-app")'), 'built script must be embedded')
  assert.ok(html.includes('.embedded-app{color:red}'), 'built stylesheet must be embedded')
})
