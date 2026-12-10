import assert from 'node:assert/strict';
import test from 'node:test';
import { Script } from 'node:vm';
import { buildPhysicsLabHtml } from './physicsLabExport.ts';

const project = {
  schema: 'spectropy.lab.v1' as const,
  version: 1 as const,
  subject: 'physics' as const,
  labId: 'newtons-first-law',
  title: 'Newton’s first law',
  topic: 'Inertia',
  classes: [9],
  parameters: {},
};

test('Physics Lab export exposes procedure steps through the simulation runtime contract', () => {
  const html = buildPhysicsLabHtml(project, 'window.LabKit={W:1000,H:560};window.LabSims={};');

  assert.match(html, /protocol:'spectropy\.simulation'/);
  assert.match(html, /reportRuntimeState\('READY'/);
  assert.match(html, /id="spectropy-simulation-manifest" type="application\/json"/);
  assert.match(html, /spectropy\.simulation-package\.v1/);
  assert.match(html, /capabilities:\['next','previous','end','state','acknowledged-commands'\]/);
  assert.match(html, /currentStep:step,totalSteps:D\.procedure\.length/);
  assert.match(html, /applyRuntimeCommand\(data\.direction\)/);
  assert.match(html, /commandQueue=commandQueue\.then/);
  assert.match(html, /type:'ACK',commandId:data\.commandId,state:runtimeNavigationState\(\)/);
  assert.match(html, /type:'ERROR',commandId:data\.commandId/);
  const inlineScripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.ok(inlineScripts.length >= 3);
  assert.doesNotThrow(() => new Script(inlineScripts.at(-1)![1]));
});
