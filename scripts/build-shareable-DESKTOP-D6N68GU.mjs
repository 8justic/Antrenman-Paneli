import { createShareableDashboardHtml } from '../src/utils/offlineSnapshot.js'
import fs from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

export async function createShareableHtmlFromDist({ distDir }) {
  const indexPath = path.join(distDir, 'index.html')
  const indexHtml = await fs.readFile(indexPath, 'utf8')

  // Find the module script and stylesheet from the built index.html
  const scriptMatch = indexHtml.match(/<script[^>]*type="module"[^>]*src="([^"]+)"[^>]*><\/script>/)
  const styleMatch = indexHtml.match(/<link[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/)

  if (!scriptMatch || !styleMatch) {
    throw new Error('Could not find built assets in index.html. Run "npm run build" first.')
  }

  const scriptPath = path.join(distDir, scriptMatch[1])
  const stylePath = path.join(distDir, styleMatch[1])

  const [appScript, appStylesheet] = await Promise.all([
    fs.readFile(scriptPath, 'utf8'),
    fs.readFile(stylePath, 'utf8'),
  ])

  return createShareableDashboardHtml({ appScript, appStylesheet })
}

export async function writeShareableHtml({ distDir, outputPath }) {
  const html = await createShareableHtmlFromDist({ distDir })
  await fs.writeFile(outputPath, html, 'utf8')
  console.log(`Paylaşılabilir HTML yazıldı: ${outputPath}`)
}

export async function main() {
  const distDir = path.resolve('dist')
  const outputPath = path.resolve('Antrenman-Paneli-Paylasilabilir.html')
  await writeShareableHtml({ distDir, outputPath })
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main()
}