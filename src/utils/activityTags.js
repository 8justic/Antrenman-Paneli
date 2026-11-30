export const ACTIVITY_TAG_STORAGE_KEY = 'fitness-dashboard.activity-tags.v1'

export const ACTIVITY_TAG_OPTIONS = [
  { value: 'interval', label: 'Interval' },
  { value: 'easy', label: 'Easy' },
  { value: 'long', label: 'Long' },
  { value: 'tempo', label: 'Tempo' },
  { value: 'recovery', label: 'Recovery' },
  { value: 'strength', label: 'Strength' },
  { value: 'other', label: 'Diğer' },
]

const allowedTags = new Set(ACTIVITY_TAG_OPTIONS.map(option => option.value))

export function getActivityTagKey(activity) {
  const id = activity?.id
  if (id !== null && id !== undefined && String(id).trim()) return String(id)

  return [
    activity?.start_date_local || activity?.start_date || activity?.date || '',
    activity?.name || activity?.type || 'activity',
    activity?.distance ?? '',
  ].join('|')
}

export function parseActivityTags(serialized) {
  if (!serialized) return {}

  const parsed = JSON.parse(serialized)
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Etkinlik etiketleri geçersiz biçimde kaydedilmiş.')
  }

  for (const [key, tag] of Object.entries(parsed)) {
    if (!key || !allowedTags.has(tag)) {
      throw new Error('Etkinlik etiketleri geçersiz değer içeriyor.')
    }
  }

  return parsed
}
