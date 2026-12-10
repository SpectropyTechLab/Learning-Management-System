import { getClient, query as dbQuery } from '../repositories/db.repository.js';
import { load } from 'cheerio';
import { AppError } from '../utils/errors.js';
import { returnSessionToDraft } from './studioSessionWorkflow.service.js';

const AUTHOR_ROLES = new Set(['super_admin', 'content_authorizer']);
const RESOURCE_TYPES_BY_ELEMENT = new Map([
  ['visual', new Set(['image', 'animation', 'model_3d'])],
  ['media', new Set(['image', 'video', 'audio', 'animation', 'external_link', 'presentation', 'model_3d'])],
  ['simulation', new Set(['simulation', 'html', 'zip', 'scorm', 'external_link'])],
  ['embedded_object', new Set([
    'document', 'presentation', 'external_link', 'html', 'zip', 'scorm',
    'simulation', 'image', 'video', 'animation', 'model_3d',
  ])],
]);
const ELEMENT_TYPES = new Set([
  'title',
  'text',
  'visual',
  'question',
  'response',
  'steps',
  'workspace',
  'footer',
  'simulation',
  'activity',
  'media',
  'graph',
  'table',
  'data',
  'options', 'math', 'shape', 'zoom', 'embedded_object',
]);
const TRANSITION_EFFECTS = new Set([
  'none', 'morph', 'fade', 'push', 'wipe', 'split', 'reveal', 'cut', 'random-bars',
  'shape', 'uncover', 'cover', 'flash', 'fall-over', 'drape', 'curtains', 'wind',
  'prestige', 'fracture', 'crush', 'peel-off', 'page-curl', 'airplane', 'origami',
  'dissolve', 'checkerboard', 'blinds', 'clock', 'ripple', 'honeycomb', 'glitter',
  'vortex', 'shred', 'switch', 'flip', 'gallery', 'cube', 'doors', 'box', 'comb',
  'zoom', 'random', 'pan', 'ferris-wheel', 'conveyor', 'rotate', 'window', 'orbit',
  'fly-through',
]);
const TRANSITION_EASINGS = new Set([
  'smooth', 'decelerate', 'accelerate', 'linear', 'cinematic',
  'ease-in-out', 'ease-out', 'ease-in', 'cubic-bezier(.2,.8,.2,1)',
]);
const TRANSITION_INTENSITIES = new Set(['subtle', 'standard', 'dramatic']);
const normalizeZoom = (value, elementKey) => {
  if (value === undefined || value === null) return null;
  const zoom = assertObject(value, `Element ${elementKey} zoom`);
  const kind = String(zoom.kind || zoom.zoom_kind || '').trim();
  if (!['screen', 'section'].includes(kind)) {
    throw new AppError(`Element ${elementKey} zoom kind must be screen or section`, 422);
  }
  const targetScreenId = kind === 'screen'
    ? parseId(zoom.target_screen_id, `Element ${elementKey} target_screen_id`)
    : null;
  const targetSectionId = kind === 'section'
    ? parseId(zoom.target_section_id, `Element ${elementKey} target_section_id`)
    : null;
  const transitionDuration = zoom.transition_duration_ms === undefined
    ? 500
    : Number(zoom.transition_duration_ms);
  if (!Number.isInteger(transitionDuration) || transitionDuration < 0 || transitionDuration > 10000) {
    throw new AppError(`Element ${elementKey} zoom transition duration must be 0 to 10000 milliseconds`, 422);
  }
  const thumbnailMode = String(zoom.thumbnail_mode || 'auto');
  if (!['auto', 'custom'].includes(thumbnailMode)) {
    throw new AppError(`Element ${elementKey} zoom thumbnail mode is invalid`, 422);
  }
  const customThumbnailUrl = String(zoom.custom_thumbnail_url || '').trim() || null;
  if (thumbnailMode === 'custom' && !customThumbnailUrl) {
    throw new AppError(`Element ${elementKey} custom Zoom thumbnail is required`, 422);
  }
  return {
    kind,
    targetScreenId,
    targetSectionId,
    returnToZoom: zoom.return_to_zoom !== false,
    transitionEnabled: zoom.transition_enabled !== false,
    transitionDuration,
    thumbnailMode,
    customThumbnailUrl,
  };
};

const parseId = (value, label) => {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw new AppError(`${label} must be a positive integer`);
  return id;
};
const parseRevision = (value, label) => parseId(value, label);

const assertAuthor = (user) => {
  if (!AUTHOR_ROLES.has(user?.role))
    throw new AppError('Only Content Authorizers can change Studio screens', 403);
};

const canAccessTenant = (clientId, user) =>
  user?.role === 'super_admin' ||
  (user?.role === 'content_authorizer' && !user?.client_id) ||
  (user?.client_id !== null &&
    user?.client_id !== undefined &&
    Number(clientId) === Number(user.client_id));

const assertTenant = (clientId, user) => {
  if (!canAccessTenant(clientId, user)) throw new AppError('Access denied', 403);
};

const assertObject = (value, label) => {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new AppError(`${label} must be an object`);
  return value;
};

const optionalText = (value, label, maxLength) => {
  const text = String(value ?? '').trim();
  if (text.length > maxLength)
    throw new AppError(`${label} must be ${maxLength} characters or fewer`);
  return text;
};

const normalizeTags = (tags) => {
  if (tags === undefined) return undefined;
  if (!Array.isArray(tags)) throw new AppError('tags must be an array');
  const normalized = tags.map((tag) =>
    String(tag || '')
      .trim()
      .toLowerCase(),
  );
  if (normalized.some((tag) => !tag)) throw new AppError('tags cannot contain blank values');
  return [...new Set(normalized)];
};

const normalizePosition = (value, label, { allowCanvasOverflow = false, allowSmall = false } = {}) => {
  const position = value === undefined ? {} : assertObject(value, label);
  const normalized = { ...position };
  for (const key of ['x', 'y', 'width', 'height']) {
    if (position[key] === undefined) continue;
    const number = Number(position[key]);
    if (!Number.isFinite(number)) throw new AppError(`${label} ${key} must be a number`, 422);
    normalized[key] = number;
  }
  if (!allowCanvasOverflow && normalized.x !== undefined && (normalized.x < 0 || normalized.x > 1920))
    throw new AppError(`${label} x must be inside the 1920 pixel canvas`, 422);
  if (!allowCanvasOverflow && normalized.y !== undefined && (normalized.y < 0 || normalized.y > 1080))
    throw new AppError(`${label} y must be inside the 1080 pixel canvas`, 422);
  const minimumWidth = allowSmall ? 1 : 80;
  const minimumHeight = allowSmall ? 1 : 60;
  if (allowCanvasOverflow && normalized.width !== undefined && normalized.width < 0)
    throw new AppError(`${label} width cannot be negative`, 422);
  if (allowCanvasOverflow && normalized.height !== undefined && normalized.height < 0)
    throw new AppError(`${label} height cannot be negative`, 422);
  if (!allowCanvasOverflow && normalized.width !== undefined && (normalized.width < minimumWidth || normalized.width > 1920))
    throw new AppError(`${label} width must be between ${minimumWidth} and 1920`, 422);
  if (!allowCanvasOverflow && normalized.height !== undefined && (normalized.height < minimumHeight || normalized.height > 1080))
    throw new AppError(`${label} height must be between ${minimumHeight} and 1080`, 422);
  if (!allowCanvasOverflow && normalized.x !== undefined && normalized.width !== undefined && normalized.x + normalized.width > 1920)
    throw new AppError(`${label} extends beyond the right canvas edge`, 422);
  if (!allowCanvasOverflow && normalized.y !== undefined && normalized.height !== undefined && normalized.y + normalized.height > 1080)
    throw new AppError(`${label} extends beyond the bottom canvas edge`, 422);
  if (position.zIndex !== undefined) {
    const zIndex = Number(position.zIndex);
    if (!Number.isInteger(zIndex) || zIndex < 0 || zIndex > 5000)
      throw new AppError(`${label} zIndex must be an integer from 0 to 5000`, 422);
    normalized.zIndex = zIndex;
  }
  if (position.locked !== undefined && typeof position.locked !== 'boolean')
    throw new AppError(`${label} locked must be true or false`, 422);
  if (position.hidden !== undefined && typeof position.hidden !== 'boolean')
    throw new AppError(`${label} hidden must be true or false`, 422);
  return normalized;
};

