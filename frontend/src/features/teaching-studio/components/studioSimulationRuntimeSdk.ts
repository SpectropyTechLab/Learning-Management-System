import {
  isStudioSimulationRuntimeMessage,
  STUDIO_SIMULATION_PROTOCOL,
  STUDIO_SIMULATION_PROTOCOL_VERSION,
  type StudioSimulationNavigationState,
} from './studioSimulationRuntimeProtocol.ts';

export type StudioSimulationRuntimeSdkOptions = {
  getState: () => StudioSimulationNavigationState | Promise<StudioSimulationNavigationState>;
  next: () => void | Promise<void>;
  previous: () => void | Promise<void>;
  goToStart?: () => void | Promise<void>;
  goToEnd: () => void | Promise<void>;
  targetWindow?: Window;
};

const makeMessage = (type: 'READY' | 'STATE' | 'ACK' | 'ERROR', payload: Record<string, unknown> = {}) => ({
  source: 'spectropy-simulation',
  protocol: STUDIO_SIMULATION_PROTOCOL,
  version: STUDIO_SIMULATION_PROTOCOL_VERSION,
  type,
  ...payload,
});

/** Install the LMS navigation contract in a Spectropy simulation iframe. */
export const installStudioSimulationRuntime = (options: StudioSimulationRuntimeSdkOptions) => {
  const target = options.targetWindow ?? window;
  const parentWindow = target.parent;
  const completedCommands = new Map<string, Record<string, unknown>>();
  let commandQueue = Promise.resolve();

  const sendState = async (type: 'READY' | 'STATE', extra: Record<string, unknown> = {}) => {
    const state = await options.getState();
    parentWindow.postMessage(makeMessage(type, {
      state,
      capabilities: ['next', 'previous', 'end', 'state', 'acknowledged-commands',
        ...(options.goToStart ? ['start'] : [])],
      ...extra,
    }), '*');
  };

  const handleCommand = async (event: MessageEvent) => {
    if (event.source !== parentWindow) return;
    const data = event.data;
    if (!isStudioSimulationRuntimeMessage(data)) return;
    if (data.type === 'PROBE') { await sendState('READY'); return; }
    if (data.type !== 'COMMAND' || !data.commandId || !data.direction) return;
    const command = data;
    commandQueue = commandQueue.then(async () => {
      const priorAck = completedCommands.get(command.commandId!);
      if (priorAck) {
        parentWindow.postMessage(priorAck, '*');
        return;
      }
      try {
        if (command.direction === 'next') await options.next();
        else if (command.direction === 'previous') await options.previous();
        else if (command.direction === 'start' && options.goToStart) await options.goToStart();
        else if (command.direction === 'end') await options.goToEnd();
        else throw new Error(`Unsupported navigation command: ${command.direction}`);
        const ack = makeMessage('ACK', { commandId: command.commandId, state: await options.getState() });
        completedCommands.set(command.commandId!, ack);
        if (completedCommands.size > 128) completedCommands.delete(completedCommands.keys().next().value!);
        parentWindow.postMessage(ack, '*');
      } catch (error) {
        parentWindow.postMessage(makeMessage('ERROR', {
          commandId: command.commandId,
          error: { code: 'COMMAND_FAILED', message: error instanceof Error ? error.message : String(error) },
        }), '*');
      }
    });
    await commandQueue;
  };

  target.addEventListener('message', handleCommand);
  void sendState('READY');
  return {
    reportState: () => sendState('STATE'),
    dispose: () => target.removeEventListener('message', handleCommand),
  };
};
