// Import session HTML explicitly approved for the public AI Classroom showcase.
// Run from the repository root with ZIP paths ordered from Grade 5 through Grade 9.
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const AdmZip = require('../../backend/node_modules/adm-zip');
const frontendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outputRoot = path.join(frontendRoot, 'public', 'ai-classroom', 'demos', 'future-foundation');
const manifestFile = path.join(frontendRoot, 'src', 'pages', 'auth', 'futureFoundationSessions.json');
const archives = process.argv.slice(2);

if (archives.length !== 5) {
  console.error('Provide five approved session ZIP paths, ordered Grade 5 to Grade 9.');
  process.exit(1);
}

const chapterIds = {
  5: 'addition-subtraction',
  6: 'knowing-our-numbers',
  7: 'integers',
  8: 'exponents-and-powers',
  9: 'real-numbers',
};
const catalog = {};

for (const [index, zipPath] of archives.entries()) {
  const grade = index + 5;
  const zip = new AdmZip(zipPath);
  const entries = zip.getEntries().filter((entry) => !entry.isDirectory);
  if (!entries.length) throw new Error(`Grade ${grade} ZIP has no sessions`);
  const sessions = [];
  const seen = new Set();
  for (const entry of entries) {
    // Flat HTML-only packages prevent a ZIP path from escaping the public folder.
    if (!/^[A-Za-z0-9_-]+\.html$/.test(entry.entryName)) {
      throw new Error(`Unexpected Grade ${grade} ZIP entry: ${entry.entryName}`);
    }
    const match = new RegExp(`^Class${grade}_[A-Za-z0-9_-]+_Session(\\d+)_[A-Za-z0-9_-]+\\.html$`).exec(entry.entryName);
    if (!match) throw new Error(`Unexpected Grade ${grade} session: ${entry.entryName}`);
    const sequence = Number(match[1]);
    if (seen.has(sequence)) throw new Error(`Duplicate Grade ${grade} session ${sequence}`);
    seen.add(sequence);
    const html = entry.getData();
    const titleMatch = /<title>([^<]+)<\/title>/i.exec(html.toString('utf8', 0, 2000));
    const title = (titleMatch?.[1] || entry.entryName.replace(/\.html$/, '').replaceAll('_', ' '))
      .replace(/^.*?\s*[·—]\s*/, '')
      .replaceAll('&amp;', '&').replaceAll('&#39;', "'").replaceAll('&quot;', '"');
    const id = `session-${sequence}`;
    const folder = path.join(outputRoot, `grade-${grade}`, 'maths', chapterIds[grade]);
    await mkdir(folder, { recursive: true });
    await writeFile(path.join(folder, `${id}.html`), html);
    sessions.push({ id, title, track: 'Interactive', sequence, file: `${id}.html` });
  }
  sessions.sort((a, b) => a.sequence - b.sequence);
  catalog[grade] = sessions;
  console.log(`Grade ${grade}: imported ${sessions.length} sessions`);
}

await writeFile(manifestFile, `${JSON.stringify(catalog, null, 2)}\n`);
