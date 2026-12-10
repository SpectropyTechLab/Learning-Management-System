import assert from 'node:assert/strict';
import test from 'node:test';
import type { PublishedScreen, PublishedScreenElement } from '../api/studioPublishedApi.ts';
import { studioAutomaticSimulationElement, studioFindAutomaticSimulationFrame, studioRuntimeCanMove } from './studioSimulationNavigation.ts';

const simulationElement = (overrides: Partial<PublishedScreenElement> = {}): PublishedScreenElement => ({
  screen_element_id: 1,
  element_key: 'simulation-1',
  slot_id: null,
  element_type: 'simulation',
  content_json: {},
  position_json: { x: 0, y: 0, width: 1920, height: 1080 },
  display_order: 0,
  resource_mapping: {
    resource_id: 1,
    resource_version_id: 1,
    version_number: 1,
    name: 'Simulation',
    resource_type: 'simulation',
    external_url: null,
    mime_type: 'text/html',
    width: 1920,
    height: 1080,
  },
  ...overrides,
});

const screenWith = (...elements: PublishedScreenElement[]): PublishedScreen => ({
  screen_id: 1,
  revision_no: 1,
  title: 'Simulation Screen',
  screen_number: 1,
  display_order: 0,
  creation_mode: 'blank',
  layout: null,
  elements,
  tags: [],
  branches: [],
});

test('one full-canvas executable simulation receives automatic navigation ownership', () => {
  assert.equal(studioAutomaticSimulationElement(screenWith(simulationElement()))?.element_key, 'simulation-1');
});

test('automatic ownership rejects partial, multiple, hidden-only and non-executable content', () => {
  assert.equal(studioAutomaticSimulationElement(screenWith(simulationElement({ position_json: { x: 90, y: 90, width: 1740, height: 900 } }))), null);
  assert.equal(studioAutomaticSimulationElement(screenWith(simulationElement(), simulationElement({ element_key: 'simulation-2' }))), null);
  assert.equal(studioAutomaticSimulationElement(screenWith(simulationElement({ position_json: { x: 0, y: 0, width: 1920, height: 1080, hidden: true } }))), null);
  assert.equal(studioAutomaticSimulationElement(screenWith(simulationElement({ resource_mapping: null }))), null);
});

test('explicit auto-fullscreen metadata permits an exact single simulation outside canonical geometry', () => {
  const element = simulationElement({
    position_json: { x: 50, y: 50, width: 1820, height: 980 },
    content_json: { auto_fullscreen: true },
  });
  assert.equal(studioAutomaticSimulationElement(screenWith(element))?.element_key, 'simulation-1');
});

test('runtime boundaries hand navigation back only in the blocked direction', () => {
  assert.equal(studioRuntimeCanMove({ canNext: null, canPrevious: null }, 'next'), true);
  assert.equal(studioRuntimeCanMove({ canNext: false, canPrevious: true }, 'next'), false);
  assert.equal(studioRuntimeCanMove({ canNext: false, canPrevious: true }, 'previous'), true);
});

test('runtime frame lookup skips matching wrappers without an iframe and hidden prepared screens', () => {
  const runtimeWindow = {} as Window;
  const runtimeFrame = { contentWindow: runtimeWindow } as HTMLIFrameElement;
  const wrapperWithoutFrame = {
    dataset: { elementId: 'simulation-1' },
    closest: () => ({ getAttribute: () => 'false' }),
    querySelector: () => null,
  };
  const hiddenWrapper = {
    dataset: { elementId: 'simulation-1' },
    closest: () => ({ getAttribute: () => 'true' }),
    querySelector: () => runtimeFrame,
  };
  const activeWrapper = {
    dataset: { elementId: 'simulation-1' },
    closest: () => ({ getAttribute: () => 'false' }),
    querySelector: () => runtimeFrame,
  };
  const root = {
    querySelectorAll: () => [wrapperWithoutFrame, hiddenWrapper, activeWrapper],
  } as unknown as HTMLElement;

  assert.equal(studioFindAutomaticSimulationFrame([root], 'simulation-1'), runtimeFrame);
});

