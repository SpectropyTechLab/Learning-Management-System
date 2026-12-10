import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const backendRoot = path.join(root, 'backend');
const routesRoot = path.join(backendRoot, 'routes');
const outputRoot = path.join(root, 'performance-audit');

const read = (file) => fs.readFileSync(file, 'utf8');
const posix = (value) => path.relative(root, value).replaceAll('\\', '/');
const csvCell = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;
const jsFile = (value) => value?.endsWith('.js') ? value : `${value}.js`;

const findClosingParen = (source, openIndex) => {
  let depth = 0;
  let quote = null;
  let escaped = false;
  let lineComment = false;
  let blockComment = false;
  for (let index = openIndex; index < source.length; index += 1) {
    const char = source[index];
    const next = source[index + 1];
    if (lineComment) {
      if (char === '\n') lineComment = false;
      continue;
    }
    if (blockComment) {
      if (char === '*' && next === '/') { blockComment = false; index += 1; }
      continue;
    }
    if (quote) {
      if (escaped) { escaped = false; continue; }
      if (char === '\\') { escaped = true; continue; }
      if (char === quote) quote = null;
      continue;
    }
    if (char === '/' && next === '/') { lineComment = true; index += 1; continue; }
    if (char === '/' && next === '*') { blockComment = true; index += 1; continue; }
    if (char === '"' || char === "'" || char === '`') { quote = char; continue; }
    if (char === '(') depth += 1;
    if (char === ')') {
      depth -= 1;
      if (depth === 0) return index;
    }
  }
  return -1;
};

const splitArguments = (source) => {
  const args = [];
  let start = 0;
  let round = 0;
  let square = 0;
  let curly = 0;
  let quote = null;
  let escaped = false;
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    if (quote) {
      if (escaped) { escaped = false; continue; }
      if (char === '\\') { escaped = true; continue; }
      if (char === quote) quote = null;
      continue;
    }
    if (char === '"' || char === "'" || char === '`') { quote = char; continue; }
    if (char === '(') round += 1;
    else if (char === ')') round -= 1;
    else if (char === '[') square += 1;
    else if (char === ']') square -= 1;
    else if (char === '{') curly += 1;
    else if (char === '}') curly -= 1;
    else if (char === ',' && round === 0 && square === 0 && curly === 0) {
      args.push(source.slice(start, index).trim());
      start = index + 1;
    }
  }
  args.push(source.slice(start).trim());
  return args;
};

