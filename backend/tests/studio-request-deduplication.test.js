import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const source = fs.readFileSync(
  new URL('../../frontend/src/features/teaching-studio/TeachingStudioPage.tsx', import.meta.url),
  'utf8',
);
const labModelSources = [
  'physicsLabModel.ts',
  'chemistryLabModel.ts',
  'mathematicsLabModel.ts',
  'biologyLabModel.ts',
].map((fileName) => fs.readFileSync(
  new URL(`../../frontend/src/features/teaching-studio/components/${fileName}`, import.meta.url),
  'utf8',
));

test('Teaching Studio loads Simulation resources once per Session', () => {
  assert.equal((source.match(/listStudioResources\(\{ resourceType: 'simulation' \}\)/g) ?? []).length, 1);
  assert.match(source, /\}, \[sessionId\]\);/);
});

test('Lab catalogues are lazy, subject-specific, and retryable', () => {
  assert.match(source, /if \(activeRibbonTab === 'lab'\) void ensureLabCatalog\(labRibbonSubject\)/);
  assert.match(source, /onClick=\{\(\) => void ensureLabCatalog\(labRibbonSubject, true\)\}/);
  assert.doesNotMatch(source, /Promise\.all\(\[\s*loadPhysicsLabCatalog\(\),\s*loadChemistryLabCatalog/);
  for (const modelSource of labModelSources) {
    assert.match(modelSource, /\.catch\(\(error\) => \{\s*catalogPromise = null;/);
  }
});

test('ordinary Draft AutoSave does not refresh workflow status', () => {
  assert.match(
    source,
    /if \(!workflowStatus \|\| workflowStatus\.status !== 'draft'\) void loadWorkflow\(\)/,
  );
});
