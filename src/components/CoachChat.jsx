import React, { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import {
  buildCoachChatContext,
  clearCoachChat,
  loadCoachChat,
  sendCoachChatMessage,
} from '../utils/coachChat';
import './CoachChat.css';

/**
 * AI Koç sohbet paneli.
 * Kalıcı geçişi sunucudan yükler, iyimser kullanıcı balonu gösterir ve
 * hata durumunda yazılan metni geri yükler.
 */
export default function CoachChat({
  contextData = {},
  configured = false,
  model = '',
  onBeforeSend,
  onOpenSettings,
  className = '',
}) {
  const [messages, setMessages] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [inputValue, setInputValue] = useState('')
  const [sending, setSending] = useState(false)
  const [typing, setTyping] = useState(false)
  const messagesEndRef = useRef(null)

  const scrollBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        setLoading(true)
        setError('')
        const state = await loadCoachChat()
        if (!cancelled) setMessages(state.messages || [])
      } catch (err) {
        if (!cancelled) setError(err.message || 'Sohbet geçmişi yüklenemedi.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    scrollBottom()
  }, [messages, sending, typing])

  const handleClear = async () => {
    if (!window.confirm('Sohbet geçmişi silinecek. Onaylıyor musunuz?')) return
    setError('')
    try {
      const state = await clearCoachChat()
      setMessages(state.messages || [])
    } catch (err) {
      setError(err.message || 'Sohbet temizlenemedi.')
    }
  }

  const handleInputChange = (e) => {
    setInputValue(e.target.value)
    setError('')
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault()
      handleSend(e)
    }
  }

  const handleSend = async (e) => {
    e.preventDefault()
    const content = inputValue.trim()
    if (!content || sending) return

    if (onBeforeSend) {
      try {
        await onBeforeSend()
      } catch (err) {
        setError(err.message || 'Ayarlar kaydedilemedi.')
        return
      }
    }

    setError('')
    const optimistic = {
      id: '__optimistic__',
      role: 'user',
      content,
      createdAt: new Date().toISOString(),
    }
    setMessages(prev => [...prev, optimistic])
    setInputValue('')
    setSending(true)
    setTyping(true)

    try {
      const context = buildCoachChatContext(contextData)
      const state = await sendCoachChatMessage({ content, context })
      setMessages(state.messages || [])
    } catch (err) {
      setMessages(prev => prev.filter(m => m.id !== '__optimistic__'))
      setInputValue(content)
      setError(
        err.serverUnavailable
          ? 'Yerel API sunucusu kullanılamıyor.'
          : err.message || 'Sohbet mesajı gönderilemedi.',
      )
    } finally {
      setSending(false)
      setTyping(false)
    }
  }

  const suggestions = [
    'Antrenman programımı değerlendirir misin?',
    'Yarına yönelik bir öneri verir misin?',
    'Uyku ve 회복 verilerim hakkında ne düşünüyorsun?',
  ]

  if (!configured) {
    return (
      <div className={`coach-chat-panel ${className}`}>
        <div className="coach-chat-empty">
          <p>Koç sohbetini kullanmak için önce sağlayıcı ayarlarını yapın.</p>
          {onOpenSettings && (
            <button className="coach-btn primary" onClick={onOpenSettings} disabled={sending}>
              Ayarları Aç
            </button>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className={`coach-chat-panel ${className}`}>
      <div className="coach-chat-header">
        <span className="coach-chat-model">
          {model ? `Model: ${model}` : 'AI Koç'}
        </span>
        <button
          className="coach-btn"
          onClick={handleClear}
          disabled={sending || messages.length === 0}
        >
          Sohbeti Temizle
        </button>
      </div>

      {error && <div className="coach-chat-error" role="alert">{error}</div>}

      <div className="coach-chat-messages" ref={messagesEndRef}>
        {loading && (
          <div className="coach-chat-empty">
            <p>Sohbet geçmişi yükleniyor…</p>
          </div>
        )}
        {!loading && messages.length === 0 && (
          <div className="coach-chat-empty">
            <p>Henüz sohbet yok. Aşağıdan bir soru seçin veya kendiniz yazın.</p>
            <div className="coach-chat-suggestions">
              {suggestions.map((text, index) => (
                <button
                  key={index}
                  className="coach-btn"
                  onClick={() => setInputValue(text)}
                  disabled={sending}
                >
                  {text}
                </button>
              ))}
            </div>
          </div>
        )}
        {!loading &&
          messages.map(message => (
            <div
              key={message.id}
              className={`coach-chat-message ${message.role === 'user' ? 'coach-chat-message-user' : 'coach-chat-message-coach'}`}
            >
              <span className="coach-chat-message-avatar">
                {message.role === 'user' ? '👤' : '🤖'}
              </span>
              <div className="coach-chat-message-bubble">{message.content}</div>
            </div>
          ))}
        {typing && (
          <div className="coach-chat-message coach-chat-message-coach">
            <span className="coach-chat-message-avatar">🤖</span>
            <div className="coach-chat-message-bubble coach-chat-typing">
              Koç yazıyor…
              <span className="coach-chat-typing-dots">…</span>
            </div>
          </div>
        )}
      </div>

      <form className="coach-chat-composer" onSubmit={handleSend}>
        <textarea
          className="coach-chat-input"
          aria-label="Sohbet mesajı"
          value={inputValue}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          placeholder="Koça bir mesaj yazın…"
          rows={2}
          disabled={sending || !configured}
          spellCheck={false}
          autoComplete="off"
        />
        <button
          type="submit"
          className="coach-btn primary"
          disabled={sending || !inputValue.trim()}
        >
          Gönder
        </button>
      </form>

      <p className="coach-chat-note">
        Sohbet bu cihazda saklanır; mesajlar ve antrenman özeti seçtiğiniz sağlayıcıya iletilir.
      </p>
    </div>
  )
}

CoachChat.propTypes = {
  contextData: PropTypes.object,
  configured: PropTypes.bool,
  model: PropTypes.string,
  onBeforeSend: PropTypes.func,
  onOpenSettings: PropTypes.func,
  className: PropTypes.string,
}
