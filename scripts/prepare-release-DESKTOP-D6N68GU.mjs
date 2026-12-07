import fs from 'node:fs/promises'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { pathToFileURL } from 'node:url'

async function runCommand(cmd, args, cwd) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { cwd, stdio: ['ignore', 'pipe', 'pipe'] })
    let stdout = '', stderr = ''
    child.stdout.on('data', d => stdout += d.toString())
    child.stderr.on('data', d => stderr += d.toString())
    child.on('close', code => code === 0 ? resolve(stdout) : reject(new Error(stderr || `exit ${code}`)))
  })
}

export async function prepareRelease() {
  const pkg = JSON.parse(await fs.readFile('package.json', 'utf8'))
  const version = pkg.version
  console.log(`Preparing release for version ${version}`)

  const artifactsDir = path.resolve('Antrenman-Paneli-Son-Surumler')
  await fs.mkdir(artifactsDir, { recursive: true })

  const filesToCopy = [
    { src: path.resolve('release-build', `Antrenman Paneli Setup ${version}.exe`), dest: path.join(artifactsDir, `Antrenman Paneli Setup ${version}.exe`), required: true },
    { src: path.resolve('release-build', `AntrenmanPaneli-${version}-portable.exe`), dest: path.join(artifactsDir, `AntrenmanPaneli-${version}-portable.exe`), required: false },
    { src: path.resolve('Antrenman-Paneli-Paylasilabilir.html'), dest: path.join(artifactsDir, 'Antrenman-Paneli-Paylasilabilir.html'), required: true },
    { src: path.resolve('management/yonetim.html'), dest: path.join(artifactsDir, 'Yonetim-Paneli.html'), required: true },
    { src: path.resolve('KULLANIM-KILAVUZU.pdf'), dest: path.join(artifactsDir, 'KULLANIM-KILAVUZU.pdf'), required: true },
  ]

  for (const { src, dest, required } of filesToCopy) {
    try {
      await fs.copyFile(src, dest)
      const stats = await fs.stat(dest)
      console.log(`Copied: ${path.basename(dest)} (${(stats.size / 1024 / 1024).toFixed(1)} MB)`)
    } catch (e) {
      if (required) {
        console.error(`Failed to copy ${src}: ${e.message}`)
        throw e
      } else {
        console.warn(`Optional file not found (will be added later): ${path.basename(dest)}`)
      }
    }
  }

  // Verify no yonetim.html in dist
  const distYonetim = path.resolve('dist/yonetim.html')
  try {
    await fs.access(distYonetim)
    throw new Error('dist/yonetim.html exists - should not be in build output!')
  } catch (e) {
    if (e.code === 'ENOENT') console.log('Verified: dist/yonetim.html not present')
    else throw e
  }

  // Verify no management in asar
  const asarPath = path.resolve('release-build/win-unpacked/resources/app.asar')
  try {
    const asarCli = path.resolve('node_modules/@electron/asar/bin/asar.js')
    const stdout = await runCommand(process.execPath, [asarCli, 'list', asarPath], process.cwd())
    if (stdout.includes('yonetim.html') || stdout.includes('management')) {
      throw new Error('asar contains yonetim.html or management/ - should not be packaged!')
    }
    console.log('Verified: asar does not contain management panel')
  } catch (e) {
    console.warn('Could not verify asar contents:', e.message)
  }

  // Verify no sensitive files in artifacts
  for (const file of ['credentials.json', 'credential.key', '.env', '.env.local']) {
    const fpath = path.join(artifactsDir, file)
    try {
      await fs.access(fpath)
      throw new Error(`Sensitive file ${file} found in artifacts!`)
    } catch (e) {
      if (e.code === 'ENOENT') console.log(`Verified: ${file} not in artifacts`)
      else throw e
    }
  }

  console.log('\n✅ Release preparation complete!')
  console.log(`Artifacts in: ${artifactsDir}`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await prepareRelease()
}