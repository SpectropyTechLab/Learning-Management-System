import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  FileArchive,
  LoaderCircle,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  commitSimulationBulkImport,
  preflightSimulationBulkImport,
  simulationBulkImportError,
  type SimulationBulkAction,
  type SimulationBulkPlanItem,
  type SimulationBulkPreflight,
  type SimulationBulkResult,
} from '../api/studioSimulationBulkImportApi';

type RowState = SimulationBulkPlanItem & { unresolved: boolean };
type Props = {
  sessionId: number;
  onClose: () => void;
  onImported: (result: SimulationBulkResult) => Promise<void> | void;
};

const bytes = (value: number) => value >= 1024 * 1024
  ? `${(value / (1024 * 1024)).toFixed(1)} MB`
  : `${Math.max(1, Math.round(value / 1024))} KB`;
const IMPORT_BATCH_SIZE = 8;
const combineResults = (batches: SimulationBulkResult[]): SimulationBulkResult => ({
  schema: 'spectropy.simulation-bulk-result.v1',
  imported: batches.flatMap((batch) => batch.imported),
  counts: {
    simulations: batches.reduce((count, batch) => count + batch.counts.simulations, 0),
    existing_screens_updated: batches.reduce((count, batch) => count + batch.counts.existing_screens_updated, 0),
    screens_created: batches.reduce((count, batch) => count + batch.counts.screens_created, 0),
    resources_created: batches.reduce((count, batch) => count + batch.counts.resources_created, 0),
  },
});

