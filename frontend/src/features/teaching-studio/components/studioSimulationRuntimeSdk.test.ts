import assert from 'node:assert/strict';
import test from 'node:test';
import { installStudioSimulationRuntime } from './studioSimulationRuntimeSdk.ts';
import { STUDIO_SIMULATION_PROTOCOL, STUDIO_SIMULATION_PROTOCOL_VERSION } from './studioSimulationRuntimeProtocol.ts';

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

test('SDK reports ready and applies acknowledged next/previous commands', async () => {
  const messages: Array<Record<string, unknown>> = [];
  const listeners = new Set<(event: MessageEvent) => void>();
  let step = 0;
  const parent = { postMessage: (data: Record<string, unknown>) => messages.push(data) } as unknown as Window;
  const target = {
    parent,
    addEventListener: (_type: string, listener: (event: MessageEvent) => void) => listeners.add(listener),
    removeEventListener: (_type: string, listener: (event: MessageEvent) => void) => listeners.delete(listener),
  } as unknown as Window;
  const sdk = installStudioSimulationRuntime({
    targetWindow: target,
    getState: () => ({ currentStep: step, totalSteps: 2, canNext: step < 2, canPrevious: step > 0, completed: step === 2 }),
    next: () => { step += 1; },
    previous: () => { step -= 1; },
    goToEnd: () => { step = 2; },
  });
  await tick();
  assert.equal(messages[0]?.type, 'READY');
  const command = (commandId: string, direction: 'next' | 'previous') => ({
    source: 'spectropy-player',
    protocol: STUDIO_SIMULATION_PROTOCOL,
    version: STUDIO_SIMULATION_PROTOCOL_VERSION,
    type: 'COMMAND',
    commandId,
    direction,
  });
  const dispatch = (data: Record<string, unknown>) => {
    const event = { source: parent, data } as MessageEvent;
    listeners.forEach((listener) => listener(event));
  };
  dispatch({ source: 'spectropy-player', protocol: STUDIO_SIMULATION_PROTOCOL, version: STUDIO_SIMULATION_PROTOCOL_VERSION, type: 'PROBE' });
  await tick();
  assert.equal(messages.at(-1)?.type, 'READY');
  dispatch(command('n1', 'next'));
  await tick();
  assert.equal(step, 1);
  assert.equal(messages.at(-1)?.type, 'ACK');
  assert.equal((messages.at(-1)?.state as { currentStep: number }).currentStep, 1);
  dispatch(command('p1', 'previous'));
  await tick();
  assert.equal(step, 0);
  assert.equal(messages.at(-1)?.type, 'ACK');
  sdk.dispose();
});

test('SDK deduplicates retried command IDs and supports restoring the final step', async () => {
  const messages: Array<Record<string, unknown>> = [];
  const listeners = new Set<(event: MessageEvent) => void>();
  let step = 0;
  const parent = { postMessage: (data: Record<string, unknown>) => messages.push(data) } as unknown as Window;
  const target = {
    parent,
    addEventListener: (_type: string, listener: (event: MessageEvent) => void) => listeners.add(listener),
    removeEventListener: (_type: string, listener: (event: MessageEvent) => void) => listeners.delete(listener),
  } as unknown as Window;
  const sdk = installStudioSimulationRuntime({ targetWindow: target, getState: () => ({ currentStep: step, totalSteps: 1, canNext: step < 1, canPrevious: step > 0, completed: step === 1 }), next: () => { step += 1; }, previous: () => { step -= 1; }, goToEnd: () => { step = 1; } });
  const data = { source: 'spectropy-player', protocol: STUDIO_SIMULATION_PROTOCOL, version: STUDIO_SIMULATION_PROTOCOL_VERSION, type: 'COMMAND', commandId: 'retry-1', direction: 'next' };
  const event = { source: parent, data } as unknown as MessageEvent;
  listeners.forEach((listener) => listener(event));
  await tick();
  listeners.forEach((listener) => listener(event));
  await tick();
  assert.equal(step, 1);
  assert.equal(messages.filter((message) => message.type === 'ACK').length, 2);
  const end = { ...data, commandId: 'seek-end', direction: 'end' };
  listeners.forEach((listener) => listener({ source: parent, data: end } as unknown as MessageEvent));
  await tick();
  assert.equal(step, 1);
  assert.equal((messages.at(-1)?.state as { currentStep: number }).currentStep, 1);
  sdk.dispose();
});
