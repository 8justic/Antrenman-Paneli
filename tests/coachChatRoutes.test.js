import test from 'node:test'
import assert from 'node:assert/strict'
import { buildChatMessages } from '../server/coachChatContext.js'

test('buildChatMessages keeps persona, new message and the newest history', () => {
  const storedMessages = Array.from({ length: 26 }, (_, index) => ({
    role: index % 2 === 0 ? 'user' : 'assistant',
    content: `gecmis-${index}`,
  }))
  const messages = buildChatMessages({
    storedMessages,
    content: 'yeni soru',
    context: 'CTL 60',
  })

  assert.equal(messages[0].role, 'system')
  assert.match(messages[0].content, /CTL 60/)
  assert.equal(messages.at(-1).role, 'user')
  assert.equal(messages.at(-1).content, 'yeni soru')
  assert.equal(messages.length, 22)
  assert.equal(messages[1].content, 'gecmis-6')
  const total = messages.reduce((sum, message) => sum + message.content.length, 0)
  assert.ok(total <= 16000)
})

test('buildChatMessages clips the context and keeps the request under budget', () => {
  const messages = buildChatMessages({
    storedMessages: [],
    content: 'yeni soru',
    context: 'x'.repeat(8000),
  })
  const system = messages[0].content

  assert.ok(system.includes('x'.repeat(6000)))
  assert.ok(!system.includes('x'.repeat(6001)))
  assert.ok(messages.reduce((sum, message) => sum + message.content.length, 0) <= 16000)
})
