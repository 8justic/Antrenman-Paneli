import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'

const FILE_VERSION = 1
const MAX_MESSAGES = 200

function emptyState() {
  return { messages: [], updatedAt: null, maxMessages: MAX_MESSAGES }
}

function normalizeContent(value, label) {
  if (typeof value !== 'string') throw new TypeError(`${label} metin olmalı.`)
  const text = value.trim()
  if (!text) throw new TypeError(`${label} boş olamaz.`)
  return text
}

function createMessage(role, content) {
  return {
    id: crypto.randomUUID(),
    role,
    content,
    createdAt: new Date().toISOString(),
  }
}

function sanitizeMessages(value) {
  if (!Array.isArray(value)) return []
  return value
    .filter(message => (
      message
      && (message.role === 'user' || message.role === 'assistant')
      && typeof message.content === 'string'
      && message.content.trim()
    ))
    .map(message => ({
      id: String(message.id || crypto.randomUUID()),
      role: message.role,
      content: message.content,
      createdAt: String(message.createdAt || ''),
    }))
}

function toState(messages, updatedAt) {
  return {
    messages,
    updatedAt: updatedAt || null,
    maxMessages: MAX_MESSAGES,
  }
}

/**
 * AI koç sohbet geçmişini kullanıcı profilindeki bir dosyada tutar.
 * Dosya yoksa veya bozuksa boş geçmişle devam eder; yazımlar atomiktir ve
 * tek bir promise kuyruğunda serileşir. API anahtarı bu dosyaya yazılmaz.
 */
export function createCoachChatStore({ filePath, logger = console } = {}) {
  if (typeof filePath !== 'string' || !filePath) {
    throw new TypeError('AI koç sohbet dosyası yolu gerekir.')
  }

  let queue = Promise.resolve()

  async function readFromFile() {
    let raw
    try {
      raw = await fs.readFile(filePath, 'utf8')
    } catch (error) {
      if (error.code !== 'ENOENT') {
        logger.warn?.(`AI koç sohbeti okunamadı: ${error.message}`)
      }
      return emptyState()
    }

    try {
      const parsed = JSON.parse(raw)
      const messages = sanitizeMessages(parsed?.messages).slice(-MAX_MESSAGES)
      const updatedAt = typeof parsed?.updatedAt === 'string' && parsed.updatedAt
        ? parsed.updatedAt
        : (messages.at(-1)?.createdAt || null)
      return toState(messages, updatedAt)
    } catch (error) {
      logger.warn?.(`AI koç sohbeti geçersiz: ${error.message}`)
      return emptyState()
    }
  }

  async function writeState(state) {
    await fs.mkdir(path.dirname(filePath), { recursive: true })
    const temporaryPath = `${filePath}.tmp`
    const payload = {
      version: FILE_VERSION,
      updatedAt: state.updatedAt,
      messages: state.messages,
    }

    await fs.writeFile(temporaryPath, JSON.stringify(payload, null, 2), {
      encoding: 'utf8',
      mode: 0o600,
    })
    await fs.rename(temporaryPath, filePath)
    try {
      await fs.chmod(filePath, 0o600)
    } catch {
      // Windows'ta chmod desteklenmez; dosya kullanıcı profilinde kalır.
    }
    return state
  }

  function enqueue(task) {
    const run = queue.then(task, task)
    queue = run.then(() => undefined, () => undefined)
    return run
  }

  async function load() {
    return readFromFile()
  }

  async function appendExchange(userContent, assistantContent) {
    return enqueue(async () => {
      const current = await readFromFile()
      const userMessage = createMessage('user', normalizeContent(userContent, 'Kullanıcı mesajı'))
      const assistantMessage = createMessage(
        'assistant',
        normalizeContent(assistantContent, 'Koç mesajı'),
      )

      let messages = [...current.messages, userMessage, assistantMessage]
      if (messages.length > MAX_MESSAGES) {
        messages = messages.slice(messages.length - MAX_MESSAGES)
      }

      return writeState(toState(messages, assistantMessage.createdAt))
    })
  }

  async function clear() {
    return enqueue(async () => {
      try {
        await fs.rm(filePath, { force: true })
      } catch (error) {
        logger.warn?.(`AI koç sohbeti silinemedi: ${error.message}`)
      }
      return emptyState()
    })
  }

  return {
    filePath,
    load,
    appendExchange,
    clear,
  }
}
