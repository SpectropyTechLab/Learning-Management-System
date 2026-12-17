import { createHash } from 'node:crypto';
import jwt from 'jsonwebtoken';
import mime from 'mime-types';
import mammoth from 'mammoth';
import ExcelJS from 'exceljs';
import { Readable } from 'node:stream';
import supabase from '../config/supabaseClient.js';
import { query as dbQuery } from '../repositories/db.repository.js';
import { AppError } from '../utils/errors.js';
import { normalizeStudioRuntimePath } from './studioPackageInspection.service.js';

const BUCKET = process.env.STUDIO_RESOURCES_BUCKET || 'studio-resources';
const TOKEN_SECRET = process.env.STUDIO_RUNTIME_SECRET || process.env.JWT_SECRET;
const rawTokenSeconds = Number(process.env.STUDIO_RUNTIME_TOKEN_SECONDS || 300);
const TOKEN_SECONDS = Number.isFinite(rawTokenSeconds)
  ? Math.min(Math.max(rawTokenSeconds, 60), 900)
  : 300;
const AUTHOR_ROLES = new Set(['super_admin', 'content_authorizer']);
const PREVIEW_URL_SECONDS = 300;
const PREVIEW_URL_REUSE_SECONDS = 240;
const MAX_PREVIEW_URLS = 256;
const previewUrlCache = new Map();
const MAX_RUNTIME_ASSET_CACHE_BYTES = 32 * 1024 * 1024;
const MAX_CACHED_RUNTIME_ASSET_BYTES = 2 * 1024 * 1024;
const runtimeAssetCache = new Map();
let runtimeAssetCacheBytes = 0;

const trimPreviewUrlCache = () => {
  while (previewUrlCache.size > MAX_PREVIEW_URLS) {
    const oldestKey = previewUrlCache.keys().next().value;
    if (oldestKey === undefined) return;
    previewUrlCache.delete(oldestKey);
  }
};

const getCachedRuntimeAsset = (storageKey) => {
  const cached = runtimeAssetCache.get(storageKey);
  if (!cached) return null;
  runtimeAssetCache.delete(storageKey);
  runtimeAssetCache.set(storageKey, cached);
  return cached;
};

const cacheRuntimeAsset = (storageKey, asset) => {
  if (!asset?.buffer || asset.buffer.length > MAX_CACHED_RUNTIME_ASSET_BYTES) return;
  const existing = runtimeAssetCache.get(storageKey);
  if (existing) runtimeAssetCacheBytes -= existing.buffer.length;
  runtimeAssetCache.delete(storageKey);
  runtimeAssetCache.set(storageKey, asset);
  runtimeAssetCacheBytes += asset.buffer.length;
  while (runtimeAssetCacheBytes > MAX_RUNTIME_ASSET_CACHE_BYTES && runtimeAssetCache.size) {
    const oldestKey = runtimeAssetCache.keys().next().value;
    const oldest = runtimeAssetCache.get(oldestKey);
    runtimeAssetCache.delete(oldestKey);
    runtimeAssetCacheBytes -= oldest?.buffer?.length || 0;
  }
};

const parseId = (value, label) => {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw new AppError(`${label} must be a positive integer`, 400);
  return id;
};

const canAccessTenant = (clientId, user) => (
  user?.role === 'super_admin' ||
  (user?.role === 'content_authorizer' && !user?.client_id) ||
  clientId === null ||
  (user?.client_id !== undefined && user?.client_id !== null && Number(clientId) === Number(user.client_id))
);

const loadVersion = async (versionId) => {
  const result = await dbQuery(
    `SELECT rv.*, r.client_id, r.resource_type, r.is_active, r.name AS resource_name
     FROM resource_versions rv
     JOIN resources r ON r.id = rv.resource_id
     WHERE rv.id = $1`,
    [versionId]
  );
  return result.rows[0] || null;
};

