import type { PublishedScreen, PublishedScreenElement } from '../api/studioPublishedApi';

export type StudioRuntimeDirection = 'next' | 'previous';

export type StudioRuntimeNavigationState = {
  canNext: boolean | null;
  canPrevious: boolean | null;
};

const CANVAS_WIDTH = 1920;
const CANVAS_HEIGHT = 1080;
const FULL_SCREEN_TOLERANCE = 8;
const EXECUTABLE_SIMULATION_TYPES = new Set(['simulation', 'html', 'zip', 'scorm']);

const isExecutableSimulation = (element: PublishedScreenElement) => Boolean(
  element.resource_mapping
  && EXECUTABLE_SIMULATION_TYPES.has(element.resource_mapping.resource_type),
);

const explicitlyFullScreen = (element: PublishedScreenElement) => (
  element.resource_mapping?.usage_details_json?.auto_fullscreen === true
  || element.content_json?.auto_fullscreen === true
);

const fillsCanonicalCanvas = (element: PublishedScreenElement) => {
  const x = Number(element.position_json?.x);
  const y = Number(element.position_json?.y);
  const width = Number(element.position_json?.width);
  const height = Number(element.position_json?.height);
  if (![x, y, width, height].every(Number.isFinite)) return false;
  return x <= FULL_SCREEN_TOLERANCE
    && y <= FULL_SCREEN_TOLERANCE
    && x + width >= CANVAS_WIDTH - FULL_SCREEN_TOLERANCE
    && y + height >= CANVAS_HEIGHT - FULL_SCREEN_TOLERANCE;
};

/**
 * Automatic clicker ownership is intentionally narrow: one visible executable
 * simulation and no other visible Screen content. All other arrangements keep
 * the existing click-to-focus runtime behaviour.
 */
export const studioAutomaticSimulationElement = (screen: PublishedScreen | null | undefined) => {
  if (!screen) return null;
  const visibleElements = screen.elements.filter((element) => element.position_json?.hidden !== true);
  if (visibleElements.length !== 1) return null;
  const [element] = visibleElements;
  if (!isExecutableSimulation(element)) return null;
  return explicitlyFullScreen(element) || fillsCanonicalCanvas(element) ? element : null;
};

export const studioRuntimeCanMove = (
  state: StudioRuntimeNavigationState,
  direction: StudioRuntimeDirection,
) => direction === 'next' ? state.canNext !== false : state.canPrevious !== false;

/**
 * A rendered element can have multiple nested wrappers carrying the same
 * element id. Select the active wrapper that actually owns the runtime frame
 * instead of stopping at the first matching wrapper.
 */
export const studioFindAutomaticSimulationFrame = (
  roots: HTMLElement[],
  elementKey: string,
) => {
  for (const root of roots) {
    const hosts = Array.from(root.querySelectorAll<HTMLElement>('[data-element-id]'));
    for (const host of hosts) {
      if (host.dataset.elementId !== elementKey) continue;
      const preparedScreen = host.closest<HTMLElement>('[aria-hidden]');
      if (preparedScreen?.getAttribute('aria-hidden') === 'true') continue;
      const frame = host.querySelector<HTMLIFrameElement>('iframe');
      if (frame?.contentWindow) return frame;
    }
  }
  return null;
};

