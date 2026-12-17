import { createHash, randomUUID } from 'node:crypto';
import supabase from '../config/supabaseClient.js';
import { getClient, query as dbQuery } from '../repositories/db.repository.js';
import { AppError } from '../utils/errors.js';
import { inspectRuntimePackage } from './studioPackageInspection.service.js';
import { createResourceDeliveryVariants } from './studioResourceOptimization.service.js';

const BUCKET = process.env.STUDIO_RESOURCES_BUCKET || 'studio-resources';
const AUTHOR_ROLES = new Set(['super_admin', 'content_authorizer']);
const RESOURCE_TYPES = new Set([
  'image', 'video', 'audio', 'animation', 'simulation', 'external_link', 'html', 'zip', 'scorm',
  'presentation', 'model_3d', 'document',
]);

const objectCapabilitiesFor = (resourceType, file, externalUrl) => {
  const name = String(file?.originalname || externalUrl || '').toLowerCase();
  if (resourceType === 'document') {
    const kind = name.endsWith('.pdf') ? 'pdf'
      : name.endsWith('.docx') ? 'docx'
        : name.endsWith('.xlsx') ? 'xlsx'
          : name.endsWith('.csv') ? 'csv'
            : 'document';
    return { kind, capabilities: ['preview', 'download'], preferred_mode: 'preview', provider: 'native' };
  }
  if (resourceType === 'presentation') {
    return { kind: name.endsWith('.pptx') ? 'pptx' : 'ppsx', capabilities: ['download', 'open-external'], preferred_mode: 'download', provider: 'native' };
  }
  if (resourceType === 'external_link') {
    return { kind: 'web-app', capabilities: ['interactive', 'open-external'], preferred_mode: 'interactive', provider: 'external' };
  }
  if (['html', 'zip', 'scorm', 'simulation'].includes(resourceType)) {
    return { kind: resourceType, capabilities: ['interactive', 'download'], preferred_mode: 'interactive', provider: 'studio-runtime' };
  }
  return null;
};

const parseId = (value, label) => {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw new AppError(`${label} must be a positive integer`);
  return id;
};

const optionalPositiveNumber = (value, label) => {
  if (value === undefined || value === null || value === '') return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) throw new AppError(`${label} must be greater than zero`);
  return parsed;
};

const requireText = (value, label, maxLength) => {
  const text = String(value ?? '').trim();
  if (!text) throw new AppError(`${label} is required`);
  if (text.length > maxLength) throw new AppError(`${label} must be ${maxLength} characters or fewer`);
  return text;
};

const parseJsonObject = (value, label) => {
  if (value === undefined || value === null || value === '') return {};
  let parsed = value;
  if (typeof value === 'string') {
    try { parsed = JSON.parse(value); } catch { throw new AppError(`${label} must be valid JSON`); }
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new AppError(`${label} must be an object`);
  }
  return parsed;
};

const safePathName = (value) => String(value || 'resource').replace(/[^a-zA-Z0-9._-]+/g, '_');

const assertAuthor = (user) => {
  if (!AUTHOR_ROLES.has(user?.role)) throw new AppError('Only Content Authorizers can change Studio resources', 403);
};

const canAccessTenant = (clientId, user) => (
  user?.role === 'super_admin' ||
  (user?.role === 'content_authorizer' && !user?.client_id) ||
  clientId === null ||
  (user?.client_id !== undefined && user?.client_id !== null && Number(clientId) === Number(user.client_id))
);

const resolveClientId = (user, requested) => {
  if (user?.role === 'super_admin' || (user?.role === 'content_authorizer' && !user?.client_id)) {
    return requested === undefined || requested === null || requested === '' ? null : parseId(requested, 'client_id');
  }
  if (requested !== undefined && Number(requested) !== Number(user?.client_id)) {
    throw new AppError('Access denied', 403);
  }
  return parseId(user?.client_id, 'client_id');
};

