export const RACE_TYPE_STORAGE_KEY = 'fitness-dashboard.race-types.v1'

export const RACE_TYPE_OPTIONS = [
  { value: 'road', label: 'Yol yarışı' },
  { value: 'trail', label: 'Patika yarışı' },
]

const allowedTypes = new Set(RACE_TYPE_OPTIONS.map(option => option.value))

export function parseRaceTypes(serialized) {
  if (!serialized) return {}

  const parsed = JSON.parse(serialized)
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Yarış sınıflandırmaları geçersiz biçimde kaydedilmiş.')
  }

  for (const [key, type] of Object.entries(parsed)) {
    if (!key || !allowedTypes.has(type)) {
      throw new Error('Yarış sınıflandırmaları geçersiz değer içeriyor.')
    }
  }

  return parsed
}