const loadStoredBytes = async (version) => {
  if (!version.storage_key) throw new AppError('This Resource version has no stored file', 404);
  const { data, error } = await supabase.storage.from(BUCKET).download(version.storage_key);
  if (error || !data) throw new AppError('Unable to load Resource bytes', 502);
  return Buffer.from(await data.arrayBuffer());
};

const cellValue = (cell) => {
  const value = cell?.value;
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'object') {
    if ('result' in value) return String(value.result ?? '');
    if ('text' in value) return String(value.text ?? '');
    if ('richText' in value && Array.isArray(value.richText)) {
      return value.richText.map((part) => String(part?.text || '')).join('');
    }
    return JSON.stringify(value);
  }
  return String(value);
};

const workbookPreview = async (bytes, kind) => {
  const workbook = new ExcelJS.Workbook();
  if (kind === 'csv') await workbook.csv.read(Readable.from([bytes]));
  else await workbook.xlsx.load(bytes);
  const sheets = [];
  for (const worksheet of workbook.worksheets.slice(0, 12)) {
    const rows = [];
    worksheet.eachRow({ includeEmpty: false }, (row) => {
      if (rows.length >= 500) return;
      const values = [];
      for (let column = 1; column <= Math.min(Math.max(row.cellCount, 1), 100); column += 1) {
        values.push(cellValue(row.getCell(column)));
      }
      rows.push(values);
    });
    sheets.push({ name: worksheet.name, rows, truncated: worksheet.actualRowCount > rows.length });
  }
  return { sheets, truncated: workbook.worksheets.length > sheets.length };
};

const runtimeMetadata = (version) => {
  const metadata = version?.metadata_json && typeof version.metadata_json === 'object'
    ? version.metadata_json
    : {};
  if (metadata.runtime && typeof metadata.runtime === 'object') return metadata.runtime;
  if (version?.resource_type === 'html' && version?.storage_key) {
    return {
      kind: 'single_html',
      entry_point: version.entry_point || 'index.html',
      package_prefix: null,
      files: [{
        path: version.entry_point || 'index.html',
        size: Number(version.file_size || 0),
        mime_type: version.mime_type || 'text/html',
      }],
    };
  }
  return null;
};

const encodeRuntimePath = (value) => value.split('/').map(encodeURIComponent).join('/');
const fallbackFor = (versionId) => ({
  type: 'download',
  endpoint: `/api/studio/resource-versions/${versionId}/download`,
});

