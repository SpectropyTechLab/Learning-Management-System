import { createHash } from 'node:crypto';
import path from 'node:path';
import AdmZip from 'adm-zip';
import { AppError } from '../utils/errors.js';
import { createScreen } from './studioLayouts.service.js';
import { createResource, deleteResource } from './studioResources.service.js';
import {
  deleteScreen,
  getScreen,
  listSessionScreens,
  saveScreen,
} from './studioScreens.service.js';
import { inspectRuntimePackage, normalizeStudioRuntimePath } from './studioPackageInspection.service.js';

const MAX_BULK_FILES = 2000;
const MAX_BULK_EXPANDED_BYTES = 250 * 1024 * 1024;
const ACTIONS = new Set(['replace', 'add', 'new', 'skip']);

const cleanTitle = (value) => path.posix.basename(String(value || 'Simulation'))
  .replace(/\.(?:zip|html?)$/i, '')
  .replace(/[-_]+/g, ' ')
  .replace(/\s+/g, ' ')
  .trim() || 'Simulation';

const safeArchiveEntries = (file) => {
  if (!file?.buffer?.length) throw new AppError('Choose a ZIP file containing simulations', 400, 'SIMULATION_BULK_FILE_REQUIRED');
  let zip;
  try { zip = new AdmZip(file.buffer); }
  catch { throw new AppError('The bulk simulation file is not a valid ZIP archive', 400, 'SIMULATION_BULK_ZIP_INVALID'); }
  const raw = zip.getEntries().filter((entry) => !entry.isDirectory);
  if (!raw.length) throw new AppError('The ZIP archive contains no files', 400, 'SIMULATION_BULK_EMPTY');
  if (raw.length > MAX_BULK_FILES) throw new AppError(`The ZIP archive exceeds the ${MAX_BULK_FILES} file limit`, 400, 'SIMULATION_BULK_FILE_LIMIT');
  const seen = new Set();
  let expanded = 0;
  const entries = raw.map((entry) => {
    const attributes = Number(entry?.attr ?? entry?.header?.attr ?? 0);
    if ((((attributes >>> 16) & 0xffff) & 0o170000) === 0o120000) {
      throw new AppError(`ZIP symbolic links are not allowed: ${entry.entryName}`, 400, 'SIMULATION_BULK_SYMLINK');
    }
    const filePath = normalizeStudioRuntimePath(entry.entryName);
    const lower = filePath.toLowerCase();
    if (seen.has(lower)) throw new AppError(`ZIP contains a duplicate path: ${filePath}`, 400, 'SIMULATION_BULK_DUPLICATE_PATH');
    seen.add(lower);
    const buffer = entry.getData();
    expanded += buffer.length;
    if (expanded > MAX_BULK_EXPANDED_BYTES) throw new AppError('The expanded ZIP archive exceeds 250 MB', 413, 'SIMULATION_BULK_EXPANDED_LIMIT');
    return { path: filePath, buffer };
  });
  return entries;
};

const zipFile = (entries, fileName, stripPrefix = '') => {
  const zip = new AdmZip();
  for (const entry of entries) {
    const relative = stripPrefix ? entry.path.slice(stripPrefix.length) : entry.path;
    if (relative) zip.addFile(relative, entry.buffer);
  }
  return {
    originalname: fileName,
    mimetype: 'application/zip',
    buffer: zip.toBuffer(),
  };
};

const zipStandaloneHtml = ({ entry, assets, fileName, stripPrefix = '' }) => {
  const zip = new AdmZip();
  zip.addFile('index.html', entry.buffer);
  for (const asset of assets) {
    const relative = stripPrefix ? asset.path.slice(stripPrefix.length) : asset.path;
    if (!relative || relative.toLowerCase() === 'index.html') continue;
    zip.addFile(relative, asset.buffer);
  }
  return {
    originalname: fileName,
    mimetype: 'application/zip',
    buffer: zip.toBuffer(),
  };
};