const extractCalls = (source, receiver) => {
  const calls = [];
  const pattern = new RegExp(`\\b${receiver}\\.(get|post|put|patch|delete)\\s*\\(`, 'gi');
  let match;
  while ((match = pattern.exec(source))) {
    const openIndex = source.indexOf('(', match.index);
    const closeIndex = findClosingParen(source, openIndex);
    if (closeIndex < 0) continue;
    const args = splitArguments(source.slice(openIndex + 1, closeIndex));
    const pathMatch = args[0]?.match(/^['"`]([^'"`]+)['"`]$/s);
    if (pathMatch) {
      calls.push({ method: match[1].toUpperCase(), routePath: pathMatch[1], args, index: match.index });
    }
    pattern.lastIndex = closeIndex + 1;
  }
  return calls;
};

const importMap = (source, sourceFile) => {
  const map = new Map();
  const defaultPattern = /import\s+([A-Za-z_$][\w$]*)\s+from\s+['"]([^'"]+)['"]/g;
  const namedPattern = /import\s*\{([\s\S]*?)\}\s*from\s*['"]([^'"]+)['"]/g;
  let match;
  while ((match = defaultPattern.exec(source))) {
    map.set(match[1], path.resolve(path.dirname(sourceFile), match[2]));
  }
  while ((match = namedPattern.exec(source))) {
    for (const part of match[1].split(',')) {
      const cleaned = part.trim();
      if (!cleaned) continue;
      const [original, alias] = cleaned.split(/\s+as\s+/);
      map.set((alias || original).trim(), path.resolve(path.dirname(sourceFile), match[2]));
    }
  }
  return map;
};

const moduleName = (fileName) => fileName
  .replace(/\.routes\.js$/, '')
  .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
  .replace(/^./, (value) => value.toUpperCase());

const frontendArea = (fileName) => {
  if (fileName.startsWith('studio')) return 'frontend/src/features/teaching-studio';
  if (fileName === 'questions.routes.js') return 'frontend/src/pages/questions';
  if (fileName === 'exams.routes.js') return 'frontend/src/pages/exams';
  if (fileName === 'teachingSessions.routes.js') return 'frontend/src/pages/teaching-sessions';
  if (fileName === 'auth.routes.js') return 'frontend/src/pages/auth';
  if (fileName.includes('student')) return 'frontend/src/pages/dashboard/student';
  if (fileName.includes('schoolOwner')) return 'frontend/src/pages/dashboard/school_owner';
  if (fileName.includes('platform') || fileName.includes('superadmin')) return 'frontend/src/pages/dashboard/superadmin';
  if (fileName.includes('admin') || fileName.includes('org')) return 'frontend/src/pages/dashboard/admin';
  return 'Not uniquely resolved';
};

const joinPath = (prefix, routePath) => {
  const combined = `${prefix || ''}/${routePath || ''}`.replace(/\/{2,}/g, '/');
  return combined.length > 1 ? combined.replace(/\/$/, '') : combined;
};

const extractRoles = (text) => [...new Set(
  [...text.matchAll(/['"](super_admin|content_authorizer|client_admin|school_owner|teacher|student)['"]/g)]
    .map((match) => match[1]),
)];

const extractHandler = (args) => {
  const last = args.at(-1) || '';
  if (/=>|\basync\b|\bfunction\b/.test(last)) return 'inline handler';
  const identifiers = [...last.matchAll(/\b[A-Za-z_$][\w$]*\b/g)].map((match) => match[0]);
  return identifiers.at(-1) || 'unresolved';
};

const functionBody = (source, name) => {
  if (!name || name === 'inline handler') return '';
  const pattern = new RegExp(`(?:export\\s+)?(?:const|let|var)\\s+${name}\\s*=|(?:export\\s+)?(?:async\\s+)?function\\s+${name}\\s*\\(`);
  const match = pattern.exec(source);
  if (!match) return '';
  const openIndex = source.indexOf('{', match.index);
  if (openIndex < 0) return '';
  let depth = 0;
  for (let index = openIndex; index < source.length; index += 1) {
    if (source[index] === '{') depth += 1;
    else if (source[index] === '}') {
      depth -= 1;
      if (depth === 0) return source.slice(openIndex, index + 1);
    }
  }
  return '';
};

const serverFile = path.join(backendRoot, 'server.js');
const serverSource = read(serverFile);
const serverImports = importMap(serverSource, serverFile);
const mounts = new Map();
for (const match of serverSource.matchAll(/app\.use\(\s*['"]([^'"]+)['"]\s*,\s*([A-Za-z_$][\w$]*)\s*\)/g)) {
  const [, prefix, identifier] = match;
  const imported = serverImports.get(identifier);
  if (imported?.includes(`${path.sep}routes${path.sep}`)) mounts.set(path.normalize(jsFile(imported)), prefix);
}

const endpoints = [];
const routeFiles = fs.readdirSync(routesRoot).filter((name) => name.endsWith('.routes.js')).sort();
for (const fileName of routeFiles) {
  const file = path.join(routesRoot, fileName);
  const source = read(file);
  const imports = importMap(source, file);
  const prefix = mounts.get(path.normalize(file)) || '';
  const globalAuth = /router\.use\([\s\S]{0,180}?authenticateToken/.test(source);
  const globalRoles = extractRoles(
    [...source.matchAll(/router\.use\(([\s\S]*?)\);/g)].map((match) => match[1]).join(' '),
  );

  for (const call of extractCalls(source, 'router')) {
    const callText = call.args.join(', ');
    const handler = extractHandler(call.args);
    const controllerFile = imports.get(handler);
    let serviceFiles = [];
    let repository = 'Not statically resolved';
    if (controllerFile && fs.existsSync(jsFile(controllerFile))) {
      const resolvedController = jsFile(controllerFile);
      const controllerSource = read(resolvedController);
      const controllerImports = importMap(controllerSource, resolvedController);
      const body = functionBody(controllerSource, handler);
      const reExportedServices = [...controllerSource.matchAll(/export\s+\*\s+from\s+['"]([^'"]*services\/[^'"]+)['"]/g)]
        .map((match) => jsFile(path.resolve(path.dirname(resolvedController), match[1])))
        .filter(fs.existsSync);
      serviceFiles = [...controllerImports.entries()]
        .filter(([identifier, imported]) => imported.includes(`${path.sep}services${path.sep}`) && body.includes(identifier))
        .map(([, imported]) => jsFile(imported))
        .filter(fs.existsSync)
        .concat(reExportedServices);
      serviceFiles = [...new Set(serviceFiles)];
      const combined = [body, ...serviceFiles.map(read)].join('\n');
      if (/\bdbQuery\s*\(|\bgetClient\s*\(/.test(combined)) repository = 'backend/repositories/db.repository.js';
      else if (/\bpool\.query\s*\(|\bclient\.query\s*\(/.test(combined)) repository = 'backend/config/db.js';
      else if (/supabase\.(storage|from)/.test(combined)) repository = 'Supabase client/storage';
    }
    const roles = [...new Set([...globalRoles, ...extractRoles(callText)])];
    const authRequired = globalAuth || /authenticateToken/.test(callText) || roles.length > 0 || /checkPermission|loadPermissions/.test(callText);
    const hasParams = /:|\*/.test(call.routePath);
    const readOnly = call.method === 'GET';
    const testStatus = !authRequired && readOnly && !hasParams
      ? 'Safe public candidate'
      : authRequired
        ? 'Blocked pending authorized role fixture'
        : hasParams
          ? 'Blocked pending path fixture'
          : 'Blocked pending isolated write fixture';

    endpoints.push({
      id: '',
      module: moduleName(fileName),
      method: call.method,
      endpoint: joinPath(prefix, call.routePath),
      routeFile: posix(file),
      relatedFrontendArea: frontendArea(fileName),
      controller: handler,
      controllerFile: controllerFile && fs.existsSync(jsFile(controllerFile)) ? posix(jsFile(controllerFile)) : 'Inline or unresolved',
      serviceFiles: serviceFiles.length ? serviceFiles.map(posix).join('; ') : 'Not uniquely resolved',
      repository,
      roles: roles.length ? roles.join('; ') : authRequired ? 'Authenticated role(s), unresolved' : 'Public',
      authentication: authRequired ? 'Required' : 'Not required by route declaration',
      permissionChecks: [...callText.matchAll(/check(?:Any)?Permission\(\s*['"]([^'"]+)['"]/g)].map((match) => match[1]).join('; '),
      operation: readOnly ? 'Read' : 'Write',
      fixtureRequirements: [hasParams ? 'Path IDs' : '', authRequired ? 'Authorized account' : '', !readOnly ? 'Isolated mutable data' : ''].filter(Boolean).join('; ') || 'None',
      testStatus,
      duplicateOf: '',
    });
  }
}

for (const call of extractCalls(serverSource, 'app')) {
  const handler = extractHandler(call.args);
  const callText = call.args.join(', ');
  const authRequired = /authenticateToken|authenticateScormLaunch/.test(callText);
  endpoints.push({
    id: '', module: 'Server direct', method: call.method, endpoint: call.routePath,
    routeFile: 'backend/server.js', relatedFrontendArea: 'Cross-application', controller: handler,
    controllerFile: 'backend/server.js', serviceFiles: 'Inline or imported direct handler',
    repository: /dbQuery|health/.test(callText + call.routePath) ? 'backend/repositories/db.repository.js; Supabase storage' : 'Not statically resolved',
    roles: authRequired ? 'Authenticated role(s), unresolved' : 'Public',
    authentication: authRequired ? 'Required' : 'Not required by route declaration', permissionChecks: '',
    operation: call.method === 'GET' ? 'Read' : 'Write',
    fixtureRequirements: /:|\*/.test(call.routePath) ? 'Path IDs or launch token' : 'None',
    testStatus: !authRequired && call.method === 'GET' && !/:|\*/.test(call.routePath) ? 'Safe public candidate' : 'Blocked pending fixture',
    duplicateOf: '',
  });
}

endpoints.sort((left, right) => left.endpoint.localeCompare(right.endpoint) || left.method.localeCompare(right.method));
const firstBySignature = new Map();
for (let index = 0; index < endpoints.length; index += 1) {
  const endpoint = endpoints[index];
  endpoint.id = `EP-${String(index + 1).padStart(4, '0')}`;
  const signature = `${endpoint.method} ${endpoint.endpoint}`;
  if (firstBySignature.has(signature)) endpoint.duplicateOf = firstBySignature.get(signature);
  else firstBySignature.set(signature, endpoint.id);
}

const columns = Object.keys(endpoints[0]);
const csv = [columns.map(csvCell).join(','), ...endpoints.map((row) => columns.map((column) => csvCell(row[column])).join(','))].join('\n');
fs.mkdirSync(outputRoot, { recursive: true });
fs.writeFileSync(path.join(outputRoot, 'COMPLETE_ENDPOINT_INVENTORY.csv'), `${csv}\n`);
fs.writeFileSync(path.join(outputRoot, 'COMPLETE_ENDPOINT_INVENTORY.json'), `${JSON.stringify(endpoints, null, 2)}\n`);
const summary = {
  generatedAt: new Date().toISOString(),
  declarationCount: endpoints.length,
  uniqueCallableSignatures: firstBySignature.size,
  duplicateDeclarations: endpoints.filter((entry) => entry.duplicateOf).length,
  safePublicCandidates: endpoints.filter((entry) => entry.testStatus === 'Safe public candidate').length,
  blockedPendingAuthorizedRoleFixture: endpoints.filter((entry) => entry.testStatus.includes('authorized role')).length,
};
fs.writeFileSync(path.join(outputRoot, 'endpoint-inventory-summary.json'), `${JSON.stringify(summary, null, 2)}\n`);
process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`);

