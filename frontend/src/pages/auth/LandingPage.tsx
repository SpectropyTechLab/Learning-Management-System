import React, { useState, useEffect, useRef } from 'react';
import toast from 'react-hot-toast';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Sparkles } from 'lucide-react';
import logo from "/spectropy_logo.png";
import EventsPage from './Eventspage';
import FutureFoundationSlider from './FutureFoundationSlider';
import HappyClientsSlider from './HappyClientsSlider';
import AiClassroomIntro from './AiClassroomIntro';
import Programfuturefoundation from './FFProgram';
import Programcatalyst from './CATProgram';
import Programmaestro from './MAEProgram';
import Programpionner from './PIOProgram';
import Fourpillars from './fourpillars';
import AwardsRewards from './AwardsRewards';
import {
    AcademicCycleHeroVisual,
    AcademicServicesExplorer,
    FoundationProgrammeExplorer,
    ProductProofShowcase,
    SchoolImpactStrip,
    SchoolSolutionsJourney,
} from './LandingExperienceUpgrade';
import { programmes, type ProgrammeDetail } from './landingContent';

// --- SVGs for Icons ---
const MenuIcon = () => (
    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
);
const CloseIcon = () => (
    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
);
const PhoneIcon = () => (
    <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" /></svg>
);
const MailIcon = () => (
    <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
);
const WhatsAppIcon = () => (
    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12.04 2C6.55 2 2.09 6.46 2.09 11.95c0 1.95.57 3.77 1.56 5.31L2 22l4.93-1.6a9.9 9.9 0 0 0 5.11 1.4h.01c5.49 0 9.95-4.46 9.95-9.95S17.53 2 12.04 2zm0 17.92h-.01a7.9 7.9 0 0 1-4.03-1.11l-.29-.17-2.93.95.96-2.85-.19-.3a7.91 7.91 0 0 1-1.21-4.19C4.34 7.6 7.69 4.25 12.04 4.25c4.35 0 7.69 3.35 7.69 7.7 0 4.35-3.34 7.97-7.69 7.97zm4.34-5.8c-.24-.12-1.41-.7-1.63-.78-.22-.08-.38-.12-.55.12-.17.24-.63.78-.77.94-.14.16-.28.18-.52.06-.24-.12-1-.37-1.9-1.18-.7-.62-1.17-1.39-1.31-1.63-.14-.24-.02-.37.1-.49.11-.11.24-.28.36-.42.12-.14.16-.24.24-.4.08-.16.04-.3-.02-.42-.06-.12-.55-1.32-.75-1.8-.2-.48-.41-.41-.55-.42-.14 0-.3-.02-.46-.02-.16 0-.42.06-.64.3-.22.24-.84.82-.84 2 0 1.18.86 2.32.98 2.48.12.16 1.7 2.6 4.12 3.65.58.25 1.03.4 1.38.52.58.18 1.11.15 1.53.09.47-.07 1.41-.58 1.61-1.14.2-.56.2-1.04.14-1.14-.06-.1-.22-.16-.46-.28z" />
    </svg>
);
const LocationIcon = () => (
    <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
);
type AppLink = {
    href: string;
    label: string;
    description: string;
    variant: 'blue' | 'indigo' | 'teal' | 'emerald' | 'slate';
    type: 'internal' | 'external';
};

