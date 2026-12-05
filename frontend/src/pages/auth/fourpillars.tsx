import React, { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  BarChart3,
  BookOpen,
  Brain,
  CheckCircle2,
  ClipboardCheck,
  Settings,
  Sparkles,
} from 'lucide-react';

type PillarId = 'foundation' | 'pedagogy' | 'assessment' | 'analytics';

type Pillar = {
  id: PillarId;
  title: string;
  subtitle: string;
  details: readonly [string, string];
  icon: React.ElementType;
  accent: string;
  soft: string;
  text: string;
  border: string;
  glow: string;
  position: string;
};

const pillars: Pillar[] = [
  {
    id: 'foundation',
    title: 'FOUNDATION',
    subtitle: 'NCERT/SCERT Aligned + Synopsis',
    details: ['Conceptual Synopsis', 'Board Aligned Content'],
    icon: BookOpen,
    accent: 'bg-blue-600',
    soft: 'bg-blue-50',
    text: 'text-blue-700',
    border: 'border-blue-300',
    glow: 'shadow-blue-500/20',
    position: 'left-0 top-5',
  },
  {
    id: 'pedagogy',
    title: 'PEDAGOGY',
    subtitle: "Bloom's Taxonomy (Remember to Create)",
    details: ['Cognitive Growth', 'Skill Ladder'],
    icon: Brain,
    accent: 'bg-emerald-500',
    soft: 'bg-emerald-50',
    text: 'text-emerald-700',
    border: 'border-emerald-300',
    glow: 'shadow-emerald-500/20',
    position: 'right-0 top-5',
  },
  {
    id: 'assessment',
    title: 'ASSESSMENT',
    subtitle: 'Offline OMR + Online Tab',
    details: ['High-Performance Architecture', 'Hybrid Testing'],
    icon: ClipboardCheck,
    accent: 'bg-orange-500',
    soft: 'bg-orange-50',
    text: 'text-orange-700',
    border: 'border-orange-300',
    glow: 'shadow-orange-500/20',
    position: 'bottom-5 left-0',
  },
  {
    id: 'analytics',
    title: 'ANALYTICS',
    subtitle: 'RA Dashboard (AI-Driven)',
    details: ['AI Diagnostics', 'Personalized Path'],
    icon: BarChart3,
    accent: 'bg-violet-600',
    soft: 'bg-violet-50',
    text: 'text-violet-700',
    border: 'border-violet-300',
    glow: 'shadow-violet-500/20',
    position: 'bottom-5 right-0',
  },
];

const motionLoop = (reduceMotion: boolean) =>
  reduceMotion ? undefined : { y: [0, -5, 0] };

