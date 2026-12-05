import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { Move as MoveIcon, RotateCw } from 'lucide-react';
import { MASTER, fitScale, validateSlide } from './layouts';
import type { Layout, Rect, Slide, Slot } from './layouts';
import type { AuthorDrawingStroke, StudioDrawingTool } from './types';
import { studioAnimationClass } from './components/studioAnimation';
import { studioDynamicTransitionClass, studioTransitionStyle } from './components/studioTransition';

const colors: Record<string, { fill: string; stroke: string; ink: string }> = {
  title: { fill: '#eaf2fd', stroke: '#c9ddf6', ink: '#173b65' },
  visual: { fill: '#ddefe9', stroke: '#9bd5c5', ink: '#176a54' },
  text: { fill: '#f7edda', stroke: '#eddbb8', ink: '#714d19' },
  question: { fill: '#e5edfb', stroke: '#bfceed', ink: '#25436b' },
  response: { fill: '#f2f8fc', stroke: '#a8c6da', ink: '#25436b' },
  steps: { fill: '#e7f0fb', stroke: '#b8c9e5', ink: '#25436b' },
  workspace: { fill: '#f5f9fc', stroke: '#b8c9e5', ink: '#25436b' },
  footer: { fill: '#e5edf6', stroke: '#c8d6e6', ink: '#25436b' },
};
const textObjectTypes = new Set(['title', 'text', 'question', 'response', 'steps', 'workspace', 'footer', 'options', 'data']);
const hasVisibleObjectBorder = (object: Slide['objects'][number]) => {
  const color = String(object.borderColor ?? '').trim().toLowerCase();
  return Number(object.borderWidth ?? 0) > 0 && Boolean(color) && color !== 'transparent';
};

function FittedText({ slot, text, ink }: { slot: Slot; text: string; ink: string }) {
  const { x, y, width, height } = slot.bounds;
  const fontSize = slot.region === 'header' ? 62 : slot.region === 'footer' ? 27 : 40;
  const maxChars = Math.max(20, Math.floor((width - 80) / (fontSize * 0.55)));
  const words = text.split(/\s+/);
  const lines: string[] = [];
  for (const word of words) {
    const last = lines.length - 1;
    if (last >= 0 && `${lines[last]} ${word}`.length <= maxChars) lines[last] += ` ${word}`;
    else lines.push(word);
  }
  const visible = lines.slice(0, Math.max(1, Math.floor((height - 80) / (fontSize * 1.3))));
  return (
    <text
      x={x + 40}
      y={y + (slot.region === 'footer' ? 35 : 78)}
      fill={ink}
      fontSize={fontSize}
      fontWeight={slot.region === 'header' ? 700 : 500}
    >
      {visible.map((line, index) => (
        <tspan key={index} x={x + 40} dy={index ? fontSize * 1.3 : 0}>
          {line}
        </tspan>
      ))}
    </text>
  );
}

type GeometryInteraction = {
  pointerId: number;
  objectId: string;
  allowsOverflow?: boolean;
  mode: 'move' | 'rotate' | 'resize-n' | 'resize-ne' | 'resize-e' | 'resize-se' | 'resize-s' | 'resize-sw' | 'resize-w' | 'resize-nw';
  startClientX: number;
  startClientY: number;
  startBounds: Rect;
  currentBounds: Rect;
  startRotation?: number;
  currentRotation?: number;
  centerClientX?: number;
  centerClientY?: number;
  startPointerAngle?: number;
};

type PendingMove = {
  pointerId: number;
  objectId: string;
  additive: boolean;
  startClientX: number;
  startClientY: number;
  bounds: Rect;
};

type MarqueeSelection = {
  pointerId: number;
  start: { x: number; y: number };
  current: { x: number; y: number };
  additive: boolean;
};

const clamp = (value: number, minimum: number, maximum: number) =>
  Math.min(Math.max(value, minimum), maximum);

function DrawingStrokeMark({ stroke, keyPrefix = '' }: { stroke: AuthorDrawingStroke; keyPrefix?: string }) {
  if (stroke.tool === 'laser') return null;
  const points = stroke.points.map((point) => `${point.x},${point.y}`).join(' ');
  if (stroke.tool === 'fountain' && stroke.points.length > 1) {
    return <g>
      {stroke.points.slice(1).map((point, index) => {
        const previous = stroke.points[index];
        const progress = (index + 1) / Math.max(1, stroke.points.length - 1);
        const edgeTaper = Math.min(1, progress * 5, (1 - progress) * 5 + 0.2);
        const distance = Math.hypot(point.x - previous.x, point.y - previous.y);
        const speedFactor = Math.max(0.55, Math.min(1.25, 18 / Math.max(6, distance)));
        return <line key={`${keyPrefix}${stroke.id}-segment-${index}`} x1={previous.x} y1={previous.y} x2={point.x} y2={point.y} stroke={stroke.color} strokeWidth={Math.max(1, stroke.width * edgeTaper * speedFactor)} strokeOpacity={stroke.opacity ?? 1} strokeLinecap="round" />;
      })}
    </g>;
  }
  return <polyline
    points={points}
    fill="none"
    stroke={stroke.color}
    strokeWidth={stroke.width}
    strokeOpacity={stroke.tool === 'pencil' ? Math.min(stroke.opacity ?? 1, 0.68) : stroke.opacity ?? 1}
    strokeLinecap="round"
    strokeLinejoin="round"
    strokeDasharray={stroke.tool === 'pencil' ? `${Math.max(1, stroke.width * 0.75)} ${Math.max(0.5, stroke.width * 0.22)}` : undefined}
    style={stroke.tool === 'highlighter' ? { mixBlendMode: 'multiply' } : undefined}
  />;
}

