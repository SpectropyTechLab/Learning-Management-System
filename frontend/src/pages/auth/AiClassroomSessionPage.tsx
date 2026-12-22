import { useNavigate, useParams, Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import logo from '/spectropy_logo.png';
import { aiClassroomCatalog, futureFoundationCatalog, isFutureFoundationGrade, type AiClassroomExam, type AiClassroomSubject } from './aiClassroomCatalog';

export default function AiClassroomSessionPage() {
  const navigate = useNavigate();
  const { exam, grade, subject, chapterId, sessionId } = useParams();
  const isFoundation = isFutureFoundationGrade(grade);
  const chapter = (isFoundation
    ? futureFoundationCatalog[Number(grade) as keyof typeof futureFoundationCatalog]?.[subject as AiClassroomSubject]
    : aiClassroomCatalog[exam as AiClassroomExam]?.[subject as AiClassroomSubject])?.find((entry) => entry.id === chapterId);
  const session = chapter?.sessions?.find((entry) => entry.id === sessionId);
  const chapterUrl = isFoundation
    ? `/ai-classroom/future-foundation/${grade}/${subject}/${chapterId}`
    : `/ai-classroom/${exam}/${subject}/${chapterId}`;

  if (!chapter || !session) return <main className="grid min-h-dvh place-items-center bg-[#f7faff] p-6 text-center text-[#10264e]">
    <div><h1 className="text-2xl font-extrabold">Session unavailable</h1><Link to="/ai-classroom" className="mt-4 inline-block text-blue-700 underline">Return to AI Classroom</Link></div>
  </main>;

  const source = chapter.demoBasePath
    ? `${chapter.demoBasePath}/${session.file}`
    : isFoundation
      ? `/ai-classroom/demos/future-foundation/grade-${grade}/${subject}/${chapter.folder ?? chapterId}/${session.file}`
      : `/ai-classroom/demos/${exam}/${subject}/${chapterId}/${session.file}`;
  return <main className="flex h-dvh flex-col overflow-hidden bg-[#edf3fb] text-[#10264e]">
    <header className="flex shrink-0 flex-wrap items-center gap-2 border-b border-blue-100 bg-white px-3 py-2 sm:px-5">
      <Link to="/" aria-label="Spectropy home" className="mr-2 hidden sm:block"><img src={logo} alt="Spectropy" className="h-9 w-auto object-contain" /></Link>
      <Link to={chapterUrl} className="inline-flex items-center gap-1 rounded-full border border-blue-200 px-3 py-1.5 text-sm font-semibold hover:bg-blue-50"><ArrowLeft size={16} /> Sessions</Link>
      <span className="min-w-0 flex-1 truncate text-sm font-semibold sm:text-base">{isFoundation ? `Future Foundation · Grade ${grade}` : exam?.toUpperCase()} · {chapter.title} · {session.title}</span>
      <label htmlFor="ai-classroom-session" className="sr-only">Choose another session</label>
      <select id="ai-classroom-session" value={session.id} onChange={(event) => navigate(`${chapterUrl}/${event.target.value}`)} className="max-w-44 rounded-lg border border-blue-200 bg-white px-2 py-1.5 text-sm font-semibold text-[#10264e] sm:max-w-64">
        {chapter.sessions?.map((item) => <option key={item.id} value={item.id}>{isFoundation ? 'Session' : item.track === 'Problem solving' ? 'Practice' : 'Concept'} {item.sequence}: {item.title}</option>)}
      </select>
    </header>
    <div className="min-h-0 flex-1 p-1 sm:p-2">
      <iframe key={source} src={source} title={`${chapter.title} — ${session.title}`} sandbox="allow-scripts allow-forms allow-modals allow-pointer-lock" allow="fullscreen" allowFullScreen className="h-full w-full rounded-lg border-0 bg-[#111318]" />
    </div>
  </main>;
}