const PillarVisual = ({ id, reduceMotion }: { id: PillarId; reduceMotion: boolean }) => {
  const floatTransition = reduceMotion
    ? undefined
    : { duration: 4, repeat: Infinity, ease: 'easeInOut' as const };

  if (id === 'foundation') {
    return (
      <div className="relative flex h-full items-end justify-center overflow-hidden bg-gradient-to-br from-blue-50 via-white to-blue-100">
        <div className="absolute left-6 top-5 h-16 w-24 -rotate-[8deg] rounded-xl border border-blue-200 bg-white/80 shadow-md" />
        <div className="absolute right-7 top-4 h-20 w-24 rotate-[7deg] rounded-xl border border-blue-200 bg-blue-100/90 p-2 shadow-md">
          <div className="text-[8px] font-extrabold text-blue-700">NCERT / SCERT</div>
          <div className="mt-2 h-1.5 rounded bg-blue-300" />
          <div className="mt-1 h-1.5 w-3/4 rounded bg-blue-200" />
        </div>
        <motion.div
          animate={motionLoop(reduceMotion)}
          transition={floatTransition}
          className="relative z-10 mb-3 flex h-20 w-36 items-center justify-center rounded-[50%] border border-blue-200 bg-white shadow-xl"
        >
          <BookOpen className="h-14 w-14 text-blue-600" strokeWidth={1.6} />
        </motion.div>
      </div>
    );
  }

  if (id === 'pedagogy') {
    return (
      <div className="relative flex h-full items-center justify-center overflow-hidden bg-gradient-to-br from-emerald-50 via-white to-green-100">
        <motion.div
          animate={motionLoop(reduceMotion)}
          transition={floatTransition}
          className="relative z-10 -translate-x-6 rounded-full border border-emerald-200 bg-white p-4 shadow-xl"
        >
          <Brain className="h-14 w-14 text-emerald-600" strokeWidth={1.6} />
        </motion.div>
        <div className="absolute bottom-5 right-8 flex items-end gap-1.5">
          {[24, 38, 52, 68].map((height, index) => (
            <motion.div
              key={height}
              className="w-7 origin-bottom rounded-t-md bg-gradient-to-t from-emerald-600 to-emerald-300 shadow"
              style={{ height }}
              animate={reduceMotion ? undefined : { scaleY: [0.94, 1.05, 0.94] }}
              transition={reduceMotion ? undefined : { duration: 2.8, delay: index * 0.16, repeat: Infinity }}
            />
          ))}
        </div>
        <Sparkles className="absolute right-5 top-4 h-6 w-6 text-emerald-600" />
      </div>
    );
  }

  if (id === 'assessment') {
    return (
      <div className="relative flex h-full items-center justify-center overflow-hidden bg-gradient-to-br from-orange-50 via-white to-amber-100">
        <motion.div
          animate={motionLoop(reduceMotion)}
          transition={floatTransition}
          className="relative z-10 flex h-24 w-40 items-center rounded-xl border-[5px] border-slate-800 bg-white p-3 shadow-xl"
        >
          <div className="w-full space-y-1.5">
            {[0, 1, 2].map((row) => (
              <div key={row} className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full border border-orange-500" />
                <span className="h-1.5 flex-1 rounded bg-slate-200" />
                <span className={`h-3 w-3 rounded ${row === 1 ? 'bg-orange-500' : 'border border-slate-300'}`} />
              </div>
            ))}
          </div>
        </motion.div>
        <div className="absolute left-7 top-4 w-16 -rotate-[7deg] rounded-lg border border-orange-200 bg-white p-2 shadow-lg">
          <div className="text-[8px] font-extrabold text-orange-700">OMR</div>
          <div className="mt-1 grid grid-cols-4 gap-1">
            {Array.from({ length: 12 }).map((_, index) => (
              <span key={index} className={`h-1.5 w-1.5 rounded-full ${index === 5 ? 'bg-orange-500' : 'border border-slate-300'}`} />
            ))}
          </div>
        </div>
        <ClipboardCheck className="absolute bottom-3 right-6 h-11 w-11 text-orange-600" strokeWidth={1.7} />
      </div>
    );
  }

  return (
    <div className="relative flex h-full items-center justify-center overflow-hidden bg-gradient-to-br from-violet-50 via-white to-purple-100">
      <motion.div
        animate={motionLoop(reduceMotion)}
        transition={floatTransition}
        className="relative z-10 h-24 w-44 rounded-xl border border-violet-200 bg-slate-950 p-3 shadow-xl"
      >
        <div className="flex h-full items-end gap-2">
          {[35, 58, 44, 76, 64].map((height, index) => (
            <motion.span
              key={height}
              className="flex-1 rounded-t bg-gradient-to-t from-violet-600 to-fuchsia-300"
              style={{ height: `${height}%` }}
              animate={reduceMotion ? undefined : { height: [`${height - 8}%`, `${height}%`, `${height - 8}%`] }}
              transition={reduceMotion ? undefined : { duration: 3, delay: index * 0.12, repeat: Infinity }}
            />
          ))}
        </div>
      </motion.div>
      <div className="absolute right-6 top-4 rounded-lg border border-violet-200 bg-white p-2 shadow-lg">
        <BarChart3 className="h-8 w-8 text-violet-600" />
      </div>
      <div className="absolute bottom-4 left-6 h-8 w-24 rounded-lg border border-violet-200 bg-white p-2 shadow">
        <div className="h-1.5 rounded bg-violet-400" />
        <div className="mt-1 h-1.5 w-2/3 rounded bg-violet-200" />
      </div>
    </div>
  );
};

type PillarCardProps = {
  pillar: Pillar;
  selected: boolean;
  onSelect: () => void;
  reduceMotion: boolean;
  position?: string;
};

