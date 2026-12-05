export type ProgrammeId =
  | 'spark'
  | 'catalyst'
  | 'future-foundation'
  | 'maestro'
  | 'pioneer'
  | 'techno-customized';

export type ProgrammeDetail = {
  id: ProgrammeId;
  name: string;
  shortName: string;
  promise: string;
  grades: string;
  curriculum: string;
  periods: string;
  assessments: string;
  outcome: string;
  modalId?: string;
  accent: string;
  soft: string;
  border: string;
};

export const academicCycle = [
  {
    label: 'Plan',
    detail: 'Curriculum mapping and academic architecture',
    image: '/landing-proof/Plan.png',
    imageAlt: 'A digital lesson-planning workspace in a classroom setting',
  },
  {
    label: 'Teach',
    detail: 'Books, digital content and teacher enablement',
    image: '/landing-proof/Teach.png',
    imageAlt: 'A teacher using interactive digital content in a classroom',
  },
  {
    label: 'Practise',
    detail: 'Guided application and structured reinforcement',
    image: '/landing-proof/Practice.png',
    imageAlt: 'Students collaborating during guided classroom practice',
  },
  {
    label: 'Assess',
    detail: 'OMR and on-campus tablet examinations',
    image: '/landing-proof/Assess.png',
    imageAlt: 'Students completing a supervised school assessment',
  },
  {
    label: 'Analyse',
    detail: 'School-to-student performance intelligence',
    image: '/landing-proof/cycle-analyse.png',
    imageAlt: 'Spectropy Result Analysis Portal school dashboard',
  },
  {
    label: 'Improve',
    detail: 'Targeted intervention and academic reviews',
    image: '/landing-proof/ra-analysis-1.png',
    imageAlt: 'Spectropy IIT Foundation school performance analysis report',
  },
] as const;

export const schoolSolutions = [
  {
    challenge: 'Learning gaps and uneven concept clarity',
    solution: 'Differentiated foundation programmes, diagnostics and remediation',
    outcome: 'Every learner gets a clearer path from fundamentals to application.',
    image: '/students.png',
    imageAlt: 'Students building stronger academic foundations',
  },
  {
    challenge: 'Teacher quality and growth tracking',
    solution: 'Teacher guides, training, classroom support and reviews',
    outcome: 'Teachers receive practical support that strengthens classroom delivery.',
    image: '/landing-proof/Teach.png',
    imageAlt: 'A teacher using interactive digital classroom content',
  },
  {
    challenge: 'Balancing board and foundation workload',
    solution: 'Curriculum mapping and coordinated academic planning',
    outcome: 'School learning and competitive readiness progress together.',
    image: '/landing-proof/Plan.png',
    imageAlt: 'A digital lesson plan representing coordinated academic planning',
  },
  {
    challenge: 'Limited practice and application time',
    solution: 'Integrated books, guided practice and digital resources',
    outcome: 'Students move from passive recall to purposeful problem solving.',
    image: '/landing-proof/Practice.png',
    imageAlt: 'Students working together during guided classroom practice',
  },
  {
    challenge: 'Assessment quality and fragmented analytics',
    solution: 'Structured assessments, blueprints and RA Portal reports',
    outcome: 'Schools can see what students know, where they struggle and what to do next.',
    image: '/landing-proof/cycle-analyse.png',
    imageAlt: 'The Spectropy Result Analysis Portal dashboard',
  },
  {
    challenge: 'Olympiad, JEE/NEET and future readiness',
    solution: 'Progressive foundation pathways and advanced problems',
    outcome: 'Higher-order thinking develops without weakening board performance.',
    image: '/ladder.png',
    imageAlt: 'A visual learning ladder representing progressive competition readiness',
  },
  {
    challenge: 'School-level computer-based testing',
    solution: 'On-campus tablet exams and OMR assessment services',
    outcome: 'Modern examination delivery reaches the school campus with guided support.',
    image: '/landing-proof/Assess.png',
    imageAlt: 'Students completing a supervised school assessment',
  },
  {
    challenge: 'Measuring each student’s skill growth',
    solution: 'Student-level analytics, gap detection and intervention',
    outcome: 'Evidence turns into targeted academic action, not another static report.',
    image: '/landing-proof/ra-analysis-1.png',
    imageAlt: 'Spectropy performance analytics used to track learning progress',
  },
] as const;

