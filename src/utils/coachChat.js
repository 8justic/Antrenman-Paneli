import { requestDashboardApi } from '../services/intervalsApi.js'
import { buildDataSummary } from './coachNotes.js'

const COACH_CHAT_PATH = '/api/coach/chat'
const COACH_CHAT_CONTEXT_MAX = 6000
const COACH_CHAT_RECENT_DAYS = 14
const COACH_CHAT_RECENT_LIMIT = 10

function parseActivityDate(value) {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

function formatDurationSeconds(seconds) {
  const minutes = Math.round(Number(seconds || 0) / 60)
  return `${minutes} dk`
}

function formatDistanceMeters(meters) {
  const km = Number(meters || 0) / 1000
  return km > 0 ? `${km.toFixed(1)} km` : '—'
}

/**
 * Veri özetiyle birlikte son 14 günün en fazla 10 antrenmanını ekler ve
 * sonucu en fazla 6.000 karaktere kırpar.
 */
export function buildCoachChatContext(data = {}, { now = new Date() } = {}) {
  const summary = String(buildDataSummary(data, { now }) || '')
  const activities = Array.isArray(data?.activities) ? data.activities : []
  const cutoff = new Date(now.getTime() - COACH_CHAT_RECENT_DAYS * 24 * 60 * 60 * 1000)

  const recent = activities
    .map(activity => {
      const date = parseActivityDate(activity.start_date_local)
      return { ...activity, _date: date }
    })
    .filter(activity => activity._date && activity._date >= cutoff)
    .sort((a, b) => b._date.getTime() - a._date.getTime())
    .slice(0, COACH_CHAT_RECENT_LIMIT)

  let combined = summary
  if (recent.length) {
    const lines = ['\n**Son 14 Günün Antrenmanları**']
    for (const activity of recent) {
      const date = activity._date.toISOString().slice(0, 10)
      const load = Number(activity.icu_training_load || 0)
      lines.push(
        `- ${date} ${activity.type || ''} ${activity.name || ''} ` +
        `${formatDurationSeconds(activity.moving_time)} ` +
        `${formatDistanceMeters(activity.distance)} SSS: ${load || '—'}`,
      )
    }
    combined += lines.join('\n')
  }

  return combined.slice(0, COACH_CHAT_CONTEXT_MAX)
}

async function requestChat(path, options = {}) {
  try {
    return await requestDashboardApi(path, options)
  } catch (error) {
    const status = Number(error?.status)
    if (!status || status === 404 || status === 503) {
      error.serverUnavailable = true
    }
    throw error
  }
}

/**
 * Kayıtlı sohbet geçmişini yükler.
 */
export async function loadCoachChat() {
  return requestChat(COACH_CHAT_PATH)
}

/**
 * Yeni bir sohbet mesajı gönderir ve güncel geçişi döner.
 */
export async function sendCoachChatMessage({ content, context } = {}) {
  return requestChat(COACH_CHAT_PATH, {
    method: 'POST',
    body: JSON.stringify({ content, context }),
    timeoutMs: 125000,
  })
}

/**
 * Sohbet geçmişini temizler.
 */
export async function clearCoachChat() {
  return requestChat(COACH_CHAT_PATH, { method: 'DELETE' })
}
