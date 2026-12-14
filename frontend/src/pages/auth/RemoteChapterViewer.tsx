import { useEffect, useRef, useState, type PointerEvent, type WheelEvent } from 'react';
import type { AiClassroomExam, AiClassroomSubject } from './aiClassroomCatalog';

type Props = { exam: AiClassroomExam; subject: AiClassroomSubject; chapterId: string };
type Session = { token: string; width: number; height: number };
type Rect = { x: number; y: number; width: number; height: number };
type RemoteSelect = Rect & { index: number; id: string; title: string; value: string; options: { value: string; label: string }[] };
type Controls = { selects: RemoteSelect[]; fullscreen: Rect[] };
const serviceUrl = (import.meta.env.VITE_AI_CLASSROOM_BROWSER_URL || (import.meta.env.DEV ? 'http://localhost:18080' : '')).replace(/\/$/, '');
const clickerKeys = new Set(['ArrowRight', 'ArrowDown', 'PageDown', 'Enter', ' ', 'Spacebar', 'Right', 'Down', 'MediaTrackNext', 'n', 'N', 'ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace', 'Left', 'Up', 'MediaTrackPrevious', 'p', 'P']);
const normalizedKey: Record<string, string> = { ' ': 'Space', Spacebar: 'Space', Right: 'ArrowRight', Left: 'ArrowLeft', Up: 'ArrowUp', Down: 'ArrowDown', MediaTrackNext: 'PageDown', MediaTrackPrevious: 'PageUp' };