export default function SimulationBulkImportDialog({ sessionId, onClose, onImported }: Props) {
  const [file, setFile] = useState<File | null>(null);
  const [preflight, setPreflight] = useState<SimulationBulkPreflight | null>(null);
  const [rows, setRows] = useState<Record<string, RowState>>({});
  const [busy, setBusy] = useState<'analyzing' | 'importing' | null>(null);
  const [error, setError] = useState('');
  const [result, setResult] = useState<SimulationBulkResult | null>(null);
  const [importProgress, setImportProgress] = useState({ completed: 0, total: 0 });
  const abortRef = useRef<AbortController | null>(null);
  const approveAllRef = useRef<HTMLInputElement | null>(null);
  useEffect(() => () => abortRef.current?.abort(), []);

  const analyze = async (nextFile: File) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setFile(nextFile);
    setPreflight(null);
    setResult(null);
    setImportProgress({ completed: 0, total: 0 });
    setError('');
    setBusy('analyzing');
    try {
      const next = await preflightSimulationBulkImport(sessionId, nextFile, controller.signal);
      setPreflight(next);
      setRows(Object.fromEntries(next.simulations.map((simulation) => {
        const invalid = simulation.status === 'error';
        const action = invalid ? 'skip' : simulation.suggested_action === 'choose'
          ? 'skip'
          : simulation.suggested_action;
        return [simulation.id, {
          candidate_id: simulation.id,
          target_screen_id: simulation.suggested_screen_id,
          action: action as SimulationBulkAction,
          approve_unverified: false,
          unresolved: !invalid && simulation.suggested_action === 'choose',
        }];
      })));
    } catch (requestError) {
      if (!controller.signal.aborted) setError(simulationBulkImportError(requestError));
    } finally {
      if (!controller.signal.aborted) setBusy(null);
    }
  };

  const updateRow = (id: string, update: Partial<RowState>) => {
    setRows((current) => current[id] ? ({
      ...current,
      [id]: {
        ...current[id],
        ...update,
        approve_unverified: update.action === 'skip' ? false : update.approve_unverified ?? current[id].approve_unverified,
        unresolved: false,
      },
    }) : current);
  };

  const approvableIds = useMemo(() => preflight?.simulations
    .filter((simulation) => simulation.needs_approval && simulation.status !== 'error' && rows[simulation.id]?.action !== 'skip')
    .map((simulation) => simulation.id) || [], [preflight, rows]);
  const approvedCount = approvableIds.filter((id) => rows[id]?.approve_unverified).length;
  useEffect(() => {
    if (approveAllRef.current) approveAllRef.current.indeterminate = approvedCount > 0 && approvedCount < approvableIds.length;
  }, [approvedCount, approvableIds.length]);
  const setApproveAll = (approved: boolean) => {
    setRows((current) => {
      const next = { ...current };
      for (const id of approvableIds) {
        if (next[id]) next[id] = { ...next[id], approve_unverified: approved };
      }
      return next;
    });
  };

  const chosen = useMemo(() => preflight?.simulations.filter((simulation) => rows[simulation.id]?.action !== 'skip') || [], [preflight, rows]);
  const duplicateTargets = useMemo(() => {
    const counts = new Map<number, number>();
    for (const row of Object.values(rows)) {
      if (row.action === 'skip' || row.action === 'new' || !row.target_screen_id) continue;
      counts.set(row.target_screen_id, (counts.get(row.target_screen_id) || 0) + 1);
    }
    return new Set([...counts.entries()].filter(([, count]) => count > 1).map(([id]) => id));
  }, [rows]);
  const unresolved = chosen.some((simulation) => {
    const row = rows[simulation.id];
    return !row || row.unresolved || (row.action !== 'new' && !row.target_screen_id)
      || (simulation.needs_approval && !row.approve_unverified)
      || (row.target_screen_id ? duplicateTargets.has(row.target_screen_id) : false);
  });

  const commit = async () => {
    if (!file || !preflight || !chosen.length || unresolved) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy('importing');
    setError('');
    setImportProgress({ completed: 0, total: chosen.length });
    const completed: SimulationBulkResult[] = [];
    try {
      const plan = chosen.map((simulation) => rows[simulation.id]);
      for (let offset = 0; offset < plan.length; offset += IMPORT_BATCH_SIZE) {
        const batch = plan.slice(offset, offset + IMPORT_BATCH_SIZE);
        const imported = await commitSimulationBulkImport(sessionId, file, batch, controller.signal);
        completed.push(imported);
        setImportProgress({ completed: Math.min(offset + batch.length, plan.length), total: plan.length });
      }
      const combined = combineResults(completed);
      setResult(combined);
      await onImported(combined);
    } catch (requestError) {
      if (completed.reduce((count, batch) => count + batch.counts.simulations, 0) === chosen.length) {
        setError(`All simulations were imported, but the Screen list did not refresh. Reload the editor to view them. ${simulationBulkImportError(requestError)}`);
      } else if (completed.length) {
        const partial = combineResults(completed);
        try { await onImported(partial); } catch { /* The import result still needs to be shown. */ }
        setPreflight(null);
        setError(`${partial.counts.simulations} simulations were imported before this request stopped. The current batch may also have finished on the server. Check the Screens before analyzing the ZIP again. ${simulationBulkImportError(requestError)}`);
      } else if (!controller.signal.aborted) {
        setPreflight(null);
        setError(`The import result is unknown. Check the Screens before analyzing the ZIP again. ${simulationBulkImportError(requestError)}`);
      }
    } finally {
      if (!controller.signal.aborted) setBusy(null);
    }
  };

  const cancelOrClose = () => {
    if (busy) {
      abortRef.current?.abort();
      setBusy(null);
      return;
    }
    onClose();
  };

  return <div className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/70 p-4" role="dialog" aria-modal="true" aria-label="Bulk import simulations">
    <section className="flex max-h-[94dvh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
      <header className="flex items-center gap-3 border-b border-slate-200 px-5 py-3">
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-violet-100 text-violet-800"><Archive size={21} /></span>
        <div className="min-w-0 flex-1"><h2 className="font-bold text-slate-900">Bulk import external simulations</h2><p className="text-xs text-slate-500">Analyze a ZIP, map each simulation to a Screen, then approve the complete plan.</p></div>
        <button type="button" onClick={cancelOrClose} className="grid h-9 w-9 place-items-center rounded-lg border hover:bg-slate-100" aria-label={busy ? 'Stop import' : 'Close'}><X size={17} /></button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto p-5">
        {busy ? <div className="grid min-h-72 place-items-center text-center"><div><LoaderCircle className="mx-auto animate-spin text-violet-700" size={34} /><p className="mt-3 font-bold text-slate-900">{busy === 'analyzing' ? 'Inspecting simulation packages…' : `Importing simulations ${importProgress.completed + 1}–${Math.min(importProgress.completed + IMPORT_BATCH_SIZE, importProgress.total)} of ${importProgress.total}…`}</p><p className="mt-1 text-sm text-slate-500">{busy === 'analyzing' ? 'Checking entry files, assets, safety and compatibility.' : `${importProgress.completed} imported. Each group rolls back if a required step fails; completed groups remain saved.`}</p><button type="button" onClick={cancelOrClose} className="mt-4 rounded-lg border px-4 py-2 text-sm font-semibold">Stop import</button></div></div> : null}
        {!busy && !preflight && !result ? <label className="grid min-h-72 cursor-pointer place-items-center rounded-2xl border-2 border-dashed border-violet-300 bg-violet-50/50 p-8 text-center hover:bg-violet-50"><span><FileArchive className="mx-auto text-violet-700" size={38} /><span className="mt-3 block font-bold text-slate-900">Choose simulation ZIP</span><span className="mt-1 block max-w-xl text-sm text-slate-600">Use one folder per simulation with index.html and its assets, standalone HTML files, or nested simulation ZIP packages. Maximum 250 MB.</span></span><input type="file" accept=".zip,application/zip" className="sr-only" onChange={(event) => { const next = event.target.files?.[0]; if (next) void analyze(next); }} /></label> : null}
        {error ? <div className="mt-4 flex gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800"><AlertTriangle className="shrink-0" size={18} />{error}</div> : null}
        {!busy && preflight && !result ? <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">{[
            ['Existing Screens', preflight.counts.screens], ['Detected', preflight.counts.detected], ['Verified', preflight.counts.ready], ['Needs approval', preflight.counts.approval_required], ['Invalid', preflight.counts.invalid], ['New Screens', preflight.counts.additional_screens],
          ].map(([label, value]) => <div key={String(label)} className="rounded-xl border p-3 text-center"><div className="text-xl font-black text-slate-900">{value}</div><div className="text-[11px] text-slate-500">{label}</div></div>)}</div>
          <label className={`flex w-fit items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold ${approvableIds.length ? 'cursor-pointer border-amber-200 bg-amber-50 text-amber-950' : 'cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400'}`}>
            <input ref={approveAllRef} type="checkbox" checked={approvableIds.length > 0 && approvedCount === approvableIds.length} disabled={!approvableIds.length} onChange={(event) => setApproveAll(event.target.checked)} className="h-4 w-4 accent-amber-700" />
            Approve all simulations needing review ({approvableIds.length})
          </label>
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="min-w-[980px] w-full border-collapse text-left text-xs">
              <thead className="bg-slate-50 text-slate-600"><tr><th className="px-3 py-2">Simulation</th><th className="px-3 py-2">Verification</th><th className="px-3 py-2">Target Screen</th><th className="px-3 py-2">Decision</th><th className="px-3 py-2">Approval</th></tr></thead>
              <tbody className="divide-y divide-slate-100">{preflight.simulations.map((simulation) => {
                const row = rows[simulation.id];
                const target = preflight.screens.find((screen) => screen.id === row?.target_screen_id);
                const targetConflict = Boolean(row?.target_screen_id && duplicateTargets.has(row.target_screen_id));
                return <tr key={simulation.id} className={simulation.status === 'error' ? 'bg-red-50/50' : row?.unresolved ? 'bg-amber-50/50' : ''}>
                  <td className="px-3 py-3 align-top"><div className="font-bold text-slate-900">{simulation.order}. {simulation.title}</div><div className="mt-1 max-w-64 truncate text-slate-500" title={simulation.source_path}>{simulation.source_path}</div><div className="mt-1 text-[10px] text-slate-400">{simulation.file_count} files · {bytes(simulation.extracted_size)}{simulation.duplicate ? ' · possible duplicate' : ''}</div></td>
                  <td className="px-3 py-3 align-top">{simulation.status === 'ready' ? <span className="inline-flex items-center gap-1 font-semibold text-emerald-700"><CheckCircle2 size={14} />Verified</span> : simulation.status === 'approval_required' ? <span className="inline-flex items-center gap-1 font-semibold text-amber-700"><ShieldAlert size={14} />Review required</span> : <span className="font-semibold text-red-700">Invalid</span>}<p className="mt-1 max-w-64 leading-4 text-slate-600">{simulation.error || simulation.warning}</p></td>
                  <td className="px-3 py-3 align-top"><select value={row?.target_screen_id || ''} disabled={simulation.status === 'error' || row?.action === 'new' || row?.action === 'skip'} onChange={(event) => updateRow(simulation.id, { target_screen_id: Number(event.target.value) || null })} className="h-9 w-52 rounded-lg border bg-white px-2"><option value="">Select Screen</option>{preflight.screens.map((screen) => <option key={screen.id} value={screen.id}>Screen {screen.screen_number}: {screen.title} ({screen.occupied ? `${screen.element_count} items` : 'empty'})</option>)}</select>{targetConflict ? <p className="mt-1 text-[10px] font-semibold text-red-700">This Screen is mapped more than once.</p> : target?.occupied && row?.unresolved ? <p className="mt-1 text-[10px] font-semibold text-amber-700">Choose how to handle existing content.</p> : null}</td>
                  <td className="px-3 py-3 align-top"><select value={row?.unresolved ? 'choose' : row?.action || 'skip'} disabled={simulation.status === 'error'} onChange={(event) => updateRow(simulation.id, { action: event.target.value as SimulationBulkAction })} className="h-9 w-48 rounded-lg border bg-white px-2"><option value="choose" disabled>Choose action</option><option value="replace">Replace Screen content</option><option value="add">Add alongside content</option><option value="new">Create new Screen</option><option value="skip">Skip</option></select></td>
                  <td className="px-3 py-3 align-top">{simulation.needs_approval ? <label className="flex max-w-52 items-start gap-2 leading-4 text-amber-900"><input type="checkbox" checked={Boolean(row?.approve_unverified)} disabled={row?.action === 'skip'} onChange={(event) => updateRow(simulation.id, { approve_unverified: event.target.checked })} className="mt-0.5" /><span>I reviewed this unverified HTML package and approve importing it.</span></label> : <span className="text-slate-400">Not required</span>}</td>
                </tr>;
              })}</tbody>
            </table>
          </div>
          {unresolved ? <div className="flex gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"><AlertTriangle size={18} className="shrink-0" /><span>Resolve occupied Screens, duplicate mappings and required approvals before importing.</span></div> : null}
        </div> : null}
        {!busy && result ? <div className="grid min-h-72 place-items-center text-center"><div><CheckCircle2 className="mx-auto text-emerald-600" size={46} /><h3 className="mt-3 text-xl font-black text-slate-900">Bulk import complete</h3><p className="mt-2 text-sm text-slate-600">Imported {result.counts.simulations} simulations, updated {result.counts.existing_screens_updated} existing Screens and created {result.counts.screens_created} new Screens.</p></div></div> : null}
      </div>
      {!busy && preflight && !result ? <footer className="flex items-center justify-between gap-3 border-t px-5 py-3"><label className="cursor-pointer text-xs font-semibold text-violet-700 hover:underline">Choose another ZIP<input type="file" accept=".zip" className="sr-only" onChange={(event) => { const next = event.target.files?.[0]; if (next) void analyze(next); }} /></label><div className="flex gap-2"><button type="button" onClick={onClose} className="rounded-lg border px-4 py-2 text-sm font-semibold">Cancel</button><button type="button" disabled={!chosen.length || unresolved} onClick={() => void commit()} className="rounded-lg bg-violet-800 px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40">Import {chosen.length} simulation{chosen.length === 1 ? '' : 's'}</button></div></footer> : null}
      {!busy && result ? <footer className="flex justify-end border-t px-5 py-3"><button type="button" onClick={onClose} className="rounded-lg bg-blue-900 px-4 py-2 text-sm font-semibold text-white">Done</button></footer> : null}
    </section>
  </div>;
}
