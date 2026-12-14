import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Atom, ChevronDown, Dna, FlaskConical, Sigma } from 'lucide-react';
import logo from '/spectropy_logo.png';
import { aiClassroomCatalog, aiClassroomSubjects, aiClassroomSubjectsByExam, futureFoundationCatalog, futureFoundationGrades, futureFoundationSubjects, type AiClassroomExam, type FutureFoundationGrade } from './aiClassroomCatalog';

const subjectIcons = { physics: Atom, chemistry: FlaskConical, maths: Sigma, biology: Dna };
const exams: { id: AiClassroomExam; title: string; description: string }[] = [
  { id: 'jee', title: 'JEE', description: 'Physics, Chemistry, and Maths.' },
  { id: 'neet', title: 'NEET', description: 'Physics, Chemistry, and Biology.' },
];

export default function AiClassroomPage() {
  const [openSubject, setOpenSubject] = useState<string | null>(null);
  const [selectedGrade, setSelectedGrade] = useState<FutureFoundationGrade>(5);
  const selectedFoundationSubject = futureFoundationSubjects.find((id) => openSubject === `future-foundation-${selectedGrade}-${id}`);
  const selectedFoundationChapters = selectedFoundationSubject ? futureFoundationCatalog[selectedGrade][selectedFoundationSubject] : [];

  return (
    <main className="min-h-screen bg-[#f7faff] text-[#10264e]">
      <header className="border-b border-blue-100 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-4">
          <Link to="/" aria-label="Spectropy home"><img src={logo} alt="Spectropy" className="h-12 w-auto object-contain" /></Link>
          <Link to="/" className="inline-flex items-center gap-2 rounded-full border border-blue-200 px-4 py-2 text-sm font-semibold text-[#0b2b5d] transition hover:bg-blue-50"><ArrowLeft size={17} /> Back to home</Link>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-5 pb-20 pt-12 sm:pt-16">
        <div className="max-w-3xl">
          <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-blue-700">Spectropy AI Classroom</p>
          <h1 className="mt-3 text-4xl font-extrabold tracking-tight sm:text-5xl">Learn by exploring.</h1>
          <p className="mt-4 text-lg leading-relaxed text-slate-600">Choose a pathway, grade or subject, then open an interactive teaching session.</p>
        </div>

        <div className="mt-12 grid gap-8">
          <section aria-labelledby="future-foundation-title" className="rounded-3xl border border-blue-100 bg-white p-5 shadow-sm sm:p-7">
            <div className="mb-6 border-b border-blue-100 pb-5">
              <span className="text-xs font-extrabold uppercase tracking-[0.18em] text-blue-700">School learning pathway</span>
              <h2 id="future-foundation-title" className="mt-1 text-3xl font-extrabold">Future Foundation</h2>
              <p className="mt-1 text-sm text-slate-600">Explore interactive teaching sessions by grade, subject and chapter.</p>
            </div>
            <div role="group" aria-label="Choose a grade" className="grid grid-cols-3 gap-2 sm:grid-cols-6 sm:gap-3">
              {futureFoundationGrades.map((grade) => <button key={grade} type="button" aria-pressed={selectedGrade === grade} onClick={() => { setSelectedGrade(grade); setOpenSubject(null); }} className={`rounded-xl border px-3 py-3 text-sm font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${selectedGrade === grade ? 'border-[#0b2b5d] bg-[#0b2b5d] text-white shadow-sm' : 'border-blue-100 bg-[#fbfdff] text-[#0b2b5d] hover:border-blue-300 hover:bg-blue-50'}`}>
                Grade {grade}
              </button>)}
            </div>
            <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-4">
              {futureFoundationSubjects.map((subjectId) => {
                const subject = aiClassroomSubjects.find((entry) => entry.id === subjectId)!;
                const Icon = subjectIcons[subject.id];
                const key = `future-foundation-${selectedGrade}-${subjectId}`;
                const expanded = openSubject === key;
                return <div key={key} className={`rounded-2xl border transition-colors ${expanded ? 'border-blue-400 bg-blue-50/70' : 'border-blue-100 bg-[#fbfdff]'}`}>
                  <button type="button" aria-expanded={expanded} aria-controls="future-foundation-chapters" onClick={() => setOpenSubject(expanded ? null : key)} className="flex w-full items-center gap-2 p-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 sm:p-4">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-blue-100 text-blue-800 sm:h-11 sm:w-11"><Icon size={21} /></span>
                    <strong className="min-w-0 flex-1 text-xs sm:text-base">{subject.label}</strong>
                    <ChevronDown size={16} className={`shrink-0 transition-transform ${expanded ? 'rotate-180' : ''}`} />
                  </button>
                </div>;
              })}
            </div>
            {selectedFoundationSubject && <div id="future-foundation-chapters" className="mt-4 rounded-2xl border border-blue-100 bg-[#f7faff] p-4">
              <h3 className="text-sm font-bold text-[#0b2b5d]">Grade {selectedGrade} {aiClassroomSubjects.find((subject) => subject.id === selectedFoundationSubject)?.label} chapters</h3>
              {selectedFoundationChapters.length ? <ul className="mt-3 grid gap-2 sm:grid-cols-2">{selectedFoundationChapters.map((chapter) => <li key={chapter.id}><Link to={`/ai-classroom/future-foundation/${selectedGrade}/${selectedFoundationSubject}/${chapter.id}`} className="flex items-center justify-between gap-2 rounded-xl border border-blue-100 bg-white px-4 py-3 text-sm font-semibold text-[#0b2b5d] hover:border-blue-300 hover:bg-blue-50"><span>{chapter.title}</span><ArrowRight size={16} className="shrink-0" /></Link></li>)}</ul>
                : <p className="mt-2 text-sm text-slate-600">Chapters coming soon.</p>}
            </div>}
          </section>
          {exams.map((exam) => (
            <section key={exam.id} aria-labelledby={`${exam.id}-title`} className="rounded-3xl border border-blue-100 bg-white p-5 shadow-sm sm:p-7">
              <div className="mb-6 border-b border-blue-100 pb-5">
                <span className="text-xs font-extrabold uppercase tracking-[0.18em] text-blue-700">Exam pathway</span>
                <h2 id={`${exam.id}-title`} className="mt-1 text-3xl font-extrabold">{exam.title}</h2>
                <p className="mt-1 text-sm text-slate-600">{exam.description}</p>
              </div>
              <div className="grid grid-cols-3 gap-2 sm:gap-4">
                {aiClassroomSubjectsByExam[exam.id].map((subjectId) => {
                  const subject = aiClassroomSubjects.find((entry) => entry.id === subjectId)!;
                  const Icon = subjectIcons[subject.id];
                  const key = `${exam.id}-${subject.id}`;
                  const expanded = openSubject === key;
                  const chapters = aiClassroomCatalog[exam.id][subject.id] ?? [];
                  return (
                    <div key={key} className={`rounded-2xl border transition-colors ${expanded ? 'border-blue-400 bg-blue-50/70' : 'border-blue-100 bg-[#fbfdff]'}`}>
                      <button type="button" aria-expanded={expanded} aria-controls={`${key}-chapters`} onClick={() => setOpenSubject(expanded ? null : key)} className="flex w-full items-center gap-2 p-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 sm:gap-3 sm:p-4">
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-blue-100 text-blue-800 sm:h-11 sm:w-11"><Icon size={21} /></span>
                        <span className="min-w-0 flex-1"><strong className="text-xs sm:text-base">{subject.label}</strong><span className="mt-1 hidden text-xs leading-relaxed text-slate-600 sm:block">{subject.description}</span></span>
                        <ChevronDown size={16} className={`hidden shrink-0 transition-transform sm:block ${expanded ? 'rotate-180' : ''}`} />
                      </button>
                      {expanded && <div id={`${key}-chapters`} className="border-t border-blue-100 px-4 py-3">
                        {chapters.length === 0 ? <p className="text-sm text-slate-600">Interactive chapters are being prepared.</p> : (
                          <ul className="space-y-2">
                            {chapters.map((chapter) => <li key={chapter.id}><Link to={`/ai-classroom/${exam.id}/${subject.id}/${encodeURIComponent(chapter.id)}`} className="flex items-center justify-between gap-3 rounded-lg bg-white px-3 py-2 text-sm font-semibold text-[#0b2b5d] hover:bg-blue-100"><span>{chapter.title}{chapter.demo && <span className="ml-2 text-xs font-medium text-slate-500">Demo</span>}</span><ArrowRight size={16} /></Link></li>)}
                          </ul>
                        )}
                      </div>}
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}
