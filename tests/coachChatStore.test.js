import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { createCoachChatStore } from '../server/coachChatStore.js'

const silentLogger = { warn() {} }

async function withTempStore(t) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'coach-chat-'))
  const filePath = path.join(dir, 'coach-chat.json')
  const store = createCoachChatStore({ filePath, logger: silentLogger })
  t.after(() => fs.rm(dir, { recursive: true, force: true }))
  return { dir, filePath, store }
}

test('chat store starts empty', async t => {
  const { store } = await withTempStore(t)
  const state = await store.load()
  assert.deepEqual(state.messages, [])
  assert.equal(state.updatedAt, null)
  assert.equal(state.maxMessages, 200)
})

test('appendExchange persists a user and assistant message pair', async t => {
  const { filePath, store } = await withTempStore(t)
  const state = await store.appendExchange('Merhaba koç', 'Merhaba sporcu')

  assert.equal(state.messages.length, 2)
  assert.equal(state.messages[0].role, 'user')
  assert.equal(state.messages[0].content, 'Merhaba koç')
  assert.equal(state.messages[1].role, 'assistant')
  assert.equal(state.messages[1].content, 'Merhaba sporcu')
  assert.ok(state.messages[0].id && state.messages[1].id)
  assert.ok(state.updatedAt)

  const reloaded = createCoachChatStore({ filePath, logger: silentLogger })
  assert.equal((await reloaded.load()).messages.length, 2)
})

test('chat store keeps only the newest 200 messages in pairs', async t => {
  const { store } = await withTempStore(t)
  for (let index = 0; index < 101; index += 1) {
    await store.appendExchange(`soru-${index}`, `cevap-${index}`)
  }

  const state = await store.load()
  assert.equal(state.messages.length, 200)
  assert.equal(state.messages[0].content, 'soru-1')
  assert.equal(state.messages[1].content, 'cevap-1')
  assert.equal(state.messages[198].content, 'soru-100')
  assert.equal(state.messages[199].content, 'cevap-100')
})

test('clear removes the chat file', async t => {
  const { filePath, store } = await withTempStore(t)
  await store.appendExchange('a', 'b')
  const state = await store.clear()

  assert.deepEqual(state.messages, [])
  assert.equal(state.updatedAt, null)
  await assert.rejects(fs.access(filePath), { code: 'ENOENT' })
})

test('a corrupt chat file is ignored with a warning', async t => {
  const { filePath } = await withTempStore(t)
  await fs.writeFile(filePath, '{ bozuk', 'utf8')
  const warnings = []
  const store = createCoachChatStore({
    filePath,
    logger: { warn: message => warnings.push(message) },
  })

  assert.deepEqual((await store.load()).messages, [])
  assert.equal(warnings.length, 1)
})

test('concurrent appends do not lose messages', async t => {
  const { store } = await withTempStore(t)
  await Promise.all([
    store.appendExchange('a1', 'a2'),
    store.appendExchange('b1', 'b2'),
    store.appendExchange('c1', 'c2'),
  ])

  assert.equal((await store.load()).messages.length, 6)
})
