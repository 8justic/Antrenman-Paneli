/**
 * Tek kullanımlık duyarlılık denetimi.
 * Her sekme için mobil/tablet genişliğinde yatay taşma ve kırpılan metinleri raporlar.
 * Çalıştırma: node scripts/maintenance/responsive-audit.mjs
 */

import fs from 'node:fs'
import path from 'node:path'
import { createSession, openDashboard, clickTab, wait } from '../../tests/ui-e2e/harness.mjs'

const OUT_DIR = 'C:\\fb-tmp\\responsive-audit'
const TABS = [
  'Özet',
  'AI Koç',
  'Isı Haritası',
  'Yarış Tahminleri',
  'Akıllı Saat',
  'Dağılım',
  'Etkinlikler',
  'Ayakkabılar',
  'Fitness',
  'Wellness',
  'Yerel Dosyalar',
  'Haberler',
  'Takvim',
  'Hava durumu',
]

function collect() {
  const doc = document.documentElement
  const limit = doc.clientWidth
  const offenders = []
  const clipped = []

  for (const el of document.querySelectorAll('body *')) {
    const rect = el.getBoundingClientRect()
    if (rect.width === 0 && rect.height === 0) continue
    const style = getComputedStyle(el)
    const label = `${el.tagName.toLowerCase()}.${(typeof el.className === 'string' ? el.className : '').trim().split(/\s+/).slice(0, 3).join('.')}`

    // Yatay kaydırması olan kapsayıcı taşmayı kendisi çözer.
    const scrolls = /auto|scroll/.test(style.overflowX)

    if (!scrolls && rect.right > limit + 2) {
      let parent = el.parentElement
      let parentScrolls = false
      while (parent) {
        const ps = getComputedStyle(parent)
        if (/auto|scroll/.test(ps.overflowX)) { parentScrolls = true; break }
        parent = parent.parentElement
      }
      if (!parentScrolls) {
        offenders.push({ label, right: Math.round(rect.right), width: Math.round(rect.width) })
      }
    }

    // İçinde kırpılan (sığmayan) içerik
    if (!scrolls && el.scrollWidth > el.clientWidth + 4 && el.clientWidth > 0 && style.textOverflow !== 'ellipsis') {
      const hasOwnText = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim().length > 0)
      if (hasOwnText) clipped.push({ label, scrollWidth: el.scrollWidth, clientWidth: el.clientWidth })
    }
  }

  const offendersUnique = Object.entries(
    offenders.reduce((acc, item) => {
      acc[item.label] = acc[item.label] || { right: item.right, width: item.width, count: 0 }
      acc[item.label].count += 1
      return acc
    }, {}),
  )
    .sort((a, b) => b[1].right - a[1].right)
    .slice(0, 8)

  const clippedUnique = Object.entries(
    clipped.reduce((acc, item) => {
      acc[item.label] = acc[item.label] || { over: item.scrollWidth - item.clientWidth, count: 0 }
      acc[item.label].count += 1
      return acc
    }, {}),
  )
    .sort((a, b) => b[1].over - a[1].over)
    .slice(0, 8)

  return {
    scrollWidth: doc.scrollWidth,
    clientWidth: doc.clientWidth,
    offenders: offendersUnique,
    clipped: clippedUnique,
  }
}

fs.mkdirSync(OUT_DIR, { recursive: true })

const viewports = {
  mobil: { width: 390, height: 844 },
  tablet: { width: 820, height: 1180 },
}

const report = []

for (const [viewportName, viewport] of Object.entries(viewports)) {
  const session = await createSession({ viewport })
  try {
    await openDashboard(session.page)
    for (const label of TABS) {
      let result
      try {
        await clickTab(session.page, label)
        await wait(600)
        result = await session.page.evaluate(collect)
      } catch (error) {
        report.push({ viewport: viewportName, tab: label, error: String(error).slice(0, 160) })
        continue
      }
      const safe = label.replace(/[^\p{L}\p{N}]+/gu, '-')
      await session.page.screenshot({
        path: path.join(OUT_DIR, `${viewportName}-${safe}.png`),
        fullPage: false,
      })
      report.push({ viewport: viewportName, tab: label, ...result })
    }
  } finally {
    await session.close()
  }
}

fs.writeFileSync(path.join(OUT_DIR, 'report.json'), JSON.stringify(report, null, 2))

for (const item of report) {
  if (item.error) {
    console.log(`[${item.viewport}] ${item.tab}: HATA ${item.error}`)
    continue
  }
  const overflow = item.scrollWidth > item.clientWidth + 4 ? 'TAŞMA' : 'temiz'
  console.log(`[${item.viewport}] ${item.tab}: ${overflow} (scroll=${item.scrollWidth} client=${item.clientWidth})`)
  for (const [label, info] of item.offenders) {
    console.log(`    taşan: ${label} right=${info.right} w=${info.width} x${info.count}`)
  }
  for (const [label, info] of item.clipped) {
    console.log(`    kırpılan: ${label} +${info.over}px x${info.count}`)
  }
}
