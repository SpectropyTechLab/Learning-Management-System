import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BookOpen, FileCode2 } from 'lucide-react';
import logo from '/spectropy_logo.png';
import { aiClassroomCatalog, aiClassroomSubjects, futureFoundationCatalog, isFutureFoundationGrade, type AiClassroomExam, type AiClassroomSubject } from './aiClassroomCatalog';

const isExam = (value: string | undefined): value is AiClassroomExam => value === 'jee' || value === 'neet';
const isSubject = (value: string | undefined): value is AiClassroomSubject =>
  value === 'physics' || value === 'chemistry' || value === 'maths' || value === 'biology';

export default function AiClassroomChapterPage() {
  const { exam, grade, subject, chapterId } = useParams();
  const isFoundation = isFutureFoundationGrade(grade);
  const chapter = isSubject(subject)
    ? (isFoundation ? futureFoundationCatalog[Number(grade) as keyof typeof futureFoundationCatalog][subject]
      : isExam(exam) ? aiClassroomCatalog[exam][subject] : undefined)?.find((entry) => entry.id === chapterId)
    : undefined;
  const subjectLabel = aiClassroomSubjects.find((entry) => entry.id === subject)?.label;
  const pathPrefix = isFoundation ? `/ai-classroom/future-foundation/${grade}` : `/ai-classroom/${exam}`;
  const sessions = chapter?.sessions ?? [];
  const tracks = [...new Set(sessions.map((session) => session.track))];

  return <main className="min-h-dvh bg-[#f7faff] text-[#10264e]">
    <header className="border-b border-blue-100 bg-white"><div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-5 py-3">
      <Link to="/" aria-label="Spectropy home"><img src={logo} alt="Spectropy" className="h-11 w-auto object-contain" /></Link>
      <Link to="/ai-classroom" className="inline-flex items-center gap-2 rounded-full border border-blue-200 px-4 py-2 text-sm font-semibold hover:bg-blue-50"><ArrowLeft size={17} /> All subjects</Link>
    </div></header>
    <div className="mx-auto max-w-7xl px-5 py-10 sm:py-14">
      {!chapter ? <div className="rounded-2xl border border-blue-100 bg-white p-8"><h1 className="text-2xl font-bold">Chapter unavailable</h1><p className="mt-2 text-slate-600">Choose a chapter from the AI Classroom list.</p></div> : <>
        <p className="text-xs font-extrabold uppercase tracking-[.18em] text-blue-700">{isFoundation ? `Future Foundation / Grade ${grade}` : exam?.toUpperCase()} / {subjectLabel}</p>
        <h1 className="mt-2 text-4xl font-extrabold tracking-tight">{chapter.title}</h1>
        <p className="mt-3 max-w-2xl text-slate-600">Choose a session to explore its interactive teaching screens. These are public showcase sessions.</p>
        {sessions.length ? <div className="mt-9 space-y-9">
          {tracks.map((track) => <section key={track} aria-label={`${track} sessions`}>
            <div className="mb-4 flex items-center gap-2"><BookOpen size={19} className="text-blue-700" /><h2 className="text-xl font-extrabold">{track} sessions</h2><span className="ml-auto text-sm text-slate-500">{sessions.filter((session) => session.track === track).length} sessions</span></div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {sessions.filter((session) => session.track === track).map((session) => <Link key={session.id} to={`${pathPrefix}/${subject}/${chapterId}/${session.id}`} className="group flex min-h-24 items-center gap-4 rounded-2xl border border-blue-100 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-400 hover:shadow-md">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-blue-50 text-sm font-extrabold text-blue-700">{exam === 'jee' ? `J${session.sequence}` : `S${session.sequence}`}</span>
                <span className="min-w-0 flex-1 font-semibold leading-snug">{session.title}</span><ArrowRight size={17} className="shrink-0 text-blue-600 transition group-hover:translate-x-1" />
              </Link>)}
            </div>
          </section>)}
        </div> : <div className="mt-8 rounded-2xl border border-blue-100 bg-white p-8 text-center"><FileCode2 size={42} className="mx-auto text-blue-700" /><h2 className="mt-3 text-xl font-bold">Interactive sessions coming soon</h2><p className="mt-2 text-slate-600">Sessions for this subject will appear here when approved for the public showcase.</p></div>}
      </>}
    </div>
  </main>;
}
