import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

// cheerio-select 2.1.0 still calls APIs removed by the audited css-select 7
// and domutils 4 releases. Keep the adapter limited to that exact version.
const packageRoot = resolve(import.meta.dirname, '../node_modules/cheerio-select');
const { version } = JSON.parse(readFileSync(resolve(packageRoot, 'package.json'), 'utf8'));
if (version !== '2.1.0') {
  throw new Error(`Review cheerio-select compatibility before patching version ${version}`);
}

function replace(file, oldText, newText) {
  if (file.includes(newText)) return file;
  if (file.includes(oldText)) return file.replaceAll(oldText, newText);
  throw new Error(`Unexpected cheerio-select source; missing ${oldText}`);
}

for (const path of ['lib/index.js', 'lib/esm/index.js']) {
  const fullPath = resolve(packageRoot, path);
  let source = readFileSync(fullPath, 'utf8');
  source = source.replaceAll('_compileToken', '_compileUnsafe');
  source = source.replaceAll('DomUtils.isTag', 'isTag');
  if (path === 'lib/esm/index.js') {
    source = replace(source, 'import * as DomUtils from "domutils";',
      'import * as DomUtils from "domutils";\nimport { isTag } from "domhandler";');
    source = replace(source, 'export { filters, pseudos, aliases } from "css-select";\n', '');
  } else {
    source = replace(source, 'var DomUtils = __importStar(require("domutils"));',
      'var DomUtils = __importStar(require("domutils"));\nvar isTag = require("domhandler").isTag;');
    source = source.replace(/Object\.defineProperty\(exports, "(?:filters|pseudos|aliases)", \{ enumerable: true, get: function \(\) \{ return css_select_2\.(?:filters|pseudos|aliases); \} \}\);\r?\n/g, '');
  }
  writeFileSync(fullPath, source);
}
