import { spawn } from 'node:child_process'
import fs from 'node:fs/promises'
import path from 'node:path'
import { once } from 'node:events'
import { pathToFileURL } from 'node:url'

function escapeHtml(text) {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function markdownToHtml(markdown) {
  const lines = markdown.split('\n')
  let html = ''
  let inList = false
  let inCodeBlock = false
  let codeBlockLang = ''

  for (const line of lines) {
    if (line.startsWith('```')) {
      if (!inCodeBlock) {
        inCodeBlock = true
        codeBlockLang = line.slice(3).trim()
        html += `<pre><code class="language-${escapeHtml(codeBlockLang)}">`
      } else {
        inCodeBlock = false
        html += '</code></pre>'
      }
      continue
    }

    if (inCodeBlock) {
      html += escapeHtml(line) + '\n'
      continue
    }

    if (line.startsWith('# ')) {
      if (inList) { html += '</ul>'; inList = false; }
      html += `<h1>${escapeHtml(line.slice(2))}</h1>`
    } else if (line.startsWith('## ')) {
      if (inList) { html += '</ul>'; inList = false; }
      html += `<h2>${escapeHtml(line.slice(3))}</h2>`
    } else if (line.startsWith('### ')) {
      if (inList) { html += '</ul>'; inList = false; }
      html += `<h3>${escapeHtml(line.slice(4))}</h3>`
    } else if (line.match(/^[-*+] /)) {
      if (!inList) { html += '<ul>'; inList = true; }
      const content = line.slice(2)
      html += `<li>${parseInline(content)}</li>`
    } else if (line.trim() === '') {
      if (inList) { html += '</ul>'; inList = false; }
      html += '<p></p>'
    } else {
      if (inList) { html += '</ul>'; inList = false; }
      html += `<p>${parseInline(line)}</p>`
    }
  }

  if (inList) html += '</ul>'
  return html
}

function parseInline(text) {
  return escapeHtml(text)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/`(.+?)`/g, '<code>$1</code>')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>')
}

function createHtmlTemplate(title, body) {
  return `<!doctype html>
<html lang="tr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <style>
    @page { margin: 2cm; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; line-height: 1.6; color: #1a1a1a; max-width: 21cm; margin: 0 auto; padding: 2cm 1cm; }
    h1 { font-size: 2em; border-bottom: 2px solid #126f55; padding-bottom: 0.3em; margin-top: 2em; color: #126f55; }
    h2 { font-size: 1.5em; border-bottom: 1px solid #ccc; padding-bottom: 0.2em; margin-top: 1.5em; color: #333; }
    h3 { font-size: 1.2em; margin-top: 1.2em; color: #444; }
    p { margin: 0.8em 0; }
    ul { margin: 0.8em 0; padding-left: 2em; }
    li { margin: 0.4em 0; }
    code { background: #f4f4f4; padding: 0.15em 0.4em; border-radius: 3px; font-family: "Consolas", "Monaco", monospace; font-size: 0.9em; }
    pre { background: #1e1e1e; color: #d4d4d4; padding: 1em; border-radius: 6px; overflow-x: auto; }
    pre code { background: none; padding: 0; color: inherit; }
    a { color: #126f55; }
    table { border-collapse: collapse; width: 100%; margin: 1em 0; }
    th, td { border: 1px solid #ddd; padding: 0.5em; text-align: left; }
    th { background: #f4f4f4; }
  </style>
</head>
<body>
${body}
</body>
</html>`
}

export async function buildGuidePdf({ inputPath, outputPath, title = 'Antrenman Paneli Kullanım Kılavuzu' }) {
  const markdown = await fs.readFile(inputPath, 'utf8')
  const body = markdownToHtml(markdown)
  const html = createHtmlTemplate(title, body)

  const tempHtmlPath = path.join(path.dirname(outputPath), `temp-guide-${Date.now()}.html`)
  await fs.writeFile(tempHtmlPath, html, 'utf8')

  const edgePath = '"C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"'
  const args = [
    '--headless=new',
    '--disable-gpu',
    '--no-pdf-header-footer',
    `--print-to-pdf="${outputPath}"`,
    `"${tempHtmlPath}"`
  ]

  return new Promise((resolve, reject) => {
    const child = spawn(edgePath, args, { shell: true, windowsVerbatimArguments: true })
    let stderr = ''
    child.stderr.on('data', d => stderr += d.toString())
    
    child.on('close', async (code) => {
      await fs.unlink(tempHtmlPath).catch(() => {})
      if (code !== 0) {
        reject(new Error(`Edge PDF generation failed (code ${code}): ${stderr}`))
      } else {
        resolve()
      }
    })
  })
}

export { markdownToHtml }

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const input = path.resolve('KULLANIM-KILAVUZU.md')
  const output = path.resolve('KULLANIM-KILAVUZU.pdf')
  await buildGuidePdf({ inputPath: input, outputPath: output })
  console.log('PDF generated:', output)
}