export const createRuntimeLaunch = async ({
  versionId: rawVersionId,
  user,
  allowAuthorizedReader = false,
  entryPointOverride = null,
  attemptId = null,
}) => {
  if (!AUTHOR_ROLES.has(user?.role) && !allowAuthorizedReader) {
    throw new AppError('Only Studio authors can preview draft executable Resources', 403);
  }
  const versionId = parseId(rawVersionId, 'Resource version ID');
  const version = await loadVersion(versionId);
  if (!version || !canAccessTenant(version.client_id, user)) {
    throw new AppError('Resource version not found', 404);
  }
  if (!version.is_active) throw new AppError('Inactive Resources cannot be launched', 409);
  if (!['html', 'zip', 'scorm', 'simulation'].includes(version.resource_type)) {
    throw new AppError('This Resource type is not executable by the package runtime', 422);
  }

  const runtime = runtimeMetadata(version);
  if (!runtime || (['browser_zip', 'scorm'].includes(runtime.kind) && !runtime.package_prefix)) {
    return {
      launchable: false,
      error_code: 'PACKAGE_NOT_PREPARED',
      message: 'This Resource version was uploaded before browser-package preparation was available.',
      fallback: fallbackFor(version.id),
    };
  }
  const entryPoint = normalizeStudioRuntimePath(
    entryPointOverride || runtime.entry_point || version.entry_point,
    'entry_point',
  );
  if (entryPointOverride) {
    const allowed = (runtime.files || []).some((file) =>
      String(file?.path || '').toLowerCase() === entryPoint.toLowerCase());
    if (!allowed) throw new AppError('Requested SCO launch path is not part of the package', 404);
  }
  if (!TOKEN_SECRET) throw new AppError('Studio runtime signing is not configured', 503);
  const launchToken = jwt.sign(
    {
      purpose: 'studio-resource-runtime',
      resourceVersionId: version.id,
      requestedBy: user.id,
      runtimeEntryPoint: entryPoint,
      ...(attemptId ? { scormAttemptId: Number(attemptId) } : {}),
      ...(attemptId && runtime.kind === 'scorm' ? {
        scormEdition: runtime.scorm?.edition,
        scormScoIdentifier: runtime.scorm?.scos?.find((sco) =>
          String(sco.launch_path || '').toLowerCase() === entryPoint.toLowerCase())?.identifier,
      } : {}),
    },
    TOKEN_SECRET,
    { expiresIn: TOKEN_SECONDS }
  );
  return {
    launchable: true,
    resource_id: version.resource_id,
    resource_version_id: version.id,
    launch_url: `/api/studio/runtime/${encodeURIComponent(launchToken)}/${encodeRuntimePath(entryPoint)}`,
    expires_in_seconds: TOKEN_SECONDS,
    sandbox: [
      'allow-scripts',
      'allow-popups',
      'allow-top-navigation-by-user-activation',
      'allow-pointer-lock',
      'allow-forms',
      'allow-modals',
      'allow-downloads',
      'allow-presentation',
    ],
    controls: {
      reload: true,
      fullscreen: true,
      download: true,
    },
    ...(runtime.kind === 'scorm' ? { scorm: runtime.scorm } : {}),
    fallback: fallbackFor(version.id),
  };
};

const verifyLaunchToken = (launchToken) => {
  if (!TOKEN_SECRET) throw new AppError('Studio runtime signing is not configured', 503);
  try {
    const payload = jwt.verify(launchToken, TOKEN_SECRET);
    if (payload?.purpose !== 'studio-resource-runtime') throw new Error('Wrong token purpose');
    return payload;
  } catch (error) {
    if (error?.name === 'TokenExpiredError') throw new AppError('Runtime launch token expired', 401);
    throw new AppError('Invalid runtime launch token', 401);
  }
};

export const loadRuntimeAsset = async ({ launchToken, requestedPath }) => {
  const payload = verifyLaunchToken(launchToken);
  const versionId = parseId(payload.resourceVersionId, 'Resource version ID');
  const version = await loadVersion(versionId);
  if (!version || !version.is_active) throw new AppError('Resource version is unavailable', 404);
  const runtime = runtimeMetadata(version);
  if (!runtime) throw new AppError('Resource version is not prepared for runtime delivery', 422);

  const assetPath = normalizeStudioRuntimePath(requestedPath, 'Runtime asset path');
  const runtimeEntryPoint = normalizeStudioRuntimePath(
    payload.runtimeEntryPoint || runtime.entry_point || version.entry_point,
    'Runtime entry point',
  );
  const files = Array.isArray(runtime.files) ? runtime.files : [];
  const file = files.find((candidate) =>
    String(candidate?.path || '').toLowerCase() === assetPath.toLowerCase()
  );
  if (!file) throw new AppError('Runtime asset not found', 404);

  const manifestPath = normalizeStudioRuntimePath(file.path, 'Runtime manifest path');
  const storageKey = runtime.kind === 'single_html'
    ? version.storage_key
    : `${normalizeStudioRuntimePath(runtime.package_prefix, 'Runtime package prefix')}/${manifestPath}`;
  if (!storageKey) throw new AppError('Runtime asset storage is unavailable', 404);
  const cachedAsset = getCachedRuntimeAsset(storageKey);
  let buffer = cachedAsset?.buffer;
  let etag = cachedAsset?.etag;
  if (!buffer) {
    const { data, error } = await supabase.storage.from(BUCKET).download(storageKey);
    if (error || !data) throw new AppError('Unable to load runtime asset', 502);
    buffer = Buffer.from(await data.arrayBuffer());
    etag = createHash('sha256').update(buffer).digest('hex');
    cacheRuntimeAsset(storageKey, { buffer, etag });
  }
  let scormRuntime = null;
  if (payload.scormAttemptId && payload.scormEdition && payload.scormScoIdentifier) {
    const state = (await dbQuery(
      `SELECT data_model_json FROM studio_scorm_sco_states
       WHERE attempt_id = $1 AND sco_identifier = $2`,
      [Number(payload.scormAttemptId), String(payload.scormScoIdentifier)],
    )).rows[0];
    scormRuntime = {
      attemptId: Number(payload.scormAttemptId),
      edition: String(payload.scormEdition),
      scoIdentifier: String(payload.scormScoIdentifier),
      initialData: state?.data_json && typeof state.data_json === 'object' ? state.data_json : {},
    };
  }
  return {
    buffer,
    // The immutable manifest can contain stale upload MIME metadata (notably
    // simulation HTML saved as text/plain). The runtime path is authoritative:
    // serving index.html as plain text makes an iframe display the source code,
    // and `nosniff` correctly prevents the browser from repairing it.
    mimeType: mime.lookup(file.path) || file.mime_type || 'application/octet-stream',
    etag,
    isEntryPoint: assetPath.toLowerCase() === runtimeEntryPoint.toLowerCase(),
    scormRuntime,
  };
};

