import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'

// "Antrenman dagilimi" panelindeki haftalik cubuklar ve seans turi cubuklari
// renk gostermiyordu: hafta izi (track) flex olmadigi icin yuzdelik genislikli
// span'lar inline kalip 0x0 piksel ciziliyor, seans turi dolgusunun ise arka
// plan rengi hic tanimlanmamisti (seffaf). Bu testler iki kusuru da CSS
// seviyesinde kilitler.

const readCss = () => fs.readFile(path.resolve('src/App.css'), 'utf8')

function ruleBlock(css, selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const match = new RegExp(`(^|\\n)\\s*${escaped}\\s*\\{([^}]*)\\}`).exec(css)
  return match ? match[2] : null
}

test('weekly distribution bar is a flex container so width-percent segments paint', async () => {
  const css = await readCss()
  const block = ruleBlock(css, '.distribution-week-bar')
  assert.ok(block, '.distribution-week-bar kurali App.css icinde bulunamadi')
  assert.match(
    block,
    /display:\s*flex/,
    '.distribution-week-bar flex olmali; aksi halde yuzdelik genislikli spanlar inline kalip hic cizilmez'
  )
})

test('weekly distribution empty placeholder fills the track', async () => {
  const css = await readCss()
  const block = ruleBlock(css, '.distribution-week-empty')
  assert.ok(block, '.distribution-week-empty kurali App.css icinde bulunamadi')
  assert.match(
    block,
    /flex:\s*1|width:\s*100%/,
    '.distribution-week-empty izi dolduracak sekilde genislemeli (flex: 1 veya width: 100%)'
  )
})

test('session type bar fill has a tokenised background colour', async () => {
  const css = await readCss()
  const block = ruleBlock(css, '.distribution-mix-bar span')
  assert.ok(block, '.distribution-mix-bar span kurali App.css icinde bulunamadi')
  const background = /background(?:-color)?:\s*([^;]+);?/.exec(block)
  assert.ok(background, '.distribution-mix-bar span icin arka plan rengi tanimli degil (dolgu seffaf kalir)')
  const value = background[1].trim()
  assert.ok(value !== 'transparent' && value !== 'none', `dolgu rengi seffaf olamaz: ${value}`)
  assert.match(value, /var\(--/, `dolgu rengi design token olmali (hex yerine var(--...)): ${value}`)
})
