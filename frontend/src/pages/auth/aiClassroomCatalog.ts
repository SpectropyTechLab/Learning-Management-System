export type AiClassroomExam = 'jee' | 'neet';
export type AiClassroomSubject = 'physics' | 'chemistry' | 'maths' | 'biology';

export type AiClassroomChapter = {
  id: string;
  title: string;
  demo?: boolean;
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

// Original HTML files must remain in private storage, outside frontend/public.
export const aiClassroomCatalog: Record<AiClassroomExam, Partial<Record<AiClassroomSubject, AiClassroomChapter[]>>> = {
  jee: {
    physics: [{ id: 'current-electricity', title: 'Current Electricity' }],
    chemistry: demoChapter('chemistry'),
    maths: demoChapter('maths'),
  },
  neet: {
    physics: [{ id: 'current-electricity', title: 'Current Electricity' }],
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