const candidateId = (sourcePath) => createHash('sha256').update(sourcePath).digest('hex').slice(0, 20);

const buildCandidateFiles = (file, selectedIds = null) => {
  const entries = safeArchiveEntries(file);
  const candidates = [];
  const nestedZipPaths = new Set(entries.filter((entry) => /\.zip$/i.test(entry.path)).map((entry) => entry.path));
  for (const entry of entries.filter((candidate) => /\.zip$/i.test(candidate.path))) {
    const id = candidateId(`nested:${entry.path}`);
    if (selectedIds && !selectedIds.has(id)) continue;
    candidates.push({
      id,
      source_path: entry.path,
      title: cleanTitle(entry.path),
      file: { originalname: path.posix.basename(entry.path), mimetype: 'application/zip', buffer: entry.buffer },
      requested_entry_point: null,
    });
  }

  const topFolders = new Map();
  for (const entry of entries) {
    if (nestedZipPaths.has(entry.path)) continue;
    const [first, ...rest] = entry.path.split('/');
    if (!rest.length) continue;
    if (!topFolders.has(first)) topFolders.set(first, []);
    topFolders.get(first).push(entry);
  }
  const consumedFolders = new Set();
  for (const [folder, folderEntries] of topFolders) {
    const html = folderEntries.filter((entry) => /\.html?$/i.test(entry.path));
    if (!html.length) continue;
    consumedFolders.add(folder);
    const prefix = `${folder}/`;
    const relativeHtml = html.map((entry) => entry.path.slice(prefix.length));
    const indexPosition = relativeHtml.findIndex((name) => name.toLowerCase() === 'index.html');
    if (indexPosition >= 0) {
      const id = candidateId(`folder:${folder}`);
      if (selectedIds && !selectedIds.has(id)) continue;
      candidates.push({
        id,
        source_path: folder,
        title: cleanTitle(folder),
        file: zipFile(folderEntries, `${folder.replace(/[^a-zA-Z0-9._-]+/g, '_') || 'simulation'}.zip`, prefix),
        requested_entry_point: 'index.html',
      });
      continue;
    }
    const assets = folderEntries.filter((entry) => !/\.html?$/i.test(entry.path));
    for (const entry of html) {
      const id = candidateId(`folder-html:${entry.path}`);
      if (selectedIds && !selectedIds.has(id)) continue;
      const relativePath = entry.path.slice(prefix.length);
      candidates.push({
        id,
        source_path: entry.path,
        title: cleanTitle(relativePath),
        file: zipStandaloneHtml({
          entry,
          assets,
          stripPrefix: prefix,
          fileName: `${cleanTitle(relativePath).replace(/[^a-zA-Z0-9._-]+/g, '_')}.zip`,
        }),
        requested_entry_point: 'index.html',
      });
    }
  }

  const sharedEntries = entries.filter((entry) => {
    if (nestedZipPaths.has(entry.path)) return false;
    const first = entry.path.split('/')[0];
    return !consumedFolders.has(first);
  });
  const rootHtml = sharedEntries.filter((candidate) => !candidate.path.includes('/') && /\.html?$/i.test(candidate.path));
  const sharedAssets = sharedEntries.filter((entry) => !rootHtml.includes(entry));
  for (const entry of rootHtml) {
    const id = candidateId(`html:${entry.path}`);
    if (selectedIds && !selectedIds.has(id)) continue;
    candidates.push({
      id,
      source_path: entry.path,
      title: cleanTitle(entry.path),
      file: zipStandaloneHtml({
        entry,
        assets: sharedAssets,
        fileName: `${cleanTitle(entry.path).replace(/[^a-zA-Z0-9._-]+/g, '_')}.zip`,
      }),
      requested_entry_point: 'index.html',
    });
  }
  if (!candidates.length) {
    throw new AppError('No simulations were found. Use one folder per simulation with an index.html file, standalone HTML files, or nested simulation ZIP files.', 422, 'SIMULATION_BULK_NONE_FOUND');
  }
  return candidates;
};

