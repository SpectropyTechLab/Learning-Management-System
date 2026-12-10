export const STUDIO_SIMULATION_PROTOCOL = 'spectropy.simulation';
export const STUDIO_SIMULATION_PROTOCOL_VERSION = 1;

export type StudioSimulationNavigationState = {
  currentStep: number | null;
  totalSteps: number | null;
  canNext: boolean;
  canPrevious: boolean;
  completed: boolean;
};

export type StudioSimulationRuntimeMessage = {
  protocol: typeof STUDIO_SIMULATION_PROTOCOL;
  version: typeof STUDIO_SIMULATION_PROTOCOL_VERSION;
  type: 'READY' | 'STATE' | 'ACK' | 'ERROR' | 'COMMAND' | 'PROBE';
  direction?: 'next' | 'previous' | 'start' | 'end';
  commandId?: string;
  state?: StudioSimulationNavigationState;
  capabilities?: string[];
  error?: { code: string; message?: string };
};

export const isStudioSimulationRuntimeMessage = (
  value: unknown,
): value is StudioSimulationRuntimeMessage => {
  if (!value || typeof value !== 'object') return false;
  const message = value as Partial<StudioSimulationRuntimeMessage>;
  if (message.protocol !== STUDIO_SIMULATION_PROTOCOL || message.version !== STUDIO_SIMULATION_PROTOCOL_VERSION) return false;
  if (!['READY', 'STATE', 'ACK', 'ERROR', 'COMMAND', 'PROBE'].includes(String(message.type))) return false;
  if (message.state) {
    const state = message.state;
    if (typeof state.canNext !== 'boolean'
      || typeof state.canPrevious !== 'boolean'
      || typeof state.completed !== 'boolean') return false;
    if (state.currentStep !== null && (!Number.isInteger(state.currentStep) || state.currentStep < 0)) return false;
    if (state.totalSteps !== null && (!Number.isInteger(state.totalSteps) || state.totalSteps < 0)) return false;
    if (state.currentStep !== null && state.totalSteps !== null && state.currentStep > state.totalSteps) return false;
  }
  if (message.type === 'ACK' && typeof message.commandId !== 'string') return false;
  if (message.type === 'COMMAND' && (!message.commandId || !message.direction)) return false;
  if (message.type === 'READY' && (!Array.isArray(message.capabilities)
    || !['next', 'previous', 'end'].every((capability) => message.capabilities!.includes(capability)))) return false;
  return true;
};