export const programmes: ProgrammeDetail[] = [
  {
    id: 'spark',
    name: 'Spark',
    shortName: 'Essential Foundation',
    promise: 'Build essential concepts with a focused SCERT pathway.',
    grades: 'Grades 6–9',
    curriculum: 'Up to 60% selected SCERT chapters and topics',
    periods: '10 PCMB periods per week',
    assessments: '5 Part Tests + 1 Grand Test',
    outcome: 'Concept clarity and confident progression',
    modalId: 'program-spark',
    accent: 'bg-emerald-600',
    soft: 'bg-emerald-50',
    border: 'border-emerald-200',
  },
  {
    id: 'catalyst',
    name: 'Catalyst',
    shortName: 'Foundation Plus',
    promise: 'Strengthen school learning with a measured advanced extension.',
    grades: 'Grades 6–10',
    curriculum: '80% NCERT/SCERT + 20% Advanced',
    periods: '15 PCMB periods per week',
    assessments: '8 Part Tests + 2 Grand Tests',
    outcome: 'Stronger concepts and application',
    modalId: 'program-catalyst',
    accent: 'bg-cyan-600',
    soft: 'bg-cyan-50',
    border: 'border-cyan-200',
  },
  {
    id: 'future-foundation',
    name: 'Future Foundation',
    shortName: 'Comprehensive Foundation',
    promise: 'Build complete NCERT/SCERT mastery through structured learning.',
    grades: 'Grades 5–10',
    curriculum: '100% NCERT/SCERT',
    periods: '20 PCMB periods per week',
    assessments: '8 Part Tests + 2 Grand Tests',
    outcome: 'Deeper academic understanding',
    modalId: 'program-future',
    accent: 'bg-violet-600',
    soft: 'bg-violet-50',
    border: 'border-violet-200',
  },
  {
    id: 'maestro',
    name: 'Maestro',
    shortName: 'Advanced Learning',
    promise: 'Accelerate advanced learning and disciplined problem solving.',
    grades: 'Grades 6–10',
    curriculum: '20% NCERT + 80% Advanced',
    periods: '27 PCMB periods per week',
    assessments: '12 Part + 2 Unit + 2 Grand Tests',
    outcome: 'Advanced learning and problem solving',
    modalId: 'program-maestro',
    accent: 'bg-amber-500',
    soft: 'bg-amber-50',
    border: 'border-amber-200',
  },
  {
    id: 'pioneer',
    name: 'Pioneer',
    shortName: 'Competition Readiness',
    promise: 'Develop higher-order readiness for JEE, NEET and Olympiads.',
    grades: 'Grades 6–10',
    curriculum: '100% Advanced',
    periods: '27 PCMB periods per week',
    assessments: '12 Part + 2 Unit + 2 Grand Tests',
    outcome: 'Higher-order and competition readiness',
    modalId: 'program-pioneer',
    accent: 'bg-blue-700',
    soft: 'bg-blue-50',
    border: 'border-blue-200',
  },
  {
    id: 'techno-customized',
    name: 'Techno-Customized',
    shortName: 'School-Specific Solution',
    promise: 'Configure curriculum, subjects, materials and assessment to the school.',
    grades: 'Grades 6–10',
    curriculum: 'Customized NCERT/SCERT + Advanced',
    periods: 'As agreed with the school',
    assessments: 'Customized assessment plan',
    outcome: 'Academic alignment, flexibility and accountability',
    modalId: 'program-techno',
    accent: 'bg-fuchsia-700',
    soft: 'bg-fuchsia-50',
    border: 'border-fuchsia-200',
  },
];