const ProgrammeFactSheet = ({ programme }: { programme: ProgrammeDetail }) => {
    const isSpark = programme.id === 'spark';
    const visualSteps = isSpark
        ? [
            { label: 'Learning scope', value: 'Selected SCERT chapters and topics', note: 'A deliberately focused curriculum scope.' },
            { label: 'Teaching cadence', value: '10 PCMB periods every week', note: 'The weekly time structure for programme delivery.' },
            { label: 'Progress checks', value: '5 Part Tests', note: 'Periodic checkpoints across the selected learning scope.' },
            { label: 'Consolidation', value: '1 Grand Test', note: 'A cumulative assessment at programme level.' },
        ]
        : [
            { label: 'Learner range', value: 'Grades 6–10', note: 'The grade range available for school-level configuration.' },
            { label: 'Curriculum blend', value: 'NCERT/SCERT + Advanced', note: 'The curriculum mix is configured with the school.' },
            { label: 'Academic timetable', value: 'Periods agreed with the school', note: 'Delivery intensity follows the approved school plan.' },
            { label: 'Assessment design', value: 'Customized assessment plan', note: 'The testing structure aligns with the selected pathway.' },
        ];
    const orbitLabels = isSpark
        ? ['Selected SCERT', '10 periods / week', '5 Part Tests', '1 Grand Test']
        : ['Grades 6–10', 'Curriculum mix', 'School timetable', 'Assessment plan'];

    return (
        <div className="mx-auto w-full max-w-6xl overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-2xl">
            <div className={`h-2 w-full ${programme.accent}`} />
            <div className="grid gap-6 bg-slate-950 p-6 text-white md:grid-cols-[0.88fr_1.12fr] md:p-9">
                <div className="flex flex-col justify-center">
                    <div>
                        <div className="text-xs font-extrabold uppercase tracking-[0.18em] text-cyan-300">{programme.shortName}</div>
                        <h2 className="mt-4 text-4xl font-black tracking-tight">{programme.name}</h2>
                        <p className="mt-4 max-w-lg text-base font-semibold leading-7 text-slate-300">{programme.promise}</p>
                    </div>
                    <div className="mt-6 inline-flex max-w-md items-center gap-3 rounded-2xl border border-cyan-300/20 bg-cyan-300/10 p-4">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cyan-300 font-black text-slate-950">✓</span>
                        <div>
                            <div className="text-xs font-bold uppercase tracking-[0.16em] text-cyan-300">Designed outcome</div>
                            <p className="mt-1 font-bold leading-6">{programme.outcome}</p>
                        </div>
                    </div>
                </div>
                <div className="relative mx-auto h-[17rem] w-full max-w-[32rem] overflow-hidden rounded-[2rem] border border-white/10 bg-gradient-to-br from-blue-950 to-slate-900">
                    <motion.div
                        className="absolute left-1/2 top-1/2 h-44 w-44 -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-cyan-300/35"
                        animate={{ rotate: 360 }}
                        transition={{ duration: 24, repeat: Infinity, ease: 'linear' }}
                    />
                    <motion.div
                        className="absolute left-1/2 top-1/2 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full border border-blue-400/20"
                        animate={{ rotate: -360 }}
                        transition={{ duration: 32, repeat: Infinity, ease: 'linear' }}
                    />
                    <div className="absolute left-1/2 top-1/2 flex h-28 w-28 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-cyan-200/30 bg-slate-950 text-center shadow-[0_0_50px_rgba(34,211,238,0.16)]">
                        <span className="px-3 text-sm font-black leading-5 text-white">{isSpark ? 'Essential foundation' : 'School-specific blueprint'}</span>
                    </div>
                    {orbitLabels.map((label, index) => {
                        const positions = ['left-4 top-5', 'right-4 top-8', 'bottom-6 left-6', 'bottom-5 right-4'];
                        return (
                            <motion.div
                                key={label}
                                className={`absolute ${positions[index]} rounded-full border border-white/10 bg-white/10 px-3 py-2 text-xs font-bold text-cyan-100 backdrop-blur-md`}
                                initial={{ opacity: 0, scale: 0.8 }}
                                animate={{ opacity: 1, scale: 1, y: [0, -4, 0] }}
                                transition={{ opacity: { delay: index * 0.1 }, scale: { delay: index * 0.1 }, y: { duration: 3 + index * 0.35, repeat: Infinity } }}
                            >
                                {label}
                            </motion.div>
                        );
                    })}
                </div>
            </div>

            <div className="p-6 md:p-9">
                <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                        <div className="text-xs font-extrabold uppercase tracking-[0.18em] text-blue-700">Programme flow</div>
                        <h3 className="mt-2 text-2xl font-black text-slate-950">How this pathway is assembled</h3>
                    </div>
                    <p className="max-w-md text-sm font-semibold leading-6 text-slate-500">The same programme facts are organized here as a delivery sequence, making the academic structure easier to understand.</p>
                </div>
                <div className="mt-6 grid gap-3 md:grid-cols-4">
                    {visualSteps.map((step, index) => (
                        <motion.div
                            key={step.label}
                            className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 p-4"
                            initial={{ opacity: 0, y: 18 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: index * 0.08, duration: 0.35 }}
                            whileHover={{ y: -5 }}
                        >
                            <div className={`absolute inset-x-0 top-0 h-1 ${programme.accent}`} />
                            <div className="text-xs font-black text-blue-600">0{index + 1}</div>
                            <div className="mt-3 text-xs font-bold uppercase tracking-[0.13em] text-slate-400">{step.label}</div>
                            <div className="mt-2 text-sm font-black leading-5 text-slate-950">{step.value}</div>
                            <p className="mt-2 text-xs font-semibold leading-5 text-slate-500">{step.note}</p>
                        </motion.div>
                    ))}
                </div>
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-blue-50 px-4 py-3 text-sm font-semibold text-slate-600">
                    <span>{programme.grades}</span>
                    <span>{programme.curriculum}</span>
                    <span>{programme.periods}</span>
                    <span>{programme.assessments}</span>
                </div>
            </div>
        </div>
    );
};

type EbookProgrammeId = 'spark' | 'catalyst' | 'future-foundation' | 'maestro';

const programmeEbooks: Record<EbookProgrammeId, {
    programme: string;
    folder: string;
    accent: string;
    books: Array<{ title: string; description: string; courseFolder: string }>;
}> = {
    spark: {
        programme: 'Spark',
        folder: 'spark',
        accent: 'from-emerald-500 to-teal-700',
        books: [
            { title: 'Concept Book', description: 'Focused concepts for the selected SCERT learning scope.', courseFolder: 'concept' },
            { title: 'Student Workbook', description: 'Guided practice aligned with the Spark teaching sequence.', courseFolder: 'workbook' },
        ],
    },
    catalyst: {
        programme: 'Catalyst',
        folder: 'catalyst',
        accent: 'from-cyan-500 to-blue-700',
        books: [
            { title: 'Concept Book', description: 'School learning strengthened with measured advanced extension.', courseFolder: 'concept' },
            { title: 'Student Workbook', description: 'Application practice mapped to the Catalyst pathway.', courseFolder: 'workbook' },
        ],
    },
    'future-foundation': {
        programme: 'Future Foundation',
        folder: 'future-foundation',
        accent: 'from-violet-500 to-indigo-800',
        books: [
            { title: 'Concept Book', description: 'Complete NCERT/SCERT concept development for structured learning.', courseFolder: 'concept' },
            { title: 'Student Workbook', description: 'Progressive practice supporting complete curriculum mastery.', courseFolder: 'workbook' },
        ],
    },
    maestro: {
        programme: 'Maestro',
        folder: 'maestro',
        accent: 'from-amber-500 to-orange-700',
        books: [
            { title: 'Concept Book', description: 'Advanced concepts and disciplined problem-solving methods.', courseFolder: 'concept' },
            { title: 'Student Workbook', description: 'Higher-order practice for the Maestro academic pathway.', courseFolder: 'workbook' },
        ],
    },
};