export default function RemoteChapterViewer({ exam, subject, chapterId }: Props) {
  const [session, setSession] = useState<Session | null>(null);
  const [frame, setFrame] = useState<string | null>(null);
  const [controls, setControls] = useState<Controls>({ selects: [], fullscreen: [] });
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [viewSize, setViewSize] = useState({ width: 0, height: 0 });
  const [error, setError] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const inputQueue = useRef<Promise<unknown>>(Promise.resolve());
  const lastMove = useRef(0);

  useEffect(() => {
    const update = () => setIsFullscreen(document.fullscreenElement === rootRef.current);
    document.addEventListener('fullscreenchange', update);
    return () => document.removeEventListener('fullscreenchange', update);
  }, []);

  const viewerReady = Boolean(session && frame);
  useEffect(() => {
    if (!viewerReady || !rootRef.current) return;
    const observer = new ResizeObserver(([entry]) => setViewSize({ width: entry.contentRect.width, height: entry.contentRect.height }));
    observer.observe(rootRef.current);
    return () => observer.disconnect();
  }, [viewerReady]);

  useEffect(() => {
    if (!session) return;
    const handleKey = (event: globalThis.KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target;
      if (target instanceof Element && target.closest('input, textarea, button, a, [contenteditable="true"]')) return;
      if (target instanceof Element && target.closest('select') && !['PageDown', 'PageUp'].includes(event.key)) return;
      if (event.key === 'Escape' && isFullscreen) return;
      if (!clickerKeys.has(event.key) && document.activeElement !== rootRef.current) return;
      event.preventDefault();
      if (event.key.length === 1 && !clickerKeys.has(event.key)) send({ type: 'text', text: event.key });
      else send({ type: 'key', key: normalizedKey[event.key] || event.key });
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [session, isFullscreen]);

  useEffect(() => {
    if (!serviceUrl) return;
    let cancelled = false;
    let created: Session | null = null;
    let frameTimer: number | undefined;
    let controlsTimer: number | undefined;
    let streamTimer: number | undefined;
    let stream: WebSocket | null = null;
    let fallbackStarted = false;
    let previousFrame: string | null = null;
    const run = async () => {
      try {
        const response = await fetch(`${serviceUrl}/sessions`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ exam, subject, chapterId }) });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Unable to open chapter.');
        if (cancelled) { void fetch(`${serviceUrl}/sessions/${data.token}`, { method: 'DELETE', keepalive: true }); return; }
        created = data as Session;
        setSession(created);
        const refreshControls = async () => {
          if (cancelled || !created) return;
          try {
            const result = await fetch(`${serviceUrl}/sessions/${created.token}/controls`, { cache: 'no-store' });
            if (result.ok && !cancelled) setControls(await result.json() as Controls);
          } catch { /* Frame polling reports connection failures. */ }
          if (!cancelled) controlsTimer = window.setTimeout(refreshControls, 600);
        };
        const refreshFrame = async () => {
          if (cancelled || !created) return;
          try {
            const image = await fetch(`${serviceUrl}/sessions/${created.token}/frame`, { cache: 'no-store' });
            if (!image.ok) throw new Error('The classroom session ended.');
            const url = URL.createObjectURL(await image.blob());
            if (cancelled) { URL.revokeObjectURL(url); return; }
            setFrame(url);
            if (previousFrame) { const stale = previousFrame; window.setTimeout(() => URL.revokeObjectURL(stale), 1000); }
            previousFrame = url;
            frameTimer = window.setTimeout(refreshFrame, 100);
          } catch (cause) { if (!cancelled) setError(cause instanceof Error ? cause.message : 'Unable to load the classroom view.'); }
        };
        const startPolling = () => {
          if (cancelled || fallbackStarted) return;
          fallbackStarted = true;
          void refreshFrame();
        };
        void refreshControls();
        try {
          stream = new WebSocket(`${serviceUrl.replace(/^http/, 'ws')}/sessions/${created.token}/stream`);
          stream.binaryType = 'blob';
          streamTimer = window.setTimeout(() => stream?.close(), 3000);
          stream.onmessage = (event) => {
            if (cancelled) return;
            if (streamTimer) window.clearTimeout(streamTimer);
            const url = URL.createObjectURL(event.data as Blob);
            setFrame(url);
            if (previousFrame) { const stale = previousFrame; window.setTimeout(() => URL.revokeObjectURL(stale), 1000); }
            previousFrame = url;
          };
          stream.onerror = () => stream?.close();
          stream.onclose = startPolling;
        } catch { startPolling(); }
      } catch (cause) { if (!cancelled) setError(cause instanceof Error ? cause.message : 'Unable to open chapter.'); }
    };
    void run();
    return () => {
      cancelled = true;
      if (frameTimer) window.clearTimeout(frameTimer);
      if (controlsTimer) window.clearTimeout(controlsTimer);
      if (streamTimer) window.clearTimeout(streamTimer);
      stream?.close();
      if (previousFrame) URL.revokeObjectURL(previousFrame);
      if (created) void fetch(`${serviceUrl}/sessions/${created.token}`, { method: 'DELETE', keepalive: true });
    };
  }, [exam, subject, chapterId]);

  const send = (payload: object) => {
    if (!session) return;
    const url = `${serviceUrl}/sessions/${session.token}/input`;
    inputQueue.current = inputQueue.current.catch(() => {}).then(() => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })).catch(() => {});
  };
  const coordinates = (event: PointerEvent<HTMLDivElement>) => {
    const box = imageRef.current!.getBoundingClientRect();
    return { x: Math.max(0, Math.min(session!.width, Math.round((event.clientX - box.left) * session!.width / box.width))), y: Math.max(0, Math.min(session!.height, Math.round((event.clientY - box.top) * session!.height / box.height))) };
  };
  const handleWheel = (event: WheelEvent<HTMLDivElement>) => { if (session) { event.preventDefault(); send({ type: 'wheel', deltaY: event.deltaY }); } };
  const toggleFullscreen = () => { if (document.fullscreenElement === rootRef.current) void document.exitFullscreen(); else void rootRef.current?.requestFullscreen(); };
  const position = (rect: Rect) => ({ left: `${rect.x / session!.width * 100}%`, top: `${rect.y / session!.height * 100}%`, width: `${rect.width / session!.width * 100}%`, height: `${rect.height / session!.height * 100}%` });

  if (!serviceUrl) return <p className="text-slate-600">The protected classroom viewer is being connected to its browser service.</p>;
  if (error) return <p role="alert" className="text-red-700">{error}</p>;
  if (!session || !frame) return <p role="status" className="text-slate-600">Starting your interactive classroom session…</p>;
  return <div ref={rootRef} tabIndex={0} className="relative grid h-full w-full place-items-center overflow-hidden rounded-xl bg-slate-950 outline-none">
    <div className="relative" style={{ aspectRatio: `${session.width}/${session.height}`, width: viewSize.width && viewSize.height ? `${Math.min(viewSize.width, viewSize.height * session.width / session.height)}px` : '100%' }}
      onPointerDown={(event) => { rootRef.current?.focus(); event.currentTarget.setPointerCapture(event.pointerId); send({ type: 'down', ...coordinates(event) }); }}
      onPointerUp={(event) => { send({ type: 'up', ...coordinates(event) }); event.currentTarget.releasePointerCapture(event.pointerId); }}
      onPointerMove={(event) => { if (Date.now() - lastMove.current < 60) return; lastMove.current = Date.now(); send({ type: 'move', ...coordinates(event) }); }} onWheel={handleWheel}>
      <img ref={imageRef} src={frame} alt="Live interactive chapter display" draggable={false} className="block h-full w-full select-none" />
      {controls.selects.map((control) => <select key={control.index} aria-label={control.title || control.id || 'Chapter option'} value={control.value}
        onPointerDown={(event) => event.stopPropagation()} onPointerUp={(event) => event.stopPropagation()} onPointerMove={(event) => event.stopPropagation()}
        onChange={(event) => { send({ type: 'select', index: control.index, value: event.target.value }); setControls((current) => ({ ...current, selects: current.selects.map((item) => item.index === control.index ? { ...item, value: event.target.value } : item) })); rootRef.current?.focus(); }}
        className="absolute z-10 cursor-pointer appearance-none border-0 bg-transparent text-transparent outline-none focus-visible:ring-2 focus-visible:ring-cyan-400" style={position(control)}>
        {control.options.map((option) => <option key={option.value} value={option.value} className="bg-white text-slate-950">{option.label}</option>)}
      </select>)}
      {controls.fullscreen.map((rect, index) => <button key={index} type="button" aria-label={isFullscreen ? 'Exit classroom fullscreen' : 'Expand classroom to fullscreen'} title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'} style={position(rect)} className="absolute z-10 cursor-pointer bg-transparent"
        onPointerDown={(event) => event.stopPropagation()} onPointerUp={(event) => event.stopPropagation()} onClick={(event) => { event.stopPropagation(); toggleFullscreen(); rootRef.current?.focus(); }} />)}
    </div>
  </div>;
}
