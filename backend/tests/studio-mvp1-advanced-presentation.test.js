import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = (path) => fs.readFileSync(new URL(path, import.meta.url), 'utf8');

const executeRuntimeBridge = () => {
  const controller = read('../controllers/studioResourceRuntime.controller.js');
  const bridge = controller.match(/const bridge = `(<script data-spectropy-runtime-bridge>[\s\S]*?<\/script>)`;/)?.[1];
  assert.ok(bridge, 'runtime bridge source must remain extractable for behavior tests');
  const script = bridge.replace(/^<script[^>]*>/, '').replace(/<\/script>$/, '');
  const messages = [];
  const timers = [];
  let nextControls = [];
  let previousControls = [];
  let stepLabel = null;
  const eventTarget = () => {
    const listeners = new Map();
    return {
      addEventListener(type, listener) {
        listeners.set(type, [...(listeners.get(type) || []), listener]);
      },
      dispatchEvent(event) {
        for (const listener of listeners.get(event.type) || []) listener(event);
        return !event.defaultPrevented;
      },
    };
  };
  const window = eventTarget();
  const document = {
    ...eventTarget(),
    querySelector() { return null; },
    querySelectorAll(selector) {
      if (selector.includes('#stepLbl')) return stepLabel ? [stepLabel] : [];
      return selector.includes('data-action="next"') ? nextControls : previousControls;
    },
  };
  class RuntimeEvent {
    constructor(type, init = {}) {
      this.type = type;
      Object.assign(this, init);
    }
    preventDefault() { this.defaultPrevented = true; }
    stopImmediatePropagation() { this.immediatePropagationStopped = true; }
  }
  window.parent = { postMessage: (message) => messages.push(message) };
  vm.runInNewContext(script, {
    window,
    document,
    CustomEvent: RuntimeEvent,
    KeyboardEvent: RuntimeEvent,
    requestAnimationFrame: (callback) => { callback(); return 1; },
    setTimeout: (callback) => { timers.push(callback); return timers.length; },
  });
  return {
    messages,
    setControls(next, previous = []) {
      nextControls = next;
      previousControls = previous;
    },
    setStep(current, total) {
      stepLabel = { textContent: `Step ${current} of ${total}`, getAttribute: () => null };
    },
    keydown(key, code = key) {
      const event = new RuntimeEvent('keydown', { key, code, shiftKey: false });
      window.dispatchEvent(event);
      return event;
    },
    command(direction) {
      window.dispatchEvent(new RuntimeEvent('message', {
        data: { source: 'spectropy-player', type: 'STUDIO_RUNTIME_COMMAND', direction },
      }));
      while (timers.length) timers.shift()();
    },
  };
};

test('advanced presentation migration keeps Zoom targets relational and same-session', () => {
  const sql = read('../../supabase/migrations/20261107100000_studio_mvp1_advanced_presentation.sql');
  assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.screen_sections/);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.screen_zoom_links/);
  assert.match(sql, /screen_zoom_links_exact_target_check/);
  assert.match(sql, /FOREIGN KEY \(target_screen_id, session_id\)/);
  assert.match(sql, /'zoom', 'embedded_object'/);
  assert.match(sql, /'document'/);
});

test('release manifest freezes Sections and Zoom links for teacher playback', () => {
  const service = read('../services/studioReleases.service.js');
  assert.match(service, /manifest_version: 5/);
  assert.match(service, /sections: content\.sections\.map/);
  assert.match(service, /zoom_kind:/);
  assert.match(service, /usage_details_json/);
});

test('runtime HTML bridge forwards clicker input and completion without authoring coupling', () => {
  const controller = read('../controllers/studioResourceRuntime.controller.js');
  assert.match(controller, /STUDIO_CLICKER_INPUT/);
  assert.match(controller, /STUDIO_RUNTIME_COMMAND/);
  assert.match(controller, /STUDIO_RUNTIME_COMPLETE/);
  assert.match(controller, /STUDIO_RUNTIME_POINTER/);
  assert.match(controller, /spectropy:complete/);
  assert.match(controller, /STUDIO_RUNTIME_BOUNDARY/);
  assert.match(controller, /STUDIO_RUNTIME_SEEK/);
  assert.match(controller, /spectropy:seek-/);
  assert.match(controller, /spectropy:navigation-state/);
  assert.match(controller, /event\.stopImmediatePropagation\(\)/);
  assert.match(controller, /unknownCount>=3/);
  for (const key of ['ArrowDown', 'ArrowUp', 'BrowserForward', 'BrowserBack', 'MediaTrackNext', 'MediaTrackPrevious', 'NumpadEnter'])
    assert.match(controller, new RegExp(key));
});

test('runtime bridge suppresses duplicate iframe key delivery and forwards the canonical key data', () => {
  const runtime = executeRuntimeBridge();
  const event = runtime.keydown('ArrowDown');
  assert.equal(event.defaultPrevented, true);
  assert.equal(event.immediatePropagationStopped, true);
  assert.deepEqual(
    runtime.messages.filter((message) => message.type === 'STUDIO_CLICKER_INPUT').map(({ key, code }) => ({ key, code })),
    [{ key: 'ArrowDown', code: 'ArrowDown' }],
  );
});