const normalizeVersionInput = (body, file, resourceType) => {
  const externalUrl = String(body.external_url || '').trim() || null;
  if (!file && !externalUrl) throw new AppError('A resource file or external_url is required');
  if (file && externalUrl) throw new AppError('Provide either a resource file or external_url, not both');
  if (externalUrl) {
    let parsed;
    try {
      parsed = new URL(externalUrl);
      if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('Unsupported protocol');
    } catch {
      throw new AppError('external_url must be a valid HTTP or HTTPS URL');
    }
    const host = parsed.hostname.toLowerCase();
    const path = parsed.pathname.toLowerCase();
    const isSearchResultPage =
      ((host === 'bing.com' || host.endsWith('.bing.com')) && path.startsWith('/images/search')) ||
      ((host === 'google.com' || host.endsWith('.google.com')) && ['/search', '/imgres'].includes(path));
    if (resourceType === 'image' && isSearchResultPage) {
      throw new AppError('Image URLs must point directly to an image file, not a Google or Bing search-result page');
    }
  }
  if (resourceType === 'external_link' && !externalUrl) {
    throw new AppError('external_link resources require external_url');
  }
  if (['html', 'zip', 'scorm', 'presentation', 'document', 'audio'].includes(resourceType) && !file) {
    throw new AppError(`${resourceType} resources require a file`);
  }
  if (resourceType === 'presentation' && file) {
    const fileName = String(file.originalname || '').toLowerCase();
    const acceptedMimeTypes = new Set([
      'application/vnd.openxmlformats-officedocument.presentationml.slideshow',
      'application/octet-stream',
    ]);
    acceptedMimeTypes.add('application/vnd.openxmlformats-officedocument.presentationml.presentation');
    if ((!fileName.endsWith('.ppsx') && !fileName.endsWith('.pptx')) || !acceptedMimeTypes.has(String(file.mimetype || '').toLowerCase())) {
      throw new AppError('Presentation resources require a valid .pptx or .ppsx file', 400);
    }
  }
  if (resourceType === 'document' && file) {
    const fileName = String(file.originalname || '').toLowerCase();
    if (!['.pdf', '.docx', '.xlsx', '.csv'].some((extension) => fileName.endsWith(extension))) {
      throw new AppError('Document Resources support PDF, DOCX, XLSX and CSV files in MVP1', 400);
    }
  }
  if (resourceType === 'model_3d') {
    const parsedModelUrl = file ? null : new URL(externalUrl);
    const sourceName = file ? String(file.originalname || '').toLowerCase() : parsedModelUrl.pathname.toLowerCase();
    const trustedGltf = !file && sourceName.endsWith('.gltf') && parsedModelUrl.hostname.toLowerCase() === 'dl.polyhaven.org';
    const supportedModel = sourceName.endsWith('.glb') || trustedGltf;
    if (!supportedModel) {
      throw new AppError('3D Model Resources require a self-contained .glb file/direct URL, or a trusted Poly Haven .gltf URL', 400);
    }
  }
  const metadata = parseJsonObject(body.metadata_json, 'metadata_json');
  const objectCapabilities = objectCapabilitiesFor(resourceType, file, externalUrl);
  return {
    externalUrl,
    width: optionalPositiveNumber(body.width, 'width'),
    height: optionalPositiveNumber(body.height, 'height'),
    durationSeconds: optionalPositiveNumber(body.duration_seconds, 'duration_seconds'),
    entryPoint: String(body.entry_point || '').trim() || null,
    metadata: objectCapabilities ? { ...metadata, object: objectCapabilities } : metadata,
  };
};

const uploadBuffer = async ({ storageKey, buffer, mimeType }) => {
  const { error } = await supabase.storage.from(BUCKET).upload(storageKey, buffer, {
    contentType: mimeType,
    cacheControl: '31536000',
    upsert: false,
  });
  if (error) throw new AppError(`Unable to upload Studio resource: ${error.message}`, 502);
};

const uploadFile = async (file) => {
  if (!file?.buffer?.length) return null;
  const storageKey = `resources/${randomUUID()}-${safePathName(file.originalname)}`;
  const mimeType = file.mimetype || 'application/octet-stream';
  await uploadBuffer({ storageKey, buffer: file.buffer, mimeType });
  return {
    storageKey,
    originalFileName: String(file.originalname || 'resource'),
    mimeType,
    fileSize: file.buffer.length,
    checksumSha256: createHash('sha256').update(file.buffer).digest('hex'),
  };
};

const removeUploads = async (storageKeys) => {
  const keys = [...new Set((Array.isArray(storageKeys) ? storageKeys : [storageKeys]).filter(Boolean))];
  if (!keys.length) return true;
  const { error } = await supabase.storage.from(BUCKET).remove(keys);
  if (error) {
    console.error('Studio resource cleanup failed:', error.message);
    return false;
  }
  return true;
};

