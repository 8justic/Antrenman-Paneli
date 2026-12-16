import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { createCoachConfigStore } from '../server/coachConfigStore.js'

async function withTempStore({ encrypt, decrypt } = {}) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'coach-config-'))
  const filePath = path.join(dir, 'coach-llm.json')
  const store = createCoachConfigStore({
    filePath,
    encrypt,
    decrypt,
    logger: { warn() {} },
  })
  return { dir, filePath, store }
}

test('coach config store starts unconfigured', async () => {
  const { dir, store } = await withTempStore()
  try {
    const info = await store.info()
    assert.equal(info.configured, false)
    assert.equal(info.endpoint, '')
    assert.equal(info.model, '')
    assert.equal(info.hasApiKey, false)
    assert.equal(info.apiKey, undefined)
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('coach config store saves endpoint, model and an encrypted API key', async () => {
  const encrypt = async value => `enc:${Buffer.from(String(value), 'utf8').toString('base64')}`
  const decrypt = async value => Buffer.from(String(value).slice(4), 'base64').toString('utf8')
  const { dir, filePath, store } = await withTempStore({ encrypt, decrypt })

  try {
    const saved = await store.save({
      endpoint: 'https://integrate.api.nvidia.com/v1/chat/completions',
      model: 'meta/llama-3.1-70b-instruct',
      apiKey: 'nvapi-super-secret',
    })

    assert.equal(saved.configured, true)
    assert.equal(saved.hasApiKey, true)
    assert.equal(saved.apiKey, undefined)

    const raw = await fs.readFile(filePath, 'utf8')
    assert.ok(!raw.includes('nvapi-super-secret'), 'API anahtarı diskte düz metin olmamalı')
    assert.match(raw, /enc:/)

    const reloaded = createCoachConfigStore({ filePath, encrypt, decrypt, logger: { warn() {} } })
    const info = await reloaded.info()
    assert.equal(info.configured, true)
    assert.equal(info.hasApiKey, true)
    assert.equal(info.endpoint, 'https://integrate.api.nvidia.com/v1/chat/completions')
    assert.equal(info.model, 'meta/llama-3.1-70b-instruct')

    const internal = await reloaded.get()
    assert.equal(internal.apiKey, 'nvapi-super-secret')
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('coach config store keeps the saved key when apiKey is omitted', async () => {
  const { dir, store } = await withTempStore()
  try {
    await store.save({ endpoint: 'https://example.com/v1/chat/completions', model: 'model-a', apiKey: 'secret-a' })
    const saved = await store.save({ model: 'model-b' })

    assert.equal(saved.model, 'model-b')
    assert.equal(saved.hasApiKey, true)
    assert.equal((await store.get()).apiKey, 'secret-a')
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('coach config store treats an empty apiKey as a request to clear the key', async () => {
  const { dir, store } = await withTempStore()
  try {
    await store.save({ endpoint: 'https://example.com/v1/chat/completions', model: 'model-a', apiKey: 'secret-a' })
    const saved = await store.save({ apiKey: '' })

    assert.equal(saved.hasApiKey, false)
    assert.equal((await store.get()).apiKey, '')
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('coach config store clear removes the persisted file', async () => {
  const { dir, filePath, store } = await withTempStore()
  try {
    await store.save({ endpoint: 'https://example.com/v1/chat/completions', model: 'model-a', apiKey: 'secret-a' })
    await store.clear()

    const info = await store.info()
    assert.equal(info.configured, false)
    assert.equal(info.hasApiKey, false)
    await assert.rejects(fs.access(filePath), { code: 'ENOENT' })
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('coach config store ignores a corrupt file and keeps working', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'coach-config-'))
  const filePath = path.join(dir, 'coach-llm.json')
  try {
    await fs.writeFile(filePath, '{ bozuk json', 'utf8')
    const warnings = []
    const store = createCoachConfigStore({
      filePath,
      logger: { warn: message => warnings.push(message) },
    })

    const info = await store.info()
    assert.equal(info.configured, false)
    assert.equal(info.hasApiKey, false)
    assert.equal(warnings.length, 1)

    await store.save({ endpoint: 'https://example.com/v1/chat/completions', model: 'model-a' })
    assert.equal((await store.info()).configured, true)
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
})
