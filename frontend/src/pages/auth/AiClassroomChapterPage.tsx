import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, FileCode2 } from 'lucide-react';
import logo from '/spectropy_logo.png';
import { aiClassroomCatalog, aiClassroomSubjects, type AiClassroomExam, type AiClassroomSubject } from './aiClassroomCatalog';
import RemoteChapterViewer from './RemoteChapterViewer';

const isExam = (value: string | undefined): value is AiClassroomExam => value === 'jee' || value === 'neet';
const isSubject = (value: string | undefined): value is AiClassroomSubject =>
  value === 'physics' || value === 'chemistry' || value === 'maths' || value === 'biology';

export default function AiClassroomChapterPage() {
  const { exam, subject, chapterId } = useParams();
  const chapter = isExam(exam) && isSubject(subject)
    ? aiClassroomCatalog[exam][subject]?.find((entry) => entry.id === chapterId)
    : undefined;
  const subjectLabel = aiClassroomSubjects.find((entry) => entry.id === subject)?.label;

  return <main className="flex h-dvh flex-col overflow-hidden bg-[#f7faff] text-[#10264e]">
    <header className="shrink-0 border-b border-blue-100 bg-white"><div className="mx-auto flex w-full items-center justify-between gap-4 px-4 py-2">
      <Link to="/" aria-label="Spectropy home"><img src={logo} alt="Spectropy" className="h-10 w-auto object-contain" /></Link>
      <Link to="/ai-classroom" className="inline-flex items-center gap-2 rounded-full border border-blue-200 px-3 py-1.5 text-sm font-semibold hover:bg-blue-50"><ArrowLeft size={17} /> AI Classroom</Link>
    </div></header>
    <div className="flex min-h-0 w-full flex-1 flex-col px-3 py-2 sm:px-4">
      {!chapter ? <div className="rounded-2xl border border-blue-100 bg-white p-8"><h1 className="text-2xl font-bold">Chapter unavailable</h1><p className="mt-2 text-slate-600">Choose a chapter from the AI Classroom list.</p></div> : <>
        <div className="flex shrink-0 flex-wrap items-baseline gap-x-3 gap-y-0.5 px-1 pb-2">
          <p className="text-xs font-extrabold uppercase tracking-[.16em] text-blue-700">{exam?.toUpperCase()} / {subjectLabel}</p>
          <h1 className="text-xl font-extrabold sm:text-2xl">{chapter.title}</h1>
        </div>
        <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-xl border border-blue-100 bg-white p-1 sm:p-2">
          {chapter.demo ? <div><FileCode2 size={44} className="mx-auto text-blue-700" /><h2 className="mt-4 text-xl font-bold">Interactive HTML coming soon</h2><p className="mx-auto mt-2 max-w-md text-slate-600">This is a temporary chapter entry for reviewing navigation. The original interactive file will be connected when it is provided.</p></div> :
            <RemoteChapterViewer exam={exam as AiClassroomExam} subject={subject as AiClassroomSubject} chapterId={chapter.id} />}
        </div>
      </>}
    </div>
  </main>;
}