export const serviceGroups = [
  {
    id: 'resources',
    label: 'Academic resources',
    summary: 'A coherent learning system in print and digital formats.',
    image: '/blueprint.png',
    imageAlt: 'A visual reference connecting books with integrated science and mathematics learning',
    items: [
      ['Learning materials', 'Programme-specific concept books, practice workbooks and student resources.'],
      ['Question papers and OMR', 'Printed examination papers and physical OMR answer sheets for schools.'],
      ['Guided practice', 'Structured classroom and independent-practice material linked to learning goals.'],
    ],
  },
  {
    id: 'digital',
    label: 'Digital learning',
    summary: 'Classroom-ready experiences for teachers and students.',
    image: '/landing-proof/Digital_Teaching.png',
    imageAlt: 'The real Spectropy Teaching Studio displaying an interactive science laboratory',
    items: [
      ['Digital teaching content', 'Visual explanations, animations and interactive simulations for classroom use.'],
      ['Recorded video lectures', 'Subject-wise explanations for revision, recall and guided self-study.'],
      ['Learning platform', 'Digital access to instructional resources and learning support.'],
    ],
  },
  {
    id: 'assessment',
    label: 'Assessment and intelligence',
    summary: 'Reliable testing connected to useful academic decisions.',
    image: '/landing-proof/cycle-analyse.png',
    imageAlt: 'The Spectropy Result Analysis Portal dashboard',
    items: [
      ['On-campus tablet exams', 'Computer-based examinations conducted at the school with Spectropy support.'],
      ['Assessment blueprints', 'Purposeful tests mapped to learning goals, skills and difficulty.'],
      ['RA Portal', 'School, class, teacher and student reports with diagnostic learning insights.'],
    ],
  },
  {
    id: 'enablement',
    label: 'School enablement',
    summary: 'People and implementation support that sustain the programme.',
    image: '/landing-proof/Teach.png',
    imageAlt: 'A supported classroom using digital learning content',
    items: [
      ['Teacher development', 'Offline and online orientation, pedagogy workshops and subject support.'],
      ['Academic audit visits', 'Implementation review, classroom observation and corrective recommendations.'],
      ['Community support', 'Parent seminars and specialist-led subject-enrichment sessions.'],
    ],
  },
] as const;

export const proofProducts = [
  {
    id: 'teaching-content',
    eyebrow: 'For teachers',
    title: 'Digital Teaching Content',
    description: 'Concept visualisation, simulations and structured classroom storytelling.',
    points: ['Classroom-ready', 'Interactive concepts', 'Structured teaching'],
    proofType: 'video-or-screen',
  },
  {
    id: 'ra-portal',
    eyebrow: 'For school leaders',
    title: 'RA Portal Intelligence',
    description: 'Move beyond marks to identify learning gaps and guide intervention.',
    points: ['School to student', 'Skill-level insight', 'Targeted review'],
    proofType: 'report',
  },
  {
    id: 'tablet-exams',
    eyebrow: 'At the school campus',
    title: 'Tablet-Based Examinations',
    description: 'A supported CBT-style examination experience with evaluation and analytics.',
    points: ['On-campus delivery', 'Digital readiness', 'Performance analytics'],
    proofType: 'photo-gallery',
  },
  {
    id: 'learning-materials',
    eyebrow: 'For sustained learning',
    title: 'Books and Learning Materials',
    description: 'Concept books and practice resources designed around programme outcomes.',
    points: ['Concept clarity', 'Guided practice', 'Curriculum aligned'],
    proofType: 'pdf-preview',
  },
] as const;

// Replace or extend these entries only with approved, real Spectropy evidence.
// Public files belong in frontend/public/landing-proof/ and should keep stable names.
export const landingProofAssets = {
  raPortalSample: {
    href: '/IIT_Foundation_Analysis_MH2662.pdf',
    label: 'Open sample analysis report',
  },
  digitalTeachingSample: {
    href: '/landing-proof/scorm-previews/digital-teaching/index.html',
    label: 'Open sample digital lesson',
  },
  learningMaterialSamples: [
    {
      id: 'classwork',
      title: 'Concept Book',
      shortTitle: 'Concept',
      detail: 'Structured explanations for concept clarity',
      href: '/landing-proof/scorm-previews/classwork/index.html',
      thumbnail: '/landing-proof/Spectropy_Concept.png',
    },
    {
      id: 'workbook',
      title: 'Student Workbook',
      shortTitle: 'Workbook',
      detail: 'Structured practice and reinforcement',
      href: '/landing-proof/scorm-previews/workbook/index.html',
      thumbnail: '/landing-proof/Spectropy_Workbook.png',
    },
    {
      id: 'tlm',
      title: 'Teaching Learning Material',
      shortTitle: 'TLM',
      detail: 'Visual resources for concept delivery',
      href: '/landing-proof/scorm-previews/tlm/index.html',
      thumbnail: '/landing-proof/Spectropy_TLM.png',
    },
  ],
  teachingContentVideo: null as null | { href: string; poster?: string; label: string },
  tabletExamGallery: [] as Array<{ src: string; alt: string }>,
  learningMaterialPdf: null as null | { href: string; cover?: string; label: string },
};