const inspectCandidates = (file, selectedIds = null) => buildCandidateFiles(file, selectedIds).map((candidate, index) => {
  try {
    const inspection = inspectRuntimePackage({
      resourceType: 'simulation',
      file: candidate.file,
      requestedEntryPoint: candidate.requested_entry_point,
    });
    const navigationStatus = inspection?.simulationNavigation?.status || 'legacy';
    return {
      ...candidate,
      order: index + 1,
      inspection,
      status: navigationStatus === 'declared' ? 'ready' : 'approval_required',
      needs_approval: navigationStatus !== 'declared',
      warning: navigationStatus === 'declared'
        ? null
        : 'This HTML package does not declare the Spectropy simulation runtime contract. Import it only after reviewing and explicitly approving it.',
      error: null,
    };
  } catch (error) {
    return {
      ...candidate,
      order: index + 1,
      inspection: null,
      status: 'error',
      needs_approval: false,
      warning: null,
      error: error instanceof Error ? error.message : 'The simulation package could not be inspected.',
    };
  }
});

const screenSummary = (screen) => {
  const elements = Array.isArray(screen.elements) ? screen.elements : [];
  const simulations = elements.filter((element) => element.type === 'simulation');
  return {
    id: Number(screen.id),
    screen_number: Number(screen.screen_number),
    display_order: Number(screen.display_order),
    title: String(screen.title || `Screen ${screen.screen_number}`),
    element_count: elements.length,
    simulation_count: simulations.length,
    occupied: elements.length > 0,
    simulation_titles: simulations.map((element) => String(element.content?.simulationTitle || element.content?.text || '')).filter(Boolean),
  };
};

export const preflightSimulationBulkImport = async ({ sessionId, file, user, ports = {} }) => {
  const list = ports.listScreens || ((id, actor) => listSessionScreens({ sessionId: id, user: actor }));
  const listing = await list(sessionId, user);
  const screens = listing.screens.map(screenSummary).sort((left, right) => left.display_order - right.display_order);
  const existingTitles = new Set(screens.flatMap((screen) => screen.simulation_titles.map((title) => title.toLowerCase())));
  const candidates = inspectCandidates(file).map((candidate, index) => ({
    id: candidate.id,
    order: candidate.order,
    title: candidate.title,
    source_path: candidate.source_path,
    entry_point: candidate.inspection?.entryPoint || candidate.requested_entry_point,
    file_count: candidate.inspection?.files?.length || 1,
    extracted_size: candidate.inspection?.extractedSize || candidate.file.buffer.length,
    status: candidate.status,
    needs_approval: candidate.needs_approval,
    warning: candidate.warning,
    error: candidate.error,
    duplicate: existingTitles.has(candidate.title.toLowerCase()),
    suggested_screen_id: screens[index]?.id || null,
    suggested_action: screens[index] ? (screens[index].occupied ? 'choose' : 'replace') : 'new',
  }));
  return {
    schema: 'spectropy.simulation-bulk-preflight.v1',
    source_name: String(file.originalname || 'simulations.zip'),
    counts: {
      screens: screens.length,
      detected: candidates.length,
      ready: candidates.filter((item) => item.status === 'ready').length,
      approval_required: candidates.filter((item) => item.status === 'approval_required').length,
      invalid: candidates.filter((item) => item.status === 'error').length,
      additional_screens: Math.max(0, candidates.filter((item) => item.status !== 'error').length - screens.length),
    },
    screens,
    simulations: candidates,
  };
};

const defaultPorts = {
  listScreens: (sessionId, user) => listSessionScreens({ sessionId, user }),
  getScreen: (screenId, user) => getScreen({ screenId, user }),
  createScreen: (sessionId, title, user) => createScreen({ sessionId, body: { creation_mode: 'blank', title }, user }),
  saveScreen: (screenId, body, user) => saveScreen({ screenId, body, user }),
  deleteScreen: (screenId, user) => deleteScreen({ screenId, user }),
  createResource: (body, file, user) => createResource({ body, file, user }),
  deleteResource: (resourceId, user) => deleteResource({ resourceId, user }),
};