const boundedNumber = (value, fallback, min, max, label) => {
  const number = value === undefined ? fallback : Number(value);
  if (!Number.isFinite(number) || number < min || number > max) {
    throw new AppError(`${label} must be between ${min} and ${max}`, 422);
  }
  return number;
};

const normalizeTransition = (value) => {
  const transition = assertObject(value, 'screen_settings transition');
  const effect = String(transition.effect || 'none');
  if (!TRANSITION_EFFECTS.has(effect)) throw new AppError('Transition effect is unsupported', 422);
  const easing = String(transition.easing || 'ease-in-out');
  if (!TRANSITION_EASINGS.has(easing)) throw new AppError('Transition easing is invalid', 422);
  const intensity = String(transition.intensity || 'standard');
  if (!TRANSITION_INTENSITIES.has(intensity)) throw new AppError('Transition intensity is invalid', 422);
  const normalized = {
    schemaVersion: 1,
    effect,
    duration: boundedNumber(transition.duration, 0.7, 0.1, 20, 'Transition duration'),
    sound: optionalText(transition.sound || 'none', 'Transition sound', 80) || 'none',
    loopSound: transition.loopSound === true,
    advanceOnClick: transition.advanceOnClick !== false,
    advanceAfterEnabled: transition.advanceAfterEnabled === true,
    advanceAfterSeconds: boundedNumber(transition.advanceAfterSeconds, 0, 0, 3600, 'Transition automatic advance'),
    easing,
    intensity,
    respectReducedMotion: transition.respectReducedMotion !== false,
  };
  const option = optionalText(transition.option || transition.direction, 'Transition option', 80);
  if (option) {
    normalized.option = option;
    normalized.direction = option;
  }
  if (transition.customSound != null) {
    const custom = assertObject(transition.customSound, 'Transition custom sound');
    normalized.customSound = {
      resourceId: parseId(custom.resourceId, 'Transition sound Resource ID'),
      resourceVersionId: parseId(custom.resourceVersionId, 'Transition sound Resource version ID'),
      name: optionalText(custom.name || 'Custom sound', 'Transition sound name', 250) || 'Custom sound',
      ...(custom.mimeType ? { mimeType: optionalText(custom.mimeType, 'Transition sound MIME type', 120) } : {}),
    };
    normalized.sound = 'custom';
  }
  return normalized;
};

const normalizeScreenSettings = (value) => {
  const settings = { ...assertObject(value, 'screen_settings') };
  if (settings.hidden !== undefined && typeof settings.hidden !== 'boolean') {
    throw new AppError('screen_settings hidden must be true or false', 422);
  }
  if (settings.transition !== undefined) settings.transition = normalizeTransition(settings.transition);
  const drawings = settings.author_drawings;
  if (drawings === undefined) return settings;
  assertObject(drawings, 'screen_settings author_drawings');
  if (!Array.isArray(drawings.strokes)) {
    throw new AppError('screen_settings author_drawings strokes must be an array', 422);
  }
  if (drawings.strokes.length > 500) {
    throw new AppError('A Screen can contain at most 500 authored drawing strokes', 422);
  }
  let totalPoints = 0;
  const strokes = drawings.strokes.map((rawStroke, strokeIndex) => {
    const stroke = assertObject(rawStroke, `Drawing stroke ${strokeIndex + 1}`);
    const id = optionalText(stroke.id, `Drawing stroke ${strokeIndex + 1} id`, 150);
    if (!id) throw new AppError(`Drawing stroke ${strokeIndex + 1} id is required`, 422);
    const color = String(stroke.color || '').trim();
    if (!/^#[0-9a-f]{6}$/i.test(color)) {
      throw new AppError(`Drawing stroke ${strokeIndex + 1} color must be a six-digit hex colour`, 422);
    }
    const width = Number(stroke.width);
    if (!Number.isFinite(width) || width < 1 || width > 48) {
      throw new AppError(`Drawing stroke ${strokeIndex + 1} width must be between 1 and 48`, 422);
    }
    if (!Array.isArray(stroke.points) || stroke.points.length === 0 || stroke.points.length > 2000) {
      throw new AppError(`Drawing stroke ${strokeIndex + 1} must contain 1 to 2000 points`, 422);
    }
    totalPoints += stroke.points.length;
    if (totalPoints > 50000) throw new AppError('Authored drawing exceeds the 50000 point Screen limit', 422);
    const points = stroke.points.map((rawPoint, pointIndex) => {
      const point = assertObject(rawPoint, `Drawing stroke ${strokeIndex + 1} point ${pointIndex + 1}`);
      const x = Number(point.x);
      const y = Number(point.y);
      if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || x > 1920 || y < 0 || y > 1080) {
        throw new AppError(`Drawing stroke ${strokeIndex + 1} contains a point outside the 1920×1080 canvas`, 422);
      }
      return { x, y };
    });
    return { id, color: color.toLowerCase(), width, points };
  });
  return { ...settings, author_drawings: { ...drawings, strokes } };
};

