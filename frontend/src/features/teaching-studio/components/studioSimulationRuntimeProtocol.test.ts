import assert from 'node:assert/strict';
import test from 'node:test';
import {
  isStudioSimulationRuntimeMessage,
  STUDIO_SIMULATION_PROTOCOL,
  STUDIO_SIMULATION_PROTOCOL_VERSION,
  type StudioSimulationRuntimeMessage,
} from './studioSimulationRuntimeProtocol.ts';

const validState = { currentStep: 2, totalSteps: 4, canNext: true, canPrevious: true, completed: false };
const message = (overrides: Partial<StudioSimulationRuntimeMessage> = {}): StudioSimulationRuntimeMessage => ({
  protocol: STUDIO_SIMULATION_PROTOCOL,
  version: STUDIO_SIMULATION_PROTOCOL_VERSION,
  type: 'STATE',
  state: validState,
  ...overrides,
});

test('accepts versioned runtime state and correlated acknowledgements', () => {
  assert.equal(isStudioSimulationRuntimeMessage(message()), true);
  assert.equal(isStudioSimulationRuntimeMessage(message({ type: 'ACK', commandId: 'command-1' })), true);
  assert.equal(isStudioSimulationRuntimeMessage(message({ type: 'READY', capabilities: ['next', 'previous', 'end'] })), true);
  assert.equal(isStudioSimulationRuntimeMessage(message({ type: 'PROBE', state: undefined })), true);
});

test('rejects unknown versions, malformed states and uncorrelated acknowledgements', () => {
  assert.equal(isStudioSimulationRuntimeMessage(message({ version: 2 as 1 })), false);
  assert.equal(isStudioSimulationRuntimeMessage(message({ type: 'ACK' })), false);
  assert.equal(isStudioSimulationRuntimeMessage(message({ state: { ...validState, currentStep: 5 } })), false);
  assert.equal(isStudioSimulationRuntimeMessage({ ...message(), state: { ...validState, canNext: 'yes' } }), false);
  assert.equal(isStudioSimulationRuntimeMessage(message({ type: 'READY', capabilities: ['next', 'previous'] })), false);
});
