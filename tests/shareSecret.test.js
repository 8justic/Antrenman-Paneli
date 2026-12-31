import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import jwt from 'jwt-simple'
import {
  assertStrongSecret,
  generateShareToken,
  verifyShareToken,
  setShareTokenSecret,
} from '../src/utils/shareLinks.js'
import { ensureShareTokenSecret } from '../server/shareSecret.js'

// K1 regresyonu: paylaşım token'ları repoda/örnek dosyalarda yazılı duran bir
// sırla imzalanmamalı, süresiz veya aşırı uzun ömürlü link üretilememeli.
const KNOWN_DEFAULTS = [
  'dev-secret-change-in-production',
  'your_strong_random_secret_here',
  'your_super_secret_random_string_here_min_32_chars',
  'test-secret-for-ci-only-32chars!!',
]

const quietLogger = { warn() {}, error() {}, log() {} }
const tempDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'share-secret-'))
const strongSecret = () => crypto.randomBytes(32).toString('hex')

function withEnvSecret(value, run) {
  const saved = process.env.SHARE_TOKEN_SECRET
  if (value === undefined) delete process.env.SHARE_TOKEN_SECRET
  else process.env.SHARE_TOKEN_SECRET = value
  try {
    const result = run()
    // Sonucu geri yüklemeden ÖNCE oku: fonksiyon sırrı process.env'e yazıyor.
    return { result, secret: process.env.SHARE_TOKEN_SECRET }
  } finally {
    if (saved === undefined) delete process.env.SHARE_TOKEN_SECRET
    else process.env.SHARE_TOKEN_SECRET = saved
  }
}

test('assertStrongSecret bilinen/örnek sırları ve kısa değerleri reddeder', () => {
  for (const weak of KNOWN_DEFAULTS) {
    assert.throws(() => assertStrongSecret(weak), /zayıf|kabul edilmez/i, `kabul edilmemeliydi: ${weak}`)
  }
  assert.throws(() => assertStrongSecret('kisa-deger'), /zayıf|kabul edilmez/i)
  assert.throws(() => assertStrongSecret(''), /boş olamaz/)
  assert.throws(() => assertStrongSecret(undefined), /boş olamaz/)

  const strong = strongSecret()
  assert.equal(assertStrongSecret(strong), strong)
})

test('setShareTokenSecret zayıf sırrı kabul etmez', () => {
  for (const weak of KNOWN_DEFAULTS) {
    assert.throws(() => setShareTokenSecret(weak))
  }
  assert.throws(() => setShareTokenSecret('   '))
})

test('verifyShareToken imzası yanlış tokenı reddeder', () => {
  const secret = strongSecret()
  setShareTokenSecret(secret)
  const forged = jwt.encode(
    { sub: 'share', athleteId: 'i123456', allowedRoutes: ['/api/dashboard'], exp: Math.floor(Date.now() / 1000) + 3600 },
    strongSecret(),
    'HS256',
  )
  const result = verifyShareToken(forged)
  assert.equal(result.valid, false)
})

test('verifyShareToken süresiz (exp alanı olmayan) tokenı reddeder', () => {
  const secret = strongSecret()
  setShareTokenSecret(secret)
  const noExp = jwt.encode(
    { sub: 'share', athleteId: 'i123456', allowedRoutes: ['/api/dashboard'], iat: Math.floor(Date.now() / 1000) },
    secret,
    'HS256',
  )
  const result = verifyShareToken(noExp)
  assert.equal(result.valid, false)
  assert.match(result.error, /süresiz/)
})

test('generateShareToken 90 günden uzun ve tam sayı olmayan süreleri reddeder', () => {
  setShareTokenSecret(strongSecret())
  for (const bad of [9999, 91, 0, -1, 'x', null, 1.5]) {
    assert.throws(
      () => generateShareToken({ athleteId: 'i123456', expiresInDays: bad }),
      /1-90/,
      `kabul edilmemeliydi: ${String(bad)}`,
    )
  }
  const ok = generateShareToken({ athleteId: 'i123456', expiresInDays: 90 })
  assert.ok(ok.token)
  assert.equal(ok.expiresInDays, 90)
})

test('ensureShareTokenSecret sır yoksa kalıcı sır üretir ve tekrar kullanır', () => {
  const dir = tempDir()
  try {
    const first = withEnvSecret(undefined, () => ensureShareTokenSecret({ directory: dir, logger: quietLogger }))
    assert.equal(first.result.source, 'generated')
    assert.match(first.secret, /^[0-9a-f]{64}$/)
    assert.ok(fs.existsSync(path.join(dir, 'share-token.key')))

    const again = withEnvSecret(undefined, () => ensureShareTokenSecret({ directory: dir, logger: quietLogger }))
    assert.equal(again.result.source, 'file')
    assert.equal(again.secret, first.secret, 'üretilen sır kararlı olmalı ki linkler bozulmasın')
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('ensureShareTokenSecret güçlü ortam sırrına dokunmaz', () => {
  const dir = tempDir()
  const secret = strongSecret()
  try {
    const used = withEnvSecret(secret, () => ensureShareTokenSecret({ directory: dir, logger: quietLogger }))
    assert.equal(used.result.source, 'env')
    assert.equal(used.secret, secret)
    assert.ok(!fs.existsSync(path.join(dir, 'share-token.key')), 'güçlü sır varken dosya üretilmemeli')
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('ensureShareTokenSecret bilinen varsayılan sırrı reddeder (masaüstü: yenisine geçer)', () => {
  const dir = tempDir()
  try {
    const used = withEnvSecret('your_strong_random_secret_here', () =>
      ensureShareTokenSecret({ directory: dir, logger: quietLogger, exitOnWeak: false }))
    assert.ok(['file', 'generated'].includes(used.result.source))
    assert.notEqual(used.secret, 'your_strong_random_secret_here')
    assert.doesNotThrow(() => assertStrongSecret(used.secret))
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('ensureShareTokenSecret zayıf sırda sunucuyu açmaz (exitOnWeak=true → process.exit(1))', () => {
  const dir = tempDir()
  const realExit = process.exit
  try {
    let exitCode = null
    process.exit = code => { exitCode = code }
    const used = withEnvSecret('your_strong_random_secret_here', () =>
      ensureShareTokenSecret({ directory: dir, logger: quietLogger, exitOnWeak: true }))
    assert.equal(exitCode, 1)
    assert.equal(used.result.source, 'rejected')
    assert.ok(!fs.existsSync(path.join(dir, 'share-token.key')), 'reddedilen oturum için sır dosyası yazılmamalı')
  } finally {
    process.exit = realExit
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