const prepareVersionUpload = async ({ resourceType, body, file }) => {
  const versionInput = normalizeVersionInput(body, file, resourceType);
  const inspection = inspectRuntimePackage({
    resourceType,
    file,
    requestedEntryPoint: versionInput.entryPoint,
  });
  const cleanupKeys = [];
  let upload = null;
  try {
    upload = await uploadFile(file);
    if (upload?.storageKey) cleanupKeys.push(upload.storageKey);
    const variants = await createResourceDeliveryVariants({ resourceType, file });
    const delivery = {};
    if (variants.optimized) {
      const storageKey = `delivery/${randomUUID()}-optimized.${variants.optimized.extension}`;
      await uploadBuffer({ storageKey, buffer: variants.optimized.buffer, mimeType: variants.optimized.mimeType });
      cleanupKeys.push(storageKey);
      delivery.optimized = {
        storage_key: storageKey,
        mime_type: variants.optimized.mimeType,
        file_size: variants.optimized.buffer.length,
        width: variants.optimized.width || null,
        height: variants.optimized.height || null,
        animated: Boolean(variants.optimized.animated),
        optimization: variants.optimized.optimization,
      };
    }
    if (variants.thumbnail) {
      const storageKey = `delivery/${randomUUID()}-thumbnail.${variants.thumbnail.extension}`;
      await uploadBuffer({ storageKey, buffer: variants.thumbnail.buffer, mimeType: variants.thumbnail.mimeType });
      cleanupKeys.push(storageKey);
      delivery.thumbnail = {
        storage_key: storageKey,
        mime_type: variants.thumbnail.mimeType,
        file_size: variants.thumbnail.buffer.length,
      };
    }
    if (Object.keys(delivery).length) {
      versionInput.metadata = {
        ...versionInput.metadata,
        delivery: {
          ...delivery,
          original_file_size: upload?.fileSize || null,
        },
      };
    }
    if (!inspection) return { upload, versionInput, cleanupKeys };

    const packagePrefix = ['browser_zip', 'scorm'].includes(inspection.kind)
      ? `runtime-packages/${randomUUID()}`
      : null;
    const runtimeFiles = [];
    for (const packageFile of inspection.files) {
      const storageKey = `${packagePrefix}/${packageFile.path}`;
      const { error } = await supabase.storage.from(BUCKET).upload(storageKey, packageFile.buffer, {
        contentType: packageFile.mimeType,
        cacheControl: '31536000',
        upsert: false,
      });
      if (error) throw new AppError(`Unable to upload package file ${packageFile.path}: ${error.message}`, 502);
      cleanupKeys.push(storageKey);
      runtimeFiles.push({
        path: packageFile.path,
        size: packageFile.size,
        mime_type: packageFile.mimeType,
      });
    }

    versionInput.entryPoint = inspection.entryPoint;
    versionInput.metadata = {
      ...versionInput.metadata,
      runtime: {
        kind: inspection.kind,
        package_prefix: packagePrefix,
        entry_point: inspection.entryPoint,
        files: inspection.kind === 'single_html'
          ? [{ path: inspection.entryPoint, size: file.buffer.length, mime_type: 'text/html' }]
          : runtimeFiles,
        dependencies: inspection.dependencies,
        ...(inspection.simulationNavigation ? { simulation_navigation: inspection.simulationNavigation } : {}),
        file_count: inspection.kind === 'single_html' ? 1 : runtimeFiles.length,
        extracted_size: inspection.extractedSize,
        ...(inspection.scorm ? { scorm: inspection.scorm } : {}),
      },
    };
    return { upload, versionInput, cleanupKeys };
  } catch (error) {
    await removeUploads(cleanupKeys);
    throw error;
  }
};

const loadResource = async (db, resourceId, user, { lock = false } = {}) => {
  const result = await db.query(
    `SELECT id, client_id, name, description, resource_type, is_active, created_by, created_at, updated_at
     FROM resources WHERE id = $1 ${lock ? 'FOR UPDATE' : ''}`,
    [resourceId]
  );
  const resource = result.rows[0];
  if (!resource || !canAccessTenant(resource.client_id, user)) throw new AppError('Studio resource not found', 404);
  return resource;
};

