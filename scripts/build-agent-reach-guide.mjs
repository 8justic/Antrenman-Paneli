import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { buildGuidePdf } from './build-guide-pdf.mjs'

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const inputPath = path.resolve('docs/AGENT-REACH-REHBERI.md')
  const outputPath = path.resolve('docs/Agent-Reach-Rehberi.pdf')
  await buildGuidePdf({
    inputPath,
    outputPath,
    title: 'Agent Reach Kullanım Rehberi'
  })
  console.log('PDF generated:', outputPath)
}
