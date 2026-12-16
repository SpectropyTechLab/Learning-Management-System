import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';

const lessonPath = '/ai-classroom/jee/physics/laws-of-motion/session-1';
const previewPath = '/ai-classroom/previews/laws-of-motion-soft-motion.html?landing-preview=1';

export default function AiClassroomIntro() {
  const reduceMotion = useReducedMotion();

  return (
    <section id="home" aria-labelledby="ai-classroom-intro-title" className="relative overflow-hidden bg-white pb-10 pt-28 text-[#0b2b5d] sm:pt-32 lg:pb-12">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_14%_20%,rgba(37,99,235,0.10),transparent_34%),radial-gradient(circle_at_84%_38%,rgba(34,211,238,0.10),transparent_30%),linear-gradient(120deg,#ffffff_0%,#f8fbff_48%,#ffffff_100%)]" />
      <div className="pointer-events-none absolute inset-0 opacity-[0.28] [background-image:linear-gradient(rgba(37,99,235,.10)_1px,transparent_1px),linear-gradient(90deg,rgba(37,99,235,.10)_1px,transparent_1px)] [background-size:72px_72px] [mask-image:linear-gradient(to_bottom,black,transparent_88%)]" />
      <motion.div
        initial={reduceMotion ? false : { opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="container relative z-10 mx-auto grid items-center gap-8 px-4 sm:px-6 lg:grid-cols-[.78fr_1.22fr] lg:gap-10"
      >
        <div className="relative z-10 text-center lg:text-left">
          <span className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[.18em] text-blue-800">
            <Sparkles size={14} className="text-blue-700" aria-hidden="true" /> Spectropy AI Classroom
          </span>
          <h2 id="ai-classroom-intro-title" className="mt-5 text-4xl font-extrabold leading-[1.08] tracking-tight text-[#0b2b5d] sm:text-[2.8rem] xl:text-[3.15rem]">
            See the moment a <span className="text-blue-700">concept clicks.</span>
          </h2>
          <p className="mx-auto mt-3 max-w-lg text-base leading-relaxed text-slate-600 lg:mx-0 lg:text-lg">
            Explore interactive lessons across Future Foundation, JEE and NEET. Students can test ideas, see concepts in action and build understanding at their own pace.
          </p>
          <Link to="/ai-classroom" className="mt-6 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#0b2b5d] px-6 py-3 font-bold text-white shadow-[0_13px_25px_-13px_rgba(11,43,93,.7)] transition hover:-translate-y-0.5 hover:bg-[#071b3b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2">
            Explore AI Classroom <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>

        <div className="relative min-w-0">
          <p className="mb-2 text-xs font-bold uppercase tracking-[.14em] text-slate-500">Featured lesson · Physics / Laws of Motion</p>
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-[#101318] shadow-[0_20px_45px_-25px_rgba(11,43,93,.6)]">
            <div className="relative aspect-[2/1] overflow-hidden bg-[#101318]">
              <iframe src={previewPath} title="Decorative autoplay preview of the Laws of Motion lesson" loading="lazy" sandbox="allow-scripts allow-forms allow-modals allow-pointer-lock" tabIndex={-1} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full border-0" />
              <Link to={lessonPath} aria-label="Open the Laws of Motion lesson" className="absolute inset-0 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cyan-400" />
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-[.1em] text-slate-600 sm:text-xs" aria-label="How AI Classroom lessons work">
            <span>Ask</span><span className="h-px flex-1 bg-gradient-to-r from-cyan-300 to-blue-300" aria-hidden="true" />
            <span>Explore</span><span className="h-px flex-1 bg-gradient-to-r from-blue-300 to-cyan-300" aria-hidden="true" />
            <span>Understand</span>
          </div>
        </div>
      </motion.div>
    </section>
  );
}