const simulationElement = ({ candidate, resource, version, existingElements }) => {
  const id = `bulk-simulation-${candidate.id}`;
  const zIndex = Math.max(0, ...existingElements.map((element) => Number(element.position?.zIndex) || 0)) + 1;
  return {
    id,
    slotId: `free-${id}`,
    type: 'simulation',
    content: {
      text: candidate.title,
      url: '',
      altText: `${candidate.title} interactive simulation`,
      source: 'Bulk Simulation Import',
      bulkImportSource: candidate.source_path,
      mediaTransform: { fit: 'contain', scale: 1, x: 0, y: 0, cropped: false },
    },
    position: { x: 0, y: 0, width: 1920, height: 1080, zIndex },
    resource: {
      resource_id: Number(resource.id),
      resource_version_id: Number(version.id),
      usage: { slot_id: `free-${id}`, resource_type: 'simulation' },
    },
  };
};

const restoreScreen = async (snapshot, ports, user) => {
  const current = await ports.getScreen(snapshot.id, user);
  return ports.saveScreen(snapshot.id, {
    revision_no: Number(current.revision_no),
    title: snapshot.title,
    layout_id: snapshot.layout_id,
    elements: snapshot.elements,
    tags: snapshot.tags || [],
    screen_settings: snapshot.screen_settings_json || {},
  }, user);
};