const insertVersion = async (db, { resource, versionNo, upload, versionInput, user }) => {
  const result = await db.query(
    `INSERT INTO resource_versions (
       resource_id, version_number, storage_key, original_file_name, mime_type,
       file_size, checksum_sha256, external_url, width, height,
       duration_seconds, entry_point, metadata_json, thumbnail_storage_key, uploaded_by
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13::jsonb, $14, $15)
     RETURNING *`,
    [resource.id, versionNo, upload?.storageKey || null, upload?.originalFileName || null,
      upload?.mimeType || null, upload?.fileSize ?? null, upload?.checksumSha256 || null,
      versionInput.externalUrl, versionInput.width, versionInput.height,
      versionInput.durationSeconds, versionInput.entryPoint,
      JSON.stringify(versionInput.metadata), versionInput.metadata?.delivery?.thumbnail?.storage_key || null,
      user?.id || null]
  );
  return result.rows[0];
};

export const createResource = async ({ body = {}, file, user }) => {
  assertAuthor(user);
  const resourceType = String(body.resource_type || '').trim();
  if (!RESOURCE_TYPES.has(resourceType)) throw new AppError('Unsupported resource_type');
  const prepared = await prepareVersionUpload({ resourceType, body, file });
  const { upload, versionInput, cleanupKeys } = prepared;
  let client;
  try {
    client = await getClient();
    await client.query('BEGIN');
    const resourceResult = await client.query(
      `INSERT INTO resources (
         client_id, name, description, resource_type, is_active, created_by
       ) VALUES ($1, $2, $3, $4, TRUE, $5)
       RETURNING id, client_id, name, description, resource_type, is_active,
                 created_by, created_at, updated_at`,
      [resolveClientId(user, body.client_id), requireText(body.name, 'name', 250),
        String(body.description || '').trim() || null, resourceType, user?.id || null]
    );
    const resource = resourceResult.rows[0];
    const version = await insertVersion(client, {
      resource, versionNo: 1, upload, versionInput, user,
    });
    await client.query('COMMIT');
    return { ...resource, latest_version: version };
  } catch (error) {
    if (client) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        console.error('Studio resource transaction rollback failed:', rollbackError.message);
      }
    }
    await removeUploads(cleanupKeys);
    throw error;
  } finally {
    client?.release();
  }
};

export const createResourceVersion = async ({ resourceId: rawResourceId, body = {}, file, user }) => {
  assertAuthor(user);
  const resourceId = parseId(rawResourceId, 'Resource ID');
  const existingResource = await loadResource({ query: dbQuery }, resourceId, user);
  const prepared = await prepareVersionUpload({
    resourceType: existingResource.resource_type,
    body,
    file,
  });
  const { upload, versionInput, cleanupKeys } = prepared;
  let client;
  try {
    client = await getClient();
    await client.query('BEGIN');
    const resource = await loadResource(client, resourceId, user, { lock: true });
    const numberResult = await client.query(
      'SELECT COALESCE(MAX(version_number), 0) + 1 AS version_number FROM resource_versions WHERE resource_id = $1',
      [resource.id]
    );
    const version = await insertVersion(client, {
      resource, versionNo: Number(numberResult.rows[0].version_number), upload, versionInput, user,
    });
    await client.query('COMMIT');
    return { resource_id: resource.id, version };
  } catch (error) {
    if (client) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        console.error('Studio resource version rollback failed:', rollbackError.message);
      }
    }
    await removeUploads(cleanupKeys);
    throw error;
  } finally {
    client?.release();
  }
};