const validateSmartDiagramContent = (content, elementKey) => {
  if (content.visualType !== 'smart_diagram') return;
  if (content.schemaVersion !== 1) {
    throw new AppError(`Element ${elementKey} Smart Diagram schema version is unsupported`, 422);
  }
  const categories = new Set(['list', 'process', 'cycle', 'hierarchy', 'relationship', 'matrix', 'pyramid', 'picture', 'timeline', 'comparison', 'cause-effect', 'funnel']);
  const directions = new Set(['ltr', 'rtl']);
  const styles = new Set(['flat', 'outline', 'soft', 'polished', 'bevel']);
  const connectors = new Set(['straight', 'elbow', 'curve', 'none']);
  const reveals = new Set(['as-one-object', 'all-at-once', 'one-by-one', 'level-at-once', 'level-one-by-one']);
  if (!categories.has(content.category)) throw new AppError(`Element ${elementKey} Smart Diagram category is invalid`, 422);
  if (typeof content.layout !== 'string' || !content.layout.trim() || content.layout.length > 100) throw new AppError(`Element ${elementKey} Smart Diagram layout is invalid`, 422);
  if (!directions.has(content.direction)) throw new AppError(`Element ${elementKey} Smart Diagram direction is invalid`, 422);
  if (!styles.has(content.styleId)) throw new AppError(`Element ${elementKey} Smart Diagram style is invalid`, 422);
  if (!connectors.has(content.connectorStyle)) throw new AppError(`Element ${elementKey} Smart Diagram connector style is invalid`, 422);
  if (!reveals.has(content.revealMode)) throw new AppError(`Element ${elementKey} Smart Diagram animation mode is invalid`, 422);
  if (!Array.isArray(content.nodes) || content.nodes.length < 1 || content.nodes.length > 50) {
    throw new AppError(`Element ${elementKey} Smart Diagram must contain 1 to 50 nodes`, 422);
  }
  const nodeIds = new Set();
  for (const [index, rawNode] of content.nodes.entries()) {
    const node = assertObject(rawNode, `Element ${elementKey} Smart Diagram node ${index + 1}`);
    const id = optionalText(node.id, `Element ${elementKey} Smart Diagram node ${index + 1} id`, 150);
    if (!id || nodeIds.has(id)) throw new AppError(`Element ${elementKey} Smart Diagram node IDs must be unique`, 422);
    nodeIds.add(id);
    const text = optionalText(node.text, `Element ${elementKey} Smart Diagram node ${index + 1} text`, 240);
    if (!text) throw new AppError(`Element ${elementKey} Smart Diagram nodes require text`, 422);
    const level = Number(node.level);
    if (!Number.isInteger(level) || level < 0 || level > 5) throw new AppError(`Element ${elementKey} Smart Diagram node levels must be 0 to 5`, 422);
    if (node.role !== undefined && !['normal', 'assistant'].includes(node.role)) throw new AppError(`Element ${elementKey} Smart Diagram node role is invalid`, 422);
    for (const colourKey of ['fill', 'textColor']) {
      if (node[colourKey] !== undefined && !/^#[0-9a-f]{6}$/i.test(String(node[colourKey]))) throw new AppError(`Element ${elementKey} Smart Diagram ${colourKey} must be a six-digit hex colour`, 422);
    }
  }
  for (const node of content.nodes) {
    if (node.parentId !== undefined && node.parentId !== null && !nodeIds.has(String(node.parentId))) {
      throw new AppError(`Element ${elementKey} Smart Diagram references a missing parent node`, 422);
    }
  }
  if (content.altText !== undefined && String(content.altText).length > 1000) throw new AppError(`Element ${elementKey} Smart Diagram accessibility description is too long`, 422);
};

const compactUrlValue = (value) => Array.from(value)
  .filter((character) => character.charCodeAt(0) > 32 && character.charCodeAt(0) !== 127)
  .join('')
  .toLowerCase();

const assertSafeRichTextHtml = (html, elementKey) => {
  const $ = load(html, { xmlMode: false }, false);
  const blockedTags = 'script,iframe,object,embed,style,form,link,meta,input,button,textarea,select';
  let unsafe = $(blockedTags).length > 0;

  $('*').each((_index, element) => {
    if (unsafe) return;
    for (const [rawName, rawValue] of Object.entries(element.attribs || {})) {
      const name = rawName.toLowerCase();
      const value = String(rawValue || '');
      if (name.startsWith('on')) {
        unsafe = true;
        break;
      }
      if (['href', 'src', 'xlink:href', 'formaction'].includes(name)) {
        const compactValue = compactUrlValue(value);
        if (/^(?:javascript|vbscript|data):/.test(compactValue)) {
          unsafe = true;
          break;
        }
      }
      if (name === 'style' && /expression\s*\(|url\s*\(|@import|behavior\s*:|-moz-binding\s*:/i.test(value)) {
        unsafe = true;
        break;
      }
    }
  });

  if (unsafe) throw new AppError(`Element ${elementKey} rich text contains unsafe markup`, 422);
};

const validateElementPresentationContent = (content, elementKey) => {
  if (content.layerName !== undefined)
    optionalText(content.layerName, `Element ${elementKey} layer name`, 120);
  if (content.richTextHtml !== undefined) {
    const html = String(content.richTextHtml);
    if (html.length > 50000)
      throw new AppError(`Element ${elementKey} rich text is too large`, 422);
    assertSafeRichTextHtml(html, elementKey);
  }
  if (content.hyperlink === undefined || content.hyperlink === null) return;
  const hyperlink = assertObject(content.hyperlink, `Element ${elementKey} hyperlink`);
  const rawUrl = optionalText(hyperlink.url, `Element ${elementKey} hyperlink URL`, 2000);
  if (!rawUrl) throw new AppError(`Element ${elementKey} hyperlink URL is required`, 422);
  const url = /^[a-z][a-z\d+.-]*:/i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    throw new AppError(`Element ${elementKey} hyperlink URL is invalid`, 422);
  }
  if (!['http:', 'https:', 'mailto:', 'tel:'].includes(parsed.protocol))
    throw new AppError(`Element ${elementKey} hyperlink protocol is not allowed`, 422);
  optionalText(hyperlink.tooltip, `Element ${elementKey} hyperlink description`, 240);
  if (hyperlink.target !== undefined && !['_blank', '_self'].includes(hyperlink.target))
    throw new AppError(`Element ${elementKey} hyperlink target is invalid`, 422);
};

const normalizeElements = (elements, layout) => {
  if (!Array.isArray(elements)) throw new AppError('elements must be an array');
  const slots = layout
    ? new Map((layout.layout_data_json?.slots || []).map((slot) => [slot.id, slot]))
    : null;
  const keys = new Set();
  return elements.map((raw, index) => {
    const element = assertObject(raw, `Element ${index + 1}`);
    const key = optionalText(element.id, `Element ${index + 1} id`, 150);
    if (!key) throw new AppError(`Element ${index + 1} id is required`);
    if (keys.has(key)) throw new AppError(`Duplicate element id: ${key}`);
    keys.add(key);
    const type = String(element.type || '').trim();
    if (!ELEMENT_TYPES.has(type))
      throw new AppError(`Element ${key} has unsupported type: ${type}`);
    const slotId = String(element.slotId || element.slot_id || '').trim() || null;
    if (slots && !['math', 'shape', 'zoom', 'embedded_object'].includes(type)) {
      if (!slotId || !slots.has(slotId))
        throw new AppError(`Element ${key} uses an unknown layout slot`);
      if (!slots.get(slotId).allowed.includes(type) && !(slotId === 'visual' && ['visual', 'media', 'simulation'].includes(type))) {
        throw new AppError(`Element ${key} has an unsupported type for slot ${slotId}`);
      }
    }
    const content =
      element.content === undefined ? {} : assertObject(element.content, `Element ${key} content`);
    validateSmartDiagramContent(content, key);
    validateElementPresentationContent(content, key);
    const position = normalizePosition(element.position, `Element ${key} position`, {
      allowCanvasOverflow: true,
      allowSmall: Boolean(content.importSource),
    });
    const zoom = type === 'zoom' ? normalizeZoom(element.zoom ?? content.zoom, key) : null;
    if (type === 'zoom' && !zoom) throw new AppError(`Element ${key} requires a Zoom destination`, 422);
    const resourceInput =
      element.resource ||
      (element.resource_id || element.resource_version_id
        ? {
            resource_id: element.resource_id,
            resource_version_id: element.resource_version_id,
            usage: element.usage,
          }
        : null);
    let resource = null;
    if (resourceInput) {
      assertObject(resourceInput, `Element ${key} resource`);
      resource = {
        resourceId: parseId(resourceInput.resource_id, `Element ${key} resource_id`),
        resourceVersionId: parseId(
          resourceInput.resource_version_id,
          `Element ${key} resource_version_id`,
        ),
        usage:
          resourceInput.usage === undefined
            ? {}
            : assertObject(resourceInput.usage, `Element ${key} usage`),
      };
    }
    return { key, type, slotId, content, position, displayOrder: index, resource, zoom };
  });
};

const loadSession = async (db, sessionId, user, { lock = false } = {}) => {
  const result = await db.query(
    `SELECT id, client_id, status, revision_no FROM sessions
     WHERE id = $1 ${lock ? 'FOR UPDATE' : ''}`,
    [sessionId],
  );
  const session = result.rows[0];
  if (!session) throw new AppError('Studio session not found', 404);
  assertTenant(session.client_id, user);
  if (!AUTHOR_ROLES.has(user?.role) && session.status !== 'published') {
    throw new AppError('Studio screens are available to readers only after publishing', 403);
  }
  return session;
};

const loadScreenRow = async (db, screenId, user, { lock = false } = {}) => {
  const result = await db.query(
    `SELECT s.*, se.status AS session_status, se.revision_no AS session_revision_no
     FROM screens s JOIN sessions se ON se.id = s.session_id
     WHERE s.id = $1 ${lock ? 'FOR UPDATE OF s, se' : ''}`,
    [screenId],
  );
  const screen = result.rows[0];
  if (!screen) throw new AppError('Studio screen not found', 404);
  assertTenant(screen.client_id, user);
  if (!AUTHOR_ROLES.has(user?.role) && screen.session_status !== 'published') {
    throw new AppError('Studio screens are available to readers only after publishing', 403);
  }
  return screen;
};

const groupRowsByScreen = (rows, field) => {
  const grouped = new Map();
  for (const row of rows) {
    const screenId = Number(row[field]);
    if (!grouped.has(screenId)) grouped.set(screenId, []);
    grouped.get(screenId).push(row);
  }
  return grouped;
};

const hydrateScreens = async (db, screens) => {
  if (!screens.length) return [];
  const screenIds = screens.map((screen) => Number(screen.id));
  const elementsResult = await db.query(
      `SELECT se.screen_id, se.element_key AS id, se.slot_id, se.element_type AS type,
              se.content_json AS content, se.position_json AS position,
              se.display_order, rm.resource_id, rm.resource_version_id,
              rm.usage_details_json AS usage,
              r.name AS resource_name, r.resource_type,
              rv.version_number, rv.storage_key, rv.original_file_name, rv.mime_type,
              rv.file_size, rv.external_url, rv.width, rv.height, rv.duration_seconds,
              rv.entry_point, rv.metadata_json AS resource_version_metadata
       FROM screen_elements se
       LEFT JOIN resource_mappings rm
         ON rm.screen_id = se.screen_id AND rm.element_id = se.element_key
       LEFT JOIN resources r ON r.id = rm.resource_id
       LEFT JOIN resource_versions rv ON rv.id = rm.resource_version_id
       WHERE se.screen_id = ANY($1::int[])
       ORDER BY se.screen_id, se.display_order, se.id`,
      [screenIds],
    );
  const tagsResult = await db.query(
    'SELECT screen_id, tag FROM screen_tags WHERE screen_id = ANY($1::int[]) ORDER BY screen_id, tag',
    [screenIds],
  );
  const branchesResult = await db.query(
      `SELECT source_screen_id, branch_key AS id, destination_screen_id, trigger_kind,
              trigger_config_json AS trigger, return_screen_id,
              restore_screen_state, restore_session_state, display_order
       FROM screen_branches WHERE source_screen_id = ANY($1::int[])
       ORDER BY source_screen_id, display_order, id`,
      [screenIds],
    );
  const zoomsResult = await db.query(
      `SELECT source_screen_id, element_id, zoom_kind, target_screen_id, target_section_id,
              return_to_zoom, transition_enabled, transition_duration_ms,
              thumbnail_mode, custom_thumbnail_url
       FROM screen_zoom_links WHERE source_screen_id = ANY($1::int[])`,
      [screenIds],
    );
  const elementsByScreen = groupRowsByScreen(elementsResult.rows, 'screen_id');
  const tagsByScreen = groupRowsByScreen(tagsResult.rows, 'screen_id');
  const branchesByScreen = groupRowsByScreen(branchesResult.rows, 'source_screen_id');
  const zooms = new Map(zoomsResult.rows.map((zoom) => [`${zoom.source_screen_id}:${zoom.element_id}`, {
    kind: zoom.zoom_kind,
    target_screen_id: zoom.target_screen_id === null ? null : Number(zoom.target_screen_id),
    target_section_id: zoom.target_section_id === null ? null : Number(zoom.target_section_id),
    return_to_zoom: zoom.return_to_zoom,
    transition_enabled: zoom.transition_enabled,
    transition_duration_ms: Number(zoom.transition_duration_ms),
    thumbnail_mode: zoom.thumbnail_mode,
    custom_thumbnail_url: zoom.custom_thumbnail_url,
  }]));
  return screens.map((screen) => {
    const screenId = Number(screen.id);
    return {
      ...screen,
      revision_no: Number(screen.revision_no),
      elements: (elementsByScreen.get(screenId) || []).map((element) => {
        const zoomKey = `${screenId}:${element.id}`;
        return {
          id: element.id,
          slotId: element.slot_id,
          type: element.type,
          content: element.content,
          position: element.position,
          ...(zooms.has(zoomKey) ? { zoom: zooms.get(zoomKey) } : {}),
          ...(element.resource_id
            ? {
                resource: {
                  resource_id: Number(element.resource_id),
                  resource_version_id: Number(element.resource_version_id),
                  usage: element.usage,
                  name: element.resource_name,
                  resource_type: element.resource_type,
                  version: {
                    id: Number(element.resource_version_id),
                    resource_id: Number(element.resource_id),
                    version_number: Number(element.version_number),
                    storage_key: element.storage_key,
                    original_file_name: element.original_file_name,
                    mime_type: element.mime_type,
                    file_size: element.file_size === null ? null : Number(element.file_size),
                    external_url: element.external_url,
                    width: element.width === null ? null : Number(element.width),
                    height: element.height === null ? null : Number(element.height),
                    duration_seconds: element.duration_seconds === null ? null : Number(element.duration_seconds),
                    entry_point: element.entry_point,
                    metadata_json: element.resource_version_metadata || {},
                  },
                },
              }
            : {}),
        };
      }),
      tags: (tagsByScreen.get(screenId) || []).map((row) => row.tag),
      branches: (branchesByScreen.get(screenId) || []).map(({ source_screen_id: _sourceScreenId, ...branch }) => branch),
    };
  });
};

const hydrateScreen = async (db, screen) => {
  const elementsResult = await db.query(
    `SELECT se.element_key AS id, se.slot_id, se.element_type AS type,
            se.content_json AS content, se.position_json AS position,
            se.display_order, rm.resource_id, rm.resource_version_id,
            rm.usage_details_json AS usage,
            r.name AS resource_name, r.resource_type,
            rv.version_number, rv.storage_key, rv.original_file_name, rv.mime_type,
            rv.file_size, rv.external_url, rv.width, rv.height, rv.duration_seconds,
            rv.entry_point, rv.metadata_json AS resource_version_metadata
     FROM screen_elements se
     LEFT JOIN resource_mappings rm
       ON rm.screen_id = se.screen_id AND rm.element_id = se.element_key
     LEFT JOIN resources r ON r.id = rm.resource_id
     LEFT JOIN resource_versions rv ON rv.id = rm.resource_version_id
     WHERE se.screen_id = $1 ORDER BY se.display_order, se.id`,
    [screen.id],
  );
  const tagsResult = await db.query('SELECT tag FROM screen_tags WHERE screen_id = $1 ORDER BY tag', [screen.id]);
  const branchesResult = await db.query(
    `SELECT branch_key AS id, destination_screen_id, trigger_kind,
            trigger_config_json AS trigger, return_screen_id,
            restore_screen_state, restore_session_state, display_order
     FROM screen_branches WHERE source_screen_id = $1 ORDER BY display_order, id`,
    [screen.id],
  );
  const zoomsResult = await db.query(
    `SELECT element_id, zoom_kind, target_screen_id, target_section_id,
            return_to_zoom, transition_enabled, transition_duration_ms,
            thumbnail_mode, custom_thumbnail_url
     FROM screen_zoom_links WHERE source_screen_id = $1`,
    [screen.id],
  );
  const zooms = new Map(zoomsResult.rows.map((zoom) => [zoom.element_id, {
    kind: zoom.zoom_kind,
    target_screen_id: zoom.target_screen_id === null ? null : Number(zoom.target_screen_id),
    target_section_id: zoom.target_section_id === null ? null : Number(zoom.target_section_id),
    return_to_zoom: zoom.return_to_zoom,
    transition_enabled: zoom.transition_enabled,
    transition_duration_ms: Number(zoom.transition_duration_ms),
    thumbnail_mode: zoom.thumbnail_mode,
    custom_thumbnail_url: zoom.custom_thumbnail_url,
  }]));
  return {
    ...screen,
    revision_no: Number(screen.revision_no),
    elements: elementsResult.rows.map((element) => ({
      id: element.id,
      slotId: element.slot_id,
      type: element.type,
      content: element.content,
      position: element.position,
      ...(zooms.has(element.id) ? { zoom: zooms.get(element.id) } : {}),
      ...(element.resource_id
        ? {
            resource: {
              resource_id: Number(element.resource_id),
              resource_version_id: Number(element.resource_version_id),
              usage: element.usage,
              name: element.resource_name,
              resource_type: element.resource_type,
              version: {
                id: Number(element.resource_version_id),
                resource_id: Number(element.resource_id),
                version_number: Number(element.version_number),
                storage_key: element.storage_key,
                original_file_name: element.original_file_name,
                mime_type: element.mime_type,
                file_size: element.file_size === null ? null : Number(element.file_size),
                external_url: element.external_url,
                width: element.width === null ? null : Number(element.width),
                height: element.height === null ? null : Number(element.height),
                duration_seconds: element.duration_seconds === null ? null : Number(element.duration_seconds),
                entry_point: element.entry_point,
                metadata_json: element.resource_version_metadata || {},
              },
            },
          }
        : {}),
    })),
    tags: tagsResult.rows.map((row) => row.tag),
    branches: branchesResult.rows,
  };
};

export const getScreen = async ({ screenId: rawScreenId, user, db = { query: dbQuery } }) => {
  const screen = await loadScreenRow(db, parseId(rawScreenId, 'Screen ID'), user);
  return hydrateScreen(db, screen);
};

export const listSessionScreens = async ({ sessionId: rawSessionId, user }) => {
  const sessionId = parseId(rawSessionId, 'Session ID');
  const session = await loadSession({ query: dbQuery }, sessionId, user);
  const result = await dbQuery(
    `SELECT * FROM screens
     WHERE session_id = $1 AND screen_kind = 'main'
     ORDER BY display_order, screen_number, id`,
    [session.id],
  );
  const screens = await hydrateScreens({ query: dbQuery }, result.rows);
  return { session_revision_no: Number(session.revision_no), screens };
};

export const listSessionScreenSummaries = async ({ sessionId: rawSessionId, user }) => {
  const sessionId = parseId(rawSessionId, 'Session ID');
  const session = await loadSession({ query: dbQuery }, sessionId, user);
  const result = await dbQuery(
    `SELECT s.*,
            COUNT(se.id)::int AS element_count
     FROM screens s
     LEFT JOIN screen_elements se ON se.screen_id = s.id
     WHERE s.session_id = $1 AND s.screen_kind = 'main'
     GROUP BY s.id
     ORDER BY s.display_order, s.screen_number, s.id`,
    [session.id],
  );
  return {
    session_revision_no: Number(session.revision_no),
    screens: result.rows.map((screen) => ({
      ...screen,
      revision_no: Number(screen.revision_no),
      element_count: Number(screen.element_count || 0),
      detail_loaded: false,
      elements: [],
      tags: [],
      branches: [],
    })),
  };
};

export const updateSessionScreenTransitions = async ({ sessionId: rawSessionId, body = {}, user }) => {
  assertAuthor(user);
  const sessionId = parseId(rawSessionId, 'Session ID');
  const expectedRevision = parseRevision(body.session_revision_no, 'session_revision_no');
  const updates = Array.isArray(body.updates) && body.updates.length
    ? body.updates.map((entry) => {
        const update = assertObject(entry, 'Transition update');
        return { screenId: parseId(update.screen_id, 'screen_id'), transition: normalizeTransition(update.transition ?? {}) };
      })
    : Array.isArray(body.screen_ids) && body.screen_ids.length
      ? body.screen_ids.map((id) => ({ screenId: parseId(id, 'screen_id'), transition: normalizeTransition(body.transition ?? {}) }))
      : [];
  if (!updates.length) throw new AppError('screen_ids or updates must be a non-empty array', 422);
  const screenIds = updates.map((entry) => entry.screenId);
  if (new Set(screenIds).size !== screenIds.length) throw new AppError('screen_ids cannot contain duplicates', 422);
  const client = await getClient();
  try {
    await client.query('BEGIN');
    const session = await loadSession(client, sessionId, user, { lock: true });
    if (Number(session.revision_no) !== expectedRevision) {
      throw new AppError('Session revision is stale; reload before changing transitions', 409);
    }
    const rows = await client.query(
      'SELECT * FROM screens WHERE session_id = $1 AND id = ANY($2::int[]) ORDER BY display_order, screen_number, id FOR UPDATE',
      [session.id, screenIds],
    );
    if (rows.rows.length !== screenIds.length) throw new AppError('One or more selected Screens are unavailable', 404);
    for (const { transition } of updates) if (transition.customSound) {
      const sound = await client.query(
        `SELECT r.id FROM resources r JOIN resource_versions rv ON rv.resource_id = r.id
         WHERE r.id = $1 AND rv.id = $2 AND r.resource_type = 'audio' AND r.is_active = TRUE
           AND (r.client_id IS NULL OR r.client_id IS NOT DISTINCT FROM $3)`,
        [transition.customSound.resourceId, transition.customSound.resourceVersionId, session.client_id],
      );
      if (!sound.rows[0]) throw new AppError('Transition custom sound Resource is unavailable', 422);
    }
    const updatedRows = [];
    for (const { screenId, transition } of updates) {
      const updated = await client.query(
        `UPDATE screens
         SET screen_settings_json = jsonb_set(COALESCE(screen_settings_json, '{}'::jsonb), '{transition}', $1::jsonb, TRUE),
             revision_no = revision_no + 1, updated_at = NOW()
         WHERE session_id = $2 AND id = $3
         RETURNING *`,
        [JSON.stringify(transition), session.id, screenId],
      );
      updatedRows.push(updated.rows[0]);
    }
    const draftSession = await returnSessionToDraft(session.id, client);
    const hydrated = await hydrateScreens(client, updatedRows);
    await client.query('COMMIT');
    return {
      session_id: session.id,
      session_revision_no: Number(draftSession.revision_no),
      screens: hydrated,
    };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};

const validateResourceBindings = async (db, elements, clientId) => {
  for (const element of elements.filter((candidate) => candidate.resource)) {
    const result = await db.query(
      `SELECT r.id, r.resource_type
       FROM resources r
       JOIN resource_versions rv ON rv.resource_id = r.id
       WHERE r.id = $1 AND rv.id = $2 AND r.is_active = TRUE
         AND (r.client_id IS NULL OR r.client_id IS NOT DISTINCT FROM $3)`,
      [element.resource.resourceId, element.resource.resourceVersionId, clientId],
    );
    if (!result.rows[0]) {
      throw new AppError(`Element ${element.key} references an unavailable Resource version`, 422);
    }
    const resourceType = result.rows[0].resource_type;
    if (!RESOURCE_TYPES_BY_ELEMENT.get(element.type)?.has(resourceType)) {
      throw new AppError(`Element ${element.key} does not support ${resourceType} Resources`, 422);
    }
    element.resource.resourceType = resourceType;
  }
};

const validateZoomLinks = async (db, elements, sessionId, sourceScreenId) => {
  for (const element of elements.filter((candidate) => candidate.zoom)) {
    const zoom = element.zoom;
    if (zoom.kind === 'screen') {
      if (zoom.targetScreenId === sourceScreenId) {
        throw new AppError(`Element ${element.key} cannot Zoom to its own Screen`, 422);
      }
      const target = await db.query(
        `SELECT id FROM screens
         WHERE id = $1 AND session_id = $2 AND screen_kind = 'main'`,
        [zoom.targetScreenId, sessionId],
      );
      if (!target.rows[0]) throw new AppError(`Element ${element.key} Zoom target Screen is unavailable`, 422);
    } else {
      const target = await db.query(
        'SELECT id FROM screen_sections WHERE id = $1 AND session_id = $2',
        [zoom.targetSectionId, sessionId],
      );
      if (!target.rows[0]) throw new AppError(`Element ${element.key} Zoom target Section is unavailable`, 422);
    }
  }
};

const validateBackgroundImages = async (db, settings, elements, clientId) => {
  const fills = [settings?.backgroundImage, ...elements.map((element) => element.content?.backgroundImage)];
  const checked = new Set();
  for (const fill of fills) {
    if (fill == null) continue;
    const image = assertObject(fill, 'Background image');
    const resourceId = parseId(image.resourceId, 'Background image Resource ID');
    const versionId = parseId(image.resourceVersionId, 'Background image Resource version ID');
    if (!['cover', 'contain'].includes(image.fit) ||
      ![['scale', 1, 3], ['x', -100, 100], ['y', -100, 100], ['opacity', 0, 1]].every(([key, min, max]) =>
        Number.isFinite(image[key]) && image[key] >= min && image[key] <= max)) {
      throw new AppError('Background image placement is invalid', 422);
    }
    const key = `${resourceId}:${versionId}`;
    if (checked.has(key)) continue;
    const result = await db.query(
      `SELECT r.id
       FROM resources r
       JOIN resource_versions rv ON rv.resource_id = r.id
       WHERE r.id = $1 AND rv.id = $2 AND r.resource_type = 'image' AND r.is_active = TRUE
         AND (r.client_id IS NULL OR r.client_id IS NOT DISTINCT FROM $3)`,
      [resourceId, versionId, clientId],
    );
    if (!result.rows[0]) throw new AppError('Background image Resource version is unavailable', 422);
    checked.add(key);
  }
};

const insertScreenElements = async (db, screenId, elements) => {
  if (elements.length === 0) return;
  const rows = elements.map((element) => ({
    element_key: element.key,
    slot_id: element.slotId,
    element_type: element.type,
    content_json: element.content,
    position_json: element.position,
    display_order: element.displayOrder,
  }));
  await db.query(
    `INSERT INTO screen_elements (
       screen_id, element_key, slot_id, element_type,
       content_json, position_json, display_order
     )
     SELECT $1, item.value->>'element_key', item.value->>'slot_id',
            item.value->>'element_type', item.value->'content_json',
            item.value->'position_json', (item.value->>'display_order')::integer
     FROM jsonb_array_elements($2::jsonb) WITH ORDINALITY AS item(value, ordinal)
     ORDER BY item.ordinal`,
    [screenId, JSON.stringify(rows)],
  );
};

const insertResourceMappings = async (db, screenId, elements, userId) => {
  const rows = elements
    .filter((element) => element.resource)
    .map((element) => ({
      resource_id: element.resource.resourceId,
      resource_version_id: element.resource.resourceVersionId,
      element_id: element.key,
      usage_details_json: {
        ...element.resource.usage,
        slot_id: element.slotId,
        resource_type: element.resource.resourceType,
      },
      created_by: userId,
    }));
  if (rows.length === 0) return;
  await db.query(
    `INSERT INTO resource_mappings (
       resource_id, resource_version_id, screen_id, element_id,
       usage_details_json, created_by
     )
     SELECT (item.value->>'resource_id')::integer,
            (item.value->>'resource_version_id')::integer,
            $1, item.value->>'element_id', item.value->'usage_details_json',
            NULLIF(item.value->>'created_by', '')::integer
     FROM jsonb_array_elements($2::jsonb) WITH ORDINALITY AS item(value, ordinal)
     ORDER BY item.ordinal`,
    [screenId, JSON.stringify(rows)],
  );
};

const insertScreenZoomLinks = async (db, screenId, sessionId, elements) => {
  const rows = elements
    .filter((element) => element.zoom)
    .map((element) => ({
      element_id: element.key,
      zoom_kind: element.zoom.kind,
      target_screen_id: element.zoom.targetScreenId,
      target_section_id: element.zoom.targetSectionId,
      return_to_zoom: element.zoom.returnToZoom,
      transition_enabled: element.zoom.transitionEnabled,
      transition_duration_ms: element.zoom.transitionDuration,
      thumbnail_mode: element.zoom.thumbnailMode,
      custom_thumbnail_url: element.zoom.customThumbnailUrl,
    }));
  if (rows.length === 0) return;
  await db.query(
    `INSERT INTO screen_zoom_links (
       source_screen_id, element_id, session_id, zoom_kind,
       target_screen_id, target_section_id, return_to_zoom,
       transition_enabled, transition_duration_ms, thumbnail_mode,
       custom_thumbnail_url
     )
     SELECT $1, item.value->>'element_id', $2, item.value->>'zoom_kind',
            NULLIF(item.value->>'target_screen_id', '')::integer,
            NULLIF(item.value->>'target_section_id', '')::bigint,
            (item.value->>'return_to_zoom')::boolean,
            (item.value->>'transition_enabled')::boolean,
            (item.value->>'transition_duration_ms')::integer,
            item.value->>'thumbnail_mode', item.value->>'custom_thumbnail_url'
     FROM jsonb_array_elements($3::jsonb) WITH ORDINALITY AS item(value, ordinal)
     ORDER BY item.ordinal`,
    [screenId, sessionId, JSON.stringify(rows)],
  );
};

const insertScreenTags = async (db, screenId, tags) => {
  if (!tags?.length) return;
  await db.query(
    `INSERT INTO screen_tags (screen_id, tag)
     SELECT $1, item.value
     FROM jsonb_array_elements_text($2::jsonb) WITH ORDINALITY AS item(value, ordinal)
     ORDER BY item.ordinal`,
    [screenId, JSON.stringify(tags)],
  );
};

export const saveScreen = async ({ screenId: rawScreenId, body = {}, user }) => {
  assertAuthor(user);
  const screenId = parseId(rawScreenId, 'Screen ID');
  const expectedRevision = parseRevision(body.revision_no, 'revision_no');
  const client = await getClient();
  try {
    await client.query('BEGIN');
    const screen = await loadScreenRow(client, screenId, user, { lock: true });
    if (Number(screen.revision_no) !== expectedRevision) {
      throw new AppError('Screen revision is stale; reload before saving', 409);
    }
    const requestedLayoutId = body.layout_id === undefined
      ? (screen.layout_id ? Number(screen.layout_id) : null)
      : (body.layout_id === null ? null : parseId(body.layout_id, 'layout_id'));
    let layout = null;
    if (requestedLayoutId) {
      const layoutResult = await client.query(
        `SELECT id, client_id, layout_data_json
         FROM layouts
         WHERE id = $1 AND is_active = TRUE`,
        [requestedLayoutId],
      );
      layout = layoutResult.rows[0];
      if (!layout) throw new AppError('The Screen layout version no longer exists', 409);
      assertTenant(layout.client_id, user);
    }
    const elements = normalizeElements(body.elements, layout);
    const tags = normalizeTags(body.tags);
    const settings =
      body.screen_settings === undefined
        ? screen.screen_settings_json
        : normalizeScreenSettings(body.screen_settings);
    await validateResourceBindings(client, elements, screen.client_id);
    await validateBackgroundImages(client, settings, elements, screen.client_id);
    await validateZoomLinks(client, elements, screen.session_id, screen.id);

    const updateResult = await client.query(
      `UPDATE screens
       SET title = $1, screen_settings_json = $2::jsonb,
           layout_id = $3, creation_mode = $4,
           revision_no = revision_no + 1, updated_at = NOW()
       WHERE id = $5 AND revision_no = $6
       RETURNING *`,
      [
        optionalText(body.title ?? screen.title, 'title', 250),
        JSON.stringify(settings),
        requestedLayoutId,
        requestedLayoutId ? 'layout' : 'blank',
        screen.id,
        expectedRevision,
      ],
    );
    if (!updateResult.rows[0])
      throw new AppError('Screen revision is stale; reload before saving', 409);

    await client.query('DELETE FROM screen_elements WHERE screen_id = $1', [screen.id]);
    await insertScreenElements(client, screen.id, elements);
    await insertResourceMappings(client, screen.id, elements, user?.id || null);
    await insertScreenZoomLinks(client, screen.id, screen.session_id, elements);
    if (tags !== undefined) {
      await client.query('DELETE FROM screen_tags WHERE screen_id = $1', [screen.id]);
      await insertScreenTags(client, screen.id, tags);
    }
    const session = await returnSessionToDraft(screen.session_id, client);
    const hydrated = await hydrateScreen(client, updateResult.rows[0]);
    await client.query('COMMIT');
    return { ...hydrated, session_revision_no: Number(session.revision_no) };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};

export const duplicateScreen = async ({ screenId: rawScreenId, user }) => {
  assertAuthor(user);
  const screenId = parseId(rawScreenId, 'Screen ID');
  const client = await getClient();
  try {
    await client.query('BEGIN');
    const source = await loadScreenRow(client, screenId, user, { lock: true });
    await client.query(
      `UPDATE screens
       SET display_order = display_order + 1, updated_at = NOW()
       WHERE session_id = $1 AND display_order > $2`,
      [source.session_id, source.display_order],
    );
    const numberResult = await client.query(
      'SELECT COALESCE(MAX(screen_number), 0) + 1 AS screen_number FROM screens WHERE session_id = $1',
      [source.session_id],
    );
    const inserted = await client.query(
      `INSERT INTO screens (
         client_id, session_id, title, screen_number, layout_id,
         screen_settings_json, display_order, created_by, creation_mode, revision_no
       ) VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8, $9, 1)
       RETURNING *`,
      [
        source.client_id,
        source.session_id,
        source.title,
        Number(numberResult.rows[0].screen_number),
        source.layout_id,
        JSON.stringify(source.screen_settings_json || {}),
        Number(source.display_order) + 1,
        user?.id || null,
        source.creation_mode,
      ],
    );
    const duplicate = inserted.rows[0];
    await client.query(
      `INSERT INTO screen_elements (
         screen_id, element_key, slot_id, element_type,
         content_json, position_json, display_order
       )
       SELECT $1, element_key, slot_id, element_type,
              content_json, position_json, display_order
       FROM screen_elements WHERE screen_id = $2`,
      [duplicate.id, source.id],
    );
    await client.query(
      `INSERT INTO resource_mappings (
         resource_id, resource_version_id, screen_id, element_id,
         usage_details_json, created_by
       )
       SELECT resource_id, resource_version_id, $1, element_id,
              usage_details_json, $2
       FROM resource_mappings WHERE screen_id = $3`,
      [duplicate.id, user?.id || null, source.id],
    );
    await client.query(
      `INSERT INTO screen_tags (screen_id, tag)
       SELECT $1, tag FROM screen_tags WHERE screen_id = $2`,
      [duplicate.id, source.id],
    );
    await client.query(
      `INSERT INTO screen_zoom_links (
         source_screen_id, element_id, session_id, zoom_kind,
         target_screen_id, target_section_id, return_to_zoom,
         transition_enabled, transition_duration_ms, thumbnail_mode,
         custom_thumbnail_url
       )
       SELECT $1, element_id, session_id, zoom_kind,
              target_screen_id, target_section_id, return_to_zoom,
              transition_enabled, transition_duration_ms, thumbnail_mode,
              custom_thumbnail_url
       FROM screen_zoom_links WHERE source_screen_id = $2`,
      [duplicate.id, source.id],
    );
    const session = await returnSessionToDraft(source.session_id, client);
    const hydrated = await hydrateScreen(client, duplicate);
    await client.query('COMMIT');
    return { ...hydrated, session_revision_no: Number(session.revision_no) };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};

export const deleteScreen = async ({ screenId: rawScreenId, user }) => {
  assertAuthor(user);
  const screenId = parseId(rawScreenId, 'Screen ID');
  const client = await getClient();
  try {
    await client.query('BEGIN');
    const screen = await loadScreenRow(client, screenId, user, { lock: true });
    if (screen.screen_kind === 'gap_bridge_child') {
      throw new AppError('Delete this child Screen through its Gap Bridge', 409);
    }
    const references = await client.query(
      `WITH deletion_screens AS (
         SELECT id FROM screens
         WHERE id = $1 OR (parent_screen_id = $1 AND screen_kind = 'gap_bridge_child')
       )
       SELECT (
         (SELECT COUNT(*) FROM screen_branches
          WHERE destination_screen_id IN (SELECT id FROM deletion_screens)
             OR return_screen_id IN (SELECT id FROM deletion_screens)) +
         (SELECT COUNT(*) FROM screen_zoom_links
          WHERE target_screen_id IN (SELECT id FROM deletion_screens))
       )::integer AS count`,
      [screen.id],
    );
    if (Number(references.rows[0].count) > 0) {
      throw new AppError('Remove branches and Zoom links that point to this Screen before deleting it', 409);
    }
    // Session Script revisions belong to the screen. Remove them in the same
    // transaction so deleting a screen also removes it from Session Script and
    // does not fail on the screen_script_revisions.screen_id foreign key.
    await client.query(
      `DELETE FROM screen_script_revisions
       WHERE screen_id IN (
         SELECT id FROM screens
         WHERE id = $1 OR (parent_screen_id = $1 AND screen_kind = 'gap_bridge_child')
       )`,
      [screen.id],
    );
    await client.query('DELETE FROM screens WHERE id = $1', [screen.id]);
    const session = await returnSessionToDraft(screen.session_id, client);
    await client.query('COMMIT');
    return { id: screen.id, session_revision_no: Number(session.revision_no) };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};
export const reorderScreens = async ({ sessionId: rawSessionId, body = {}, user }) => {
  assertAuthor(user);
  const sessionId = parseId(rawSessionId, 'Session ID');
  const expectedRevision = parseRevision(body.session_revision_no, 'session_revision_no');
  if (!Array.isArray(body.screen_ids) || body.screen_ids.length === 0) {
    throw new AppError('screen_ids must be a non-empty array');
  }
  const screenIds = body.screen_ids.map((id) => parseId(id, 'screen_id'));
  if (new Set(screenIds).size !== screenIds.length)
    throw new AppError('screen_ids cannot contain duplicates');
  const client = await getClient();
  try {
    await client.query('BEGIN');
    const session = await loadSession(client, sessionId, user, { lock: true });
    if (Number(session.revision_no) !== expectedRevision) {
      throw new AppError('Session revision is stale; reload before reordering', 409);
    }
    const existingResult = await client.query(
      `SELECT id FROM screens
       WHERE session_id = $1 AND screen_kind = 'main'
       ORDER BY id FOR UPDATE`,
      [session.id],
    );
    const existing = existingResult.rows.map((row) => Number(row.id)).sort((a, b) => a - b);
    const requested = [...screenIds].sort((a, b) => a - b);
    if (JSON.stringify(existing) !== JSON.stringify(requested)) {
      throw new AppError('screen_ids must contain every main Screen in the Session exactly once', 422);
    }
    for (let index = 0; index < screenIds.length; index += 1) {
      await client.query(
        `UPDATE screens SET display_order = $1, updated_at = NOW()
         WHERE id = $2 AND session_id = $3 AND screen_kind = 'main'`,
        [index, screenIds[index], session.id],
      );
    }
    const draft = await returnSessionToDraft(session.id, client);
    await client.query('COMMIT');
    return {
      session_id: session.id,
      session_revision_no: Number(draft.revision_no),
      screen_ids: screenIds,
    };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};

const hydrateSections = async (db, sessionId) => {
  const result = await db.query(
    `SELECT ss.id, ss.session_id, ss.name, ss.display_order,
            COALESCE(jsonb_agg(
              jsonb_build_object(
                'screen_id', ssm.screen_id,
                'display_order', ssm.display_order,
                'title', sc.title,
                'screen_number', sc.screen_number
              ) ORDER BY ssm.display_order
            ) FILTER (WHERE ssm.screen_id IS NOT NULL), '[]'::jsonb) AS screens
     FROM screen_sections ss
     LEFT JOIN screen_section_members ssm ON ssm.section_id = ss.id
     LEFT JOIN screens sc ON sc.id = ssm.screen_id AND sc.screen_kind = 'main'
     WHERE ss.session_id = $1
     GROUP BY ss.id
     ORDER BY ss.display_order, ss.id`,
    [sessionId],
  );
  return result.rows.map((row) => ({
    ...row,
    id: Number(row.id),
    session_id: Number(row.session_id),
    display_order: Number(row.display_order),
    screens: row.screens.map((screen) => ({
      ...screen,
      screen_id: Number(screen.screen_id),
      display_order: Number(screen.display_order),
      screen_number: Number(screen.screen_number),
    })),
  }));
};

export const listScreenSections = async ({ sessionId: rawSessionId, user }) => {
  const sessionId = parseId(rawSessionId, 'Session ID');
  await loadSession({ query: dbQuery }, sessionId, user);
  return hydrateSections({ query: dbQuery }, sessionId);
};

export const saveScreenSection = async ({ sessionId: rawSessionId, sectionId: rawSectionId, body = {}, user }) => {
  assertAuthor(user);
  const sessionId = parseId(rawSessionId, 'Session ID');
  const sectionId = rawSectionId === undefined || rawSectionId === null
    ? null
    : parseId(rawSectionId, 'Section ID');
  const name = optionalText(body.name, 'name', 160);
  if (!name) throw new AppError('Section name is required', 422);
  if (!Array.isArray(body.screen_ids) || body.screen_ids.length === 0) {
    throw new AppError('A Section requires at least one Screen', 422);
  }
  const screenIds = body.screen_ids.map((id) => parseId(id, 'screen_id'));
  if (new Set(screenIds).size !== screenIds.length) throw new AppError('Section Screens cannot contain duplicates', 422);
  const client = await getClient();
  try {
    await client.query('BEGIN');
    const session = await loadSession(client, sessionId, user, { lock: true });
    const screens = await client.query(
      `SELECT id FROM screens
       WHERE session_id = $1 AND screen_kind = 'main' AND id = ANY($2::int[])
       FOR UPDATE`,
      [session.id, screenIds],
    );
    if (screens.rows.length !== screenIds.length) throw new AppError('Every Section Screen must belong to the Session', 422);
    let savedId = sectionId;
    if (sectionId) {
      const updated = await client.query(
        `UPDATE screen_sections SET name = $1, display_order = $2, updated_at = NOW()
         WHERE id = $3 AND session_id = $4 RETURNING id`,
        [name, Number(body.display_order) || 0, sectionId, session.id],
      );
      if (!updated.rows[0]) throw new AppError('Screen Section not found', 404);
      await client.query('DELETE FROM screen_section_members WHERE section_id = $1', [sectionId]);
    } else {
      const inserted = await client.query(
        `INSERT INTO screen_sections (session_id, name, display_order, created_by)
         VALUES ($1, $2, $3, $4) RETURNING id`,
        [session.id, name, Number(body.display_order) || 0, user?.id || null],
      );
      savedId = Number(inserted.rows[0].id);
    }
    for (let index = 0; index < screenIds.length; index += 1) {
      await client.query(
        `INSERT INTO screen_section_members (section_id, screen_id, display_order)
         VALUES ($1, $2, $3)`,
        [savedId, screenIds[index], index],
      );
    }
    const draft = await returnSessionToDraft(session.id, client);
    const sections = await hydrateSections(client, session.id);
    await client.query('COMMIT');
    return { section: sections.find((section) => section.id === Number(savedId)), session_revision_no: Number(draft.revision_no) };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};

export const deleteScreenSection = async ({ sectionId: rawSectionId, user }) => {
  assertAuthor(user);
  const sectionId = parseId(rawSectionId, 'Section ID');
  const client = await getClient();
  try {
    await client.query('BEGIN');
    const section = (await client.query(
      `SELECT ss.id, ss.session_id, se.client_id
       FROM screen_sections ss JOIN sessions se ON se.id = ss.session_id
       WHERE ss.id = $1 FOR UPDATE`,
      [sectionId],
    )).rows[0];
    if (!section) throw new AppError('Screen Section not found', 404);
    assertTenant(section.client_id, user);
    const references = await client.query(
      'SELECT COUNT(*)::int AS count FROM screen_zoom_links WHERE target_section_id = $1',
      [sectionId],
    );
    if (Number(references.rows[0].count) > 0) {
      throw new AppError('Remove Zoom links that point to this Section before deleting it', 409);
    }
    await client.query('DELETE FROM screen_sections WHERE id = $1', [sectionId]);
    const draft = await returnSessionToDraft(section.session_id, client);
    await client.query('COMMIT');
    return { id: sectionId, session_revision_no: Number(draft.revision_no) };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};
