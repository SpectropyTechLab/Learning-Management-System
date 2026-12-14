import api, { getApiErrorDetails } from '@/lib/api';

export type SimulationBulkStatus = 'ready' | 'approval_required' | 'error';
export type SimulationBulkAction = 'replace' | 'add' | 'new' | 'skip';

export interface SimulationBulkScreen {
  id: number;
  screen_number: number;
  display_order: number;
  title: string;
  element_count: number;
  simulation_count: number;
  occupied: boolean;
  simulation_titles: string[];
}

export interface SimulationBulkCandidate {
  id: string;
  order: number;
  title: string;
  source_path: string;
  entry_point: string | null;
  file_count: number;
  extracted_size: number;
  status: SimulationBulkStatus;
  needs_approval: boolean;
  warning: string | null;
  error: string | null;
  duplicate: boolean;
  suggested_screen_id: number | null;
  suggested_action: 'replace' | 'new' | 'choose';
}

export interface SimulationBulkPreflight {
  schema: 'spectropy.simulation-bulk-preflight.v1';
  source_name: string;
  counts: {
    screens: number;
    detected: number;
    ready: number;
    approval_required: number;
    invalid: number;
    additional_screens: number;
  };
  screens: SimulationBulkScreen[];
  simulations: SimulationBulkCandidate[];
}

export interface SimulationBulkPlanItem {
  candidate_id: string;
  target_screen_id: number | null;
  action: SimulationBulkAction;
  approve_unverified: boolean;
}

export interface SimulationBulkResult {
  schema: 'spectropy.simulation-bulk-result.v1';
  imported: Array<{
    candidate_id: string;
    title: string;
    screen_id: number;
    resource_id: number;
    action: SimulationBulkAction;
  }>;
  counts: {
    simulations: number;
    existing_screens_updated: number;
    screens_created: number;
    resources_created: number;
  };
}

const dataOf = <T>(payload: { data: T } | T) => (
  payload && typeof payload === 'object' && 'data' in payload ? payload.data : payload
) as T;

const formFor = (file: File, plan?: SimulationBulkPlanItem[]) => {
  const form = new FormData();
  form.append('file', file);
  if (plan) form.append('plan', JSON.stringify(plan));
  return form;
};

export const preflightSimulationBulkImport = async (
  sessionId: number,
  file: File,
  signal?: AbortSignal,
) => dataOf<SimulationBulkPreflight>((await api.post(
  `/studio/sessions/${sessionId}/imports/simulations/preflight`,
  formFor(file),
  { signal },
)).data);

export const commitSimulationBulkImport = async (
  sessionId: number,
  file: File,
  plan: SimulationBulkPlanItem[],
  signal?: AbortSignal,
) => dataOf<SimulationBulkResult>((await api.post(
  `/studio/sessions/${sessionId}/imports/simulations/commit`,
  formFor(file, plan),
  { signal },
)).data);

export const simulationBulkImportError = (error: unknown) =>
  getApiErrorDetails(error, 'Unable to import the simulation package.').message;