const ProgrammeEbookShelf = ({ programmeId }: { programmeId: EbookProgrammeId }) => {
    const shelf = programmeEbooks[programmeId];

    return (
        <section className="mx-auto w-full max-w-6xl overflow-hidden rounded-[2rem] border border-blue-100 bg-white p-5 shadow-xl shadow-blue-950/5 sm:p-7">
            <div>
                <div>
                    <div className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#0b2b5d]">Programme learning materials</div>
                    <h2 className="mt-2 text-2xl font-black text-slate-950 sm:text-3xl">Explore the {shelf.programme} learning materials</h2>
                    <p className="mt-2 max-w-2xl text-sm font-medium leading-6 text-slate-600">Open the {shelf.programme} concept book or workbook to explore its learning content.</p>
                </div>
            </div>

            <div className="mt-6 grid gap-5 md:grid-cols-2">
                {shelf.books.map((book, index) => {
                    const href = `/landing-proof/programme-ebooks/${shelf.folder}/${book.courseFolder}/index.html`;
                    return (
                        <a
                            key={book.courseFolder}
                            href={href}
                            target="_blank"
                            rel="noreferrer"
                            className="group grid min-h-60 grid-cols-[8.5rem_1fr] overflow-hidden rounded-3xl border border-slate-200 bg-slate-50 text-left transition-all duration-300 hover:-translate-y-1 hover:border-blue-200 hover:bg-white hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b2b5d]"
                        >
                            <div className={`relative m-4 mr-0 overflow-hidden rounded-r-xl rounded-l-sm bg-gradient-to-br ${shelf.accent} p-4 text-white shadow-[10px_14px_25px_rgba(15,23,42,.22)]`}>
                                <div className="absolute inset-y-0 left-0 w-2 bg-black/15" />
                                <div className="text-[10px] font-black uppercase tracking-[0.16em] text-white/70">Spectropy</div>
                                <div className="mt-7 text-lg font-black leading-tight">{book.title}</div>
                                <div className="mt-3 h-px w-10 bg-white/50" />
                                <div className="mt-3 text-[10px] font-bold leading-4 text-white/75">{shelf.programme}</div>
                                <motion.div className="absolute -bottom-8 -right-8 h-24 w-24 rounded-full border border-white/20" animate={{ scale: [0.9, 1.08, 0.9] }} transition={{ duration: 4 + index, repeat: Infinity, ease: 'easeInOut' }} />
                            </div>
                            <div className="flex flex-col justify-center p-5">
                                <div className="text-xs font-extrabold uppercase tracking-[0.16em] text-blue-700">SCORM course {String(index + 1).padStart(2, '0')}</div>
                                <h3 className="mt-2 text-xl font-black text-slate-950">{book.title}</h3>
                                <p className="mt-2 text-sm font-medium leading-6 text-slate-600">{book.description}</p>
                            </div>
                        </a>
                    );
                })}
            </div>
        </section>
    );
};