export const getRuntimeDownload = async ({ versionId: rawVersionId, user, allowAuthorizedReader = false }) => {
  if (!AUTHOR_ROLES.has(user?.role) && !allowAuthorizedReader) throw new AppError('Access denied', 403);
  const versionId = parseId(rawVersionId, 'Resource version ID');
  const version = await loadVersion(versionId);
  if (!version || !canAccessTenant(version.client_id, user)) {
    throw new AppError('Resource version not found', 404);
  }
  if (!version.storage_key) throw new AppError('This Resource version has no downloadable file', 404);
  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(version.storage_key, 60, {
      download: version.original_file_name || 'resource',
    });
  if (error || !data?.signedUrl) throw new AppError('Unable to create Resource download link', 502);
  return {
    url: data.signedUrl,
    expires_in_seconds: 60,
    file_name: version.original_file_name,
  };
};

export const getRuntimePreview = async ({ versionId: rawVersionId, user, allowAuthorizedReader = false }) => {
  if (!AUTHOR_ROLES.has(user?.role) && !allowAuthorizedReader) throw new AppError('Access denied', 403);
  const versionId = parseId(rawVersionId, 'Resource version ID');
  const version = await loadVersion(versionId);
  if (!version || !canAccessTenant(version.client_id, user)) {
    throw new AppError('Resource version not found', 404);
  }
  const optimized = version.metadata_json?.delivery?.optimized;
  const previewStorageKey = optimized?.storage_key || version.storage_key;
  const previewMimeType = optimized?.mime_type || version.mime_type;
  if (!previewStorageKey) throw new AppError('This Resource version has no previewable file', 404);
  const now = Date.now();
  const cacheKey = `${BUCKET}:${version.id}:${previewStorageKey}`;
  const cached = previewUrlCache.get(cacheKey);
  if (cached && cached.reusableUntil > now && cached.signedExpiresAt > now) {
    previewUrlCache.delete(cacheKey);
    previewUrlCache.set(cacheKey, cached);
    return {
      url: cached.url,
      expires_in_seconds: Math.max(1, Math.floor((cached.signedExpiresAt - now) / 1_000)),
      mime_type: previewMimeType,
    };
  }
  previewUrlCache.delete(cacheKey);
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(previewStorageKey, PREVIEW_URL_SECONDS);
  if (error || !data?.signedUrl) throw new AppError('Unable to create Resource preview link', 502);
  const signedExpiresAt = now + PREVIEW_URL_SECONDS * 1_000;
  previewUrlCache.set(cacheKey, {
    url: data.signedUrl,
    signedExpiresAt,
    reusableUntil: now + PREVIEW_URL_REUSE_SECONDS * 1_000,
  });
  trimPreviewUrlCache();
  return {
    url: data.signedUrl,
    expires_in_seconds: PREVIEW_URL_SECONDS,
    mime_type: previewMimeType,
  };
};

