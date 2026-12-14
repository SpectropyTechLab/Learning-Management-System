import assert from 'node:assert/strict';
import test from 'node:test';
import AdmZip from 'adm-zip';
import {
  commitSimulationBulkImport,
  preflightSimulationBulkImport,
} from '../services/studioSimulationBulkImport.service.js';

const manifest = JSON.stringify({
  schema: 'spectropy.simulation-package.v1',
  version: 1,
  entry_point: 'index.html',
  runtime: { protocol: 'spectropy.simulation', version: 1 },
  navigation: {
    mode: 'step',
    capabilities: ['next', 'previous', 'end', 'state', 'acknowledged-commands'],
    state_persistence: 'in-memory',
  },
});

const embeddedHtml = (title, body = '') => `<!doctype html><title>${title}</title>${body}<script id="spectropy-simulation-manifest" type="application/json">${manifest}</script>`;

const bulkFile = () => {
  const zip = new AdmZip();
  zip.addFile('verified/index.html', Buffer.from('<!doctype html><title>Verified</title>'));
  zip.addFile('verified/spectropy-simulation.json', Buffer.from(manifest));
  zip.addFile('legacy/index.html', Buffer.from('<!doctype html><title>Legacy</title>'));
  zip.addFile('broken/index.html', Buffer.from('<!doctype html><script src="missing.js"></script>'));
  return { originalname: 'lesson-simulations.zip', mimetype: 'application/zip', buffer: zip.toBuffer() };
};

const initialScreens = () => ([
  {
    id: 11,
    screen_number: 1,
    display_order: 1,
    title: 'Occupied',
    revision_no: 1,
    layout_id: 4,
    elements: [{ id: 'existing', type: 'text', position: { zIndex: 1 } }],
    tags: [],
    screen_settings_json: {},
  },
  {
    id: 12,
    screen_number: 2,
    display_order: 2,
    title: 'Empty',
    revision_no: 1,
    layout_id: null,
    elements: [],
    tags: [],
    screen_settings_json: {},
  },
]);

test('bulk simulation preflight reports verified, approval-required and invalid packages', async () => {
  const result = await preflightSimulationBulkImport({
    sessionId: 7,
    file: bulkFile(),
    user: { id: 1 },
    ports: { listScreens: async () => ({ screens: initialScreens() }) },
  });
  assert.deepEqual(result.counts, {
    screens: 2,
    detected: 3,
    ready: 1,
    approval_required: 1,
    invalid: 1,
    additional_screens: 0,
  });
  assert.equal(result.simulations.find((item) => item.title === 'verified').status, 'ready');
  assert.equal(result.simulations.find((item) => item.title === 'legacy').needs_approval, true);
  assert.equal(result.simulations.find((item) => item.title === 'broken').status, 'error');
  assert.equal(result.simulations[0].suggested_action, 'choose');
});

test('flat and shared-folder HTML bundles normalize every simulation to its own index.html package', async () => {
  for (const folder of ['', 'session/']) {
    const zip = new AdmZip();
    zip.addFile(`${folder}first.html`, Buffer.from(embeddedHtml('First', '<script src="shared.js"></script>')));
    zip.addFile(`${folder}second.html`, Buffer.from(embeddedHtml('Second', '<script src="shared.js"></script>')));
    zip.addFile(`${folder}shared.js`, Buffer.from('window.sharedAssetLoaded = true;'));
    const result = await preflightSimulationBulkImport({
      sessionId: 7,
      file: { originalname: 'flat-html.zip', mimetype: 'application/zip', buffer: zip.toBuffer() },
      user: { id: 1 },
      ports: { listScreens: async () => ({ screens: [] }) },
    });
    assert.equal(result.counts.detected, 2);
    assert.equal(result.counts.ready, 2);
    assert.equal(result.counts.invalid, 0);
    assert.deepEqual(result.simulations.map((item) => item.entry_point), ['index.html', 'index.html']);
    assert.deepEqual(result.simulations.map((item) => item.file_count), [2, 2]);
  }
});

