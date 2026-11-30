import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const backupDir = path.join(rootDir, 'eski-surumler-yedek');

async function moveOldVersions() {
  // Create backup dir if not exists
  await fs.mkdir(backupDir, { recursive: true });
  
  // Files to move from release-build (old 1.2.0 versions)
  const oldReleaseFiles = [
    'Antrenman Paneli Setup 1.2.0.exe',
    'Antrenman Paneli Setup 1.2.0.exe.blockmap',
    'AntrenmanPaneli-1.2.0-portable.exe',
    'fitness-dashboard-1.2.0-x64-2.nsis.7z',
    'fitness-dashboard-1.2.0-x64.nsis.7z',
  ];
  
  for (const file of oldReleaseFiles) {
    const src = path.join(rootDir, 'release-build', file);
    const dest = path.join(backupDir, file);
    try {
      await fs.rename(src, dest);
      console.log(`Moved: ${file}`);
    } catch (e) {
      console.log(`Could not move ${file}: ${e.message}`);
    }
  }
  
  // Move temporary .tmp-*.mjs files from root
  const tmpFiles = [
    '.tmp-build-pdf.mjs',
    '.tmp-list.mjs',
    '.tmp-prepare-release.mjs',
  ];
  
  for (const file of tmpFiles) {
    const src = path.join(rootDir, file);
    const dest = path.join(backupDir, file);
    try {
      await fs.rename(src, dest);
      console.log(`Moved: ${file}`);
    } catch (e) {
      console.log(`Could not move ${file}: ${e.message}`);
    }
  }
  
  console.log('Done moving old versions to backup.');
}

moveOldVersions().catch(console.error);