const PillarCard = ({ pillar, selected, onSelect, reduceMotion, position = '' }: PillarCardProps) => {
  const Icon = pillar.icon;
  const tilt = pillar.id === 'foundation' || pillar.id === 'assessment' ? 1.5 : -1.5;

  return (
    <motion.button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      whileHover={reduceMotion ? undefined : { y: -5, rotateX: 1.5, rotateY: tilt }}
      className={`${position} group overflow-hidden rounded-[1.6rem] border bg-white text-left shadow-xl transition-[border-color,box-shadow] duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
        selected
          ? `${pillar.border} ${pillar.glow} shadow-2xl`
          : 'border-slate-200 shadow-slate-900/5 hover:border-slate-300'
      }`}
      style={{ transformStyle: 'preserve-3d' }}
    >
      <div className="h-28 border-b border-slate-100 lg:h-20 xl:h-24">
        <PillarVisual id={pillar.id} reduceMotion={reduceMotion} />
      </div>
      <div className="p-4 lg:p-3 xl:p-4">
        <div className="flex items-center gap-3">
          <div className={`rounded-xl p-2.5 lg:p-2 ${pillar.soft} ${pillar.text}`}><Icon className="h-6 w-6 lg:h-5 lg:w-5" /></div>
          <div>
            <h3 className={`text-xl font-black lg:text-lg xl:text-xl ${pillar.text}`}>{pillar.title}</h3>
            <p className="mt-0.5 text-xs font-semibold text-slate-500">{pillar.subtitle}</p>
          </div>
        </div>
        <div className="mt-3 space-y-1.5 lg:mt-2 lg:space-y-1 xl:mt-3 xl:space-y-1.5">
          {pillar.details.map((detail) => (
            <div key={detail} className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-600 lg:py-1 xl:py-1.5">
              <span className={`h-2 w-2 rounded-full ${pillar.accent}`} />
              {detail}
            </div>
          ))}
        </div>
      </div>
      <div className={`h-1.5 w-full ${pillar.accent} transition-opacity ${selected ? 'opacity-100' : 'opacity-25 group-hover:opacity-60'}`} />
    </motion.button>
  );
};

const connectorPaths = [
  { path: 'M 430 185 C 500 205, 510 270, 545 320', color: '#2563eb', delay: 0 },
  { path: 'M 770 185 C 700 205, 690 270, 655 320', color: '#10b981', delay: 0.3 },
  { path: 'M 430 535 C 500 515, 510 450, 545 400', color: '#f97316', delay: 0.6 },
  { path: 'M 770 535 C 700 515, 690 450, 655 400', color: '#8b5cf6', delay: 0.9 },
];