export const getRuntimeThumbnail = async ({ versionId: rawVersionId, user, allowAuthorizedReader = false }) => {
  if (!AUTHOR_ROLES.has(user?.role) && !allowAuthorizedReader) throw new AppError('Access denied', 403);
  const versionId = parseId(rawVersionId, 'Resource version ID');
  const version = await loadVersion(versionId);
  if (!version || !canAccessTenant(version.client_id, user)) throw new AppError('Resource version not found', 404);
  if (version.thumbnail_storage_key) {
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(version.thumbnail_storage_key, 300);
    if (!error && data?.signedUrl) return { available: true, url: data.signedUrl, expires_in_seconds: 300 };
  }
  if (version.mime_type?.startsWith('image/')) {
    if (version.external_url) return { available: true, url: version.external_url, expires_in_seconds: 300 };
    if (version.storage_key) {
      const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(version.storage_key, 300);
      if (!error && data?.signedUrl) return { available: true, url: data.signedUrl, expires_in_seconds: 300 };
    }
  }
  return { available: false, url: null, expires_in_seconds: 0 };
};

export const getObjectPreviewDescriptor = async ({
  versionId: rawVersionId,
  user,
  allowAuthorizedReader = false,
}) => {
  if (!AUTHOR_ROLES.has(user?.role) && !allowAuthorizedReader) throw new AppError('Access denied', 403);
  const versionId = parseId(rawVersionId, 'Resource version ID');
  const version = await loadVersion(versionId);
  if (!version || !canAccessTenant(version.client_id, user)) {
    throw new AppError('Resource version not found', 404);
  }
  const objectMetadata = version.metadata_json?.object || {};
  const fileName = String(version.original_file_name || '').toLowerCase();
  const kind = String(objectMetadata.kind || (
    fileName.endsWith('.pdf') ? 'pdf'
      : fileName.endsWith('.docx') ? 'docx'
        : fileName.endsWith('.xlsx') ? 'xlsx'
          : fileName.endsWith('.csv') ? 'csv'
            : version.resource_type
  ));
  const base = {
    resource_id: Number(version.resource_id),
    resource_version_id: Number(version.id),
    resource_type: version.resource_type,
    kind,
    name: version.resource_name,
    original_file_name: version.original_file_name,
    mime_type: version.mime_type,
    capabilities: Array.isArray(objectMetadata.capabilities)
      ? objectMetadata.capabilities
      : ['download'],
  };

  if (version.external_url) {
    return { ...base, mode: 'interactive', url: version.external_url, fallback_mode: 'link' };
  }
  if (kind === 'pdf') {
    const preview = await getRuntimePreview({ versionId, user, allowAuthorizedReader });
    return { ...base, mode: 'pdf', url: preview.url, expires_in_seconds: preview.expires_in_seconds };
  }
  if (kind === 'docx') {
    const bytes = await loadStoredBytes(version);
    const result = await mammoth.extractRawText({ buffer: bytes });
    const maxCharacters = 250000;
    return {
      ...base,
      mode: 'text',
      text: result.value.slice(0, maxCharacters),
      truncated: result.value.length > maxCharacters,
      warnings: result.messages.map((message) => message.message).slice(0, 20),
    };
  }
  if (kind === 'xlsx' || kind === 'csv') {
    const bytes = await loadStoredBytes(version);
    return { ...base, mode: 'workbook', ...(await workbookPreview(bytes, kind)) };
  }
  const download = await getRuntimeDownload({ versionId, user, allowAuthorizedReader });
  return { ...base, mode: 'download', url: download.url, expires_in_seconds: download.expires_in_seconds };
};
