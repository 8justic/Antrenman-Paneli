import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { loadDesktopEnv } from '../electron/envLoader.mjs'

async function tempDir(t) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'desktop-env-'))
  t.after(() => fs.rm(directory, { recursive: true, force: true }))
  return directory
}

test('loads Strava keys from a machine-local .env file', async t => {
  const directory = await tempDir(t)
  const envFile = path.join(directory, '.env')
  await fs.writeFile(envFile, 'STRAVA_CLIENT_ID=210906\nSTRAVA_CLIENT_SECRET=abc123\n', 'utf8')

  const env = {}
  const loaded = loadDesktopEnv([envFile], env)
  assert.deepEqual(loaded, [envFile])
  assert.equal(env.STRAVA_CLIENT_ID, '210906')
  assert.equal(env.STRAVA_CLIENT_SECRET, 'abc123')
})

test('existing environment values always win over file values', async t => {
  const directory = await tempDir(t)
  const envFile = path.join(directory, '.env')
  await fs.writeFile(envFile, 'STRAVA_CLIENT_ID=file-id\nOTHER=file-value\n', 'utf8')

  const env = { STRAVA_CLIENT_ID: 'shell-id' }
  loadDesktopEnv([envFile], env)
  assert.equal(env.STRAVA_CLIENT_ID, 'shell-id', 'shell-exported key must not be replaced')
  assert.equal(env.OTHER, 'file-value')
})

test('earlier candidate files take precedence over later ones', async t => {
  const directory = await tempDir(t)
  const first = path.join(directory, 'first.env')
  const second = path.join(directory, 'second.env')
  await fs.writeFile(first, 'KEY=first\nONLY_FIRST=1\n', 'utf8')
  await fs.writeFile(second, 'KEY=second\nONLY_SECOND=2\n', 'utf8')

  const env = {}
  const loaded = loadDesktopEnv([first, second], env)
  assert.deepEqual(loaded, [first, second])
  assert.equal(env.KEY, 'first')
  assert.equal(env.ONLY_FIRST, '1')
  assert.equal(env.ONLY_SECOND, '2')
})

test('missing or empty candidate paths are skipped without throwing', async t => {
  const directory = await tempDir(t)
  const env = {}
  const loaded = loadDesktopEnv(['', null, undefined, path.join(directory, 'missing.env')], env)
  assert.deepEqual(loaded, [])
  assert.deepEqual(env, {})
})
