import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { assertStrongSecret, MIN_SECRET_LENGTH } from '../src/utils/shareLinks.js'

/**
 * SHARE_TOKEN_SECRET hijyeni (K1).
 *  - Sır ayarlıysa: zayıf/örnek/bilinen değer kabul edilmez.
 *  - Sır yoksa ya da zayıfsa ve persist=true ise: kimsenin bilmediği, kurulum-başına
 *    KALICI bir sır üretilip veri dizinine (share-token.key) yazılır. Böylece
 *    "herkesin bildiği varsayılan sır" durumu ortadan kalkar ve üretilen linkler
 *    yeniden başlatınca bozulmaz.
 *
 * exitOnWeak = true  → sunucu modu: zayıf sır gürültüyle reddedilir (sessiz
 *                      "çalışan ama taklit edilebilir" oturum bırakılmaz).
 * exitOnWeak = false → masaüstü modu: zayıf sır yok sayılıp yenisine geçilir.
 * persist   = false  → YALNIZCA doğrular, dosya okumaz/yazmaz. Testlerde ve gömülü
 *                      kullanımda kullanıcının gerçek veri klasörüne dokunmamak için.
 *
 * NOT: shareLinks.js sırrı tembel (lazy) çözüyor ve zayıf sırrı her çağrıda reddediyor;
 * bu fonksiyon erken/hatalı açılış için ek bir katmandır.
 */
export function ensureShareTokenSecret({ directory = '', logger = console, exitOnWeak = true, persist = true } = {}) {
  const log = message => logger.warn?.(message) ?? logger.log?.(message)
  const secretPath = directory ? path.join(directory, 'share-token.key') : ''
  const isUsable = value => {
    try {
      assertStrongSecret(value)
      return true
    } catch {
      return false
    }
  }

  const current = String(process.env.SHARE_TOKEN_SECRET || '').trim()
  if (current && isUsable(current)) return { source: 'env' }

  if (current) {
    const message = `SHARE_TOKEN_SECRET zayıf veya çok kısa (en az ${MIN_SECRET_LENGTH} karakter, bilinen varsayılan kabul edilmez). `
      + 'Yeni sır: node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"'
    logger.error?.(`HATA: ${message}`)
    if (exitOnWeak) {
      process.exit(1)
      return { source: 'rejected' } // process.exit gerçekten dönmez; test çiftleri için açık sözleşme
    }
    // Bilinen sırla imzalamaktansa sırrı tamamen düşür: shareLinks.js kendi
    // süreç-başına rastgele değerini kullanır.
    delete process.env.SHARE_TOKEN_SECRET
    log('      Mevcut değer yok sayıldı.')
  }

  if (!persist) {
    log('UYARI: SHARE_TOKEN_SECRET ayarlı değil; bu süreç kalıcı olmayan rastgele bir sır kullanacak.')
    return { source: 'ephemeral' }
  }
  if (!directory) throw new Error('ensureShareTokenSecret: persist=true için directory zorunludur.')

  // Kurulum-başına kalıcı sır: varsa kullan, yoksa üret.
  let saved = ''
  try {
    saved = fs.readFileSync(secretPath, 'utf8').trim()
  } catch {
    saved = ''
  }
  if (saved && isUsable(saved)) {
    process.env.SHARE_TOKEN_SECRET = saved
    return { source: 'file' }
  }

  const generated = crypto.randomBytes(32).toString('hex')
  fs.mkdirSync(directory, { recursive: true })
  fs.writeFileSync(secretPath, generated, { mode: 0o600 })
  process.env.SHARE_TOKEN_SECRET = generated
  log('UYARI: SHARE_TOKEN_SECRET ayarlı değil; veri dizinine yeni bir sır üretildi (share-token.key).')
  log('      Kalıcı kurulumda ortam değişkeni olarak ayarlayın: openssl rand -hex 32')
  return { source: 'generated' }
}
