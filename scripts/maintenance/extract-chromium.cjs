/**
 * Geçici yardımcı: Chromium ZIP'ini Playwright'ın beklediği konuma çıkarır.
 * Kullanım: node extract-chromium.cjs <zipYolu> <hedefKlasor>
 */
const fs = require('node:fs')
const path = require('node:path')
const { unzip } = require('fflate')

const zipPath = process.argv[2]
const targetDir = process.argv[3]

if (!zipPath || !targetDir) {
  console.error('Kullanım: node extract-chromium.cjs <zipYolu> <hedefKlasor>')
  process.exit(1)
}

const buffer = fs.readFileSync(zipPath)
const bytes = new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength)

let extracted = 0
let failed = 0

unzip(bytes, (err, files) => {
  if (err) {
    console.error('Çıkarma hatası:', err)
    process.exit(1)
  }

  const entries = Object.entries(files)
  console.log(`${entries.length} girdi çıkarılıyor...`)

  for (const [relative, data] of entries) {
    if (relative.endsWith('/') || relative.endsWith('\\')) continue
    if (!data || data.length === 0) continue

    const outPath = path.join(targetDir, relative)
    try {
      fs.mkdirSync(path.dirname(outPath), { recursive: true })
      fs.writeFileSync(outPath, Buffer.from(data))
      extracted += 1
    } catch (writeError) {
      failed += 1
      console.error(`YAZMA HATASI ${relative}: ${writeError.message}`)
    }
  }

  console.log(`ÇIKARILDI=${extracted} BASARISIZ=${failed}`)
  if (failed > 0) process.exit(1)
})