export const listResources = async ({ query = {}, user }) => {
  const allTenants = (user?.role === 'super_admin' || (user?.role === 'content_authorizer' && !user?.client_id)) &&
    !query.client_id;
  const clientId = user?.role === 'super_admin' && query.client_id
    ? parseId(query.client_id, 'client_id')
    : user?.client_id || null;
  const resourceType = query.resource_type ? String(query.resource_type).trim() : null;
  if (resourceType && !RESOURCE_TYPES.has(resourceType)) throw new AppError('Unsupported resource_type');
  const search = String(query.search || '').trim() || null;
  const paginated = query.page !== undefined || query.page_size !== undefined;
  const page = Math.max(1, Number.parseInt(String(query.page || '1'), 10) || 1);
  const pageSize = Math.min(100, Math.max(1, Number.parseInt(String(query.page_size || '30'), 10) || 30));
  const sortSql = {
    recently_updated: 'r.updated_at DESC, r.id DESC',
    name_asc: 'LOWER(r.name) ASC, r.id DESC',
    name_desc: 'LOWER(r.name) DESC, r.id DESC',
    newest: 'r.created_at DESC, r.id DESC',
    type: 'r.resource_type ASC, LOWER(r.name) ASC, r.id DESC',
  }[String(query.sort || 'recently_updated')] || 'r.updated_at DESC, r.id DESC';
  if (paginated) {
    const result = await dbQuery(
      `SELECT r.id, r.client_id, r.name, r.description, r.resource_type, r.is_active,
              r.created_at, r.updated_at, (COUNT(*) OVER())::int AS total_count,
              json_build_object(
                'id', rv.id, 'resource_id', rv.resource_id, 'version_number', rv.version_number,
                'original_file_name', rv.original_file_name, 'mime_type', rv.mime_type,
                'file_size', rv.file_size, 'external_url', rv.external_url,
                'width', rv.width, 'height', rv.height, 'duration_seconds', rv.duration_seconds,
                'entry_point', rv.entry_point, 'uploaded_at', rv.created_at, 'created_at', rv.created_at
              ) AS latest_version
       FROM resources r
       JOIN LATERAL (
         SELECT * FROM resource_versions candidate
         WHERE candidate.resource_id = r.id
         ORDER BY candidate.version_number DESC LIMIT 1
       ) rv ON TRUE
       WHERE r.is_active = TRUE
         AND ($1::boolean OR r.client_id IS NULL OR r.client_id = $2)
         AND ($3::text IS NULL OR r.resource_type = $3)
         AND ($4::text IS NULL OR r.name ILIKE '%' || $4 || '%')
       ORDER BY ${sortSql}
       LIMIT $5 OFFSET $6`,
      [allTenants, clientId, resourceType, search, pageSize, (page - 1) * pageSize]
    );
    return {
      items: result.rows.map(({ total_count: _totalCount, ...row }) => row),
      total: Number(result.rows[0]?.total_count || 0),
      page,
      page_size: pageSize,
    };
  }
  const result = await dbQuery(
    `SELECT r.*, row_to_json(rv) AS latest_version
     FROM resources r
     JOIN LATERAL (
       SELECT * FROM resource_versions candidate
       WHERE candidate.resource_id = r.id
       ORDER BY candidate.version_number DESC LIMIT 1
     ) rv ON TRUE
     WHERE r.is_active = TRUE
       AND ($1::boolean OR r.client_id IS NULL OR r.client_id = $2)
       AND ($3::text IS NULL OR r.resource_type = $3)
       AND ($4::text IS NULL OR r.name ILIKE '%' || $4 || '%')
     ORDER BY r.updated_at DESC, r.id DESC`,
    [allTenants, clientId, resourceType, search]
  );
  return result.rows;
};

export const getResource = async ({ resourceId: rawResourceId, user }) => {
  const resourceId = parseId(rawResourceId, 'Resource ID');
  const resource = await loadResource({ query: dbQuery }, resourceId, user);
  const versions = await dbQuery(
    'SELECT * FROM resource_versions WHERE resource_id = $1 ORDER BY version_number DESC',
    [resource.id]
  );
  return { ...resource, versions: versions.rows };
};

export const renameResource = async ({ resourceId: rawResourceId, body = {}, user }) => {
  assertAuthor(user);
  const resourceId = parseId(rawResourceId, 'Resource ID');
  const name = requireText(body.name, 'name', 250);
  await loadResource({ query: dbQuery }, resourceId, user);
  const result = await dbQuery(
    `UPDATE resources
     SET name = $2, updated_at = NOW()
     WHERE id = $1
     RETURNING id, client_id, name, description, resource_type, is_active,
               created_by, created_at, updated_at`,
    [resourceId, name]
  );
  return result.rows[0];
};

export const getResourceUsages = async ({ resourceId: rawResourceId, user }) => {
  const resourceId = parseId(rawResourceId, 'Resource ID');
  const resource = await loadResource({ query: dbQuery }, resourceId, user);
  const allTenants = user?.role === 'super_admin' || (user?.role === 'content_authorizer' && !user?.client_id);
  const clientId = user?.client_id || null;
  const result = await dbQuery(
    `SELECT rm.id AS placement_id, rm.resource_version_id, rv.version_number,
            rm.screen_id, s.title AS screen_title, s.session_id,
            session.title AS session_title, s.screen_number, s.display_order,
            rm.element_id, se.element_type, rm.usage_details_json
     FROM resource_mappings rm
     JOIN resource_versions rv ON rv.id = rm.resource_version_id AND rv.resource_id = rm.resource_id
     JOIN screens s ON s.id = rm.screen_id
     JOIN sessions session ON session.id = s.session_id
     JOIN screen_elements se ON se.screen_id = rm.screen_id AND se.element_key = rm.element_id
     WHERE rm.resource_id = $1
       AND ($2::boolean OR s.client_id = $3)
     ORDER BY s.session_id, s.display_order, rm.id`,
    [resource.id, allTenants, clientId]
  );
  return {
    resource_id: resource.id,
    placement_count: result.rows.length,
    distinct_screen_count: new Set(result.rows.map((row) => Number(row.screen_id))).size,
    placements: result.rows,
  };
};