const harness = () => {
  const screens = new Map(initialScreens().map((screen) => [screen.id, structuredClone(screen)]));
  let nextResourceId = 100;
  let nextScreenId = 20;
  const deletedResources = [];
  const deletedScreens = [];
  return {
    screens,
    deletedResources,
    deletedScreens,
    ports: {
      listScreens: async () => ({ screens: [...screens.values()] }),
      getScreen: async (id) => structuredClone(screens.get(Number(id))),
      createScreen: async (_sessionId, title) => {
        const screen = { id: nextScreenId++, screen_number: screens.size + 1, display_order: screens.size + 1, title, revision_no: 1, layout_id: null, elements: [], tags: [], screen_settings_json: {} };
        screens.set(screen.id, structuredClone(screen));
        return screen;
      },
      saveScreen: async (id, body) => {
        const prior = screens.get(Number(id));
        const saved = { ...prior, ...body, screen_settings_json: body.screen_settings, revision_no: Number(prior.revision_no) + 1 };
        screens.set(Number(id), structuredClone(saved));
        return saved;
      },
      deleteScreen: async (id) => { deletedScreens.push(Number(id)); screens.delete(Number(id)); },
      createResource: async () => {
        const id = nextResourceId++;
        return { id, latest_version: { id: id + 1000 } };
      },
      deleteResource: async (id) => { deletedResources.push(Number(id)); },
    },
  };
};

test('bulk commit requires approval and fills the canvas without replacing unrelated screens', async () => {
  const preflight = await preflightSimulationBulkImport({ sessionId: 7, file: bulkFile(), user: { id: 1 }, ports: { listScreens: async () => ({ screens: initialScreens() }) } });
  const verified = preflight.simulations.find((item) => item.title === 'verified');
  const legacy = preflight.simulations.find((item) => item.title === 'legacy');
  const denied = harness();
  await assert.rejects(
    commitSimulationBulkImport({ sessionId: 7, file: bulkFile(), user: { id: 1 }, ports: denied.ports, plan: [{ candidate_id: legacy.id, action: 'replace', target_screen_id: 12, approve_unverified: false }] }),
    (error) => error.code === 'SIMULATION_BULK_APPROVAL_REQUIRED',
  );

  const accepted = harness();
  const result = await commitSimulationBulkImport({
    sessionId: 7,
    file: bulkFile(),
    user: { id: 1 },
    ports: accepted.ports,
    plan: [
      { candidate_id: verified.id, action: 'replace', target_screen_id: 12 },
      { candidate_id: legacy.id, action: 'new', approve_unverified: true },
    ],
  });
  assert.equal(result.counts.simulations, 2);
  assert.equal(result.counts.screens_created, 1);
  assert.equal(accepted.screens.get(11).elements[0].id, 'existing');
  const inserted = accepted.screens.get(12).elements[0];
  assert.deepEqual(inserted.position, { x: 0, y: 0, width: 1920, height: 1080, zIndex: 1 });
  assert.equal(inserted.type, 'simulation');
});

test('bulk commit rejects two simulations targeting the same existing screen', async () => {
  const preflight = await preflightSimulationBulkImport({ sessionId: 7, file: bulkFile(), user: { id: 1 }, ports: { listScreens: async () => ({ screens: initialScreens() }) } });
  const verified = preflight.simulations.find((item) => item.title === 'verified');
  const legacy = preflight.simulations.find((item) => item.title === 'legacy');
  const state = harness();
  await assert.rejects(
    commitSimulationBulkImport({
      sessionId: 7,
      file: bulkFile(),
      user: { id: 1 },
      ports: state.ports,
      plan: [
        { candidate_id: verified.id, action: 'replace', target_screen_id: 12 },
        { candidate_id: legacy.id, action: 'replace', target_screen_id: 12, approve_unverified: true },
      ],
    }),
    (error) => error.code === 'SIMULATION_BULK_DUPLICATE_TARGET',
  );
  assert.deepEqual(state.screens.get(12).elements, []);
  assert.deepEqual(state.deletedResources, [100]);
});
