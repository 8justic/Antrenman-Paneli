export const CHAT_TOTAL_BUDGET = 16000
export const CHAT_HISTORY_LIMIT = 20
export const CHAT_CONTEXT_MAX = 6000
export const CHAT_MESSAGE_MAX = 4000

export const CHAT_PERSONA = [
  'Sen deneyimli bir dayanıklılık antrenman koçusun.',
  'Sporcunun verilerine dayanarak Türkçe, samimi ama profesyonel yanıtlar ver.',
  'Kısa, net ve eyleme geçirilebilir ol; veri yoksa uydurma.',
  'Tıbbi teşhis koyma; ağrı veya yaralanma belirtilerinde sağlık uzmanına yönlendir.',
].join(' ')

function clipText(value, maxLength) {
  return String(value || '').slice(0, maxLength)
}

/**
 * LLM'e gönderilecek sohbet mesajlarını üretir.
 * Öncelik: persona, yeni kullanıcı mesajı, veri özeti, en yeni geçmiş.
 * Toplam içerik 16.000 karakteri, veri özeti 6.000 karakteri, tek mesaj
 * 4.000 karakteri aşmaz; geçmişten en fazla son 20 mesaj alınır.
 */
export function buildChatMessages({ storedMessages = [], content, context = '' } = {}) {
  const newContent = clipText(content, CHAT_MESSAGE_MAX).trim()
  if (!newContent) throw new TypeError('Mesaj içeriği gerekli.')

  const contextText = clipText(context, CHAT_CONTEXT_MAX).trim()
  const contextHeading = contextText ? '\n\n**Sporcu verileri:**\n' : ''
  const availableForContext = CHAT_TOTAL_BUDGET
    - CHAT_PERSONA.length
    - newContent.length
    - contextHeading.length
  const systemContent = `${CHAT_PERSONA}${contextHeading}${contextText.slice(0, Math.max(0, availableForContext))}`

  const history = []
  let remaining = CHAT_TOTAL_BUDGET - systemContent.length - newContent.length
  const candidates = (Array.isArray(storedMessages) ? storedMessages : [])
    .filter(message => (
      message
      && (message.role === 'user' || message.role === 'assistant')
      && typeof message.content === 'string'
      && message.content.trim()
    ))
    .slice(-CHAT_HISTORY_LIMIT)

  for (let index = candidates.length - 1; index >= 0; index -= 1) {
    const message = {
      role: candidates[index].role,
      content: candidates[index].content.slice(0, CHAT_MESSAGE_MAX),
    }
    if (message.content.length > remaining) break
    history.unshift(message)
    remaining -= message.content.length
  }

  return [
    { role: 'system', content: systemContent },
    ...history,
    { role: 'user', content: newContent },
  ]
}
