// Upload the two complete chapter source files to a private Supabase bucket.
// Run from the repository root after checking backend/.env.local points to the intended project.
import '../config/loadEnv.js';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getSupabaseClient } from '../config/supabaseClient.js';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const bucket = 'ai-classroom-originals';
const client = getSupabaseClient();
const { data: buckets, error: listError } = await client.storage.listBuckets();
if (listError) throw listError;
const existing = buckets.find((item) => item.name === bucket);
if (existing?.public) throw new Error(`${bucket} must be private`);
if (!existing) {
  const { error } = await client.storage.createBucket(bucket, { public: false, fileSizeLimit: '10MB', allowedMimeTypes: ['text/html'] });
  if (error) throw error;
}

for (const exam of ['jee', 'neet']) {
  const source = path.join(repoRoot, 'ai-classroom-browser', 'content', exam, 'physics', 'current-electricity', 'index.html');
  const bytes = await readFile(source);
  const key = `${exam}/physics/current-electricity/complete.html`;
  const { error } = await client.storage.from(bucket).upload(key, bytes, { contentType: 'text/html; charset=utf-8', upsert: false });
  if (error && !/already exists|duplicate/i.test(error.message)) throw error;
  console.log(`${exam.toUpperCase()} complete chapter stored privately at ${bucket}/${key} (${bytes.length} bytes)`);
}
