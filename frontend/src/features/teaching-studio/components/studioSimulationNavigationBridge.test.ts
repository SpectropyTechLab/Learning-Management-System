import assert from 'node:assert/strict';
import test from 'node:test';
import { injectStudioSimulationNavigationBridge } from './studioSimulationNavigationBridge.ts';

test('local simulation HTML receives one shared navigation bridge before the body closes', () => {
  const source = '<html><body><main>simulation</main></body></html>';
  const output = injectStudioSimulationNavigationBridge(source);
  assert.match(output, /data-spectropy-local-navigation/);
  assert.match(output, /STUDIO_CLICKER_INPUT/);
  assert.match(output, /STUDIO_RUNTIME_COMMAND/);
  assert.match(output, /STUDIO_RUNTIME_BOUNDARY/);
  assert.match(output, /STUDIO_RUNTIME_SEEK/);
  assert.match(output, /spectropy:seek-/);
  assert.ok(output.indexOf('data-spectropy-local-navigation') < output.indexOf('</body>'));
  assert.equal(injectStudioSimulationNavigationBridge(output), output);
});

test('local simulation bridge also supports HTML fragments', () => {
  const output = injectStudioSimulationNavigationBridge('<main>simulation</main>');
  assert.match(output, /<main>simulation<\/main><script data-spectropy-local-navigation>/);
});