const LandingSoundControl = () => {
    const audioRef = useRef<HTMLAudioElement>(null);
    const fadeFrameRef = useRef<number | null>(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [wasEnabled, setWasEnabled] = useState(
        () => typeof window !== 'undefined' && window.localStorage.getItem('spectropy-landing-sound') === 'on',
    );

    useEffect(() => {
        return () => {
            if (fadeFrameRef.current !== null) window.cancelAnimationFrame(fadeFrameRef.current);
        };
    }, []);

    useEffect(() => {
        const handleVisibility = () => {
            const audio = audioRef.current;
            if (!audio || !isPlaying) return;
            if (document.hidden) {
                audio.pause();
                return;
            }
            void audio.play().catch(() => setIsPlaying(false));
        };
        document.addEventListener('visibilitychange', handleVisibility);
        return () => document.removeEventListener('visibilitychange', handleVisibility);
    }, [isPlaying]);

    const fadeTo = (target: number, pauseAfter = false) => {
        const audio = audioRef.current;
        if (!audio) return;
        if (fadeFrameRef.current !== null) window.cancelAnimationFrame(fadeFrameRef.current);
        const start = audio.volume;
        const startedAt = performance.now();
        const duration = 650;
        const animate = (now: number) => {
            const progress = Math.min((now - startedAt) / duration, 1);
            audio.volume = start + (target - start) * progress;
            if (progress < 1) {
                fadeFrameRef.current = window.requestAnimationFrame(animate);
            } else if (pauseAfter) {
                audio.pause();
            }
        };
        fadeFrameRef.current = window.requestAnimationFrame(animate);
    };

    const toggleSound = async () => {
        const audio = audioRef.current;
        if (!audio) return;
        if (isPlaying) {
            fadeTo(0, true);
            setIsPlaying(false);
            setWasEnabled(false);
            window.localStorage.setItem('spectropy-landing-sound', 'off');
            return;
        }

        audio.volume = 0;
        try {
            await audio.play();
            setIsPlaying(true);
            setWasEnabled(true);
            window.localStorage.setItem('spectropy-landing-sound', 'on');
            fadeTo(0.1);
        } catch {
            setIsPlaying(false);
        }
    };

    return (
        <div className="fixed bottom-5 right-5 z-50 sm:bottom-7 sm:right-7">
            <audio ref={audioRef} src="/landing-proof/audio/first-light-particles.mp3" loop preload="none" />
            <button
                type="button"
                onClick={toggleSound}
                aria-pressed={isPlaying}
                aria-label={isPlaying ? 'Turn landing page music off' : 'Turn landing page music on'}
                className={`group flex items-center gap-2.5 rounded-full border px-3.5 py-2.5 text-xs font-extrabold shadow-2xl backdrop-blur-xl transition hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 ${
                    isPlaying
                        ? 'border-cyan-300/40 bg-slate-950/90 text-cyan-200'
                        : 'border-white/60 bg-white/90 text-slate-800'
                }`}
            >
                <span className={`flex h-7 w-7 items-center justify-center rounded-full ${isPlaying ? 'bg-cyan-300 text-slate-950' : 'bg-slate-900 text-white'}`}>
                    {isPlaying ? (
                        <span className="flex items-end gap-0.5" aria-hidden="true"><span className="h-2 w-0.5 animate-pulse bg-current" /><span className="h-3 w-0.5 animate-pulse bg-current" /><span className="h-1.5 w-0.5 animate-pulse bg-current" /></span>
                    ) : (
                        <span aria-hidden="true">♪</span>
                    )}
                </span>
                <span>{isPlaying ? 'Sound on' : wasEnabled ? 'Resume sound' : 'Experience with sound'}</span>
            </button>
        </div>
    );
};

const navItems = [
    { label: 'Home', action: 'scroll', target: 'home' },
    { label: 'Solutions', action: 'scroll', target: 'solutions' },
    { label: 'Programmes', action: 'scroll', target: 'programmes' },
    { label: 'Services', action: 'scroll', target: 'services' },
    { label: 'Clients', action: 'scroll', target: 'happy-clients' },
] as const;

const appLinks: AppLink[] = [
    {
        href: '/login',
        label: 'Spectropy OS',
        description: 'Central operating system for Spectropy products and intelligence workflows.',
        variant: 'blue',
        type: 'internal',
    },
    {
        href: 'https://ra-portal-frontend.vercel.app/login',
        label: 'RA Portal',
        description: 'Results and analysis portal for institution-level visibility.',
        variant: 'indigo',
        type: 'external',
    },
    {
        href: 'https://spectropy.m.frappe.cloud/desk',
        label: 'ERP',
        description: 'Enterprise resource planning workspace for operations and administration.',
        variant: 'slate',
        type: 'external',
    },
    {
        href: 'https://spectropy-crm.pages.dev/',
        label: 'CRM',
        description: 'Customer relationship management workspace.',
        variant: 'teal',
        type: 'external',
    },
];

const appCardClasses: Record<AppLink['variant'], string> = {
    blue: 'bg-blue-50 border-blue-100 text-blue-800',
    indigo: 'bg-indigo-50 border-indigo-100 text-indigo-800',
    teal: 'bg-teal-50 border-teal-100 text-teal-800',
    emerald: 'bg-emerald-50 border-emerald-100 text-emerald-800',
    slate: 'bg-slate-100 border-slate-200 text-slate-800',
};

const LandingPage: React.FC = () => {
    const navigate = useNavigate();
    const [isScrolled, setIsScrolled] = useState(false);
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const [activeModal, setActiveModal] = useState<string | null>(null);
    const [showLoginOptions, setShowLoginOptions] = useState(false);
    const loginMenuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!showLoginOptions) return;
        const closeOnOutsideClick = (event: PointerEvent) => {
            if (!loginMenuRef.current?.contains(event.target as Node)) setShowLoginOptions(false);
        };
        const closeOnEscape = (event: KeyboardEvent) => {
            if (event.key === 'Escape') setShowLoginOptions(false);
        };
        document.addEventListener('pointerdown', closeOnOutsideClick);
        document.addEventListener('keydown', closeOnEscape);
        return () => {
            document.removeEventListener('pointerdown', closeOnOutsideClick);
            document.removeEventListener('keydown', closeOnEscape);
        };
    }, [showLoginOptions]);

    useEffect(() => {
        const handleScroll = () => {
            setIsScrolled(window.scrollY > 10);
            if (showLoginOptions) setShowLoginOptions(false);
        };
        window.addEventListener('scroll', handleScroll);
        return () => window.removeEventListener('scroll', handleScroll);
    }, [showLoginOptions]);

    useEffect(() => {
        const handleResize = () => {
            if (window.innerWidth >= 1024) {
                setIsMobileMenuOpen(false);
            }
        };

        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    const scrollToSection = (id: string) => {
        const element = document.getElementById(id);
        if (element) {
            element.scrollIntoView({ behavior: 'smooth' });
        }
        setIsMobileMenuOpen(false);
        setShowLoginOptions(false);
    };

    const openModal = (modalName: string) => {
        setActiveModal(modalName);
        setIsMobileMenuOpen(false);
        setShowLoginOptions(false);
        document.body.style.overflow = 'hidden'; // Prevent background scrolling
    };

    const closeModal = () => {
        setActiveModal(null);
        document.body.style.overflow = 'auto';
    };

    const closeMenus = () => {
        setIsMobileMenuOpen(false);
        setShowLoginOptions(false);
    };

    const handleAppAccess = (app: AppLink) => {
        closeMenus();

        if (app.type === 'internal') {
            navigate(app.href);
            return;
        }

        toast.success(`${app.label} opened in a new tab.`);
    };

    const renderAppLink = (app: AppLink, compact = false) => {
        const className = compact
            ? `block w-full rounded-xl border px-3 py-2 text-left font-semibold transition-all hover:-translate-y-0.5 hover:shadow-md ${appCardClasses[app.variant]}`
            : `block w-full rounded-2xl border p-4 text-left transition-all hover:-translate-y-0.5 hover:shadow-md ${appCardClasses[app.variant]}`;

        const content = (
            <>
                <h3 className={`${compact ? 'text-sm' : 'text-base'} font-bold`}>{app.label}</h3>
                <p className={`${compact ? 'mt-0.5 truncate text-[11px]' : 'mt-2 text-xs'} text-slate-600`}>{app.description}</p>
            </>
        );

        if (app.type === 'external') {
            return (
                <a
                    key={app.label}
                    href={app.href}
                    target={app.label === 'CRM' ? '_self' : '_blank'}
                    rel="noreferrer"
                    onClick={closeMenus}
                    className={className}
                >
                    {content}
                </a>
            );
        }

        return (
            <button
                key={app.label}
                type="button"
                onClick={() => handleAppAccess(app)}
                className={className}
            >
                {content}
            </button>
        );
    };

    // Happy clients slider is rendered directly below the Programs section.
    return (
        <div className="relative min-h-screen bg-white font-sans text-slate-800">
            <LandingSoundControl />

            {/* --- MODALS (Overlays) --- */}
            {activeModal && (
                <div className="fixed inset-0 z-[60] flex h-full w-full bg-white">
                    <div className="relative h-full w-full overflow-y-auto">
                        {activeModal !== 'events' && (
                            <button
                                onClick={closeModal}
                                className="absolute right-4 top-4 z-10 rounded-full bg-slate-100 p-2 transition-colors hover:bg-slate-200"
                            >
                                <CloseIcon />
                            </button>
                        )}

                        {/*<div className="p-8 md:p-12 h-full overflow-y-auto bg-red-500">*/}
                        {activeModal === 'events' && (
                            <button
                                onClick={closeModal}
                                className="absolute right-4 top-4 z-10 rounded-full bg-slate-100 p-2 transition-colors hover:bg-slate-200"
                            >
                                <CloseIcon />
                            </button>
                        )}

                        <div className="container mx-auto flex min-h-full items-start justify-center px-4 py-16 sm:px-6">
                            {/* Content for Programs Modal */}
                            {/* --- 1. FUTURE FOUNDATION MODAL (Detailed View) --- */}
                            {activeModal === 'program-future' && (
                                <div className="w-full space-y-8">
                                    <Programfuturefoundation />
                                    <ProgrammeEbookShelf programmeId="future-foundation" />
                                </div>
                            )}

                            {/* --- 2. CATALYST PROGRAM MODAL (Detailed View) --- */}
                            {activeModal === 'program-catalyst' && (
                                <div className="w-full space-y-8">
                                    <Programcatalyst />
                                    <ProgrammeEbookShelf programmeId="catalyst" />
                                </div>
                            )}

                            {/* --- 3. MAESTRO PROGRAM MODAL (Detailed View) --- */}
                            {activeModal === 'program-maestro' && (
                                <div className="w-full space-y-8">
                                    <Programmaestro />
                                    <ProgrammeEbookShelf programmeId="maestro" />
                                </div>
                            )}
                            {/* --- 4. PIONEER PROGRAM MODAL (Detailed View) --- */}
                            {activeModal === 'program-pioneer' && (
                                < Programpionner/>
                            )}

                            {activeModal === 'program-spark' && (
                                <div className="w-full space-y-8">
                                    <ProgrammeFactSheet programme={programmes.find((programme) => programme.id === 'spark')!} />
                                    <ProgrammeEbookShelf programmeId="spark" />
                                </div>
                            )}

                            {activeModal === 'program-techno' && (
                                <ProgrammeFactSheet programme={programmes.find((programme) => programme.id === 'techno-customized')!} />
                            )}

                            {/* Content for Blog Modal */}

                            {activeModal === 'events' && (
                                <EventsPage />
                            )}

                            {activeModal === 'Awards/Rewards' && (
                                <AwardsRewards />
                            )}

                        </div>
                        {/*</div>*/}
                    </div>
                </div>
            )}

            {/* --- HEADER --- */}
            <header
                className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${isScrolled ? 'bg-white shadow-md py-2' : 'bg-white/90 py-4 backdrop-blur-md'
                    }`}
            >
                <div className="container mx-auto flex items-center justify-between gap-3 px-4 md:px-6">
                    {/* Logo */}
                    <button
                        type="button"
                        aria-label="Go to the Spectropy home section"
                        className="flex cursor-pointer items-center rounded-2xl border border-white/70 bg-white/95 px-3 py-2 shadow-[0_12px_35px_-18px_rgba(15,23,42,.75)] backdrop-blur transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
                        onClick={() => scrollToSection('home')}
                    >
                        <img
                            src={logo}
                            alt="Spectropy Logo"
                            className="h-10 md:h-12 w-auto object-contain"
                        />
                    </button>

                    {/* Desktop Nav */}
                    <nav className="hidden items-center gap-2 lg:flex xl:gap-5">
                        {navItems.map((item) => (
                            <React.Fragment key={item.label}>
                                <button
                                    onClick={() => scrollToSection(item.target)}
                                    className="text-sm font-semibold text-slate-600 transition-colors hover:text-[#0b2b5d]"
                                >
                                    {item.label}
                                </button>
                                {item.label === 'Home' && <button
                                    type="button"
                                    onClick={() => navigate('/ai-classroom')}
                                    className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-cyan-300 bg-gradient-to-r from-cyan-50 to-sky-50 px-3 py-2 text-sm font-extrabold text-[#0b2b5d] shadow-[0_3px_13px_rgba(11,43,93,.10)] transition-all hover:-translate-y-0.5 hover:border-cyan-400 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                                >
                                    <Sparkles size={17} className="text-sky-600" aria-hidden="true" />
                                    AI Classroom
                                    <span className="rounded-full bg-cyan-100 px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-[#0b2b5d]">New</span>
                                </button>}
                            </React.Fragment>
                        ))}
                        <button
                            onClick={() => openModal('Awards/Rewards')}
                            className="hidden text-sm font-semibold text-slate-600 transition-colors hover:text-[#0b2b5d] xl:inline-flex"
                        >
                            Awards/Rewards
                        </button>

                        <button
                            onClick={() => setActiveModal('events')}
                            className="hidden text-sm font-semibold text-slate-600 transition-colors hover:text-[#0b2b5d] xl:inline-flex"
                        >
                            Client Services
                        </button>

                        {/* USER REQUEST 6: Contact Button */}
                        <Link
                            to="/contact"
                            className="text-sm font-semibold text-slate-600 transition-colors hover:text-[#0b2b5d]"
                        >
                            Contact
                        </Link>

                        {/* USER REQUEST 7: Login with Web Apps Dropdown */}
                        <div className="relative" ref={loginMenuRef}>
                            <button
                                onClick={() => setShowLoginOptions(!showLoginOptions)}
                                aria-expanded={showLoginOptions}
                                aria-haspopup="menu"
                                className="flex items-center rounded-full bg-[#0b2b5d] px-5 py-2 text-sm font-bold text-white shadow-sm transition-all hover:bg-[#071b3b] hover:shadow-md"
                            >
                                Login
                                <svg className="w-4 h-4 ml-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                            </button>

                            {showLoginOptions && (
                                <div className="animate-fade-in absolute right-0 top-full z-50 mt-2 w-[min(16rem,calc(100vw-2rem))] rounded-2xl border border-blue-100 bg-white p-2.5 shadow-2xl">
                                    <div className="mb-2 px-1 text-xs font-semibold uppercase tracking-wider text-slate-500">
                                        Quick Access
                                    </div>
                                    <div className="grid max-h-[60vh] gap-2 overflow-y-auto">
                                        {appLinks.map((app) => renderAppLink(app, true))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </nav>

                    {/* Mobile Menu Toggle */}
                    <button
                        className="rounded-full p-2 text-slate-700 transition-colors hover:bg-white/70 lg:hidden"
                        onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                        aria-label={isMobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                    >
                        {isMobileMenuOpen ? <CloseIcon /> : <MenuIcon />}
                    </button>
                </div>

                {/* Mobile Nav Dropdown */}
                {isMobileMenuOpen && (
                    <div className="absolute left-0 top-full w-full border-t border-slate-100 bg-white shadow-xl lg:hidden">
                        <div className="mx-auto flex max-h-[calc(100vh-5rem)] w-full max-w-7xl flex-col gap-4 overflow-y-auto px-4 py-4">
                        {navItems.map((item) => (
                            <React.Fragment key={item.label}>
                                <button
                                    onClick={() => scrollToSection(item.target)}
                                    className="border-b border-slate-100 py-2 text-left font-medium text-slate-700"
                                >
                                    {item.label}
                                </button>
                                {item.label === 'Home' && <button
                                    type="button"
                                    onClick={() => { setIsMobileMenuOpen(false); navigate('/ai-classroom'); }}
                                    className="flex items-center gap-2 rounded-xl border border-cyan-300 bg-cyan-50 px-3 py-2.5 text-left font-bold text-[#0b2b5d]"
                                >
                                    <Sparkles size={17} className="text-sky-600" aria-hidden="true" /> AI Classroom
                                    <span className="ml-auto rounded-full bg-cyan-100 px-2 py-0.5 text-[10px] uppercase tracking-wide">New</span>
                                </button>}
                            </React.Fragment>
                        ))}
                        <button
                            onClick={() => openModal('Awards/Rewards')}
                            className="border-b border-slate-100 py-2 text-left font-medium text-slate-700"
                        >
                            Awards/Rewards
                        </button>
                        <button
                            onClick={() => openModal('events')}
                            className="border-b border-slate-100 py-2 text-left font-medium text-slate-700"
                        >
                            Client Services
                        </button>
                        <Link
                            to="/contact"
                            className="border-b border-slate-100 py-2 text-left font-medium text-slate-700"
                        >
                            Contact
                        </Link>
                        <div className="rounded-2xl bg-slate-50 p-4">
                            <span className="text-xs font-bold uppercase text-slate-400">Quick Access</span>
                            <div className="mt-3 grid gap-3">
                                {appLinks.map((app) => renderAppLink(app, true))}
                            </div>
                        </div>
                        </div>
                    </div>
                )}
            </header>

            <AiClassroomIntro />

            {/* --- SCROLL 1: HERO + PURPOSE --- */}
            <section id="school-ecosystem" className="relative flex min-h-[100svh] flex-col overflow-hidden bg-white pb-6 pt-24 text-slate-950 sm:pt-28 lg:min-h-[calc(100svh-20rem)] lg:pb-5 lg:pt-8">
                <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_83%_55%,rgba(34,211,238,.10),transparent_32%),radial-gradient(circle_at_15%_15%,rgba(37,99,235,.06),transparent_30%)]"></div>

                {/* --- PART 1: HERO TEXT & BRIDGE VISUAL --- */}
                <div className="container relative z-10 mx-auto mb-5 grid flex-1 items-center gap-8 px-4 sm:px-6 lg:min-h-0 lg:grid-cols-2 lg:gap-10">

                    {/* Text Content */}
                    <div className="space-y-6 text-center lg:text-left">
                        <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50/90 px-4 py-2 text-[11px] font-extrabold uppercase tracking-[0.2em] text-blue-800 backdrop-blur">
                            <span className="h-1.5 w-1.5 rounded-full bg-cyan-500 shadow-[0_0_12px_rgba(6,182,212,.55)]"></span>
                            The school academic excellence partner
                        </div>
                        <h1 className="text-4xl font-extrabold leading-[1.04] tracking-[-0.035em] text-slate-950 sm:text-[2.75rem] md:text-5xl xl:text-[3.65rem]">
                            Turn every classroom into a <span className="bg-gradient-to-r from-cyan-500 via-blue-600 to-violet-600 bg-clip-text text-transparent">measurable learning system.</span>
                        </h1>
                        <p className="mx-auto max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg md:text-xl lg:mx-0">
                            Spectropy connects curriculum, classroom experiences, books, assessments and learning intelligence—so schools can see what is being taught, understood and improved.
                        </p>

                        <div className="flex flex-col justify-center gap-3 pt-2 sm:flex-row lg:justify-start">
                            <button
                                onClick={() => scrollToSection('programmes')}
                                className="flex items-center justify-center rounded-xl bg-[#0b2b5d] px-6 py-4 text-base font-extrabold text-white shadow-[0_18px_45px_-16px_rgba(11,43,93,.55)] transition-all duration-300 hover:-translate-y-1 hover:bg-[#071b3b] hover:shadow-[0_24px_55px_-16px_rgba(11,43,93,.65)] sm:px-8 sm:text-lg"
                            >
                                Explore programmes
                            </button>
                            <button
                                onClick={() => scrollToSection('solutions')}
                                className="flex items-center justify-center rounded-xl border border-blue-200 bg-white/80 px-6 py-4 text-base font-bold text-blue-950 shadow-sm backdrop-blur transition-all duration-300 hover:-translate-y-1 hover:border-blue-400 hover:bg-blue-50 sm:px-8 sm:text-lg"
                            >
                                See how Spectropy helps
                            </button>
                        </div>
                    </div>

                    {/* Existing brand, upgraded into an interactive academic-cycle visual. */}
                    <div className="relative flex flex-col items-center">
                        <AcademicCycleHeroVisual />
                    </div>
                </div>
                <div className="container relative z-10 mx-auto grid grid-cols-2 gap-3 px-4 sm:grid-cols-4 sm:px-6">
                    {[
                        ['Plan', 'Curriculum architecture'],
                        ['Teach', 'Interactive content'],
                        ['Assess', 'OMR + tablet exams'],
                        ['Improve', 'Actionable analytics'],
                    ].map(([label, detail]) => (
                        <div key={label} className="rounded-2xl border border-blue-100 bg-white/75 px-4 py-3 shadow-sm backdrop-blur-md">
                            <div className="text-xs font-extrabold uppercase tracking-[0.16em] text-blue-700">{label}</div>
                            <div className="mt-1 text-sm font-semibold text-slate-600">{detail}</div>
                        </div>
                    ))}
                </div>
            </section>

            <SchoolSolutionsJourney />

            {/* --- SCROLL 2: CHALLENGES & SOLUTIONS (USER REQUEST 3 & 4) --- */}
            <section id="why-foundation" className="py-1 bg-white">               
                    
                    < Fourpillars />
                
            </section>

            <AcademicServicesExplorer />

            <ProductProofShowcase />

            <FutureFoundationSlider />

            <FoundationProgrammeExplorer onOpenProgramme={openModal} />

            <SchoolImpactStrip />

            {/* --- TRUST + PARTNERSHIP CTA --- */}
            <section className="relative bg-white text-slate-950">
                <div className="container mx-auto px-4 sm:px-6">
                    {/* Verified client feed; deduplicated by the slider component. */}
                    <div id="happy-clients" className="landing-viewport-section">
                        <HappyClientsSlider />
                    </div>

                    {/* --- COMBINED CONTACT SECTION */}
                    <div id="contact-footer" className="landing-cinematic-section landing-viewport-section py-12 sm:py-16 lg:py-6">

                        {/* Main CTA & Contact Block */}
                        <div className="container mx-auto px-0">
                            <div className="mb-7 text-center lg:mb-8">
                                <div className="text-xs font-extrabold uppercase tracking-[0.28em] text-[#0b2b5d]">
                                    Trusted by forward-thinking campuses
                                </div>
                                <div className="mt-6 grid w-full grid-cols-2 items-center justify-items-center gap-x-6 gap-y-4 px-4 text-center text-slate-500 sm:flex sm:justify-between sm:px-10 lg:mt-7">
                                    <span className="flex min-h-8 items-center justify-center whitespace-nowrap font-serif text-xl font-black tracking-tight transition-colors duration-300 hover:text-[#0b2b5d] lg:text-2xl">CITY SCHOOL</span>
                                    <span className="flex min-h-8 items-center justify-center whitespace-nowrap text-xl font-black tracking-tight transition-colors duration-300 hover:text-[#0b2b5d] lg:text-2xl">GLOBAL ACADEMY</span>
                                    <span className="flex min-h-8 items-center justify-center whitespace-nowrap text-xl font-black italic tracking-tight transition-colors duration-300 hover:text-[#0b2b5d] lg:text-2xl">STEM HIGH</span>
                                    <span className="flex min-h-8 items-center justify-center whitespace-nowrap font-serif text-xl font-black tracking-tight transition-colors duration-300 hover:text-[#0b2b5d] lg:text-2xl">FUTURE FOUNDATION</span>
                                </div>
                            </div>
                            <div className="relative overflow-hidden rounded-[2rem] border border-cyan-200/15 bg-[radial-gradient(circle_at_18%_20%,rgba(34,211,238,.22),transparent_30%),radial-gradient(circle_at_82%_78%,rgba(99,102,241,.24),transparent_34%),linear-gradient(135deg,#07172c_0%,#0b2b5d_50%,#10172d_100%)] p-5 shadow-[0_40px_120px_-45px_rgba(34,211,238,.55)] sm:rounded-[2.5rem] sm:p-6">

                                {/* Abstract Background Decor */}
                                <div className="absolute top-0 right-0 -mt-20 -mr-20 w-80 h-80 bg-blue-500/20 rounded-full blur-3xl"></div>
                                <div className="absolute bottom-0 left-0 -mb-20 -ml-20 w-80 h-80 bg-indigo-500/20 rounded-full blur-3xl"></div>

                                <div className="relative z-10 grid items-center gap-8 lg:grid-cols-[1.08fr_0.92fr] lg:gap-12">

                                    {/* LEFT: Heading & Actions */}
                                    <div className="space-y-4 text-center lg:text-left">
                                        <h2 className="text-3xl font-extrabold leading-tight text-white md:text-4xl">
                                            Let’s Build a <br />
                                            <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-teal-400">Future-Ready School Together.</span>
                                        </h2>
                                        <p className="mx-auto max-w-md text-base leading-relaxed text-blue-200 sm:text-lg lg:mx-0">
                                            Tell us what your school wants to improve. We’ll help map the right programme, services and implementation support.
                                        </p>
                                        <div className="flex flex-col sm:flex-row gap-4 justify-center lg:justify-start pt-4">
                                            <a
                                                href="https://wa.me/919014341237?text=Hello%20Spectropy%2C%20I%20would%20like%20to%20book%20a%20school%20programme%20demo."
                                                target="_blank"
                                                rel="noreferrer"
                                                className="rounded-xl bg-[#0b2b5d] px-6 py-3 text-center text-sm font-extrabold text-white transition-colors hover:bg-[#071b3b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300"
                                            >
                                                Book a school demo
                                            </a>
                                            <Link
                                                to="/contact"
                                                className="rounded-xl border border-white/25 bg-white/10 px-6 py-3 text-center text-sm font-bold text-white transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                                            >
                                                Send an enquiry
                                            </Link>
                                        </div>
                                    </div>

                                    {/* RIGHT: Contact Details Card */}
                                    <div className="w-full rounded-3xl border border-white/15 bg-white/[0.075] p-5 shadow-xl backdrop-blur-xl sm:p-6">
                                        <div className="space-y-3">

                                            {/* Address */}
                                            <div className="group flex items-start space-x-4">
                                                <div className="flex-shrink-0 w-12 h-12 bg-blue-600/20 rounded-full flex items-center justify-center text-blue-400 group-hover:bg-blue-600 group-hover:text-white transition-all">
                                                    <LocationIcon />
                                                </div>
                                                <div>
                                                    <h4 className="text-white font-bold text-sm uppercase tracking-wide mb-1 opacity-80">Headquarters</h4>
                                                    <p className="break-words text-sm leading-relaxed text-blue-100">
                                                        G94H+MJP, Beside Guru Global School, <br />Hyderabad, Telangana 500085
                                                    </p>
                                                </div>
                                            </div>

                                            {/* Divider */}
                                            <div className="h-px w-full bg-gradient-to-r from-transparent via-white/10 to-transparent"></div>

                                            {/* Phones */}
                                            <div className="group flex items-start space-x-4">
                                                <div className="flex-shrink-0 w-12 h-12 bg-green-600/20 rounded-full flex items-center justify-center text-green-400 group-hover:bg-green-600 group-hover:text-white transition-all">
                                                    <PhoneIcon />
                                                </div>
                                                <div>
                                                    <h4 className="text-white font-bold text-sm uppercase tracking-wide mb-1 opacity-80">Call Us</h4>
                                                    <p className="text-blue-100 text-sm font-mono tracking-wide">
                                                        +91 90143 41237
                                                    </p>
                                                </div>
                                            </div>

                                            {/* Divider */}
                                            <div className="h-px w-full bg-gradient-to-r from-transparent via-white/10 to-transparent"></div>

                                            {/* WhatsApp */}
                                            <a
                                                href="https://wa.me/919014341237"
                                                target="_blank"
                                                rel="noreferrer"
                                                className="group flex items-start space-x-4"
                                                aria-label="Chat on WhatsApp with +91 90143 41237"
                                            >
                                                <div className="flex-shrink-0 w-12 h-12 bg-emerald-600/20 rounded-full flex items-center justify-center text-emerald-400 group-hover:bg-emerald-600 group-hover:text-white transition-all">
                                                    <WhatsAppIcon />
                                                </div>
                                                <div>
                                                    <h4 className="text-white font-bold text-sm uppercase tracking-wide mb-1 opacity-80">WhatsApp</h4>
                                                    <p className="text-blue-100 text-sm font-mono tracking-wide">Chat with +91 90143 41237</p>
                                                </div>
                                            </a>

                                            {/* Divider */}
                                            <div className="h-px w-full bg-gradient-to-r from-transparent via-white/10 to-transparent"></div>

                                            {/* Email */}
                                            <div className="group flex items-start space-x-4">
                                                <div className="flex-shrink-0 w-12 h-12 bg-purple-600/20 rounded-full flex items-center justify-center text-purple-400 group-hover:bg-purple-600 group-hover:text-white transition-all">
                                                    <MailIcon />
                                                </div>
                                                <div>
                                                    <h4 className="text-white font-bold text-sm uppercase tracking-wide mb-1 opacity-80">Email</h4>
                                                    <p className="text-blue-100 text-sm">contact@spectropy.com</p>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

        </div>
    );
};

export default LandingPage;
