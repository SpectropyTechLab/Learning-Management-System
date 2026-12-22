export type AiClassroomExam = 'jee' | 'neet';
export type AiClassroomSubject = 'physics' | 'chemistry' | 'maths' | 'biology';

export type AiClassroomChapter = {
  id: string;
  title: string;
  folder?: string;
  demoBasePath?: string;
  demo?: boolean;
  sessions?: AiClassroomSession[];
};

export type AiClassroomSession = {
  id: string;
  title: string;
  track: string;
  sequence: number;
  file: string;
};

import sessionCatalog from './aiClassroomSessions.json';
import futureFoundationSessions from './futureFoundationSessions.json';
import jeeMensurationSessions from './jeeMensurationSessions.json';
import mathematicalToolsSessions from './mathematicalToolsSessions.json';
import lawsOfMotionSessions from './lawsOfMotionSessions.json';

export const futureFoundationGrades = [5, 6, 7, 8, 9, 10] as const;
export type FutureFoundationGrade = typeof futureFoundationGrades[number];
export const isFutureFoundationGrade = (value: string | undefined): value is `${FutureFoundationGrade}` =>
  futureFoundationGrades.some((grade) => String(grade) === value);

export const futureFoundationSubjects: AiClassroomSubject[] = ['physics', 'chemistry', 'maths', 'biology'];

const futureFoundationMathsChapters: Partial<Record<FutureFoundationGrade, Pick<AiClassroomChapter, 'id' | 'title' | 'folder'>>> = {
  5: { id: 'addition-subtraction', title: 'Addition and Subtraction' },
  6: { id: 'knowing-our-numbers', title: 'Knowing Our Numbers' },
  7: { id: 'integers', title: 'Integers' },
  8: { id: 'exponents-and-powers', title: 'Exponents and Powers' },
  9: { id: 'real-numbers', title: 'Real Numbers' },
};

const makeFutureFoundationGrade = (grade: FutureFoundationGrade): Record<AiClassroomSubject, AiClassroomChapter[]> => {
  const chapter = futureFoundationMathsChapters[grade];
  const sessions = futureFoundationSessions[String(grade) as keyof typeof futureFoundationSessions] ?? [];
  return {
    physics: [],
    chemistry: [],
    maths: chapter ? [{ ...chapter, sessions }] : [],
    biology: [],
  };
};

export const futureFoundationCatalog: Record<FutureFoundationGrade, Record<AiClassroomSubject, AiClassroomChapter[]>> = {
  5: makeFutureFoundationGrade(5),
  6: makeFutureFoundationGrade(6),
  7: makeFutureFoundationGrade(7),
  8: makeFutureFoundationGrade(8),
  9: makeFutureFoundationGrade(9),
  10: makeFutureFoundationGrade(10),
};

export const aiClassroomSubjectsByExam: Record<AiClassroomExam, AiClassroomSubject[]> = {
  jee: ['physics', 'chemistry', 'maths'],
  neet: ['physics', 'chemistry', 'biology'],
};

// Temporary chapter entries make the navigation reviewable until the approved
// chapter names and HTML files arrive. Replace these entries with real content.
const demoChapter = (subject: AiClassroomSubject): AiClassroomChapter[] => [
  { id: 'sample', title: `${subject[0].toUpperCase()}${subject.slice(1)} sample chapter`, demo: true },
];

// The approved per-session demo HTML is public. Complete original chapter files
// remain outside frontend/public and must never be imported here.
export const aiClassroomCatalog: Record<AiClassroomExam, Partial<Record<AiClassroomSubject, AiClassroomChapter[]>>> = {
  jee: {
    physics: [
      { id: 'current-electricity', title: 'Current Electricity', sessions: sessionCatalog.jee },
      { id: 'mathematical-tools', title: 'Mathematical Tools', sessions: mathematicalToolsSessions },
      { id: 'laws-of-motion', title: 'Laws of Motion', sessions: lawsOfMotionSessions },
    ],
    chemistry: demoChapter('chemistry'),
    maths: [{
      id: 'mensuration',
      title: 'Mensuration',
      sessions: jeeMensurationSessions,
      demoBasePath: '/ai-classroom/demos/jee/maths/mensuration',
    }],
  },
  neet: {
    physics: [
      { id: 'current-electricity', title: 'Current Electricity', sessions: sessionCatalog.neet },
      { id: 'mathematical-tools', title: 'Mathematical Tools', sessions: mathematicalToolsSessions },
      { id: 'laws-of-motion', title: 'Laws of Motion', sessions: lawsOfMotionSessions },
    ],
    chemistry: demoChapter('chemistry'),
    biology: demoChapter('biology'),
  },
};

export const aiClassroomSubjects: { id: AiClassroomSubject; label: string; description: string }[] = [
  { id: 'physics', label: 'Physics', description: 'Explore the principles behind motion, energy, and matter.' },
  { id: 'chemistry', label: 'Chemistry', description: 'See reactions, structures, and processes in action.' },
  { id: 'maths', label: 'Maths', description: 'Build intuition through visual reasoning and problem solving.' },
  { id: 'biology', label: 'Biology', description: 'Discover living systems through interactive explanations.' },
];
