import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import path from 'node:path'
import fs from 'node:fs/promises'
import os from 'node:os'
import { once } from 'node:events'

// Bu smoke testi cmd.exe ve .cmd uzantısı kullandığı için yalnızca Windows'ta çalışır.
// Electron 45, ASCII dışı bir yoldan çalıştırıldığında ICU verisini yükleyemeyip
// STATUS_BREAKPOINT (2147483651) ile çöküyor; bu yüzden yalnızca ASCII yolda koşar.
const canRunSmoke =
  process.platform === 'win32' && !/[^\x00-\x7F]/.test(process.cwd())
const smokeSkipReason = canRunSmoke
  ? false
  : 'Windows ve ASCII bir çalışma yolu gerekli (Electron ICU yolu kısıtı)'

test('electron --smoke-test exits 0 with healthy server', { skip: smokeSkipReason }, async () => {
  const testDataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'fitness-smoke-'))
  
  // Use electron binary, not Node.js
  const electronPath = path.resolve('node_modules/.bin/electron.cmd')
  
  const child = spawn('cmd.exe', [
    '/c', electronPath, '.', '--smoke-test'
  ], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      NODE_ENV: 'test',
      FITNESS_DASHBOARD_DATA_DIR: testDataDir,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  })

  let stdout = ''
  child.stdout.on('data', d => stdout += d.toString())
  let stderr = ''
  child.stderr.on('data', d => stderr += d.toString())
  
  await once(child, 'exit')
  const code = child.exitCode

  console.log('Exit code:', code)
  console.log('stdout:', stdout)
  console.log('stderr:', stderr)

  assert.equal(code, 0, `smoke test exited with code ${code}: ${stdout} ${stderr}`)

  const resultLine = stdout
    .split(/\r?\n/)
    .map(line => line.trim())
    .find(line => line.startsWith('{"smoke":'))
  assert.ok(resultLine, `smoke test did not emit a JSON payload: ${stdout}`)

  const result = JSON.parse(resultLine)
  assert.equal(result.smoke, true)
  assert.equal(result.serverStatus, 200)
  assert.equal(result.originStatus, 200)
  assert.equal(result.remoteOriginStatus, 403)
  assert.equal(result.health.ok, true)
  assert.equal(result.unauthorizedStatus, 401)
  assert.equal(result.pageStatus, 200)
  assert.equal(result.pageLooksLikeApp, true)
  assert.equal(result.labStatus, 200)
  assert.equal(result.yonetimStatus, 404)
  assert.equal(result.tokenLeak, false)
  
  await fs.rm(testDataDir, { recursive: true, force: true })
})