import React, { useEffect, useMemo, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'framer-motion';
import {
  BarChart3,
  BookOpen,
  BrainCircuit,
  CalendarDays,
  Check,
  ClipboardCheck,
  FileCheck2,
  Headphones,
  GraduationCap,
  Laptop,
  LibraryBig,
  MonitorPlay,
  Network,
  Presentation,
  School,
  Sparkles,
  TabletSmartphone,
  Target,
  Users,
} from 'lucide-react';
import {
  academicCycle,
  landingProofAssets,
  programmes,
  proofProducts,
  schoolSolutions,
  serviceGroups,
  type ProgrammeDetail,
} from './landingContent';

const ease = [0.22, 1, 0.36, 1] as const;

const tabletExamPhotos = [
  { src: '/landing-proof/Tab1.jpeg', alt: 'Students participating in a Spectropy tablet-based examination' },
  { src: '/landing-proof/Tab2jpeg.jpeg', alt: 'A supervised tablet examination conducted at a school' },
  { src: '/landing-proof/Tab5.jpeg', alt: 'Students completing a digital examination on tablets' },
  { src: '/landing-proof/Tab6.jpeg', alt: 'Spectropy tablet examination activity inside a classroom' },
] as const;

const tabletExamVideos = [
  '/landing-proof/Tab3.mp4',
  '/landing-proof/Tab4.mp4',
  '/landing-proof/Tab7.mp4',
] as const;

const shuffledTabletVideos = (avoidFirst?: string) => {
  const playlist = [...tabletExamVideos];
  for (let index = playlist.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [playlist[index], playlist[randomIndex]] = [playlist[randomIndex], playlist[index]];
  }
  if (avoidFirst && playlist.length > 1 && playlist[0] === avoidFirst) {
    [playlist[0], playlist[1]] = [playlist[1], playlist[0]];
  }
  return playlist;
};

const iconMap = [Target, Presentation, BookOpen, ClipboardCheck, BarChart3, Sparkles];

type SectionHeadingProps = {
  eyebrow: string;
  title: string;
  description: string;
  light?: boolean;
};

const SectionHeading = ({ eyebrow, title, description, light = false }: SectionHeadingProps) => (
  <div className="mx-auto mb-8 max-w-3xl text-center md:mb-10 lg:mb-5 xl:mb-8">
    <div className={`mb-3 text-sm font-bold uppercase tracking-[0.18em] ${light ? 'text-cyan-300' : 'text-blue-700'}`}>
      {eyebrow}
    </div>
    <h2 className={`text-3xl font-extrabold tracking-tight md:text-4xl xl:text-5xl ${light ? 'text-white' : 'text-slate-950'}`}>
      {title}
    </h2>
    <p className={`mx-auto mt-3 max-w-2xl text-base leading-6 xl:text-lg xl:leading-7 ${light ? 'text-slate-300' : 'text-slate-600'}`}>
      {description}
    </p>
  </div>
);

export const AcademicCycleHeroVisual = () => {
  const reduceMotion = useReducedMotion();
  const [activeIndex, setActiveIndex] = useState(0);
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const rotateX = useSpring(useTransform(pointerY, [-0.5, 0.5], [5, -5]), { stiffness: 150, damping: 22 });
  const rotateY = useSpring(useTransform(pointerX, [-0.5, 0.5], [-7, 7]), { stiffness: 150, damping: 22 });

  useEffect(() => {
    if (reduceMotion) return undefined;
    const timer = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % academicCycle.length);
    }, 2800);
    return () => window.clearInterval(timer);
  }, [reduceMotion]);

  const active = academicCycle[activeIndex];

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (reduceMotion) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    pointerX.set((event.clientX - bounds.left) / bounds.width - 0.5);
    pointerY.set((event.clientY - bounds.top) / bounds.height - 0.5);
  };

  const resetTilt = () => {
    pointerX.set(0);
    pointerY.set(0);
  };

  return (
    <div
      className="relative w-full max-w-[46rem] [perspective:1400px]"
      onPointerMove={handlePointerMove}
      onPointerLeave={resetTilt}
    >
      <div className="pointer-events-none absolute -inset-14 rounded-full bg-blue-500/20 blur-3xl" />
      <motion.div
        className="relative overflow-hidden rounded-[2rem] border border-white/15 bg-slate-950 shadow-[0_45px_120px_-30px_rgba(15,23,42,0.9)]"
        style={reduceMotion ? undefined : { rotateX, rotateY, transformStyle: 'preserve-3d' }}
      >
        <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.06] px-5 py-3 text-white backdrop-blur-xl">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
            <span className="h-2.5 w-2.5 rounded-full bg-amber-300" />
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
          </div>
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-200">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-300 opacity-70" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
            </span>
            Connected academic workflow
          </div>
        </div>

        <div className="relative aspect-[16/9] overflow-hidden bg-[#09182c]">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div
              key={active.label}
              className="absolute inset-0"
              initial={reduceMotion ? false : { opacity: 0, x: 38, scale: 1.025 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={reduceMotion ? undefined : { opacity: 0, x: -34, scale: 0.985 }}
              transition={{ duration: 0.56, ease }}
            >
              <img src={active.image} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full scale-110 object-cover opacity-45 blur-2xl" />
              <div className="absolute inset-0 bg-slate-950/35" />
              <img
                src={active.image}
                alt={active.imageAlt}
                className="absolute inset-0 h-full w-full object-cover object-center"
              />
            </motion.div>
          </AnimatePresence>
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-blue-950/15" />

          <div className="absolute right-4 top-4 rounded-full border border-white/20 bg-slate-950/65 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-white backdrop-blur-md">
            {String(activeIndex + 1).padStart(2, '0')} / {String(academicCycle.length).padStart(2, '0')}
          </div>

          <motion.div
            key={`${active.label}-caption`}
            className="absolute bottom-5 left-5 max-w-[15rem] rounded-2xl border border-white/20 bg-slate-950/80 p-4 text-white shadow-2xl backdrop-blur-xl sm:bottom-7 sm:left-7"
            initial={reduceMotion ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.12, ease }}
          >
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-300">{active.label}</div>
            <p className="mt-2 text-sm font-semibold leading-5 text-slate-100">{active.detail}</p>
          </motion.div>
        </div>
      </motion.div>

      <div className="relative z-10 mx-auto -mt-5 flex w-[94%] flex-wrap justify-center gap-1.5 rounded-2xl border border-white/50 bg-white/90 p-2.5 shadow-2xl backdrop-blur-xl sm:flex-nowrap">
        {academicCycle.map((step, index) => {
          const Icon = iconMap[index];
          const selected = index === activeIndex;
          return (
            <button
              key={step.label}
              type="button"
              onClick={() => setActiveIndex(index)}
              aria-pressed={selected}
              className={`flex min-w-[5.2rem] flex-1 items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-xs font-extrabold transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                selected ? 'bg-[#0b2b5d] text-white shadow-lg shadow-blue-950/25' : 'text-slate-500 hover:-translate-y-0.5 hover:bg-blue-50 hover:text-[#0b2b5d]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {step.label}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export const SchoolSolutionsJourney = () => {
  const reduceMotion = useReducedMotion();
  const [activeIndex, setActiveIndex] = useState(0);
  const active = schoolSolutions[activeIndex];

  return (
    <section id="solutions" className="landing-cinematic-section landing-viewport-section relative overflow-hidden bg-white py-12 text-slate-950 lg:py-6 xl:py-8">
      <div className="pointer-events-none absolute -left-56 top-20 h-[34rem] w-[34rem] rounded-full border border-cyan-200/35 shadow-[0_0_110px_rgba(34,211,238,.10)]" />
      <div className="pointer-events-none absolute -right-56 -top-40 h-[38rem] w-[38rem] rounded-full border border-blue-200/45 shadow-[0_0_120px_rgba(59,130,246,.12)]" />
      <div className="pointer-events-none absolute inset-0 opacity-[0.22] [background-image:linear-gradient(rgba(37,99,235,.10)_1px,transparent_1px),linear-gradient(90deg,rgba(37,99,235,.10)_1px,transparent_1px)] [background-size:68px_68px] [mask-image:linear-gradient(to_bottom,black,transparent_85%)]" />

      <div className="landing-section-frame container relative mx-auto px-4 sm:px-6">
        <SectionHeading
          eyebrow="Problems schools need solved"
          title="Every challenge connects to an academic action"
          description="Spectropy brings curriculum, teaching support, assessment and intelligence into one continuous improvement system."
        />

        <div className="mx-auto grid max-w-7xl items-stretch gap-5 lg:grid-cols-2 lg:gap-4">
          <div className="relative rounded-[2rem] border border-slate-200 bg-white p-3 shadow-xl shadow-slate-900/5 backdrop-blur-xl sm:p-4 lg:h-[clamp(32rem,61vh,36rem)]">
            <div className="pointer-events-none absolute bottom-8 left-[2.05rem] top-8 hidden w-px bg-gradient-to-b from-cyan-400/70 via-blue-200/60 to-[#0b2b5d]/30 lg:block" />
            <div className="grid h-full auto-rows-fr gap-2 sm:grid-cols-2 lg:grid-rows-4">
            {schoolSolutions.map((item, index) => (
              <button
                key={item.challenge}
                type="button"
                onClick={() => setActiveIndex(index)}
                aria-pressed={activeIndex === index}
                className={`group relative grid min-h-[6.25rem] grid-rows-[3.5rem_1fr] overflow-hidden rounded-2xl border text-left transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 lg:min-h-0 ${
                  activeIndex === index
                    ? 'border-[#0b2b5d] bg-[#0b2b5d] text-white shadow-[0_12px_34px_-18px_rgba(11,43,93,.65)]'
                    : 'border-slate-200 bg-white text-slate-700 hover:-translate-y-0.5 hover:border-blue-200 hover:bg-blue-50 hover:text-[#0b2b5d]'
                }`}
              >
                <span className={`absolute left-2 top-2 z-20 flex h-7 w-7 items-center justify-center rounded-full border text-[11px] font-extrabold backdrop-blur ${activeIndex === index ? 'border-cyan-200 bg-cyan-300 text-blue-950' : 'border-blue-100 bg-white/90 text-[#0b2b5d]'}`}>
                  {String(index + 1).padStart(2, '0')}
                </span>
                <span className="relative block h-full overflow-hidden border-b border-white/10">
                  <img src={item.image} alt="" aria-hidden="true" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110" />
                  <span className="absolute inset-0 bg-gradient-to-t from-slate-950/70 to-transparent" />
                </span>
                <span className="flex items-center px-3 py-2 text-xs font-bold leading-4 sm:text-[13px]">{item.challenge}</span>
              </button>
            ))}
            </div>
          </div>

          <div className="relative min-h-[34rem] overflow-hidden rounded-[2rem] border border-cyan-300/20 bg-slate-950 text-white shadow-[0_34px_90px_-30px_rgba(0,0,0,.95)] lg:h-[clamp(32rem,61vh,36rem)] lg:min-h-0">
            <AnimatePresence mode="wait">
              <motion.div
                key={active.challenge}
                className="absolute inset-0"
                initial={reduceMotion ? false : { opacity: 0, scale: 1.025 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={reduceMotion ? undefined : { opacity: 0, scale: 0.99 }}
                transition={{ duration: 0.5, ease }}
              >
                <img src={active.image} alt={active.imageAlt} className="h-full w-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#061426] via-[#061426]/75 to-slate-950/5" />
                <div className="absolute inset-0 bg-gradient-to-r from-[#061426]/40 via-transparent to-blue-950/15" />
              </motion.div>
            </AnimatePresence>

            <div className="relative flex min-h-[34rem] flex-col justify-end p-5 sm:p-7 lg:h-full lg:min-h-0 lg:p-6 xl:p-8">
              <div className="mb-auto flex items-center justify-between gap-4">
                <div className="inline-flex w-fit items-center gap-2 rounded-full border border-white/20 bg-slate-950/60 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-cyan-200 backdrop-blur-xl">
                  <School className="h-4 w-4" aria-hidden="true" />
                  Challenge {String(activeIndex + 1).padStart(2, '0')} of {String(schoolSolutions.length).padStart(2, '0')}
                </div>
                <div className="hidden items-center gap-1.5 sm:flex" aria-hidden="true">
                  {schoolSolutions.map((item, index) => (
                    <span key={item.challenge} className={`h-1.5 rounded-full transition-all duration-300 ${index === activeIndex ? 'w-7 bg-cyan-300' : 'w-1.5 bg-white/35'}`} />
                  ))}
                </div>
              </div>

              <motion.div
                key={`${active.challenge}-content`}
                initial={reduceMotion ? false : { opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.42, delay: 0.08, ease }}
              >
                <h3 className="max-w-3xl text-3xl font-extrabold leading-[1.08] tracking-tight lg:text-4xl xl:text-5xl">{active.challenge}</h3>

                <div className="my-4 h-px bg-gradient-to-r from-cyan-300 via-blue-500/60 to-transparent xl:my-5" />

                <div className="rounded-2xl border border-cyan-300/20 bg-blue-950/65 p-4 shadow-xl backdrop-blur-xl xl:p-5">
                  <div className="text-xs font-bold uppercase tracking-[0.18em] text-cyan-300">Spectropy solution</div>
                  <p className="mt-2 text-base font-bold leading-6 text-white xl:text-lg xl:leading-7">{active.solution}</p>
                </div>

                <div className="mt-3 flex items-center gap-3 rounded-2xl bg-white p-3.5 text-slate-800 shadow-2xl xl:mt-4 xl:p-4">
                  <div className="shrink-0 rounded-full bg-emerald-100 p-2.5 text-emerald-700">
                    <Check className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <div className="text-xs font-bold uppercase tracking-[0.15em] text-emerald-700">Academic impact</div>
                    <p className="mt-1 text-sm font-semibold leading-6">{active.outcome}</p>
                  </div>
                </div>
              </motion.div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

type ServiceVisualStageProps = {
  active: (typeof serviceGroups)[number];
};

const FloatingBadge = ({
  icon: Icon,
  label,
  className,
  delay = 0,
  reduceMotion,
}: {
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  label: string;
  className: string;
  delay?: number;
  reduceMotion: boolean | null;
}) => (
  <motion.div
    className={`absolute z-30 flex items-center gap-2 rounded-xl border border-white/70 bg-white/90 px-3 py-2 text-[10px] font-extrabold text-slate-700 shadow-xl shadow-blue-950/10 backdrop-blur ${className}`}
    animate={reduceMotion ? undefined : { y: [0, -7, 0] }}
    transition={{ duration: 4.2, delay, repeat: Infinity, ease: 'easeInOut' }}
  >
    <span className="grid h-7 w-7 place-items-center rounded-lg bg-blue-100 text-blue-700">
      <Icon className="h-4 w-4" aria-hidden="true" />
    </span>
    {label}
  </motion.div>
);

const ServiceVisualStage = ({ active }: ServiceVisualStageProps) => {
  const reduceMotion = useReducedMotion();
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const rotateX = useSpring(useTransform(pointerY, [-0.5, 0.5], [4, -4]), { stiffness: 140, damping: 22 });
  const rotateY = useSpring(useTransform(pointerX, [-0.5, 0.5], [-6, 6]), { stiffness: 140, damping: 22 });

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (reduceMotion) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    pointerX.set((event.clientX - bounds.left) / bounds.width - 0.5);
    pointerY.set((event.clientY - bounds.top) / bounds.height - 0.5);
  };

  const resetTilt = () => {
    pointerX.set(0);
    pointerY.set(0);
  };

  return (
    <div
      className="relative min-h-[20rem] overflow-hidden rounded-3xl border border-blue-100 bg-[radial-gradient(circle_at_50%_18%,#ffffff_0%,#eef6ff_48%,#dbeafe_100%)] [perspective:1200px] lg:h-[clamp(20rem,45vh,25rem)] lg:min-h-0"
      onPointerMove={handlePointerMove}
      onPointerLeave={resetTilt}
    >
      <div className="pointer-events-none absolute inset-0 opacity-35 [background-image:linear-gradient(rgba(37,99,235,.13)_1px,transparent_1px),linear-gradient(90deg,rgba(37,99,235,.13)_1px,transparent_1px)] [background-size:28px_28px] [mask-image:linear-gradient(to_bottom,black,transparent_80%)]" />
      <motion.div
        className="absolute inset-5"
        style={reduceMotion ? undefined : { rotateX, rotateY, transformStyle: 'preserve-3d' }}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={active.id}
            className="absolute inset-0"
            initial={reduceMotion ? false : { opacity: 0, scale: 0.94, rotateY: 8 }}
            animate={{ opacity: 1, scale: 1, rotateY: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, scale: 0.96, rotateY: -8 }}
            transition={{ duration: 0.52, ease }}
            style={{ transformStyle: 'preserve-3d' }}
          >
            {active.id === 'resources' && (
              <>
                <motion.div
                  className="absolute bottom-[13%] left-[12%] right-[12%] h-[24%] rounded-[50%] bg-blue-900/15 blur-2xl"
                  animate={reduceMotion ? undefined : { scale: [0.92, 1.06, 0.92] }}
                  transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
                />
                {[
                  ['Concept Book', 'from-blue-950 to-blue-700', 'left-[16%] -rotate-6', 0],
                  ['Workbook', 'from-cyan-700 to-blue-500', 'left-[36%] -rotate-2', 0.18],
                  ['TLM', 'from-emerald-600 to-teal-400', 'left-[55%] rotate-3', 0.36],
                ].map(([label, colour, position, delay]) => (
                  <motion.div
                    key={String(label)}
                    className={`absolute bottom-[19%] h-[52%] w-[27%] origin-bottom rounded-r-xl rounded-l-sm border border-white/60 bg-gradient-to-br ${colour} ${position} p-3 text-white shadow-[12px_18px_30px_rgba(15,23,42,.24)]`}
                    initial={reduceMotion ? false : { opacity: 0, y: 45, rotateX: -12 }}
                    animate={reduceMotion ? undefined : { opacity: 1, y: [0, -5, 0], rotateX: 0 }}
                    transition={{ opacity: { delay: Number(delay), duration: 0.4 }, y: { delay: Number(delay), duration: 4.5, repeat: Infinity, ease: 'easeInOut' } }}
                    style={{ transform: 'translateZ(34px)' }}
                  >
                    <BookOpen className="h-6 w-6 text-cyan-100" aria-hidden="true" />
                    <div className="mt-5 text-sm font-black leading-tight">{label}</div>
                    <div className="mt-1 h-px w-8 bg-white/55" />
                    <div className="mt-2 text-[8px] font-bold uppercase tracking-widest text-white/70">Spectropy learning</div>
                  </motion.div>
                ))}
                <motion.div
                  className="absolute right-[5%] top-[12%] w-[25%] rotate-6 rounded-lg border border-blue-200 bg-white p-3 shadow-2xl"
                  initial={reduceMotion ? false : { opacity: 0, x: 30, rotate: 14 }}
                  animate={reduceMotion ? undefined : { opacity: 1, x: 0, rotate: [6, 3, 6] }}
                  transition={{ opacity: { duration: 0.4, delay: 0.3 }, rotate: { duration: 5, repeat: Infinity, ease: 'easeInOut' } }}
                  style={{ transform: 'translateZ(55px)' }}
                >
                  <div className="text-[8px] font-black uppercase tracking-wider text-blue-800">OMR answer sheet</div>
                  <div className="mt-2 grid grid-cols-5 gap-1">
                    {Array.from({ length: 20 }).map((_, index) => <span key={index} className={`h-1.5 w-1.5 rounded-full border border-blue-300 ${index % 7 === 0 ? 'bg-blue-600' : ''}`} />)}
                  </div>
                </motion.div>
              </>
            )}

            {active.id === 'digital' && (
              <>
                <motion.div
                  className="absolute inset-x-[8%] bottom-[15%] top-[9%] overflow-hidden rounded-2xl border-[7px] border-slate-800 bg-slate-950 shadow-[0_28px_50px_rgba(15,23,42,.32)]"
                  initial={reduceMotion ? false : { opacity: 0, y: 24, rotateX: 8 }}
                  animate={reduceMotion ? undefined : { opacity: 1, y: [0, -3, 0], rotateX: 0 }}
                  transition={{ opacity: { duration: 0.45 }, y: { duration: 5, repeat: Infinity, ease: 'easeInOut' } }}
                  style={{ transform: 'translateZ(24px)' }}
                >
                  <img src={active.image} alt={active.imageAlt} className="h-full w-full object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-tr from-blue-950/25 via-transparent to-cyan-200/10" />
                </motion.div>
                <motion.div
                  className="absolute bottom-[7%] left-[2%] h-[48%] w-[30%] overflow-hidden rounded-xl border-[5px] border-slate-700 bg-white shadow-2xl"
                  initial={reduceMotion ? false : { opacity: 0, x: -28, y: 18 }}
                  animate={reduceMotion ? undefined : { opacity: 1, x: 0, y: [0, -7, 0] }}
                  transition={{ opacity: { delay: 0.2 }, y: { duration: 4.3, repeat: Infinity, ease: 'easeInOut' } }}
                  style={{ transform: 'translateZ(64px)' }}
                >
                  <div className="h-full bg-gradient-to-b from-blue-50 to-white p-3">
                    <div className="flex items-center gap-2 text-[9px] font-black text-blue-900"><TabletSmartphone className="h-4 w-4" /> Lesson flow</div>
                    <div className="mt-3 space-y-2">{['Concept', 'Animation', 'Simulation', 'Practice'].map((label, index) => <div key={label} className={`rounded-md px-2 py-1.5 text-[8px] font-bold ${index === 1 ? 'bg-blue-600 text-white' : 'bg-blue-100 text-blue-800'}`}>{label}</div>)}</div>
                  </div>
                </motion.div>
                <FloatingBadge icon={MonitorPlay} label="Interactive lesson" className="right-[-1%] top-[10%]" delay={0.2} reduceMotion={reduceMotion} />
                <FloatingBadge icon={Sparkles} label="Classroom ready" className="right-[2%] bottom-[7%]" delay={0.9} reduceMotion={reduceMotion} />
              </>
            )}

            {active.id === 'assessment' && (
              <>
                <motion.div
                  className="absolute bottom-[9%] left-[4%] top-[14%] w-[30%] -rotate-3 rounded-xl border border-blue-200 bg-white p-4 shadow-2xl"
                  initial={reduceMotion ? false : { opacity: 0, x: -35, rotate: -10 }}
                  animate={reduceMotion ? undefined : { opacity: 1, x: 0, rotate: [-3, -1, -3] }}
                  transition={{ opacity: { duration: 0.4 }, rotate: { duration: 5, repeat: Infinity, ease: 'easeInOut' } }}
                  style={{ transform: 'translateZ(42px)' }}
                >
                  <div className="flex items-center gap-2 text-[9px] font-black uppercase text-blue-900"><FileCheck2 className="h-4 w-4" /> OMR response</div>
                  <div className="mt-4 grid grid-cols-5 gap-2">{Array.from({ length: 30 }).map((_, index) => <span key={index} className={`h-2 w-2 rounded-full border border-blue-300 ${index % 9 === 0 ? 'bg-blue-700' : ''}`} />)}</div>
                </motion.div>
                <motion.div
                  className="absolute bottom-[13%] left-[25%] h-[55%] w-[31%] overflow-hidden rounded-xl border-[5px] border-slate-700 bg-white shadow-2xl"
                  initial={reduceMotion ? false : { opacity: 0, y: 30 }}
                  animate={reduceMotion ? undefined : { opacity: 1, y: [0, -6, 0] }}
                  transition={{ opacity: { delay: 0.14 }, y: { duration: 4.8, repeat: Infinity, ease: 'easeInOut' } }}
                  style={{ transform: 'translateZ(68px)' }}
                >
                  <div className="bg-blue-700 px-3 py-2 text-[9px] font-black text-white">TAB EXAM</div>
                  <div className="space-y-2 p-3">{[0, 1, 2].map((item) => <div key={item} className="h-6 rounded-md bg-blue-50 ring-1 ring-blue-100" />)}</div>
                </motion.div>
                <motion.div
                  className="absolute bottom-[10%] right-[2%] top-[8%] w-[49%] overflow-hidden rounded-2xl border border-white/80 bg-white shadow-2xl"
                  initial={reduceMotion ? false : { opacity: 0, x: 40, scale: 0.94 }}
                  animate={reduceMotion ? undefined : { opacity: 1, x: 0, scale: 1 }}
                  transition={{ duration: 0.48, delay: 0.2, ease }}
                  style={{ transform: 'translateZ(28px)' }}
                >
                  <img src={active.image} alt={active.imageAlt} className="h-full w-full object-cover" />
                  <div className="absolute inset-x-0 top-0 flex items-center gap-2 bg-white/90 px-3 py-2 text-[9px] font-black text-blue-950 backdrop-blur"><BrainCircuit className="h-4 w-4 text-blue-700" /> RA intelligence</div>
                </motion.div>
                <motion.div className="absolute left-[53%] top-1/2 z-40 h-0.5 w-[9%] origin-left bg-gradient-to-r from-cyan-400 to-blue-600" animate={reduceMotion ? undefined : { scaleX: [0.25, 1, 0.25], opacity: [0.4, 1, 0.4] }} transition={{ duration: 2.2, repeat: Infinity }} />
              </>
            )}

            {active.id === 'enablement' && (
              <>
                <motion.div
                  className="absolute bottom-[10%] left-[20%] right-[20%] top-[18%] overflow-hidden rounded-[2rem] border border-white/80 bg-white shadow-[0_30px_55px_rgba(15,23,42,.22)]"
                  initial={reduceMotion ? false : { opacity: 0, y: 30, rotateX: 8 }}
                  animate={reduceMotion ? undefined : { opacity: 1, y: [0, -5, 0], rotateX: 0 }}
                  transition={{ opacity: { duration: 0.45 }, y: { duration: 5.2, repeat: Infinity, ease: 'easeInOut' } }}
                  style={{ transform: 'translateZ(30px)' }}
                >
                  <img src={active.image} alt={active.imageAlt} className="h-full w-full object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-t from-blue-950/70 via-transparent to-white/10" />
                  <div className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-2 p-3 text-xs font-black text-white"><School className="h-5 w-5 text-cyan-300" /> A supported school ecosystem</div>
                </motion.div>
                <div className="absolute left-1/2 top-1/2 h-[65%] w-[68%] -translate-x-1/2 -translate-y-1/2 rounded-[50%] border border-dashed border-blue-400/55" />
                <FloatingBadge icon={GraduationCap} label="Teacher development" className="left-[1%] top-[10%]" delay={0.1} reduceMotion={reduceMotion} />
                <FloatingBadge icon={CalendarDays} label="Implementation plan" className="right-[0%] top-[13%]" delay={0.6} reduceMotion={reduceMotion} />
                <FloatingBadge icon={Headphones} label="School support" className="right-[2%] bottom-[4%]" delay={1.1} reduceMotion={reduceMotion} />
                <FloatingBadge icon={Network} label="Connected delivery" className="left-[0%] bottom-[5%]" delay={1.5} reduceMotion={reduceMotion} />
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </motion.div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-40 bg-gradient-to-t from-white via-white/85 to-transparent px-5 pb-4 pt-10">
        <div className="text-[10px] font-black uppercase tracking-[0.18em] text-blue-700">{active.label}</div>
        <div className="mt-1 text-sm font-extrabold text-slate-900">{active.summary}</div>
      </div>
    </div>
  );
};

export const AcademicServicesExplorer = () => {
  const reduceMotion = useReducedMotion();
  const [activeId, setActiveId] = useState(serviceGroups[0].id);
  const active = serviceGroups.find((group) => group.id === activeId) ?? serviceGroups[0];
  const groupIcons = [LibraryBig, Laptop, ClipboardCheck, Users];

  return (
    <section id="services" className="landing-viewport-section bg-white py-12 lg:py-6 xl:py-8">
      <div className="landing-section-frame container mx-auto px-4 sm:px-6">
        <SectionHeading
          eyebrow="Academic services and support"
          title="More than content. A complete school-support ecosystem."
          description="Schools can adopt the services they need while keeping curriculum, delivery and outcomes connected."
        />

        <div className="mx-auto max-w-6xl overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-xl shadow-slate-900/5">
          <div className="grid border-b border-slate-200 md:grid-cols-4">
            {serviceGroups.map((group, index) => {
              const Icon = groupIcons[index];
              const selected = active.id === group.id;
              return (
                <button
                  key={group.id}
                  type="button"
                  onClick={() => setActiveId(group.id)}
                  aria-pressed={selected}
                  className={`flex items-center gap-3 border-b border-slate-200 px-5 py-4 text-left transition-colors last:border-b-0 md:border-b-0 md:border-r md:last:border-r-0 ${
                    selected ? 'bg-[#0b2b5d] text-white' : 'bg-white text-slate-700 hover:bg-blue-50'
                  }`}
                >
                  <Icon className={`h-5 w-5 shrink-0 ${selected ? 'text-cyan-200' : 'text-blue-700'}`} aria-hidden="true" />
                  <span className="text-sm font-bold">{group.label}</span>
                </button>
              );
            })}
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={active.id}
              className="grid gap-5 p-5 md:grid-cols-[0.72fr_1.28fr] lg:p-6 xl:gap-7 xl:p-8"
              initial={reduceMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
              transition={{ duration: 0.3, ease }}
            >
              <ServiceVisualStage active={active} />
              <div className="grid gap-3 xl:gap-4">
                {active.items.map(([title, description], index) => (
                  <motion.div
                    key={title}
                    className="rounded-2xl border border-slate-200 bg-slate-50 p-4 transition-colors hover:border-blue-300 hover:bg-white xl:p-5"
                    initial={reduceMotion ? false : { opacity: 0, x: 12 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: reduceMotion ? 0 : index * 0.06, duration: 0.28 }}
                  >
                    <div className="flex gap-3">
                      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-100 text-blue-700">
                        <Check className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <div>
                        <h4 className="text-base font-bold text-slate-950">{title}</h4>
                        <p className="mt-1 text-sm leading-5 text-slate-600 xl:leading-6">{description}</p>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
};

type ProgrammeExplorerProps = {
  onOpenProgramme: (modalId: string) => void;
};

const ProgrammeSummary = ({ programme }: { programme: ProgrammeDetail }) => (
  <div className="self-center overflow-hidden rounded-[1.75rem] border border-white/10 bg-white/[0.055] p-4 backdrop-blur-sm xl:p-5">
    <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-3">
      <div>
        <div className="text-[0.68rem] font-bold uppercase tracking-[0.18em] text-cyan-200/70">Programme architecture</div>
        <div className="mt-1 text-sm font-bold text-white">Four decisions in one academic pathway</div>
      </div>
      <div className={`h-10 w-10 shrink-0 rounded-full border-8 border-white/15 ${programme.accent}`} />
    </div>
    <div className="mt-1 divide-y divide-white/10">
      {[
        ['01', 'Grades', programme.grades],
        ['02', 'Curriculum', programme.curriculum],
        ['03', 'Weekly plan', programme.periods],
        ['04', 'Assessment', programme.assessments],
      ].map(([index, label, value]) => (
        <div key={label} className="grid grid-cols-[2rem_6.5rem_1fr] items-center gap-2 py-3 xl:grid-cols-[2.25rem_7.5rem_1fr]">
          <span className="text-xs font-black text-cyan-300/60">{index}</span>
          <span className="text-xs font-bold uppercase tracking-[0.12em] text-slate-400">{label}</span>
          <span className="text-sm font-extrabold leading-5 text-white">{value}</span>
        </div>
      ))}
    </div>
  </div>
);

export const FoundationProgrammeExplorer = ({ onOpenProgramme }: ProgrammeExplorerProps) => {
  const reduceMotion = useReducedMotion();
  const [activeId, setActiveId] = useState(programmes[2].id);
  const active = programmes.find((programme) => programme.id === activeId) ?? programmes[2];

  return (
    <section id="programmes" className="landing-viewport-section relative overflow-hidden bg-white py-12 text-slate-950 lg:py-6 xl:py-8">
      <div className="absolute -left-24 top-1/3 h-80 w-80 rounded-full bg-cyan-200/25 blur-3xl" />
      <div className="absolute -right-24 top-0 h-96 w-96 rounded-full bg-blue-200/30 blur-3xl" />
      <div className="landing-section-frame container relative mx-auto px-4 sm:px-6">
        <SectionHeading
          eyebrow="Six foundation pathways"
          title="A programme for every school’s academic ambition"
          description="Move from essential concept building to advanced competition readiness—or configure a school-specific pathway."
        />

        <div className="mx-auto grid max-w-6xl gap-4 lg:grid-cols-[0.38fr_1fr] xl:gap-6">
          <div className="relative rounded-[1.75rem] border border-slate-200 bg-slate-50/80 p-3 shadow-sm backdrop-blur-sm">
            <div className="absolute bottom-8 left-[2.05rem] top-8 w-px bg-gradient-to-b from-emerald-400 via-blue-500 to-fuchsia-500 opacity-50" />
            <div className="relative grid grid-cols-2 gap-2 lg:grid-cols-1">
              {programmes.map((programme, index) => {
                const selected = active.id === programme.id;
                return (
                  <button
                    key={programme.id}
                    type="button"
                    onClick={() => setActiveId(programme.id)}
                    aria-pressed={selected}
                    className={`group relative flex min-h-[4.25rem] items-center gap-3 rounded-2xl border px-3 py-2.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 ${
                      selected
                        ? 'border-white/25 bg-white text-slate-950 shadow-xl'
                        : 'border-transparent bg-white text-slate-700 hover:border-blue-200 hover:bg-blue-50'
                    }`}
                  >
                    <span className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-black ${selected ? `${programme.accent} text-white` : 'border border-blue-100 bg-white text-[#0b2b5d]'}`}>
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span>
                      <span className="block text-sm font-extrabold leading-tight xl:text-base">{programme.name}</span>
                      <span className={`mt-1 block text-[0.68rem] font-semibold leading-4 ${selected ? 'text-slate-500' : 'text-slate-500'}`}>{programme.shortName}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={active.id}
              className="relative overflow-hidden rounded-[2rem] border border-white/15 bg-gradient-to-br from-slate-900 via-blue-950 to-slate-950 p-5 shadow-2xl lg:p-6 xl:p-7"
              initial={reduceMotion ? false : { opacity: 0, x: 24, scale: 0.985 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={reduceMotion ? undefined : { opacity: 0, x: -16, scale: 0.99 }}
              transition={{ duration: 0.38, ease }}
            >
              <div className={`absolute -right-16 -top-20 h-64 w-64 rounded-full opacity-20 blur-3xl ${active.accent}`} />
              <div className="relative grid gap-5 md:grid-cols-[0.92fr_1.08fr] xl:gap-7">
                <div className="flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-3">
                      <span className={`h-2.5 w-2.5 rounded-full ${active.accent}`} />
                      <span className="text-xs font-bold uppercase tracking-[0.18em] text-cyan-200">Selected academic pathway</span>
                    </div>
                    <h3 className="mt-3 text-3xl font-black tracking-tight text-white xl:text-4xl">{active.name}</h3>
                    <p className="mt-2 text-sm font-bold text-cyan-200">{active.shortName}</p>
                    <p className="mt-4 text-sm font-semibold leading-6 text-slate-300 xl:text-base">{active.promise}</p>
                  </div>
                  <div className="mt-5 rounded-2xl border border-cyan-300/15 bg-cyan-300/[0.07] p-4">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-cyan-300">
                      <Target className="h-4 w-4" /> Primary outcome
                    </div>
                    <p className="mt-2 text-sm font-semibold leading-6 text-white">{active.outcome}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenProgramme(active.modalId!)}
                    className="mt-4 inline-flex items-center justify-center rounded-xl bg-white px-5 py-2.5 text-sm font-extrabold text-slate-950 transition hover:-translate-y-0.5 hover:bg-cyan-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 xl:py-3"
                  >
                    Explore {active.name} details
                  </button>
                </div>
                <ProgrammeSummary programme={active} />
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
};

const TabletExamMedia = ({ reduceMotion }: { reduceMotion: boolean }) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasPreviewed, setHasPreviewed] = useState(false);
  const [playlist, setPlaylist] = useState<string[]>(() => shuffledTabletVideos());
  const [videoIndex, setVideoIndex] = useState(0);
  const currentVideo = playlist[videoIndex];

  const playNextVideo = () => {
    if (videoIndex < playlist.length - 1) {
      setVideoIndex((current) => current + 1);
      return;
    }
    setPlaylist(shuffledTabletVideos(currentVideo));
    setVideoIndex(0);
  };

  const startVideoPreview = () => {
    if (hasPreviewed) {
      playNextVideo();
    } else {
      setHasPreviewed(true);
    }
    setIsPlaying(true);
  };

  const toggleForTouch = () => {
    if (window.matchMedia?.('(hover: none)').matches) {
      if (isPlaying) {
        setIsPlaying(false);
      } else {
        startVideoPreview();
      }
    }
  };

  return (
    <div className="relative h-full overflow-hidden bg-[#06152b] p-3 md:p-5">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_72%_20%,rgba(37,99,235,.35),transparent_38%),radial-gradient(circle_at_18%_80%,rgba(34,211,238,.18),transparent_34%)]" />
      <motion.div
        role="button"
        tabIndex={0}
        aria-label={isPlaying ? 'Tablet examination video playlist playing. Press Enter to return to the photo collage.' : 'Tablet examination photo collage. Hover or press Enter to play videos.'}
        className="group relative h-full w-full cursor-pointer overflow-hidden rounded-[1.4rem] border border-white/15 bg-slate-950 shadow-[0_32px_80px_-28px_rgba(34,211,238,.55)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:ring-offset-4 focus-visible:ring-offset-slate-950"
        initial={reduceMotion ? false : { opacity: 0, x: 24 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.55, ease }}
        onMouseEnter={startVideoPreview}
        onMouseLeave={() => setIsPlaying(false)}
        onClick={toggleForTouch}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            if (isPlaying) {
              setIsPlaying(false);
            } else {
              startVideoPreview();
            }
          }
        }}
      >
        <AnimatePresence mode="wait" initial={false}>
          {isPlaying ? (
            <motion.div
              key={`video-${currentVideo}`}
              className="absolute inset-0 flex items-center justify-center bg-slate-950"
              initial={reduceMotion ? false : { opacity: 0, scale: 1.02 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={reduceMotion ? undefined : { opacity: 0, scale: 0.985 }}
              transition={{ duration: 0.32, ease }}
            >
              <img
                src="/landing-proof/Tab2jpeg.jpeg"
                alt=""
                aria-hidden="true"
                className="absolute inset-0 h-full w-full scale-110 object-cover opacity-20 blur-2xl"
              />
              <video
                key={currentVideo}
                className="relative z-10 h-full w-full object-cover object-center"
                src={currentVideo}
                poster="/landing-proof/Tab2jpeg.jpeg"
                onLoadedMetadata={(event) => {
                  event.currentTarget.playbackRate = 0.65;
                }}
                onPlay={(event) => {
                  event.currentTarget.playbackRate = 0.65;
                }}
                onEnded={playNextVideo}
                autoPlay
                muted
                playsInline
                preload="metadata"
                aria-label={`Tablet-based examination video ${videoIndex + 1} of ${playlist.length}`}
              />
              <div className="pointer-events-none absolute inset-0 z-20 bg-gradient-to-t from-slate-950/50 via-transparent to-slate-950/15" />
              <div className="pointer-events-none absolute bottom-4 right-4 z-30 rounded-full border border-white/15 bg-slate-950/65 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-cyan-100 backdrop-blur">
                Video {videoIndex + 1} of {playlist.length}
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="tablet-photo-collage"
              className="absolute inset-0 grid grid-cols-[1.08fr_.92fr] grid-rows-2 gap-2 bg-slate-950 p-2"
              initial={reduceMotion ? false : { opacity: 0, scale: 0.985 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={reduceMotion ? undefined : { opacity: 0, scale: 1.02 }}
              transition={{ duration: 0.32, ease }}
            >
              {tabletExamPhotos.map((photo, index) => (
                <div key={photo.src} className="relative overflow-hidden rounded-xl border border-white/10">
                  <img
                    src={photo.src}
                    alt={photo.alt}
                    className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.035]"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/45 via-transparent to-transparent" />
                  <span className="absolute bottom-2 left-2 rounded-full border border-white/15 bg-slate-950/55 px-2 py-1 text-[9px] font-bold uppercase tracking-[0.14em] text-white/90 backdrop-blur">
                    0{index + 1}
                  </span>
                </div>
              ))}
              <div className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center">
                <span className="rounded-full border border-cyan-200/25 bg-slate-950/75 px-4 py-2 text-[10px] font-bold uppercase tracking-[0.18em] text-cyan-100 shadow-xl backdrop-blur">
                  Hover to watch the examination
                </span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
      <div className="pointer-events-none absolute left-7 top-7 z-40 rounded-full border border-cyan-200/25 bg-slate-950/70 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-cyan-200 backdrop-blur">
        On-campus examination
      </div>
    </div>
  );
};

const ProductMockup = ({ productId, reduceMotion }: { productId: string; reduceMotion: boolean }) => {
  if (productId === 'ra-portal') {
    return (
      <div className="relative flex h-full items-center overflow-hidden bg-[#e9f0fa] p-3 md:p-5">
        <div className="absolute -right-16 -top-16 h-52 w-52 rounded-full bg-violet-400/25 blur-3xl" />
        <motion.a
          href={landingProofAssets.raPortalSample.href}
          target="_blank"
          rel="noreferrer"
          aria-label="Open the sample Spectropy analysis report"
          className="group relative mx-auto block w-full cursor-pointer overflow-hidden rounded-2xl border border-white bg-white shadow-[0_34px_80px_-24px_rgba(30,64,175,0.45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-4"
          initial={reduceMotion ? false : { opacity: 0, y: 22, rotateX: 5 }}
          animate={{ opacity: 1, y: 0, rotateX: 0 }}
          transition={{ duration: 0.6, ease }}
        >
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2">
            <div className="flex gap-1.5"><span className="h-2 w-2 rounded-full bg-rose-400" /><span className="h-2 w-2 rounded-full bg-amber-300" /><span className="h-2 w-2 rounded-full bg-emerald-400" /></div>
            <div className="text-[9px] font-bold uppercase tracking-[0.18em] text-blue-700">Real school performance evidence</div>
          </div>
          <img src="/landing-proof/cycle-analyse.png" alt="Real Spectropy Result Analysis Portal school dashboard" className="w-full transition-transform duration-700 group-hover:scale-[1.015]" />
          <div className="pointer-events-none absolute inset-0 ring-0 ring-blue-500/0 transition-all duration-500 group-hover:ring-4 group-hover:ring-inset group-hover:ring-blue-500/30" />
        </motion.a>
      </div>
    );
  }

  if (productId === 'tablet-exams') {
    return <TabletExamMedia reduceMotion={reduceMotion} />;
  }

  if (productId === 'learning-materials') {
    return (
      <div className="relative h-full overflow-hidden bg-[radial-gradient(circle_at_50%_18%,#ffffff_0%,#e8f1ff_56%,#d8e7fb_100%)] p-4 md:p-7">
        <div className="absolute bottom-6 left-[8%] right-[8%] h-12 rounded-[50%] bg-blue-950/15 blur-2xl" />
        <div className="relative grid h-full grid-cols-3 items-center gap-2.5 md:gap-5">
          {landingProofAssets.learningMaterialSamples.map((material, index) => (
            <motion.div
              key={material.id}
              className={index === 1 ? 'z-10 md:-translate-y-2' : ''}
              initial={reduceMotion ? false : { opacity: 0, y: 22, rotateY: index === 0 ? -7 : index === 2 ? 7 : 0 }}
              animate={{ opacity: 1, y: 0, rotateY: 0 }}
              transition={{ duration: 0.5, delay: reduceMotion ? 0 : index * 0.09, ease }}
            >
              <a
                href={material.href}
                target="_blank"
                rel="noreferrer"
                aria-label={`Open the ${material.title} sample flipbook`}
                className="group block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-4"
              >
                <div className="relative mx-auto aspect-[3/4.15] max-h-[21rem] overflow-hidden rounded-r-xl border border-white/70 bg-white shadow-[12px_20px_35px_-16px_rgba(15,23,42,.65)] transition-all duration-500 group-hover:-translate-y-2 group-hover:rotate-[-1deg] group-hover:shadow-[18px_28px_45px_-18px_rgba(15,23,42,.75)]">
                  <img src={material.thumbnail} alt={`${material.title} cover`} className="h-full w-full object-cover object-center" />
                  <div className="absolute inset-y-0 left-0 w-2 bg-black/20 shadow-[3px_0_8px_rgba(0,0,0,.25)]" />
                  <div className="pointer-events-none absolute inset-0 ring-0 ring-blue-500/0 transition-all duration-500 group-hover:ring-4 group-hover:ring-inset group-hover:ring-blue-500/25" />
                </div>
                <div className="mx-auto h-2 w-[84%] rounded-b-md border-x border-b border-slate-300 bg-white shadow-sm" />
                <div className="mt-3 text-center">
                  <div className="text-xs font-extrabold text-slate-900 md:text-sm">{material.title}</div>
                  <div className="mt-1 hidden text-[11px] text-slate-500 md:block">{material.detail}</div>
                  <div className="mt-1.5 text-[10px] font-extrabold uppercase tracking-[0.14em] text-blue-700 md:text-xs">Open sample</div>
                </div>
              </a>
            </motion.div>
          ))}
        </div>
      </div>
    );
  }

  if (productId === 'teaching-content') {
    return (
      <div className="relative h-full overflow-hidden bg-slate-950 p-3 md:p-5">
        <div className="absolute left-1/2 top-1/2 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-cyan-500/20 blur-3xl" />
        <motion.a
          href={landingProofAssets.digitalTeachingSample.href}
          target="_blank"
          rel="noreferrer"
          aria-label="Open the sample Spectropy digital teaching lesson"
          className="group relative block h-full cursor-pointer overflow-hidden rounded-2xl border border-white/15 bg-slate-900 shadow-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:ring-offset-4 focus-visible:ring-offset-slate-950"
          initial={reduceMotion ? false : { opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.55, ease }}
        >
          <img
            src="/landing-proof/Digital_Teaching.png"
            alt="Real Spectropy Teaching Studio with an interactive chemistry laboratory"
            className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-700 group-hover:scale-[1.015]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-transparent" />
          <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between gap-4 text-white">
            <div><div className="text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-300">Built inside Spectropy</div><div className="mt-1 text-lg font-extrabold">Interactive teaching, not static slides</div></div>
            <div className="hidden rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider backdrop-blur sm:block">Live product view</div>
          </div>
        </motion.a>
      </div>
    );
  }

  return (
    <div className="relative flex h-full items-center justify-center overflow-hidden p-5">
      <div className="absolute inset-5 rounded-2xl bg-gradient-to-br from-blue-950 to-blue-700" />
      <div className="relative w-full max-w-md rounded-2xl border border-white/20 bg-white/10 p-5 text-white shadow-2xl backdrop-blur">
        <div className="flex items-center justify-between"><span className="text-xs font-bold uppercase tracking-[0.15em] text-cyan-200">Interactive concept</span><Presentation className="h-5 w-5" /></div>
        <div className="mt-8 flex items-center justify-center">
          <motion.div
            className="h-28 w-28 rounded-full border-8 border-cyan-300/70 bg-blue-400/20"
            animate={reduceMotion ? undefined : { scale: [1, 1.08, 1] }}
            transition={reduceMotion ? undefined : { duration: 2.8, repeat: Infinity }}
          />
        </div>
        <div className="mt-7 h-2 rounded-full bg-white/15"><div className="h-full w-2/3 rounded-full bg-cyan-300" /></div>
      </div>
    </div>
  );
};

export const ProductProofShowcase = () => {
  const reduceMotion = useReducedMotion();
  const [activeId, setActiveId] = useState(proofProducts[0].id);
  const active = useMemo(() => proofProducts.find((item) => item.id === activeId) ?? proofProducts[0], [activeId]);
  const activeIndex = proofProducts.findIndex((item) => item.id === active.id);
  const productIcons = [Presentation, BarChart3, ClipboardCheck, BookOpen];

  return (
    <section id="experience" className="landing-cinematic-section landing-viewport-section relative overflow-hidden bg-white py-10 text-slate-950 lg:py-4 xl:py-6">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_82%_18%,rgba(37,99,235,.10),transparent_32%),radial-gradient(circle_at_8%_80%,rgba(6,182,212,.09),transparent_30%)]" />
      <div className="pointer-events-none absolute inset-0 opacity-[0.18] [background-image:linear-gradient(rgba(37,99,235,.10)_1px,transparent_1px),linear-gradient(90deg,rgba(37,99,235,.10)_1px,transparent_1px)] [background-size:64px_64px] [mask-image:linear-gradient(to_bottom,black,transparent_88%)]" />
      <div className="landing-section-frame container relative mx-auto px-4 sm:px-6">
        <SectionHeading
          eyebrow="The operating system behind academic improvement"
          title="One journey. Four real product moments."
          description="Move from a live classroom experience to assessment evidence and the next academic action. Every stage is connected inside Spectropy."
        />

        <div className="relative mx-auto max-w-7xl overflow-hidden rounded-[2.25rem] border border-slate-200 bg-white p-2.5 shadow-[0_30px_90px_-45px_rgba(15,23,42,.35)] backdrop-blur sm:p-3">
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {proofProducts.map((product, index) => (
              <button
                key={product.id}
                type="button"
                onClick={() => setActiveId(product.id)}
                aria-pressed={active.id === product.id}
                className={`group relative overflow-hidden rounded-2xl border px-3 py-3 text-left transition-all duration-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 ${
                  active.id === product.id
                    ? 'border-[#0b2b5d] bg-[#0b2b5d] text-white shadow-[0_20px_50px_-25px_rgba(11,43,93,.65)]'
                    : 'border-slate-200 bg-white text-slate-700 hover:-translate-y-0.5 hover:border-blue-200 hover:bg-blue-50'
                }`}
              >
                <div className="flex items-center gap-3">
                  {(() => {
                    const ProductIcon = productIcons[index] ?? Sparkles;
                    return <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-colors ${active.id === product.id ? 'border-cyan-300 bg-cyan-300 text-blue-950' : 'border-blue-100 bg-blue-50 text-slate-500 group-hover:text-[#0b2b5d]'}`}><ProductIcon className="h-4 w-4" aria-hidden="true" /></div>;
                  })()}
                  <div className="min-w-0">
                    <div className={`text-[10px] font-bold uppercase tracking-[0.18em] ${active.id === product.id ? 'text-cyan-200' : 'text-slate-500 group-hover:text-[#0b2b5d]'}`}>{product.eyebrow}</div>
                    <div className="mt-1 truncate text-sm font-extrabold xl:text-base">{product.title}</div>
                  </div>
                </div>
                {active.id === product.id ? <motion.div layoutId="proof-active" className="absolute bottom-0 left-0 h-0.5 w-full bg-gradient-to-r from-cyan-300 via-blue-400 to-violet-400" /> : null}
              </button>
            ))}
          </div>

          <div className="mt-2.5 grid overflow-hidden rounded-[1.75rem] border border-[#0b2b5d]/20 bg-[linear-gradient(135deg,#071b3b_0%,#0b2b5d_100%)] shadow-[0_34px_90px_-38px_rgba(11,43,93,.48)] backdrop-blur lg:h-[clamp(25rem,48vh,30rem)] lg:grid-cols-[0.72fr_1.28fr]">
            <div className="relative flex min-h-[20rem] flex-col justify-between overflow-hidden border-b border-white/10 p-6 lg:min-h-0 lg:border-b-0 lg:border-r xl:p-8">
              <div className="pointer-events-none absolute -left-20 -top-20 h-56 w-56 rounded-full bg-blue-500/20 blur-3xl" />
              <AnimatePresence mode="wait">
                <motion.div
                  key={`copy-${active.id}`}
                  className="relative"
                  initial={reduceMotion ? false : { opacity: 0, x: -18 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={reduceMotion ? undefined : { opacity: 0, x: 12 }}
                  transition={{ duration: 0.35, ease }}
                >
                  <div className="flex items-center gap-3 text-xs font-extrabold uppercase tracking-[0.18em] text-cyan-200">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full border border-cyan-300/35 bg-cyan-300/10 text-[11px]">0{activeIndex + 1}</span>
                    {active.eyebrow}
                  </div>
                  <h3 className="mt-5 text-3xl font-extrabold leading-tight text-white xl:text-4xl">{active.title}</h3>
                  <p className="mt-4 max-w-md text-base leading-7 text-slate-300">{active.description}</p>
                </motion.div>
              </AnimatePresence>
              <div className="relative mt-6">
                <div className="flex flex-wrap gap-2">
                  {active.points.map((point) => (
                    <span key={point} className="rounded-full border border-white/10 bg-white/[0.07] px-3 py-1.5 text-xs font-bold text-slate-200">{point}</span>
                  ))}
                </div>
              </div>
            </div>
            <div className="min-h-[25rem] bg-gradient-to-br from-slate-100 to-blue-50 lg:min-h-0">
              <AnimatePresence mode="wait">
                <motion.div
                  key={active.id}
                  className="h-full min-h-[25rem] lg:min-h-0"
                  initial={reduceMotion ? false : { opacity: 0, scale: 1.025, clipPath: 'inset(0 0 12% 0 round 1.5rem)' }}
                  animate={{ opacity: 1, scale: 1, clipPath: 'inset(0 0 0% 0 round 0rem)' }}
                  exit={reduceMotion ? undefined : { opacity: 0, scale: 0.985, clipPath: 'inset(12% 0 0 0 round 1.5rem)' }}
                  transition={{ duration: 0.42, ease }}
                >
                  <ProductMockup productId={active.id} reduceMotion={Boolean(reduceMotion)} />
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export const SchoolImpactStrip = () => (
  <section className="border-y border-blue-100 bg-white py-8">
    <div className="container mx-auto grid gap-4 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
      {[
        [GraduationCap, 'Academic consistency'],
        [Users, 'Teacher capability'],
        [ClipboardCheck, 'Assessment readiness'],
        [BarChart3, 'Measurable improvement'],
      ].map(([Icon, label]) => {
        const ImpactIcon = Icon as typeof GraduationCap;
        return (
          <div key={label as string} className="flex items-center gap-3 rounded-2xl border border-blue-100 bg-white px-4 py-4 shadow-sm">
            <div className="rounded-xl bg-blue-100 p-2.5 text-blue-700"><ImpactIcon className="h-5 w-5" aria-hidden="true" /></div>
            <span className="text-sm font-bold text-slate-800">{label as string}</span>
          </div>
        );
      })}
    </div>
  </section>
);

