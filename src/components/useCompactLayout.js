import { useEffect, useState } from 'react'

const DEFAULT_QUERY = '(max-width: 639px)'

/**
 * Kompakt (mobil) düzen gerekiyor mu?
 *
 * `matchMedia` kullanılır: kayıt listesi piksel piksel yeniden boyutlandıkça
 * yeniden render edilmez, yalnızca eşik geçildiğinde güncellenir.
 */
export default function useCompactLayout(query = DEFAULT_QUERY) {
  const [compact, setCompact] = useState(() => matchesQuery(query))

  useEffect(() => {
    const media = getMediaQuery(query)
    if (!media) return undefined
    const handleChange = event => setCompact(event.matches)
    setCompact(media.matches)
    if (typeof media.addEventListener === 'function') {
      media.addEventListener('change', handleChange)
      return () => media.removeEventListener('change', handleChange)
    }
    // Eski Safari/Firefox: addListener. API hiç yoksa çökme yerine sessiz kal.
    if (typeof media.addListener === 'function') {
      media.addListener(handleChange)
      return () => media.removeListener(handleChange)
    }
    return undefined
  }, [query])

  return compact
}

function getMediaQuery(query) {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return null
  return window.matchMedia(query)
}

function matchesQuery(query) {
  const media = getMediaQuery(query)
  return media ? media.matches : false
}
