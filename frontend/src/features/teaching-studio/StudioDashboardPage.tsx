import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, ChevronDown, ChevronRight, Search, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { getApiErrorDetails } from '@/lib/api';
import { listPublishedStudioSessions } from './api/studioDashboardApi';
import type { PublishedStudioSession } from './api/studioDashboardApi';
import StudioShell from './components/StudioShell';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { createTokenScopedRequestCoordinator } from '@/features/auth/hooks/tokenScopedRequest';

type ChapterGroup = {
  key: string;
  programName: string;
  gradeNumber: number;
  subjectName: string;
  chapterName: string;
  chapterNumber: number;
  sessions: PublishedStudioSession[];
};

const selectClassName = 'min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 shadow-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100';

const getChapterKey = (item: PublishedStudioSession) =>
  `${item.program_id}:${item.grade_number}:${item.subject_id}:${item.chapter_id}`;

const getSessionOrder = (title: string) => {
  const match = title.match(/\bS\s*0*(\d+)\b/i);
  return match ? Number(match[1]) : Number.MAX_SAFE_INTEGER;
};

const formatSessionTitle = (title: string) => title.replace(/_/g, ' ').replace(/\s+/g, ' ').trim();

type ChapterGroup = {
  key: string;
  programName: string;
  gradeNumber: number;
  subjectName: string;
  chapterName: string;
  chapterNumber: number;
  sessions: PublishedStudioSession[];
};

const selectClassName = 'min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 shadow-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100';

const getChapterKey = (item: PublishedStudioSession) =>
  `${item.program_id}:${item.grade_number}:${item.subject_id}:${item.chapter_id}`;

const getSessionOrder = (title: string) => {
  const match = title.match(/\bS\s*0*(\d+)\b/i);
  return match ? Number(match[1]) : Number.MAX_SAFE_INTEGER;
};

const formatSessionTitle = (title: string) => title.replace(/_/g, ' ').replace(/\s+/g, ' ').trim();

