// One-time authoring import. Only run this for ZIPs explicitly approved for public viewing.
// Usage: node scripts/import-ai-classroom-demos.mjs <JEE zip> <NEET zip>
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const AdmZip = require('../../backend/node_modules/adm-zip');
const frontendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outputRoot = path.join(frontendRoot, 'public', 'ai-classroom', 'demos');
const manifestFile = path.join(frontendRoot, 'src', 'pages', 'auth', 'aiClassroomSessions.json');
const sources = [
  { exam: 'jee', zip: process.argv[2] },
  { exam: 'neet', zip: process.argv[3] },
];

if (sources.some(({ zip }) => !zip)) {
  console.error('Provide approved JEE and NEET session ZIP paths.');
  process.exit(1);
}

const catalog = { jee: [], neet: [] };
for (const { exam, zip } of sources) {
  const archive = new AdmZip(zip);
  const entries = archive.getEntries().filter((entry) => !entry.isDirectory && entry.entryName !== '00_START_HERE.html');
  if (entries.some((entry) => !/^[A-Za-z0-9_-]+\.html$/.test(entry.entryName))) {
    throw new Error(`${exam} ZIP contains an unexpected file path or format`);
  }
  const ids = new Set();
  for (const entry of entries) {
    const match = exam === 'jee'
      ? /^JEE_(CE|PS)-J(\d+)_(.+)\.html$/.exec(entry.entryName)
      : /^NEET_S(\d+)_(.+)\.html$/.exec(entry.entryName);
    if (!match) throw new Error(`Unexpected ${exam} session: ${entry.entryName}`);
    const track = exam === 'jee' ? (match[1] === 'CE' ? 'Concept' : 'Problem solving') : 'Concept';
    const sequence = Number(exam === 'jee' ? match[2] : match[1]);
    const id = exam === 'jee' ? `${match[1].toLowerCase()}-${sequence}` : `s-${sequence}`;
    if (ids.has(id)) throw new Error(`Duplicate session ID: ${id}`);
    ids.add(id);
    let html = entry.getData();
    // The supplied JEE sessions retain a copied NEET cover label. Correct only
    // that visible demo heading; preserve the teaching interactions as supplied.
    if (exam === 'jee') html = Buffer.from(html.toString('utf8').replace("win('wT','NEET COACHING PACK'", "win('wT','JEE COACHING PACK'"));
    const titleMatch = /<title>([^<]+)<\/title>/i.exec(html.toString('utf8', 0, 1000));
    const rawTitle = titleMatch?.[1] || entry.entryName.replace(/\.html$/, '').replaceAll('_', ' ');
    const title = rawTitle.replace(/^(?:CE-)?J\d+\s*[·-]\s*|^S\d+\s*[·-]\s*/i, '')
      .replaceAll('&amp;', '&').replaceAll('&#39;', "'").replaceAll('&quot;', '"');
    const folder = path.join(outputRoot, exam, 'physics', 'current-electricity');
    await mkdir(folder, { recursive: true });
    const file = `${id}.html`;
    await writeFile(path.join(folder, file), html);
    catalog[exam].push({ id, title, track, sequence, file });
  }
  catalog[exam].sort((a, b) => a.track.localeCompare(b.track) || a.sequence - b.sequence);
}

await writeFile(manifestFile, `${JSON.stringify(catalog, null, 2)}\n`);
console.log(`Imported ${catalog.jee.length} JEE and ${catalog.neet.length} NEET public demo sessions.`);