const storageKeysForVersions = (versions) => {
  const keys = [];
  for (const version of versions) {
    if (version.storage_key) keys.push(version.storage_key);
    const delivery = version.metadata_json?.delivery;
    if (delivery?.optimized?.storage_key) keys.push(delivery.optimized.storage_key);
    if (delivery?.thumbnail?.storage_key) keys.push(delivery.thumbnail.storage_key);
    const runtime = version.metadata_json?.runtime;
    if (!runtime?.package_prefix || !Array.isArray(runtime.files)) continue;
    for (const file of runtime.files) {
      if (file?.path) keys.push(`${runtime.package_prefix}/${file.path}`);
    }
  }
  return [...new Set(keys)];
};

export const deleteResource = async ({ resourceId: rawResourceId, user }) => {
  assertAuthor(user);
  const resourceId = parseId(rawResourceId, 'Resource ID');
  let client;
  let storageKeys = [];
  try {
    client = await getClient();
    await client.query('BEGIN');
    const resource = await loadResource(client, resourceId, user, { lock: true });
    const [placements, backgroundPlacements, attempts, releases, versions] = await Promise.all([
      client.query('SELECT COUNT(*)::int AS total FROM resource_mappings WHERE resource_id = $1', [resource.id]),
      client.query(
        `SELECT COUNT(*)::int AS total FROM (
           SELECT s.id, 'screen' AS target
           FROM screens s
           WHERE s.screen_settings_json->'backgroundImage'->>'resourceId' = $1::text
           UNION ALL
           SELECT se.id, 'element' AS target
           FROM screen_elements se
           WHERE se.content_json->'backgroundImage'->>'resourceId' = $1::text
         ) background_placements`,
        [resource.id]
      ),
      client.query('SELECT COUNT(*)::int AS total FROM studio_scorm_attempts WHERE resource_id = $1', [resource.id]),
      client.query(
        `SELECT COUNT(DISTINCT sr.id)::int AS total
         FROM session_releases sr
         CROSS JOIN LATERAL jsonb_array_elements(
           CASE WHEN jsonb_typeof(sr.manifest_json->'screens') = 'array'
             THEN sr.manifest_json->'screens' ELSE '[]'::jsonb END
         ) AS screen
         LEFT JOIN LATERAL jsonb_array_elements(
           CASE WHEN jsonb_typeof(screen->'elements') = 'array'
             THEN screen->'elements' ELSE '[]'::jsonb END
         ) AS element ON TRUE
         WHERE screen->'screen_settings_json'->'backgroundImage'->>'resourceId' = $1::text
            OR element->'resource_mapping'->>'resource_id' = $1::text
            OR element->'content_json'->'backgroundImage'->>'resourceId' = $1::text`,
        [resource.id]
      ),
      client.query('SELECT storage_key, metadata_json FROM resource_versions WHERE resource_id = $1', [resource.id]),
    ]);
    const blockers = {
      placement_count: Number(placements.rows[0].total) + Number(backgroundPlacements.rows[0].total),
      scorm_attempt_count: Number(attempts.rows[0].total),
      published_release_count: Number(releases.rows[0].total),
    };
    if (Object.values(blockers).some((count) => count > 0)) {
      throw new AppError(
        'Resource is in use and cannot be permanently deleted',
        409,
        'RESOURCE_IN_USE',
        blockers
      );
    }
    storageKeys = storageKeysForVersions(versions.rows);
    await client.query('DELETE FROM resources WHERE id = $1', [resource.id]);
    await client.query('COMMIT');
    const storageCleanupComplete = await removeUploads(storageKeys);
    return { id: resource.id, deleted: true, storage_cleanup_complete: storageCleanupComplete };
  } catch (error) {
    if (client) {
      try { await client.query('ROLLBACK'); } catch (rollbackError) {
        console.error('Studio resource delete rollback failed:', rollbackError.message);
      }
    }
    throw error;
  } finally {
    client?.release();
  }
};