export const commitSimulationBulkImport = async ({ sessionId, file, plan, user, signal, ports: providedPorts = {} }) => {
  const ports = { ...defaultPorts, ...providedPorts };
  if (!Array.isArray(plan) || !plan.length) throw new AppError('Choose at least one simulation to import', 400, 'SIMULATION_BULK_PLAN_REQUIRED');
  const selectedIds = new Set(plan.filter((item) => item?.action !== 'skip').map((item) => String(item?.candidate_id || '')));
  const candidates = inspectCandidates(file, selectedIds);
  const byId = new Map(candidates.map((candidate) => [candidate.id, candidate]));
  const listing = await ports.listScreens(sessionId, user);
  const screenIds = new Set(listing.screens.map((screen) => Number(screen.id)));
  const snapshots = new Map();
  const claimedTargetScreens = new Set();
  const createdScreens = [];
  const createdResources = [];
  const imported = [];
  const assertActive = () => { if (signal?.aborted) throw new AppError('Bulk simulation import was cancelled', 409, 'SIMULATION_BULK_CANCELLED'); };
  try {
    for (const request of plan) {
      assertActive();
      const action = String(request?.action || '');
      if (!ACTIONS.has(action)) throw new AppError('Every simulation requires a valid import decision', 400, 'SIMULATION_BULK_ACTION_INVALID');
      if (action === 'skip') continue;
      const candidate = byId.get(String(request?.candidate_id || ''));
      if (!candidate) throw new AppError('The ZIP contents changed after preflight. Run the analysis again.', 409, 'SIMULATION_BULK_CHANGED');
      if (candidate.status === 'error') throw new AppError(`${candidate.title}: ${candidate.error}`, 422, 'SIMULATION_BULK_ITEM_INVALID');
      if (candidate.needs_approval && request.approve_unverified !== true) {
        throw new AppError(`${candidate.title} requires explicit approval before import`, 422, 'SIMULATION_BULK_APPROVAL_REQUIRED');
      }
      let target;
      if (action === 'new') {
        target = await ports.createScreen(sessionId, candidate.title, user);
        createdScreens.push(target);
      } else {
        const targetId = Number(request?.target_screen_id);
        if (!screenIds.has(targetId)) throw new AppError('A selected target Screen is unavailable', 409, 'SIMULATION_BULK_SCREEN_INVALID');
        if (claimedTargetScreens.has(targetId)) {
          throw new AppError('Each existing Screen can receive only one simulation during a bulk import', 409, 'SIMULATION_BULK_DUPLICATE_TARGET');
        }
        claimedTargetScreens.add(targetId);
        target = await ports.getScreen(targetId, user);
        if (!snapshots.has(targetId)) snapshots.set(targetId, structuredClone(target));
      }
      const resource = await ports.createResource({
        name: candidate.title,
        description: `Bulk-imported external simulation from ${candidate.source_path}`,
        resource_type: 'simulation',
        entry_point: candidate.inspection.entryPoint,
        width: 1920,
        height: 1080,
        metadata_json: JSON.stringify({
          bulk_import: { schema: 'spectropy.simulation-bulk.v1', source_path: candidate.source_path },
          review: { explicitly_approved: candidate.needs_approval ? true : false },
        }),
      }, candidate.file, user);
      createdResources.push(resource);
      const version = resource.latest_version;
      if (!version) throw new Error(`${candidate.title} was uploaded without a Resource version`);
      const currentElements = Array.isArray(target.elements) ? target.elements : [];
      const element = simulationElement({ candidate, resource, version, existingElements: action === 'add' ? currentElements : [] });
      const saved = await ports.saveScreen(target.id, {
        revision_no: Number(target.revision_no),
        title: action === 'new' ? candidate.title : target.title,
        layout_id: action === 'replace' || action === 'new' ? null : target.layout_id,
        elements: action === 'add' ? [...currentElements, element] : [element],
        tags: target.tags || [],
        screen_settings: target.screen_settings_json || {},
      }, user);
      if (action === 'new') createdScreens[createdScreens.length - 1] = saved;
      imported.push({ candidate_id: candidate.id, title: candidate.title, screen_id: Number(saved.id), resource_id: Number(resource.id), action });
    }
    if (!imported.length) throw new AppError('No simulations were selected for import', 400, 'SIMULATION_BULK_NOTHING_SELECTED');
    return {
      schema: 'spectropy.simulation-bulk-result.v1',
      imported,
      counts: {
        simulations: imported.length,
        existing_screens_updated: imported.filter((item) => item.action !== 'new').length,
        screens_created: imported.filter((item) => item.action === 'new').length,
        resources_created: createdResources.length,
      },
    };
  } catch (error) {
    const cleanup = [];
    for (const snapshot of [...snapshots.values()].reverse()) {
      try { await restoreScreen(snapshot, ports, user); cleanup.push({ kind: 'screen_restore', id: snapshot.id, ok: true }); }
      catch (restoreError) { cleanup.push({ kind: 'screen_restore', id: snapshot.id, ok: false, error: restoreError instanceof Error ? restoreError.message : String(restoreError) }); }
    }
    for (const screen of [...createdScreens].reverse()) {
      try { await ports.deleteScreen(screen.id, user); cleanup.push({ kind: 'screen_delete', id: screen.id, ok: true }); }
      catch (deleteError) { cleanup.push({ kind: 'screen_delete', id: screen.id, ok: false, error: deleteError instanceof Error ? deleteError.message : String(deleteError) }); }
    }
    for (const resource of [...createdResources].reverse()) {
      try { await ports.deleteResource(resource.id, user); cleanup.push({ kind: 'resource_delete', id: resource.id, ok: true }); }
      catch (deleteError) { cleanup.push({ kind: 'resource_delete', id: resource.id, ok: false, error: deleteError instanceof Error ? deleteError.message : String(deleteError) }); }
    }
    const failedCleanup = cleanup.filter((item) => !item.ok);
    if (failedCleanup.length) {
      throw new AppError(`Bulk import failed and ${failedCleanup.length} rollback operation(s) also failed. ${error instanceof Error ? error.message : String(error)}`, 500, 'SIMULATION_BULK_ROLLBACK_INCOMPLETE');
    }
    throw error;
  }
};