export default function SlideCanvas({
  layout,
  slide,
  showGuides = false,
  compactViewport = false,
  immersiveViewport = false,
  allowCanvasOverflow = false,
  showTextEditorOutlines = false,
  selectedObjectId,
  selectedObjectIds = [],
  geometryControlsHiddenForObjectId,
  overflowVisibleForObjectId,
  selectedSlotId,
  onSelectObject,
  onSelectObjects,
  onSelectSlot,
  onClearSelection,
  onChangeObjectBounds,
  onChangeObjectRotation,
  objectOverlays = {},
  hiddenObjectIds = [],
  objectAnimationStyles = {},
  objectAnimationKeys = {},
  canvasOverlay,
  selectionChromeHidden = false,
  transition,
  fixedDrawingStrokes = [],
  drawingStrokes = [],
  drawingEnabled = false,
  interactionOverlayEnabled = false,
  drawingTool = 'pen',
  drawingColor = '#ef4444',
  drawingWidth = 6,
  drawingOpacity = 1,
  onDrawingChange,
  onDrawingPreviewChange,
  onRemoveObject,
  zoom = 1,
  backgroundColor = '#f9fcff',
  backgroundImage,
  onCanvasDoubleClick,
  onCanvasClick,
}: {
  layout: Layout | null;
  slide: Slide;
  showGuides?: boolean;
  compactViewport?: boolean;
  immersiveViewport?: boolean;
  allowCanvasOverflow?: boolean;
  showTextEditorOutlines?: boolean;
  selectedObjectId?: string | null;
  selectedObjectIds?: string[];
  geometryControlsHiddenForObjectId?: string | null;
  overflowVisibleForObjectId?: string | null;
  selectedSlotId?: string | null;
  onSelectObject?: (objectId: string, additive?: boolean) => void;
  onSelectObjects?: (objectIds: string[], additive?: boolean) => void;
  onSelectSlot?: (slotId: string) => void;
  onClearSelection?: () => void;
  onChangeObjectBounds?: (objectId: string, bounds: Rect) => void;
  onChangeObjectRotation?: (objectId: string, rotation: number) => void;
  objectOverlays?: Record<string, ReactNode>;
  hiddenObjectIds?: string[];
  objectAnimationStyles?: Record<string, CSSProperties>;
  objectAnimationKeys?: Record<string, string | number>;
  canvasOverlay?: ReactNode;
  selectionChromeHidden?: boolean;
  transition?: Record<string, unknown>;
  fixedDrawingStrokes?: AuthorDrawingStroke[];
  drawingStrokes?: AuthorDrawingStroke[];
  drawingEnabled?: boolean;
  interactionOverlayEnabled?: boolean;
  drawingTool?: StudioDrawingTool;
  drawingColor?: string;
  drawingWidth?: number;
  drawingOpacity?: number;
  onDrawingChange?: (strokes: AuthorDrawingStroke[]) => void;
  onDrawingPreviewChange?: (stroke: AuthorDrawingStroke | null) => void;
  onRemoveObject?: (objectId: string) => void;
  zoom?: number;
  backgroundColor?: string;
  backgroundImage?: { url: string; fit?: 'cover' | 'contain'; scale?: number; x?: number; y?: number; opacity?: number } | null;
  onCanvasDoubleClick?: (point: { x: number; y: number }) => void;
  onCanvasClick?: (point: { x: number; y: number }) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const animatedContentRefs = useRef(new Map<string, HTMLDivElement>());
  const previousAnimationKeysRef = useRef<Record<string, string | number>>({});
  const [available, setAvailable] = useState({ width: 0, height: 0 });
  const [interaction, setInteraction] = useState<GeometryInteraction | null>(null);
  const interactionRef = useRef<GeometryInteraction | null>(null);
  const onChangeObjectBoundsRef = useRef(onChangeObjectBounds);
  const onChangeObjectRotationRef = useRef(onChangeObjectRotation);
  const onSelectObjectRef = useRef(onSelectObject);
  const allowCanvasOverflowRef = useRef(allowCanvasOverflow);
  const scaleRef = useRef(0);
  const pendingMoveRef = useRef<PendingMove | null>(null);
  const [marqueeSelection, setMarqueeSelection] = useState<MarqueeSelection | null>(null);
  const marqueeSelectionRef = useRef<MarqueeSelection | null>(null);
  const suppressCanvasClickRef = useRef(false);
  const [currentStroke, setCurrentStroke] = useState<AuthorDrawingStroke | null>(null);
  const currentStrokeRef = useRef<AuthorDrawingStroke | null>(null);
  const [laserPoint, setLaserPoint] = useState<{ x: number; y: number } | null>(null);
  const [drawingPointerActive, setDrawingPointerActive] = useState(false);
  const [transitionRunning, setTransitionRunning] = useState(false);
  const transitionLayerRef = useRef<HTMLDivElement>(null);
  const overflowOriginRef = useRef({ minX: 0, minY: 0, scale: 0 });
  const previousZoomRef = useRef(zoom);
  const suppressClickAfterDragRef = useRef(false);
  const geometryGestureActive = interaction !== null;
  onChangeObjectBoundsRef.current = onChangeObjectBounds;
  onChangeObjectRotationRef.current = onChangeObjectRotation;
  useEffect(() => {
    if (!geometryGestureActive) return;
    const root = document.documentElement;
    const previousUserSelect = root.style.userSelect;
    root.style.userSelect = 'none';
    window.getSelection()?.removeAllRanges();
    return () => { root.style.userSelect = previousUserSelect; };
  }, [geometryGestureActive]);
  useLayoutEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const updateAvailable = (width: number, height: number) => {
      setAvailable((current) => current.width === width && current.height === height
        ? current
        : { width, height });
    };
    const measureStableContentBox = () => {
      const bounds = element.getBoundingClientRect();
      const styles = window.getComputedStyle(element);
      const horizontalInsets = Number.parseFloat(styles.paddingLeft) + Number.parseFloat(styles.paddingRight)
        + Number.parseFloat(styles.borderLeftWidth) + Number.parseFloat(styles.borderRightWidth);
      const verticalInsets = Number.parseFloat(styles.paddingTop) + Number.parseFloat(styles.paddingBottom)
        + Number.parseFloat(styles.borderTopWidth) + Number.parseFloat(styles.borderBottomWidth);
      updateAvailable(
        Math.max(0, bounds.width - horizontalInsets),
        Math.max(0, bounds.height - verticalInsets),
      );
    };
    measureStableContentBox();
    const observer = new ResizeObserver(measureStableContentBox);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const scale = (immersiveViewport
    ? Math.max(available.width / MASTER.width, available.height / MASTER.height)
    : fitScale(available.width, available.height)) * Math.max(0.25, zoom);
  scaleRef.current = scale;
  onSelectObjectRef.current = onSelectObject;
  allowCanvasOverflowRef.current = allowCanvasOverflow;
  const dynamicTransitionClass = useMemo(() => studioDynamicTransitionClass(transition), [transition]);
  const transitionStyle = useMemo(() => {
    const style = studioTransitionStyle(transition);
    if (!dynamicTransitionClass) return style;
    return {
      ...style,
      animationName: undefined,
      '--studio-transition-duration': `${Math.max(0.1, Number(transition?.duration) || 0.7)}s`,
      '--studio-transition-easing': String(transition?.easing || 'ease-in-out'),
    } as CSSProperties;
  }, [dynamicTransitionClass, transition]);
  const errors = useMemo(() => validateSlide(layout, slide), [layout, slide]);
  const objectsBySlotId = useMemo(
    () => new Map(slide.objects.map((object) => [object.slotId, object])),
    [slide.objects],
  );
  const selectedObjectIdSet = useMemo(
    () => new Set(selectedObjectIds),
    [selectedObjectIds],
  );
  const hiddenObjectIdSet = useMemo(
    () => new Set(hiddenObjectIds),
    [hiddenObjectIds],
  );
  const multiSelectionBounds = useMemo(() => {
    if (selectedObjectIds.length < 2) return null;
    const selectedBounds = slide.objects
      .filter((object) => selectedObjectIdSet.has(object.id))
      .map((object) => object.position ?? layout?.slots.find((slot) => slot.id === object.slotId)?.bounds)
      .filter((bounds): bounds is Rect => Boolean(bounds));
    if (selectedBounds.length < 2) return null;
    const left = Math.min(...selectedBounds.map((bounds) => bounds.x));
    const top = Math.min(...selectedBounds.map((bounds) => bounds.y));
    const right = Math.max(...selectedBounds.map((bounds) => bounds.x + bounds.width));
    const bottom = Math.max(...selectedBounds.map((bounds) => bounds.y + bounds.height));
    return { x: left, y: top, width: right - left, height: bottom - top };
  }, [layout?.slots, selectedObjectIdSet, selectedObjectIds.length, slide.objects]);
  useEffect(() => {
    if (!transitionStyle.animationName) setTransitionRunning(false);
  }, [transitionStyle.animationName]);
  useLayoutEffect(() => {
    const nextKeys: Record<string, string | number> = {};
    for (const [objectId, animationKey] of Object.entries(objectAnimationKeys)) {
      nextKeys[objectId] = animationKey;
      if (previousAnimationKeysRef.current[objectId] === animationKey) continue;
      const animationName = objectAnimationStyles[objectId]?.animationName;
      if (!animationName || animationName === 'none') continue;
      const content = animatedContentRefs.current.get(objectId);
      if (!content) continue;
      // Restart only the wrapper's CSS animation. Remounting this node would
      // also reload its image/video/model child exactly when the cue begins.
      for (const animation of content.getAnimations()) {
        if (!('animationName' in animation)) continue;
        animation.cancel();
        animation.play();
      }
    }
    previousAnimationKeysRef.current = nextKeys;
  }, [objectAnimationKeys, objectAnimationStyles]);
  useEffect(() => {
    const layer = transitionLayerRef.current;
    if (!layer) return undefined;
    const finishCancelledTransition = (event: AnimationEvent) => {
      if (event.target === layer) setTransitionRunning(false);
    };
    layer.addEventListener('animationcancel', finishCancelledTransition);
    return () => layer.removeEventListener('animationcancel', finishCancelledTransition);
  }, [scale]);
  const boundsFor = (object: Slide['objects'][number] | undefined, slot: Slot): Rect => {
    if (interaction && object?.id === interaction.objectId) return interaction.currentBounds;
    return object?.position ?? slot.bounds;
  };
  const workspaceBounds = useMemo(() => {
    if (!allowCanvasOverflow) return { minX: 0, minY: 0, maxX: MASTER.width, maxY: MASTER.height };
    const contentBounds = slide.objects.reduce((bounds, object) => {
      const slot = layout?.slots.find((candidate) => candidate.id === object.slotId);
      const position = interaction?.objectId === object.id
        ? interaction.currentBounds
        : object.position ?? slot?.bounds;
      if (!position) return bounds;
      return {
        minX: Math.min(bounds.minX, position.x),
        minY: Math.min(bounds.minY, position.y),
        maxX: Math.max(bounds.maxX, position.x + position.width),
        maxY: Math.max(bounds.maxY, position.y + position.height),
      };
    }, { minX: 0, minY: 0, maxX: MASTER.width, maxY: MASTER.height });
    const horizontalExtent = Math.max(MASTER.width / 2 - contentBounds.minX, contentBounds.maxX - MASTER.width / 2);
    const verticalExtent = Math.max(MASTER.height / 2 - contentBounds.minY, contentBounds.maxY - MASTER.height / 2);
    return {
      minX: MASTER.width / 2 - horizontalExtent,
      minY: MASTER.height / 2 - verticalExtent,
      maxX: MASTER.width / 2 + horizontalExtent,
      maxY: MASTER.height / 2 + verticalExtent,
    };
  }, [allowCanvasOverflow, interaction, layout?.slots, slide.objects]);
  const workspaceWidth = (workspaceBounds.maxX - workspaceBounds.minX) * scale;
  const workspaceHeight = (workspaceBounds.maxY - workspaceBounds.minY) * scale;
  const canvasNeedsScrolling = !immersiveViewport && (workspaceWidth > available.width + 0.5
    || workspaceHeight > available.height + 0.5);
  useLayoutEffect(() => {
    if (!allowCanvasOverflow || scale <= 0) return;
    const viewport = containerRef.current;
    if (!viewport) return;
    const previous = overflowOriginRef.current;
    viewport.scrollLeft += previous.minX * previous.scale - workspaceBounds.minX * scale;
    viewport.scrollTop += previous.minY * previous.scale - workspaceBounds.minY * scale;
    overflowOriginRef.current = { minX: workspaceBounds.minX, minY: workspaceBounds.minY, scale };
  }, [allowCanvasOverflow, scale, workspaceBounds.minX, workspaceBounds.minY]);
  useLayoutEffect(() => {
    if (previousZoomRef.current === zoom) return;
    previousZoomRef.current = zoom;
    const viewport = containerRef.current;
    if (!allowCanvasOverflow || !viewport || scale <= 0) return;
    const slideCenterX = (MASTER.width / 2 - workspaceBounds.minX) * scale;
    const slideCenterY = (MASTER.height / 2 - workspaceBounds.minY) * scale;
    viewport.scrollLeft = clamp(slideCenterX - viewport.clientWidth / 2, 0, viewport.scrollWidth - viewport.clientWidth);
    viewport.scrollTop = clamp(slideCenterY - viewport.clientHeight / 2, 0, viewport.scrollHeight - viewport.clientHeight);
  }, [allowCanvasOverflow, scale, workspaceBounds.minX, workspaceBounds.minY, zoom]);
  const rotationFor = (object: Slide['objects'][number] | undefined) =>
    interaction?.mode === 'rotate' && object?.id === interaction.objectId
      ? interaction.currentRotation ?? object.rotation ?? 0
      : object?.rotation ?? 0;
  const selectObject = (objectId: string, additive = false) => {
    onSelectObject?.(objectId, additive);
  };
  const selectObjectFromClick = (event: React.MouseEvent, objectId: string) => {
    if (!event.altKey) {
      selectObject(objectId, event.ctrlKey || event.metaKey || event.shiftKey);
      return;
    }
    const knownIds = new Set(slide.objects.map((object) => object.id));
    const stackedIds = [...new Set(document.elementsFromPoint(event.clientX, event.clientY)
      .map((element) => element.closest<HTMLElement>('[data-element-id]')?.dataset.elementId)
      .filter((id): id is string => Boolean(id && knownIds.has(id))))];
    if (stackedIds.length < 2) {
      selectObject(objectId);
      return;
    }
    const currentIndex = stackedIds.indexOf(objectId);
    selectObject(stackedIds[(currentIndex + 1 + stackedIds.length) % stackedIds.length]);
  };

  const slidePoint = (event: React.PointerEvent<HTMLElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: clamp(((event.clientX - rect.left) / Math.max(1, rect.width)) * MASTER.width, 0, MASTER.width),
      y: clamp(((event.clientY - rect.top) / Math.max(1, rect.height)) * MASTER.height, 0, MASTER.height),
    };
  };

  const beginMarqueeSelection = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!onSelectObjects || drawingEnabled || interactionOverlayEnabled || event.button !== 0) return;
    const target = event.target;
    if (target instanceof Element && target.closest('[data-element-id], [data-canvas-interactive="true"]')) return;
    const point = slidePoint(event);
    const next = { pointerId: event.pointerId, start: point, current: point, additive: event.ctrlKey || event.metaKey || event.shiftKey };
    marqueeSelectionRef.current = next;
    setMarqueeSelection(next);
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const updateMarqueeSelection = (event: React.PointerEvent<HTMLDivElement>) => {
    const current = marqueeSelectionRef.current;
    if (!current || current.pointerId !== event.pointerId) return;
    const next = { ...current, current: slidePoint(event) };
    marqueeSelectionRef.current = next;
    setMarqueeSelection(next);
  };

  const finishMarqueeSelection = (event: React.PointerEvent<HTMLDivElement>) => {
    const current = marqueeSelectionRef.current;
    if (!current || current.pointerId !== event.pointerId) return;
    const end = slidePoint(event);
    const left = Math.min(current.start.x, end.x);
    const top = Math.min(current.start.y, end.y);
    const right = Math.max(current.start.x, end.x);
    const bottom = Math.max(current.start.y, end.y);
    const dragged = Math.hypot(end.x - current.start.x, end.y - current.start.y) >= 8;
    if (dragged) {
      const enclosed = slide.objects.filter((object) => {
        const bounds = object.position ?? layout?.slots.find((slot) => slot.id === object.slotId)?.bounds;
        return bounds && bounds.x >= left && bounds.y >= top && bounds.x + bounds.width <= right && bounds.y + bounds.height <= bottom;
      }).map((object) => object.id);
      onSelectObjects?.(enclosed, current.additive);
      suppressCanvasClickRef.current = true;
    }
    marqueeSelectionRef.current = null;
    setMarqueeSelection(null);
    event.currentTarget.releasePointerCapture?.(event.pointerId);
  };

  useEffect(() => {
    let animationFrame = 0;
    let queuedPointer: { clientX: number; clientY: number; shiftKey: boolean } | null = null;
    const applyPointer = (clientX: number, clientY: number, shiftKey: boolean) => {
      const currentInteraction = interactionRef.current;
      const currentScale = scaleRef.current;
      if (!currentInteraction || currentScale <= 0) return;
      const deltaX = (clientX - currentInteraction.startClientX) / currentScale;
      const deltaY = (clientY - currentInteraction.startClientY) / currentScale;
      const start = currentInteraction.startBounds;
      const allowsOverflow = currentInteraction.allowsOverflow === true;
      let currentBounds: Rect;
      if (currentInteraction.mode === 'rotate') {
        const pointerAngle = Math.atan2(
          clientY - (currentInteraction.centerClientY ?? 0),
          clientX - (currentInteraction.centerClientX ?? 0),
        ) * 180 / Math.PI;
        const rotation = Math.round((currentInteraction.startRotation ?? 0) + pointerAngle - (currentInteraction.startPointerAngle ?? pointerAngle));
        const next = { ...currentInteraction, currentRotation: rotation };
        interactionRef.current = next;
        setInteraction(next);
        return;
      }
      if (currentInteraction.mode === 'move') {
        const maximumY = start.y + start.height > MASTER.height
          ? MASTER.height - 60
          : MASTER.height - start.height;
        currentBounds = {
          ...start,
          x: allowsOverflow ? Math.round(start.x + deltaX) : Math.round(clamp(start.x + deltaX, 0, MASTER.width - start.width)),
          y: allowsOverflow ? Math.round(start.y + deltaY) : Math.round(clamp(start.y + deltaY, 0, Math.max(0, maximumY))),
        };
      } else {
        const direction = currentInteraction.mode.replace('resize-', '');
        const north = direction.includes('n');
        const south = direction.includes('s');
        const east = direction.includes('e');
        const west = direction.includes('w');
        const right = start.x + start.width;
        const bottom = start.y + start.height;
        let x = west ? allowsOverflow ? Math.min(start.x + deltaX, right) : clamp(start.x + deltaX, 0, right - 80) : start.x;
        let y = north ? allowsOverflow ? Math.min(start.y + deltaY, bottom) : clamp(start.y + deltaY, 0, bottom - 60) : start.y;
        let width = west
          ? right - x
          : east ? clamp(start.width + deltaX, allowsOverflow ? 0 : 80, allowsOverflow ? Number.MAX_SAFE_INTEGER : MASTER.width - start.x) : start.width;
        let height = north
          ? bottom - y
          : south ? clamp(start.height + deltaY, allowsOverflow ? 0 : 60, allowsOverflow ? Number.MAX_SAFE_INTEGER : MASTER.height - start.y) : start.height;
        if (shiftKey && start.width > 0 && start.height > 0) {
          const horizontalScale = width / start.width;
          const verticalScale = height / start.height;
          const scaleFromHorizontal = east || west;
          const scaleFromVertical = north || south;
          const scaleFactor = scaleFromHorizontal && scaleFromVertical
            ? (Math.abs(horizontalScale - 1) >= Math.abs(verticalScale - 1) ? horizontalScale : verticalScale)
            : scaleFromHorizontal ? horizontalScale : verticalScale;
          const maximumWidth = allowsOverflow ? Number.MAX_SAFE_INTEGER : west ? right : MASTER.width - start.x;
          const maximumHeight = allowsOverflow ? Number.MAX_SAFE_INTEGER : north ? bottom : MASTER.height - start.y;
          const constrainedScale = clamp(scaleFactor, allowsOverflow ? 0 : Math.max(80 / start.width, 60 / start.height), Math.min(maximumWidth / start.width, maximumHeight / start.height));
          width = Math.round(start.width * constrainedScale);
          height = Math.round(start.height * constrainedScale);
          x = west ? right - width : east ? start.x : Math.round(start.x + (start.width - width) / 2);
          y = north ? bottom - height : south ? start.y : Math.round(start.y + (start.height - height) / 2);
        }
        currentBounds = {
          x: Math.round(x),
          y: Math.round(y),
          width: Math.round(width),
          height: Math.round(height),
        };
      }
      const next = { ...currentInteraction, currentBounds };
      interactionRef.current = next;
      setInteraction(next);
    };
    const move = (event: PointerEvent) => {
      if (interactionRef.current?.pointerId !== event.pointerId) return;
      queuedPointer = { clientX: event.clientX, clientY: event.clientY, shiftKey: event.shiftKey };
      if (animationFrame) return;
      animationFrame = window.requestAnimationFrame(() => {
        animationFrame = 0;
        const pointer = queuedPointer;
        queuedPointer = null;
        if (pointer) applyPointer(pointer.clientX, pointer.clientY, pointer.shiftKey);
      });
    };
    const finish = (event: PointerEvent) => {
      if (interactionRef.current?.pointerId !== event.pointerId) return;
      if (animationFrame) {
        window.cancelAnimationFrame(animationFrame);
        animationFrame = 0;
      }
      queuedPointer = null;
      applyPointer(event.clientX, event.clientY, event.shiftKey);
      const completed = interactionRef.current;
      if (completed?.mode === 'rotate')
        onChangeObjectRotationRef.current?.(completed.objectId, completed.currentRotation ?? completed.startRotation ?? 0);
      else if (completed) onChangeObjectBoundsRef.current?.(completed.objectId, completed.currentBounds);
      interactionRef.current = null;
      setInteraction(null);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', finish);
    window.addEventListener('pointercancel', finish);
    return () => {
      if (animationFrame) window.cancelAnimationFrame(animationFrame);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', finish);
      window.removeEventListener('pointercancel', finish);
    };
  }, []);

  const beginInteraction = (
    event: React.PointerEvent,
    objectId: string,
    mode: GeometryInteraction['mode'],
    bounds: Rect,
    locked = false,
  ) => {
    if (locked) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    const nextInteraction: GeometryInteraction = {
      pointerId: event.pointerId,
      objectId,
      allowsOverflow: allowCanvasOverflow,
      mode,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startBounds: bounds,
      currentBounds: bounds,
    };
    interactionRef.current = nextInteraction;
    setInteraction(nextInteraction);
  };

  const beginRotation = (
    event: React.PointerEvent,
    objectId: string,
    bounds: Rect,
    rotation: number,
    locked = false,
  ) => {
    if (locked || !onChangeObjectRotation) return;
    event.preventDefault();
    event.stopPropagation();
    const frame = (event.currentTarget.parentElement as HTMLElement | null)?.getBoundingClientRect();
    const centerClientX = frame ? frame.left + frame.width / 2 : event.clientX;
    const centerClientY = frame ? frame.top + frame.height / 2 : event.clientY;
    const startPointerAngle = Math.atan2(event.clientY - centerClientY, event.clientX - centerClientX) * 180 / Math.PI;
    const nextInteraction: GeometryInteraction = {
      pointerId: event.pointerId,
      objectId,
      mode: 'rotate',
      startClientX: event.clientX,
      startClientY: event.clientY,
      startBounds: bounds,
      currentBounds: bounds,
      startRotation: rotation,
      currentRotation: rotation,
      centerClientX,
      centerClientY,
      startPointerAngle,
    };
    interactionRef.current = nextInteraction;
    setInteraction(nextInteraction);
  };

  const queueDirectMove = (
    event: React.PointerEvent<Element>,
    objectId: string,
    bounds: Rect,
    locked = false,
  ) => {
    suppressClickAfterDragRef.current = false;
    if (locked || !onChangeObjectBounds || drawingEnabled || event.button !== 0) return;
    const target = event.target;
    if (
      target instanceof Element &&
      target.closest('img, image, button, a, input, textarea, select, iframe, video, audio, [contenteditable="true"], [data-canvas-interactive="true"]')
    ) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pendingMoveRef.current = {
      pointerId: event.pointerId,
      objectId,
      additive: event.ctrlKey || event.metaKey || event.shiftKey,
      startClientX: event.clientX,
      startClientY: event.clientY,
      bounds,
    };
    if (!pendingMoveRef.current.additive && objectId !== selectedObjectId && !selectedObjectIdSet.has(objectId)) {
      onSelectObject?.(objectId);
    }
  };

  useEffect(() => {
    const move = (event: PointerEvent) => {
      const pending = pendingMoveRef.current;
      const currentScale = scaleRef.current;
      const allowsOverflow = allowCanvasOverflowRef.current;
      if (!pending || pending.pointerId !== event.pointerId || currentScale <= 0) return;
      const movementX = event.clientX - pending.startClientX;
      const movementY = event.clientY - pending.startClientY;
      if (Math.hypot(movementX, movementY) < 6) return;
      event.preventDefault();
      const currentBounds = {
        ...pending.bounds,
        x: Math.round(allowsOverflow ? pending.bounds.x + movementX / currentScale : clamp(pending.bounds.x + movementX / currentScale, 0, MASTER.width - pending.bounds.width)),
        y: Math.round(allowsOverflow
          ? pending.bounds.y + movementY / currentScale
          : clamp(
            pending.bounds.y + movementY / currentScale,
            0,
            Math.max(0, pending.bounds.y + pending.bounds.height > MASTER.height ? MASTER.height - 60 : MASTER.height - pending.bounds.height),
          )),
      };
      if (pending.additive) onSelectObjectRef.current?.(pending.objectId, true);
      suppressClickAfterDragRef.current = true;
      const nextInteraction: GeometryInteraction = {
        pointerId: pending.pointerId,
        objectId: pending.objectId,
        allowsOverflow,
        mode: 'move',
        startClientX: pending.startClientX,
        startClientY: pending.startClientY,
        startBounds: pending.bounds,
        currentBounds,
      };
      interactionRef.current = nextInteraction;
      setInteraction(nextInteraction);
      pendingMoveRef.current = null;
    };
    const clear = (event: PointerEvent) => {
      if (pendingMoveRef.current?.pointerId === event.pointerId) pendingMoveRef.current = null;
    };
    window.addEventListener('pointermove', move, { passive: false });
    window.addEventListener('pointerup', clear);
    window.addEventListener('pointercancel', clear);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', clear);
      window.removeEventListener('pointercancel', clear);
    };
  }, []);

  const drawingPoint = (event: React.PointerEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: Math.round(((event.clientX - rect.left) / rect.width) * MASTER.width),
      y: Math.round(((event.clientY - rect.top) / rect.height) * MASTER.height),
    };
  };

  const eraseAt = (point: { x: number; y: number }) => {
    const radius = Math.max(24, drawingWidth * 3);
    const next = drawingStrokes.filter(
      (stroke) =>
        !stroke.points.some(
          (candidate) => Math.hypot(candidate.x - point.x, candidate.y - point.y) <= radius,
        ),
    );
    if (next.length !== drawingStrokes.length) onDrawingChange?.(next);
  };

  const eraseObjectAt = (point: { x: number; y: number }) => {
    const target = [...slide.objects]
      .sort((a, b) => (b.zIndex ?? 0) - (a.zIndex ?? 0))
      .find((object) => {
        if (object.locked) return false;
        const slot = layout?.slots.find((candidate) => candidate.id === object.slotId);
        if (!slot) return false;
        const bounds = boundsFor(object, slot);
        return point.x >= bounds.x && point.x <= bounds.x + bounds.width && point.y >= bounds.y && point.y <= bounds.y + bounds.height;
      });
    if (target) onRemoveObject?.(target.id);
  };

  const beginDrawing = (event: React.PointerEvent<SVGSVGElement>) => {
    if (!drawingEnabled) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = drawingPoint(event);
    setDrawingPointerActive(true);
    if (drawingTool === 'eraser') eraseAt(point);
    else if (drawingTool === 'object-eraser') eraseObjectAt(point);
    else if (drawingTool === 'laser') setLaserPoint(point);
    else {
      const stroke: AuthorDrawingStroke = {
        id: `stroke-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        color: drawingColor,
        width: drawingTool === 'highlighter' ? drawingWidth * 3 : drawingTool === 'pencil' ? Math.max(1, drawingWidth * 0.65) : drawingWidth,
        tool: drawingTool,
        opacity: drawingTool === 'highlighter' ? Math.min(drawingOpacity, 0.35) : drawingOpacity,
        points: [point],
      };
      currentStrokeRef.current = stroke;
      setCurrentStroke(stroke);
      onDrawingPreviewChange?.(stroke);
    }
  };

  const continueDrawing = (event: React.PointerEvent<SVGSVGElement>) => {
    if (!drawingPointerActive) return;
    const point = drawingPoint(event);
    if (drawingTool === 'eraser') eraseAt(point);
    else if (drawingTool === 'object-eraser') return;
    else if (drawingTool === 'laser') setLaserPoint(point);
    else {
      const stroke = currentStrokeRef.current;
      const next = stroke ? { ...stroke, points: [...stroke.points, point] } : null;
      currentStrokeRef.current = next;
      setCurrentStroke(next);
      onDrawingPreviewChange?.(next);
    }
  };

  const finishDrawing = (event: React.PointerEvent<SVGSVGElement>) => {
    if (!drawingPointerActive) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
    const completedStroke = currentStrokeRef.current;
    if (completedStroke?.points.length) onDrawingChange?.([...drawingStrokes, completedStroke]);
    onDrawingPreviewChange?.(null);
    currentStrokeRef.current = null;
    setCurrentStroke(null);
    setLaserPoint(null);
    setDrawingPointerActive(false);
  };

  return (
    <div
      ref={containerRef}
      className={`flex h-full min-h-[240px] w-full ${canvasNeedsScrolling ? 'items-start justify-start' : 'items-center justify-center'} ${transitionRunning ? 'overflow-hidden' : canvasNeedsScrolling ? 'overflow-auto' : 'overflow-hidden'} ${immersiveViewport || compactViewport ? 'rounded-none bg-transparent p-0' : 'rounded-xl bg-slate-200 p-2'}`}
      data-testid="slide-viewport"
    >
      {scale > 0 && (
        <div
          className="relative m-auto shrink-0"
          style={{
            width: workspaceWidth,
            height: workspaceHeight,
          }}
        >
        <div
          data-testid="slide-surface"
          className={`absolute left-0 top-0 bg-transparent [&_image]:cursor-default [&_img]:cursor-default ${allowCanvasOverflow ? 'overflow-visible' : 'overflow-hidden'}`}
          onPointerDown={beginMarqueeSelection}
          onPointerMove={updateMarqueeSelection}
          onPointerUp={finishMarqueeSelection}
          onPointerCancel={finishMarqueeSelection}
          onDragStartCapture={(event) => {
            if (event.target instanceof HTMLImageElement) event.preventDefault();
          }}
          onClick={(event) => {
            if (suppressClickAfterDragRef.current) {
              suppressClickAfterDragRef.current = false;
              event.preventDefault();
              return;
            }
            if (suppressCanvasClickRef.current) {
              suppressCanvasClickRef.current = false;
              return;
            }
            const target = event.target;
            if (target instanceof Element && target.closest('[data-element-id]')) return;
            const rect = event.currentTarget.getBoundingClientRect();
            onCanvasClick?.({
              x: Math.round(((event.clientX - rect.left) / rect.width) * MASTER.width),
              y: Math.round(((event.clientY - rect.top) / rect.height) * MASTER.height),
            });
            onClearSelection?.();
          }}
          onDoubleClick={(event) => {
            const target = event.target;
            if (target instanceof Element && target.closest('[data-element-id]')) return;
            const rect = event.currentTarget.getBoundingClientRect();
            onCanvasDoubleClick?.({
              x: Math.round(((event.clientX - rect.left) / rect.width) * MASTER.width),
              y: Math.round(((event.clientY - rect.top) / rect.height) * MASTER.height),
            });
          }}
          style={{
            left: -workspaceBounds.minX * scale,
            top: -workspaceBounds.minY * scale,
            width: MASTER.width,
            height: MASTER.height,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
          }}
        >
          <div
            ref={transitionLayerRef}
            data-testid="slide-transition-layer"
            className={`absolute inset-0 ${dynamicTransitionClass} ${allowCanvasOverflow ? 'overflow-visible' : 'overflow-hidden'}`}
            style={{ backgroundColor, ...transitionStyle }}
            onAnimationStart={(event) => {
              if (event.target === event.currentTarget) setTransitionRunning(true);
            }}
            onAnimationEnd={(event) => {
              if (event.target === event.currentTarget) setTransitionRunning(false);
            }}
          >
          <svg
            role="img"
            aria-label={layout ? `${layout.name} teaching slide preview` : 'Blank teaching screen'}
            viewBox={`0 0 ${MASTER.width} ${MASTER.height}`}
            width="100%"
            height="100%"
            className="absolute inset-0"
            data-scale={scale}
          >
            <rect width={MASTER.width} height={MASTER.height} fill={backgroundColor} />
            {backgroundImage?.url ? (
              <image
                aria-hidden="true"
                href={backgroundImage.url}
                x={(MASTER.width - MASTER.width * Math.max(1, Number(backgroundImage.scale) || 1)) / 2 + (Math.max(-100, Math.min(100, Number(backgroundImage.x) || 0)) / 100) * (MASTER.width / 2)}
                y={(MASTER.height - MASTER.height * Math.max(1, Number(backgroundImage.scale) || 1)) / 2 + (Math.max(-100, Math.min(100, Number(backgroundImage.y) || 0)) / 100) * (MASTER.height / 2)}
                width={MASTER.width * Math.max(1, Number(backgroundImage.scale) || 1)}
                height={MASTER.height * Math.max(1, Number(backgroundImage.scale) || 1)}
                opacity={Number.isFinite(Number(backgroundImage.opacity)) ? Math.max(0, Math.min(1, Number(backgroundImage.opacity))) : 1}
                preserveAspectRatio={`xMidYMid ${backgroundImage.fit === 'contain' ? 'meet' : 'slice'}`}
              />
            ) : null}
            {showGuides && (
              <>
                <rect
                  x={MASTER.safeMargin}
                  y={MASTER.safeMargin}
                  width={MASTER.width - 2 * MASTER.safeMargin}
                  height={MASTER.height - 2 * MASTER.safeMargin}
                  fill="none"
                  stroke="#d18f12"
                  strokeWidth="3"
                  strokeDasharray="12 10"
                />
                <rect
                  {...MASTER.header}
                  fill="none"
                  stroke="#65a3d4"
                  strokeWidth="2"
                  strokeDasharray="8 7"
                />
                <rect
                  {...MASTER.content}
                  fill="none"
                  stroke="#65a3d4"
                  strokeWidth="2"
                  strokeDasharray="8 7"
                />
              </>
            )}
            {(layout?.slots ?? []).map((field) => {
              const object = objectsBySlotId.get(field.id);
              const selectedEmptySlot = !object && field.id === selectedSlotId;
              if (!showGuides && !object && !onSelectSlot) return null;
              const bounds = boundsFor(object, field);
              const renderedField = { ...field, bounds };
              const tone = colors[object?.type ?? field.allowed[0]] ?? colors.text;
              const objectSelected = Boolean(!selectionChromeHidden && object && (object.id === selectedObjectId || selectedObjectIdSet.has(object.id)));
              const selectedWithoutBorder = Boolean(objectSelected && !hasVisibleObjectBorder(object));
              const objectMoving = Boolean(object && interaction?.objectId === object.id && interaction.mode === 'move');
              const canMoveObject = Boolean(object && onChangeObjectBounds && !drawingEnabled && !object.locked);
              const dynamicIndex = object ? slide.objects.findIndex((candidate) => candidate.id === object.id) : -1;
              // Resource overlays (3D, video, protected images, and packages) own
              // their complete visual surface. Rendering the legacy SVG image URL
              // underneath a transparent overlay exposes the browser's broken-image
              // placeholder when that URL is not an actual image.
              const isImage = object
                && ['visual', 'media'].includes(object.type)
                && object.url
                && !objectOverlays[object.id];
              const animation = object?.animation;
              const animateSvgObject = object && !objectOverlays[object.id];
              return (
                <g
                  key={field.id}
                  data-slot={field.id}
                  data-element-id={object?.id}
                  data-transition-content={object && !objectOverlays[object.id] ? 'true' : undefined}
                  data-transition-ready={object && hiddenObjectIdSet.has(object.id) ? 'false' : 'true'}
                  transform={object ? `rotate(${rotationFor(object)} ${bounds.x + bounds.width / 2} ${bounds.y + bounds.height / 2})` : undefined}
                  role={object ? 'button' : undefined}
                  tabIndex={object ? 0 : undefined}
                  onClick={(event) => {
                    event.stopPropagation();
                    if (object) selectObjectFromClick(event, object.id);
                    else onSelectSlot?.(field.id);
                  }}
                  onClickCapture={(event) => {
                    if (!suppressClickAfterDragRef.current) return;
                    suppressClickAfterDragRef.current = false;
                    event.preventDefault();
                    event.stopPropagation();
                  }}
                  onPointerDownCapture={(event) => {
                    const target = event.target;
                    const shapeOutline = target instanceof Element ? target.closest('[data-object-shape-outline]') : null;
                    if (shapeOutline && object) {
                      queueDirectMove(event, object.id, bounds, object.locked);
                      return;
                    }
                    if (target instanceof Element && target.closest('[data-object-move-edge], button, a, input, textarea, select, iframe, video, audio, [contenteditable="true"], [data-canvas-interactive="true"]')) return;
                    if (object && event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && object.id !== selectedObjectId && !selectedObjectIdSet.has(object.id))
                      selectObject(object.id);
                  }}
                  onPointerDown={(event) => object && queueDirectMove(event, object.id, bounds, object.locked)}
                  onKeyDown={(event) => {
                    if (object && (event.key === 'Enter' || event.key === ' '))
                      selectObject(object.id);
                  }}
                  className={`${!object && onSelectSlot ? 'cursor-pointer' : ''} ${animateSvgObject ? studioAnimationClass(String(animation?.effect || 'none')) : ''}`}
                  style={
                    animateSvgObject
                      ? {
                          animationDuration: `${Number(animation?.duration) || 0.8}s`,
                          animationDelay: `${Number(animation?.delay) || 0}s`,
                          animationFillMode: 'both',
                          '--studio-dynamic-delay': `${Math.max(0, dynamicIndex) * 55}ms`,
                        }
                      : undefined
                  }
                >
                  {!objectOverlays[object?.id ?? ''] && (
                    <rect
                      {...bounds}
                      data-selection-chrome={objectSelected || selectedEmptySlot ? 'true' : undefined}
                      rx={field.region === 'footer' ? 12 : 22}
                      fill={!object && !showGuides ? selectedEmptySlot ? '#dbeafe55' : 'transparent' : object?.backgroundColor ?? tone.fill}
                      stroke={selectedEmptySlot ? '#2563eb' : !object && !showGuides ? 'transparent' : objectSelected ? '#1d4ed8' : object?.borderColor ?? tone.stroke}
                      strokeWidth={objectSelected || selectedEmptySlot ? 8 : Math.max(0, object?.borderWidth ?? 1) * 3}
                      strokeDasharray={selectedWithoutBorder ? '14 10' : undefined}
                    />
                  )}
                  {isImage && (
                    <image
                      href={object.url}
                      x={bounds.x + 12}
                      y={bounds.y + 12}
                      width={bounds.width - 24}
                      height={bounds.height - (object.caption ? 70 : 24)}
                      preserveAspectRatio="none"
                    >
                      <title>{object.altText || object.text || field.label}</title>
                    </image>
                  )}
                  {object && Boolean(object.text) && !isImage && !objectOverlays[object.id] && (
                    <FittedText
                      slot={renderedField}
                      text={object.text}
                      ink={tone.ink}
                    />
                  )}
                  {isImage && object.caption && (
                    <text
                      x={bounds.x + 24}
                      y={bounds.y + bounds.height - 22}
                      fontSize="25"
                      fill="#334155"
                    >
                      {object.caption}
                    </text>
                  )}
                  {showGuides && !object && (
                    <text
                      x={bounds.x + 14}
                      y={bounds.y + bounds.height - 18}
                      fontSize="20"
                      fill="#64748b"
                    >
                      {field.label}
                    </text>
                  )}
                  {object && canMoveObject && !objectOverlays[object.id] ? (
                    <rect
                      data-object-move-edge="true"
                      {...bounds}
                      fill="none"
                      stroke="transparent"
                      strokeWidth={Math.max(12 / scale, 1)}
                      pointerEvents="stroke"
                      className={objectMoving ? 'cursor-grabbing' : 'cursor-move'}
                      onPointerDown={(event) => {
                        event.stopPropagation();
                        queueDirectMove(event, object.id, bounds, object.locked);
                      }}
                    />
                  ) : null}
                </g>
              );
            })}
            {errors.length > 0 && (
              <text x="90" y="1060" fill="#b91c1c" fontSize="22">
                Layout validation: {errors.join('; ')}
              </text>
            )}
          </svg>
          {marqueeSelection ? (
            <div
              className="pointer-events-none absolute z-[25] border-2 border-blue-600 bg-blue-400/15"
              style={{
                left: Math.min(marqueeSelection.start.x, marqueeSelection.current.x),
                top: Math.min(marqueeSelection.start.y, marqueeSelection.current.y),
                width: Math.abs(marqueeSelection.current.x - marqueeSelection.start.x),
                height: Math.abs(marqueeSelection.current.y - marqueeSelection.start.y),
              }}
              aria-hidden="true"
            />
          ) : null}
          {(layout?.slots ?? []).map((slot) => {
            const object = objectsBySlotId.get(slot.id);
            const overlay = object ? objectOverlays[object.id] : null;
            if (!object || !overlay) return null;
            const bounds = boundsFor(object, slot);
            const selected = !selectionChromeHidden && (object.id === selectedObjectId || selectedObjectIdSet.has(object.id));
            const selectedWithoutBorder = selected && !hasVisibleObjectBorder(object);
            const textEditorOutline = showTextEditorOutlines && textObjectTypes.has(object.type) &&
              (selected || object.text.trim().length === 0);
            const objectMoving = interaction?.objectId === object.id && interaction.mode === 'move';
            const canMoveObject = object.type !== 'shape' && onChangeObjectBounds && !drawingEnabled && !object.locked;
            const hiddenUntilReady = hiddenObjectIdSet.has(object.id);
            return (
              <div
                key={`overlay-${object.id}`}
                data-element-id={object.id}
                data-transition-content="true"
                data-transition-ready={hiddenUntilReady ? 'false' : 'true'}
                data-selection-chrome={selected ? 'true' : undefined}
                onClickCapture={(event) => {
                  if (!suppressClickAfterDragRef.current) return;
                  suppressClickAfterDragRef.current = false;
                  event.preventDefault();
                  event.stopPropagation();
                }}
                onClick={(event) => {
                  event.stopPropagation();
                  selectObjectFromClick(event, object.id);
                }}
                onPointerDownCapture={(event) => {
                  const target = event.target;
                  const shapeOutline = target instanceof Element ? target.closest('[data-object-shape-outline]') : null;
                  if (shapeOutline) {
                    queueDirectMove(event, object.id, bounds, object.locked);
                    return;
                  }
                  if (target instanceof Element && target.closest('[data-object-move-edge], button, a, input, textarea, select, iframe, video, audio, [contenteditable="true"], [data-canvas-interactive="true"]')) return;
                  if (!selectionChromeHidden) queueDirectMove(event, object.id, bounds, object.locked);
                  if (event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && object.id !== selectedObjectId && !selectedObjectIdSet.has(object.id))
                    selectObject(object.id);
                }}
                className={`absolute touch-none overflow-visible rounded-md border-solid ${canMoveObject && !selectionChromeHidden ? 'cursor-move' : ''} ${textEditorOutline ? `outline outline-2 outline-dotted ${selected ? 'outline-blue-600' : 'outline-slate-400'}` : selected ? selectedWithoutBorder ? 'border-2 border-dashed border-blue-600' : 'border-2 border-solid border-blue-700' : ''}`}
                style={{
                  left: `${(bounds.x / MASTER.width) * 100}%`,
                  top: `${(bounds.y / MASTER.height) * 100}%`,
                  width: `${(bounds.width / MASTER.width) * 100}%`,
                  height: `${(bounds.height / MASTER.height) * 100}%`,
                  zIndex: object.zIndex,
                  rotate: `${rotationFor(object)}deg`,
                  visibility: hiddenUntilReady ? 'hidden' : undefined,
                  pointerEvents: hiddenUntilReady ? 'none' : undefined,
                  '--studio-dynamic-delay': `${Math.max(0, slide.objects.findIndex((candidate) => candidate.id === object.id)) * 55}ms`,
                }}
                aria-hidden={hiddenUntilReady || undefined}
              >
                <div
                  data-animated-content-for={object.id}
                  ref={(node) => {
                    if (node) animatedContentRefs.current.set(object.id, node);
                    else animatedContentRefs.current.delete(object.id);
                  }}
                  className={`h-full w-full rounded-md border-solid ${object.id === overflowVisibleForObjectId || allowCanvasOverflow && textObjectTypes.has(object.type) ? 'overflow-visible' : 'overflow-hidden'}`}
                  style={{
                    backgroundColor: object.backgroundColor,
                    borderColor: object.borderColor ?? 'transparent',
                    borderWidth: Math.max(0, object.borderWidth ?? 1),
                    ...objectAnimationStyles[object.id],
                  }}
                >
                  {overlay}
                </div>
                {canMoveObject ? (
                  <>
                    <div
                      data-object-move-edge="true"
                      aria-hidden="true"
                      onPointerDown={(event) => { event.stopPropagation(); queueDirectMove(event, object.id, bounds, object.locked); }}
                      className={`absolute inset-x-0 top-0 z-10 h-[10px] touch-none ${objectMoving ? 'cursor-grabbing' : 'cursor-move'}`}
                    />
                    <div
                      data-object-move-edge="true"
                      aria-hidden="true"
                      onPointerDown={(event) => { event.stopPropagation(); queueDirectMove(event, object.id, bounds, object.locked); }}
                      className={`absolute inset-x-0 bottom-0 z-10 h-[10px] touch-none ${objectMoving ? 'cursor-grabbing' : 'cursor-move'}`}
                    />
                    <div
                      data-object-move-edge="true"
                      aria-hidden="true"
                      onPointerDown={(event) => { event.stopPropagation(); queueDirectMove(event, object.id, bounds, object.locked); }}
                      className={`absolute inset-y-0 left-0 z-10 w-[10px] touch-none ${objectMoving ? 'cursor-grabbing' : 'cursor-move'}`}
                    />
                    <div
                      data-object-move-edge="true"
                      aria-hidden="true"
                      onPointerDown={(event) => { event.stopPropagation(); queueDirectMove(event, object.id, bounds, object.locked); }}
                      className={`absolute inset-y-0 right-0 z-10 w-[10px] touch-none ${objectMoving ? 'cursor-grabbing' : 'cursor-move'}`}
                    />
                  </>
                ) : null}
              </div>
            );
          })}
          {canvasOverlay}
          <svg
            viewBox={`0 0 ${MASTER.width} ${MASTER.height}`}
            className={`absolute inset-0 h-full w-full touch-none ${drawingEnabled ? 'z-[70] cursor-crosshair' : `z-10 ${interactionOverlayEnabled ? 'cursor-none' : 'pointer-events-none'}`}`}
            onPointerDown={beginDrawing}
            onPointerMove={continueDrawing}
            onPointerUp={finishDrawing}
            onPointerCancel={finishDrawing}
            aria-label="Authored drawing layer"
          >
            {fixedDrawingStrokes.map((stroke) => <DrawingStrokeMark key={`fixed-${stroke.id}`} keyPrefix="fixed-" stroke={stroke} />)}
            {[...drawingStrokes, ...(currentStroke ? [currentStroke] : [])].map((stroke) => <DrawingStrokeMark key={stroke.id} stroke={stroke} />)}
            {laserPoint ? <g pointerEvents="none"><circle cx={laserPoint.x} cy={laserPoint.y} r={Math.max(18, drawingWidth * 2.5)} fill={drawingColor} opacity={0.2} /><circle cx={laserPoint.x} cy={laserPoint.y} r={Math.max(6, drawingWidth)} fill={drawingColor} opacity={0.95} /></g> : null}
          </svg>
          {!selectionChromeHidden && multiSelectionBounds ? (
            <div
              className="pointer-events-none absolute z-[19] border-2 border-dashed border-blue-700"
              style={{
                left: multiSelectionBounds.x,
                top: multiSelectionBounds.y,
                width: multiSelectionBounds.width,
                height: multiSelectionBounds.height,
              }}
              aria-label={`${selectedObjectIds.length} elements selected`}
            />
          ) : null}
          {!selectionChromeHidden && !drawingEnabled &&
            onChangeObjectBounds &&
            (layout?.slots ?? []).map((slot) => {
              const object = objectsBySlotId.get(slot.id);
              if (!object || object.id !== selectedObjectId) return null;
              if (hiddenObjectIdSet.has(object.id)) return null;
              if (object.id === geometryControlsHiddenForObjectId) return null;
              if (object.locked) return null;
              const bounds = boundsFor(object, slot);
              return (
                <div
                  key={`controls-${object.id}`}
                  data-element-id={object.id}
                  data-selection-chrome="true"
                  className="pointer-events-none absolute z-20"
                  style={{
                    left: `${(bounds.x / MASTER.width) * 100}%`,
                    top: `${(bounds.y / MASTER.height) * 100}%`,
                    width: `${(bounds.width / MASTER.width) * 100}%`,
                    height: `${(bounds.height / MASTER.height) * 100}%`,
                    rotate: `${rotationFor(object)}deg`,
                  }}
                >
                  <button
                    type="button"
                    onPointerDown={(event) => beginInteraction(event, object.id, 'move', bounds, object.locked)}
                        className="pointer-events-auto absolute -top-11 left-1/2 flex h-11 w-11 touch-none min-h-11 min-w-11 -translate-x-1/2 select-none items-center justify-center bg-transparent p-0 text-blue-700"
                    title="Drag to move element"
                    aria-label="Drag to move element"
                  >
                    <span className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-blue-700 bg-white shadow-sm">
                      <MoveIcon size={12} aria-hidden="true" />
                    </span>
                  </button>
                  <button
                    type="button"
                    onPointerDown={(event) => beginRotation(event, object.id, bounds, rotationFor(object), object.locked)}
                    className="pointer-events-auto absolute -right-11 -top-11 flex h-11 w-11 touch-none select-none items-center justify-center bg-transparent p-0 text-blue-700"
                    title="Rotate element"
                    aria-label="Rotate element"
                  >
                    <span className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-blue-700 bg-white shadow-sm"><RotateCw size={13} /></span>
                  </button>
                  {([
                    ['resize-nw', 'left-0 top-0 -translate-x-1/2 -translate-y-1/2 cursor-nwse-resize'],
                    ['resize-n', 'left-1/2 top-0 -translate-x-1/2 -translate-y-1/2 cursor-ns-resize'],
                    ['resize-ne', 'right-0 top-0 translate-x-1/2 -translate-y-1/2 cursor-nesw-resize'],
                    ['resize-e', 'right-0 top-1/2 translate-x-1/2 -translate-y-1/2 cursor-ew-resize'],
                    ['resize-se', 'bottom-0 right-0 translate-x-1/2 translate-y-1/2 cursor-nwse-resize'],
                    ['resize-s', 'bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2 cursor-ns-resize'],
                    ['resize-sw', 'bottom-0 left-0 -translate-x-1/2 translate-y-1/2 cursor-nesw-resize'],
                    ['resize-w', 'left-0 top-1/2 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize'],
                  ] as const).map(([mode, position]) => (
                    <button
                      key={mode}
                      type="button"
                      onPointerDown={(event) => beginInteraction(event, object.id, mode, bounds, object.locked)}
                          className={`pointer-events-auto absolute min-h-11 min-w-11 touch-none h-11 w-11 select-none bg-transparent p-0 ${position} after:absolute after:left-1/2 after:top-1/2 after:h-3 after:w-3 after:-translate-x-1/2 after:-translate-y-1/2 after:rounded-sm after:border-2 after:border-blue-700 after:bg-white after:shadow-sm after:content-['']`}
                      title={`Resize element ${mode.replace('resize-', '')}`}
                      aria-label={`Resize element ${mode.replace('resize-', '')}`}
                    />
                  ))}
                </div>
              );
            })}
          </div>
        </div>
        </div>
      )}
    </div>
  );
}