export default function StudioDashboardPage() {
  const navigate = useNavigate();
  const { user, token } = useAuth();
  const isAuthor = user?.role === 'super_admin' || user?.role === 'content_authorizer';
  const [published, setPublished] = useState<PublishedStudioSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [programFilter, setProgramFilter] = useState('');
  const [gradeFilter, setGradeFilter] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');
  const [chapterFilter, setChapterFilter] = useState('');
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(() => new Set());
  const [requestVersion, setRequestVersion] = useState(0);
  const publishedRequestCoordinatorRef = useRef<ReturnType<typeof createTokenScopedRequestCoordinator> | null>(null);
  if (!publishedRequestCoordinatorRef.current) {
    publishedRequestCoordinatorRef.current = createTokenScopedRequestCoordinator();
  }
  const authKey = `${token ?? 'cookie'}:${user?.id ?? 'anonymous'}:${user?.client_id ?? 'global'}:${user?.role ?? 'unknown'}`;

  const loadPublishedSessions = useCallback(
    () => publishedRequestCoordinatorRef.current!.run(
      authKey,
      async () => listPublishedStudioSessions(),
    ),
    [authKey],
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    void loadPublishedSessions()
      .then((sessions) => {
        if (active) setPublished(sessions);
      })
      .catch((requestError) => {
        if (active) setError(getApiErrorDetails(requestError).message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loadPublishedSessions, requestVersion]);

  const programs = useMemo(() => {
    const unique = new Map<number, string>();
    published.forEach((item) => unique.set(item.program_id, item.program_name));
    return [...unique].sort((a, b) => a[1].localeCompare(b[1]));
  }, [published]);

  const grades = useMemo(() => [...new Set(published
    .filter((item) => !programFilter || String(item.program_id) === programFilter)
    .map((item) => item.grade_number))].sort((a, b) => a - b), [published, programFilter]);

  const subjects = useMemo(() => {
    const unique = new Map<number, string>();
    published
      .filter((item) => (!programFilter || String(item.program_id) === programFilter)
        && (!gradeFilter || String(item.grade_number) === gradeFilter))
      .forEach((item) => unique.set(item.subject_id, item.subject_name));
    return [...unique].sort((a, b) => a[1].localeCompare(b[1]));
  }, [published, programFilter, gradeFilter]);

  const chapters = useMemo(() => {
    const unique = new Map<string, string>();
    published
      .filter((item) => (!programFilter || String(item.program_id) === programFilter)
        && (!gradeFilter || String(item.grade_number) === gradeFilter)
        && (!subjectFilter || String(item.subject_id) === subjectFilter))
      .forEach((item) => unique.set(getChapterKey(item), `${item.program_name} · Grade ${item.grade_number} · ${item.subject_name} · Chapter ${item.chapter_number}: ${item.chapter_name}`));
    return [...unique].sort((a, b) => a[1].localeCompare(b[1], undefined, { numeric: true }));
  }, [published, programFilter, gradeFilter, subjectFilter]);

  const filteredSessions = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return published.filter((item) => {
      if (programFilter && String(item.program_id) !== programFilter) return false;
      if (gradeFilter && String(item.grade_number) !== gradeFilter) return false;
      if (subjectFilter && String(item.subject_id) !== subjectFilter) return false;
      if (chapterFilter && getChapterKey(item) !== chapterFilter) return false;
      if (!query) return true;
      return [item.program_name, item.grade_number, item.subject_name, item.chapter_name,
        item.chapter_number, item.session_title, item.topic_name, item.subtopic_name]
        .some((value) => String(value ?? '').toLocaleLowerCase().includes(query));
    });
  }, [published, search, programFilter, gradeFilter, subjectFilter, chapterFilter]);

  const groupedSessions = useMemo(() => {
    const groups = new Map<string, ChapterGroup>();
    filteredSessions.forEach((item) => {
      const key = getChapterKey(item);
      const existing = groups.get(key);
      if (existing) existing.sessions.push(item);
      else groups.set(key, {
        key,
        programName: item.program_name,
        gradeNumber: item.grade_number,
        subjectName: item.subject_name,
        chapterName: item.chapter_name,
        chapterNumber: item.chapter_number,
        sessions: [item],
      });
    });
    return [...groups.values()]
      .map((group) => ({
        ...group,
        sessions: group.sessions.sort((a, b) => getSessionOrder(a.session_title) - getSessionOrder(b.session_title)
          || a.session_title.localeCompare(b.session_title)),
      }))
      .sort((a, b) => a.programName.localeCompare(b.programName)
        || a.gradeNumber - b.gradeNumber
        || a.subjectName.localeCompare(b.subjectName)
        || a.chapterNumber - b.chapterNumber
        || a.chapterName.localeCompare(b.chapterName));
  }, [filteredSessions]);

  const hasFilters = Boolean(search || programFilter || gradeFilter || subjectFilter || chapterFilter);
  const clearFilters = () => {
    setSearch('');
    setProgramFilter('');
    setGradeFilter('');
    setSubjectFilter('');
    setChapterFilter('');
    setExpandedGroups(new Set());
  };
  const toggleGroup = (key: string) => setExpandedGroups((current) => {
    const next = new Set(current);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    return next;
  });
  const allExpanded = groupedSessions.length > 0 && groupedSessions.every((group) => expandedGroups.has(group.key));
  const toggleAllGroups = () => setExpandedGroups(allExpanded
    ? new Set()
    : new Set(groupedSessions.map((group) => group.key)));

  return <StudioShell title="Digital Studio" subtitle={isAuthor ? 'Plan, script and produce interactive classroom Sessions.' : 'Open published classroom Sessions.'}>
    <section>
      <div className="relative mb-5 overflow-hidden rounded-2xl border border-blue-100 bg-gradient-to-r from-blue-950 via-blue-900 to-indigo-900 px-5 py-5 text-white shadow-md sm:px-6">
        <div aria-hidden="true" className="pointer-events-none absolute -right-8 -top-14 h-44 w-44 rounded-full border-[24px] border-white/5" />
        <div aria-hidden="true" className="pointer-events-none absolute right-24 -bottom-16 h-36 w-36 rounded-full bg-cyan-300/10 blur-2xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-start gap-3">
            <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-cyan-200 ring-1 ring-white/15"><Sparkles aria-hidden="true" className="h-5 w-5" /></span>
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-cyan-200">Digital Studio · Library</p>
              <h2 className="mt-1 text-xl font-bold tracking-tight sm:text-2xl">Published Chapter content</h2>
              <p className="mt-1 text-sm text-blue-100">Find a classroom Session by program, grade, subject, or chapter.</p>
            </div>
          </div>
          {!loading && !error && published.length > 0 && <div className="flex shrink-0 items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 backdrop-blur-sm">
            <BookOpen aria-hidden="true" className="h-4 w-4 text-cyan-200" />
            <span className="text-sm font-semibold">{filteredSessions.length} <span className="font-normal text-blue-100">of {published.length} Sessions</span></span>
            <span aria-hidden="true" className="h-4 w-px bg-white/20" />
            <span className="text-sm font-semibold">{groupedSessions.length} <span className="font-normal text-blue-100">Chapters</span></span>
          </div>}
        </div>
      </div>

      {!loading && !error && published.length > 0 && <div className="mb-5 rounded-2xl border border-slate-200 bg-gradient-to-br from-white to-slate-50 p-4 shadow-sm sm:p-5">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <label className="relative sm:col-span-2 xl:col-span-1">
            <span className="sr-only">Search published content</span>
            <Search aria-hidden="true" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search Sessions or topics" className={`${selectClassName} w-full pl-9`} />
          </label>
          <label>
            <span className="sr-only">Filter by program</span>
            <select value={programFilter} onChange={(event) => { setProgramFilter(event.target.value); setGradeFilter(''); setSubjectFilter(''); setChapterFilter(''); }} className={`${selectClassName} w-full`}>
              <option value="">All programs</option>
              {programs.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>
          <label>
            <span className="sr-only">Filter by grade</span>
            <select value={gradeFilter} onChange={(event) => { setGradeFilter(event.target.value); setSubjectFilter(''); setChapterFilter(''); }} className={`${selectClassName} w-full`}>
              <option value="">All grades</option>
              {grades.map((grade) => <option key={grade} value={grade}>Grade {grade}</option>)}
            </select>
          </label>
          <label>
            <span className="sr-only">Filter by subject</span>
            <select value={subjectFilter} onChange={(event) => { setSubjectFilter(event.target.value); setChapterFilter(''); }} className={`${selectClassName} w-full`}>
              <option value="">All subjects</option>
              {subjects.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>
          <label>
            <span className="sr-only">Filter by chapter</span>
            <select value={chapterFilter} onChange={(event) => setChapterFilter(event.target.value)} className={`${selectClassName} w-full`}>
              <option value="">All chapters</option>
              {chapters.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </label>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-slate-500">Search matches program, chapter, Session title, topic, and subtopic.</p>
          <div className="flex items-center gap-3">
            <button type="button" onClick={toggleAllGroups} className="text-sm font-medium text-blue-800 hover:text-blue-950">
              {allExpanded ? 'Collapse chapters' : 'Expand chapters'}
            </button>
            {hasFilters && <button type="button" onClick={clearFilters} className="text-sm font-medium text-slate-600 underline decoration-slate-300 underline-offset-2 hover:text-slate-900">Clear filters</button>}
          </div>
        </div>
      </div>}

      {loading && <div className="rounded-xl border border-gray-200 bg-white p-8 text-center text-sm text-slate-500">Loading published content…</div>}
      {!loading && error && <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"><span>{error}</span><button type="button" onClick={() => setRequestVersion((version) => version + 1)} className="rounded-lg border border-red-300 bg-white px-3 py-1.5 font-semibold text-red-800 hover:bg-red-100">Retry</button></div>}
      {!loading && !error && published.length === 0 && <div className="rounded-xl border border-dashed border-gray-300 bg-white p-10 text-center"><BookOpen className="mx-auto h-8 w-8 text-slate-400" /><p className="mt-3 font-medium text-slate-700">No published Chapter content yet</p><p className="mt-1 text-sm text-slate-500">Published Sessions will appear here automatically.</p></div>}
      {!loading && !error && published.length > 0 && groupedSessions.length === 0 && <div className="rounded-xl border border-dashed border-gray-300 bg-white p-10 text-center"><Search className="mx-auto h-7 w-7 text-slate-400" /><p className="mt-3 font-medium text-slate-700">No Sessions match these filters</p><p className="mt-1 text-sm text-slate-500">Try another search or clear the selected filters.</p><button type="button" onClick={clearFilters} className="mt-4 rounded-lg bg-blue-900 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800">Clear filters</button></div>}
      {!loading && !error && groupedSessions.length > 0 && <div className="space-y-3">
        {groupedSessions.map((group) => {
          const expanded = expandedGroups.has(group.key);
          return <section key={group.key} className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition duration-200 hover:border-blue-200 hover:shadow-md">
            <button type="button" aria-expanded={expanded} onClick={() => toggleGroup(group.key)} className="flex w-full min-w-0 items-center gap-3 p-4 text-left transition-colors hover:bg-gradient-to-r hover:from-blue-50/80 hover:to-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500 sm:px-5">
              {expanded ? <ChevronDown aria-hidden="true" className="h-5 w-5 shrink-0 text-blue-900" /> : <ChevronRight aria-hidden="true" className="h-5 w-5 shrink-0 text-blue-900" />}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[11px] font-bold uppercase tracking-[0.12em] text-blue-800">{group.programName} · Grade {group.gradeNumber} · {group.subjectName}</span>
                <span className="mt-1 block break-words font-semibold text-slate-900 [overflow-wrap:anywhere]">Chapter {group.chapterNumber}: {group.chapterName}</span>
              </span>
              <span className="shrink-0 rounded-full border border-blue-100 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-800">{group.sessions.length} {group.sessions.length === 1 ? 'Session' : 'Sessions'}</span>
            </button>
            {expanded && <div className="grid gap-3 border-t border-slate-100 bg-gradient-to-b from-slate-50 to-white p-3 sm:grid-cols-2 sm:p-4 xl:grid-cols-3">
              {group.sessions.map((item) => {
                const sessionCode = item.session_title.match(/^\s*(S\s*0*\d+)\b/i)?.[1]?.replace(/\s+/g, '').toUpperCase();
                const readableTitle = formatSessionTitle(item.session_title).replace(/^S\s*0*\d+\s*[-.:·]?\s*/i, '');
                return (
                  <button key={item.release_id} type="button" onClick={() => navigate(isAuthor ? `/studio/editor/${item.session_id}` : `/studio/player/${item.session_id}/releases/${item.release_number}`)} className="group/session min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white p-4 text-left shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
                    <div className="mb-3 flex min-w-0 items-center gap-2">
                      {sessionCode && <span className="shrink-0 rounded-md bg-blue-900 px-2 py-1 text-[11px] font-bold tracking-wide text-white">{sessionCode}</span>}
                      <span className="min-w-0 truncate text-[11px] font-medium uppercase tracking-wide text-slate-400">Release {item.release_number}</span>
                      <span className="ml-auto shrink-0 rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-semibold text-emerald-700">Published</span>
                    </div>
                    <h3 title={item.session_title} className="min-w-0 break-words font-semibold leading-snug text-slate-900 [overflow-wrap:anywhere] transition-colors group-hover/session:text-blue-900">{readableTitle || formatSessionTitle(item.session_title)}</h3>
                    <p className="mt-2 break-words text-sm leading-relaxed text-slate-600 [overflow-wrap:anywhere]">{item.topic_name}{item.subtopic_name ? ` · ${item.subtopic_name}` : ''}</p>
                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
                      <span>{item.screen_count} Screens</span>
                      <span className="font-semibold text-blue-800 transition-transform group-hover/session:translate-x-0.5">Open Session <span aria-hidden="true">→</span></span>
                    </div>
                  </button>
                );
              })}
            </div>}
          </section>;
        })}
      </div>}
    </section>
  </StudioShell>;
}
