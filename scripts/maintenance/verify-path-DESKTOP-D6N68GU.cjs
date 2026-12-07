const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const tmpBase = os.tmpdir()
const candidates = [
  path.join(tmpBase, 'pw-browsers'),
  path.join(tmpBase, 'pw-test-write.txt'),
]

for (const target of candidates) {
  const exists = fs.existsSync(target)
  let info = ''
  if (exists) {
    try {
      const stat = fs.statSync(target)
      info = stat.isDirectory() ? 'DIZIN' : `${stat.size} bayt`
    } catch (error) {
      info = `stat hatası: ${error.message}`
    }
  }
  console.log(`${JSON.stringify(target)} -> ${exists ? 'VAR' : 'YOK'} ${info}`)
}

// Yazma izni testi
try {
  const testPath = path.join(tmpBase, 'pw-test-write.txt')
  fs.writeFileSync(testPath, 'merhaba')
  console.log(`yazma testi: ${fs.readFileSync(testPath, 'utf8')}`)
  fs.unlinkSync(testPath)
  console.log('yazma/silme: OK')
} catch (error) {
  console.log(`yazma testi hata: ${error.message}`)
}

// chromium.zip bozuk mu? ilk 4 bayt (PK\x03\x04)
try {
  const zipPath = path.join(tmpBase, 'chromium.zip')
  const stat = fs.statSync(zipPath)
  const fd = fs.openSync(zipPath, 'r')
  const header = Buffer.alloc(4)
  fs.readSync(fd, header, 0, 4, 0)
  fs.closeSync(fd)
  console.log(`zip: ${stat.size} bayt, başlık=${header.toString('hex')} (504b0304 = PK\\x03\\x04)`)
} catch (error) {
  console.log(`zip kontrol hatası: ${error.message}`)
}