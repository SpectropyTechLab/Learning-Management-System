import assert from 'node:assert/strict';
import test from 'node:test';
import {
  preferredStudioRibbonTab,
  studioContextualRibbonTabs,
  studioRibbonTabs,
} from './studioRibbonModel.ts';

test('permanent tabs remain available without a selection', () => {
  assert.deepEqual(
    studioRibbonTabs({}).map((tab) => tab.id),
    [
      'home',
      'insert',
      'simulation',
      'activity',
      'lab',
      'equation',
      'draw',
      'design',
      'transitions',
      'animations',
      'present',
      'review',
      'view',
    ],
  );
});

test('Gap Bridge is contextual and always appears at the right end', () => {
  assert.equal(
    studioRibbonTabs({}).some((tab) => tab.id === 'gap-bridge'),
    false,
  );
  const tabs = studioRibbonTabs({ elementType: 'shape', gapBridgeActive: true });
  assert.equal(tabs.at(-1)?.id, 'gap-bridge');
  assert.equal(tabs.at(-1)?.contextual, true);
});
test('element selection exposes only its applicable contextual tabs', () => {
  assert.deepEqual(
    studioContextualRibbonTabs({ elementType: 'shape', selectionCount: 1 }).map((tab) => tab.id),
    ['shape-format'],
  );
  assert.deepEqual(
    studioContextualRibbonTabs({ elementType: 'text', selectionCount: 1 }).map((tab) => tab.id),
    ['shape-format'],
  );
  assert.deepEqual(
    studioContextualRibbonTabs({ elementType: 'visual', resourceType: 'model_3d' }).map(
      (tab) => tab.id,
    ),
    ['3d-model'],
  );
  assert.deepEqual(
    studioContextualRibbonTabs({ elementType: 'visual', resourceType: 'image' }).map(
      (tab) => tab.id,
    ),
    ['picture-format'],
  );
  assert.deepEqual(
    studioContextualRibbonTabs({ elementType: 'visual', visualType: 'image' }).map((tab) => tab.id),
    ['picture-format'],
  );
  assert.deepEqual(
    studioContextualRibbonTabs({ elementType: 'visual', visualType: 'smart_diagram' }).map(
      (tab) => tab.id,
    ),
    ['diagram-design', 'diagram-format'],
  );
  assert.deepEqual(
    studioContextualRibbonTabs({ elementType: 'graph', visualType: 'chart' }).map((tab) => tab.id),
    ['chart-design', 'chart-format'],
  );
  assert.deepEqual(
    studioContextualRibbonTabs({ elementType: 'simulation', resourceType: 'simulation' }).map(
      (tab) => tab.id,
    ),
    [],
  );
});

test('multi-selection uses the standard ribbon tabs', () => {
  const tabs = studioRibbonTabs({ elementType: 'shape', selectionCount: 3 });
  assert.deepEqual(tabs, studioRibbonTabs({}));
  assert.equal(preferredStudioRibbonTab('insert', [], tabs), 'insert');
  assert.equal(preferredStudioRibbonTab('shape-format', ['shape-format'], tabs), 'home');
});

test('a newly selected contextual family appears without taking focus from the active tab', () => {
  const tabs = studioRibbonTabs({ elementType: 'shape' });
  assert.equal(preferredStudioRibbonTab('home', [], tabs), 'home');
  assert.equal(preferredStudioRibbonTab('shape-format', ['shape-format'], tabs), 'shape-format');
  assert.equal(
    preferredStudioRibbonTab('shape-format', ['shape-format'], studioRibbonTabs({})),
    'home',
  );
});
