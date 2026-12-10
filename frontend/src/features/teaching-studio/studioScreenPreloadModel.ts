import type { StudioScreen } from './types';

export const studioScreensAround = (screens: StudioScreen[], selectedScreenId: number) => {
  const selectedIndex = screens.findIndex((screen) => screen.id === selectedScreenId);
  if (selectedIndex < 0) return { next: null, previous: null };
  return {
    next: screens[selectedIndex + 1] ?? null,
    previous: screens[selectedIndex - 1] ?? null,
  };
};

export const studioScreenCacheKey = (screen: Pick<StudioScreen, 'id' | 'revision_no'>) =>
  `${screen.id}:${screen.revision_no}`;

export const studioScreenPreloadResources = (screen: StudioScreen) => {
  const byVersion = new Map<number, { resourceId: number; resourceType: string; hasVersionMetadata?: boolean }>();
  const addBackground = (value: unknown) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return;
    const background = value as Record<string, unknown>;
    const versionId = Number(background.resourceVersionId);
    const resourceId = Number(background.resourceId);
    if (Number.isInteger(resourceId) && resourceId > 0 && Number.isInteger(versionId) && versionId > 0)
      byVersion.set(versionId, { resourceId, resourceType: 'image' });
  };
  addBackground(screen.screen_settings_json?.backgroundImage);
  for (const element of screen.elements) {
    addBackground(element.content.backgroundImage);
    if (element.position.hidden === true || !element.resource) continue;
    const versionId = Number(element.resource.resource_version_id);
    const resourceId = Number(element.resource.resource_id);
    const type = String(element.resource.resource_type || element.resource.usage.resource_type || '').toLowerCase();
    if (!Number.isInteger(resourceId) || resourceId <= 0 || !Number.isInteger(versionId) || versionId <= 0) continue;
    byVersion.set(versionId, {
      resourceId,
      resourceType: type,
      ...(element.resource.version ? { hasVersionMetadata: true } : {}),
    });
  }
  return Array.from(byVersion, ([versionId, resource]) => ({ versionId, ...resource }));
};