test('runtime bridge reports detected boundaries and provides a clicker-only legacy escape', () => {
  const detected = executeRuntimeBridge();
  detected.setControls([{ disabled: true, hidden: false, getAttribute: () => null }]);
  detected.command('next');
  assert.equal(detected.messages.some((message) => message.type === 'STUDIO_RUNTIME_BOUNDARY' && message.direction === 'next'), true);

  const legacy = executeRuntimeBridge();
  legacy.command('previous');
  legacy.command('previous');
  legacy.command('previous');
  assert.equal(legacy.messages.some((message) => message.type === 'STUDIO_RUNTIME_BOUNDARY' && message.direction === 'previous' && message.fallback === true), true);
});

test('runtime bridge consumes the final internal step before reporting the outer Screen boundary', () => {
  const runtime = executeRuntimeBridge();
  let clicks = 0;
  const next = {
    disabled: false,
    hidden: false,
    getAttribute: () => null,
    click() {
      clicks += 1;
      this.disabled = true;
    },
  };
  runtime.setControls([next]);
  runtime.command('next');
  assert.equal(clicks, 1);
  assert.equal(runtime.messages.some((message) => message.type === 'STUDIO_RUNTIME_BOUNDARY'), false);
  assert.equal(runtime.messages.some((message) => message.type === 'STUDIO_RUNTIME_STATE' && message.canNext === false), true);

  runtime.command('next');
  assert.equal(clicks, 1);
  assert.equal(runtime.messages.some((message) => message.type === 'STUDIO_RUNTIME_BOUNDARY' && message.direction === 'next'), true);
});

test('runtime bridge recognizes Step X of Y when a simulation leaves navigation buttons enabled', () => {
  const runtime = executeRuntimeBridge();
  runtime.setStep(6, 6);
  runtime.setControls([{ disabled: false, hidden: false, getAttribute: () => null, click() {} }]);
  runtime.command('next');
  assert.equal(runtime.messages.some((message) => message.type === 'STUDIO_RUNTIME_BOUNDARY' && message.direction === 'next'), true);
});

test('embedded object routes protect both author and published preview paths', () => {
  const authorRoutes = read('../routes/studioResourceRuntime.routes.js');
  const releaseRoutes = read('../routes/studioReleases.routes.js');
  assert.match(authorRoutes, /object-preview/);
  assert.match(releaseRoutes, /object-preview/);
});

test('transition authoring exposes enterprise timing, accessibility and playback contracts', () => {
  const panel = read('../../frontend/src/features/teaching-studio/components/StudioTransitionsPanel.tsx');
  const catalog = read('../../frontend/src/features/teaching-studio/components/studioTransitionCatalog.ts');
  const runtime = read('../../frontend/src/features/teaching-studio/components/studioTransition.ts');
  const player = read('../../frontend/src/features/teaching-studio/StudioSessionPlayerPage.tsx');
  assert.match(panel, /Apply to all/);
  assert.match(panel, /Respect reduced-motion preference/);
  assert.match(panel, /Advance after/);
  assert.match(catalog, /fly-through/);
  assert.match(catalog, /stop.*Stop previous sound/);
  assert.match(runtime, /prefers-reduced-motion: reduce/);
  assert.match(runtime, /loop\?: boolean/);
  assert.match(player, /advanceAfterEnabled/);
  assert.match(player, /advancePresenterRef\.current/);
});

test('clicker handles navigation, Zoom choices, media and every advertised teacher tool', () => {
  const player = read('../../frontend/src/features/teaching-studio/StudioSessionPlayerPage.tsx');
  const runtime = read('../../frontend/src/features/teaching-studio/components/studioClickerRuntime.ts');
  for (const key of ['ArrowRight', 'PageDown', 'MediaTrackNext', 'ArrowLeft', 'PageUp', 'MediaTrackPrevious'])
    assert.match(runtime, new RegExp(key));
  assert.match(player, /toggleMediaPlayback/);
  assert.match(player, /routeNavigationIntoCurrentSimulation\('next'\)/);
  assert.match(player, /routeNavigationIntoCurrentSimulation\('previous'\)/);
  assert.match(player, /type: 'STUDIO_RUNTIME_SEEK'/);
  assert.match(player, /enterSimulationAtEndRef\.current = true/);
  assert.match(player, /zoomElements\[Number\(event\.key\) - 1\]/);
  for (const tool of ["'pointer'", "'laser'", "'pen'", "'eraser'"])
    assert.match(player, new RegExp(`setAnnotationTool\\(${tool}\\)`));
  assert.match(player, /undoTeacherAnnotation\(\)/);
  assert.match(player, /setTeacherAnnotations\(\[\]\)/);
  assert.match(player, /CLICKER_SHORTCUT_GROUPS/);
  assert.match(player, /droppedMime\.startsWith\('video\/'\)/);
  assert.match(player, /droppedMime\.startsWith\('audio\/'\)/);
  assert.match(player, /droppedMime === 'application\/pdf'/);
});

test('two-window presentation routes audience controls through one presenter authority', () => {
  const player = read('../../frontend/src/features/teaching-studio/StudioSessionPlayerPage.tsx');
  assert.match(player, /type: 'navigation-request', direction: 'next'/);
  assert.match(player, /type: 'navigation-request', direction: 'previous'/);
  assert.match(player, /event\.data\?\.type === 'navigation-request'/);
  assert.match(player, /postMessage\(\{ command: 'next' \}\)/);
  assert.match(player, /postMessage\(\{ command: 'previous' \}\)/);
  assert.match(player, /advancePresenterRef\.current\('presenter-command'\)/);
  assert.match(player, /retreatPresenterRef\.current\('presenter-command'\)/);
  assert.match(player, /if \(audienceMode && presentationChannel\) return;/);
});