const FutureFoundationEcosystem = () => {
  const reduceMotion = Boolean(useReducedMotion());
  const [activeId, setActiveId] = useState<PillarId>('foundation');

  return (
    <section className="landing-cinematic-section landing-viewport-section relative w-full overflow-hidden bg-[linear-gradient(180deg,#f8fbff_0%,#ffffff_45%,#f3f7ff_100%)] px-4 py-12 sm:px-6 lg:py-4 xl:py-5">
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-[32rem] w-[32rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue-100/45 blur-3xl" />
      <div className="landing-section-frame relative mx-auto w-full max-w-7xl">
      <div className="relative mb-7 text-center lg:mb-3 xl:mb-4">
        <h2 className="text-3xl font-extrabold tracking-tight text-slate-950 md:text-4xl xl:text-[2.65rem]">
          Our Solution – The <span className="text-blue-600">Future Foundation</span> Ecosystem
        </h2>
        <p className="mt-1.5 text-base text-slate-600 md:text-lg">A Comprehensive Ecosystem, Not Just a Class</p>
      </div>

      <div className="relative hidden h-[clamp(27rem,52vh,30rem)] grid-cols-[1fr_0.42fr_1fr] items-stretch gap-4 lg:grid [perspective:1500px]">
        <svg className="pointer-events-none absolute inset-0 z-0 h-full w-full" viewBox="0 0 1200 720" preserveAspectRatio="none" aria-hidden="true">
          {connectorPaths.map(({ path, color, delay }) => (
            <motion.path
              key={path}
              d={path}
              fill="none"
              stroke={color}
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray="9 12"
              initial={{ pathLength: 0, opacity: 0 }}
              whileInView={{ pathLength: 1, opacity: 0.75 }}
              viewport={{ once: true, amount: 0.4 }}
              animate={reduceMotion ? undefined : { strokeDashoffset: [0, -42] }}
              transition={
                reduceMotion
                  ? { duration: 0.8 }
                  : {
                      pathLength: { duration: 1.1, delay },
                      opacity: { duration: 0.5 },
                      strokeDashoffset: { duration: 2.3, repeat: Infinity, ease: 'linear' },
                    }
              }
            />
          ))}
        </svg>

        <div className="relative z-10 grid min-h-0 grid-rows-2 gap-4">
          {[pillars[0], pillars[2]].map((pillar) => <PillarCard key={pillar.id} pillar={pillar} selected={activeId === pillar.id} onSelect={() => setActiveId(pillar.id)} reduceMotion={reduceMotion} position="h-full min-h-0" />)}
        </div>

        <div className="relative z-20 flex items-center justify-center">
          <div className="relative flex h-44 w-44 items-center justify-center xl:h-48 xl:w-48">
            <motion.div className="absolute inset-0 rounded-full border-2 border-dashed border-blue-300" animate={reduceMotion ? undefined : { rotate: 360 }} transition={reduceMotion ? undefined : { duration: 24, repeat: Infinity, ease: 'linear' }} />
            <motion.div className="absolute inset-4 rounded-full border border-blue-200" animate={reduceMotion ? undefined : { rotate: -360 }} transition={reduceMotion ? undefined : { duration: 18, repeat: Infinity, ease: 'linear' }} />
            <motion.div animate={motionLoop(reduceMotion)} transition={reduceMotion ? undefined : { duration: 4, repeat: Infinity, ease: 'easeInOut' }} className="relative flex h-32 w-32 flex-col items-center justify-center rounded-full border-4 border-blue-100 bg-white p-3 text-center shadow-[0_20px_55px_-18px_rgba(37,99,235,.45)] xl:h-36 xl:w-36">
              <Settings className="mb-1.5 h-7 w-7 text-blue-600" />
              <span className="text-xs font-black uppercase leading-tight text-slate-900">Future Foundation<br />Ecosystem</span>
            </motion.div>
          </div>
        </div>

        <div className="relative z-10 grid min-h-0 grid-rows-2 gap-4">
          {[pillars[1], pillars[3]].map((pillar) => <PillarCard key={pillar.id} pillar={pillar} selected={activeId === pillar.id} onSelect={() => setActiveId(pillar.id)} reduceMotion={reduceMotion} position="h-full min-h-0" />)}
        </div>
      </div>

      <div className="relative grid gap-5 md:grid-cols-2 lg:hidden">
        <motion.div animate={motionLoop(reduceMotion)} transition={reduceMotion ? undefined : { duration: 4, repeat: Infinity, ease: 'easeInOut' }} className="col-span-full mx-auto mb-2 flex h-32 w-32 flex-col items-center justify-center rounded-full border-4 border-blue-100 bg-white text-center shadow-xl">
          <Settings className="mb-1 h-7 w-7 text-blue-600" />
          <span className="text-xs font-black uppercase leading-tight text-slate-900">Future Foundation<br />Ecosystem</span>
        </motion.div>
        {pillars.map((pillar) => (
          <PillarCard key={pillar.id} pillar={pillar} selected={activeId === pillar.id} onSelect={() => setActiveId(pillar.id)} reduceMotion={reduceMotion} />
        ))}
      </div>

      <div className="relative mt-2 flex flex-wrap justify-center gap-1.5" aria-label="Explore ecosystem pillars">
        {pillars.map((pillar) => (
          <button
            key={pillar.id}
            type="button"
            onClick={() => setActiveId(pillar.id)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition-all ${
              activeId === pillar.id
                ? `${pillar.border} ${pillar.soft} ${pillar.text}`
                : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300'
            }`}
          >
            <CheckCircle2 className="h-4 w-4" />
            {pillar.title}
          </button>
        ))}
      </div>
      </div>
    </section>
  );
};

export default FutureFoundationEcosystem;
