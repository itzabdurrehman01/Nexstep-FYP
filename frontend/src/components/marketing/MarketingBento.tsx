import { useRef, type PointerEvent } from 'react';
import { motion, useMotionTemplate, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react';
import { BadgeCheck, BriefcaseBusiness, Compass, FileText, GraduationCap, LineChart, ShieldCheck, Sparkles } from 'lucide-react';

const features = [
  { title: 'Find what suits you', copy: 'A RIASEC interest quiz built for Pakistani streams — Pre-Medical, Pre-Engineering, ICS, ICom, Arts and DAE.', icon: Compass, tone: '', wide: true },
  { title: 'Know your chances', copy: 'Your aggregate against last year’s closing merit, university by university, degree by degree.', icon: GraduationCap, tone: 'tone-green', wide: true },
  { title: 'Pay for it', copy: 'HEC, PEEF and provincial scholarships matched to your marks and family income.', icon: Sparkles, tone: 'tone-marigold' },
  { title: 'Get hired', copy: 'Live government jobs from the National Jobs Portal, checked for scams before you see them.', icon: BriefcaseBusiness, tone: '' },
  { title: 'Close the gap', copy: 'The skills each career asks for, and free DigiSkills courses that teach them.', icon: LineChart, tone: '' },
  { title: 'Make your case', copy: 'A clean CV and mock interviews in English or Urdu, with honest feedback.', icon: FileText, tone: '', wide: true },
  { title: 'Ask anything', copy: 'An AI counsellor that answers in the language you think in.', icon: BadgeCheck, tone: '', wide: true },
];

const journey = [
  { when: 'Class 8–10', title: 'Pick a stream', copy: 'See which group keeps the careers you like open.' },
  { when: 'Class 11–12', title: 'Aim for a degree', copy: 'Entry tests, dates and the merit you need.' },
  { when: 'Admissions', title: 'Choose a university', copy: 'Compare HEC-recognised options, fees and scholarships.' },
  { when: 'University', title: 'Start a career', copy: 'Skills, internships and jobs that are actually open.' },
];

/** A card that tilts toward the pointer in 3D, with a soft light that follows it. */
function TiltCard({ f, index }: { f: (typeof features)[number]; index: number }) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLElement>(null);
  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const rx = useSpring(useTransform(py, [0, 1], [7, -7]), { stiffness: 180, damping: 18 });
  const ry = useSpring(useTransform(px, [0, 1], [-9, 9]), { stiffness: 180, damping: 18 });
  const gx = useTransform(px, (v) => `${v * 100}%`);
  const gy = useTransform(py, (v) => `${v * 100}%`);
  const glare = useMotionTemplate`radial-gradient(420px circle at ${gx} ${gy}, rgba(255,255,255,0.55), transparent 45%)`;
  const move = (e: PointerEvent<HTMLElement>) => {
    if (reduce || e.pointerType !== 'mouse') return;
    const r = ref.current!.getBoundingClientRect();
    px.set((e.clientX - r.left) / r.width);
    py.set((e.clientY - r.top) / r.height);
  };
  const leave = () => { px.set(0.5); py.set(0.5); };
  const Icon = f.icon;
  return (
    <motion.article
      ref={ref}
      className={`lp2-card ${f.tone} ${f.wide ? 'is-wide' : ''}`}
      style={reduce ? undefined : { rotateX: rx, rotateY: ry }}
      onPointerMove={move}
      onPointerLeave={leave}
      initial={reduce ? false : { opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 0.6, delay: (index % 3) * 0.08, ease: [0.2, 0.7, 0.2, 1] }}
    >
      <span className="lp2-card-n">{String(index + 1).padStart(2, '0')}</span>
      <span className="lp2-card-icon"><Icon className="h-5 w-5" strokeWidth={1.75} /></span>
      <h3>{f.title}</h3>
      <p>{f.copy}</p>
      {!reduce && <motion.span className="lp2-card-glare" style={{ background: glare }} aria-hidden="true" />}
    </motion.article>
  );
}

export function MarketingBento() {
  const reduce = useReducedMotion();
  const journeyRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: journeyRef, offset: ['start 85%', 'end 55%'] });
  const fill = useSpring(scrollYProgress, { stiffness: 120, damping: 24 });

  return (
    <>
      <section className="lp2-section" id="features">
        <div className="lp-container">
          <div className="lp2-head">
            <div>
              <span className="lp-kicker">What NexStep does</span>
              <h2>Seven things every student asks, <em>answered</em> in one place.</h2>
            </div>
            <p>Not a pile of tabs and rumours from WhatsApp groups — one plan built from your marks, your interests and data from the official websites.</p>
          </div>
          <div className="lp2-cards">
            {features.map((f, i) => <TiltCard key={f.title} f={f} index={i} />)}
          </div>
        </div>
      </section>

      <section className="lp2-section" style={{ paddingTop: 0 }}>
        <div className="lp-container">
          <div className="lp2-head">
            <div>
              <span className="lp-kicker">The journey</span>
              <h2>From Class 8 to your <em>first job</em>.</h2>
            </div>
            <p>NexStep moves with you: it knows your class, promotes you each year and shows what matters at that stage.</p>
          </div>
          <div className="lp2-journey" ref={journeyRef}>
            <div className="lp2-journey-track" aria-hidden="true"><motion.div className="lp2-journey-fill" style={{ scaleX: reduce ? 1 : fill }} /></div>
            {journey.map((s, i) => (
              <motion.div key={s.title} className="lp2-stop" initial={reduce ? false : { opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.5 }} transition={{ duration: 0.5, delay: i * 0.12 }}>
                <small>{s.when}</small>
                <h3>{s.title}</h3>
                <p>{s.copy}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section className="lp2-section" style={{ paddingTop: 0 }}>
        <div className="lp-container">
          <motion.div className="lp2-trust" initial={reduce ? false : { opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.3 }} transition={{ duration: 0.7 }}>
            <div>
              <span className="lp-kicker">Why you can trust it</span>
              <h2>Read from the source. Checked for fakes.</h2>
              <p>Every university, scholarship and job comes from an official website, with the date it was last checked. When a site adds or removes something, NexStep notices within a day.</p>
            </div>
            <ul>
              <li><ShieldCheck className="h-5 w-5" /><div><b>Fake-job detector</b><span>A model trained on 17,879 job ads blocks scams — fees by JazzCash, CNIC requests, “no test” government jobs.</span></div></li>
              <li><GraduationCap className="h-5 w-5" /><div><b>HEC-recognised only</b><span>Universities are matched against HEC’s official list.</span></div></li>
              <li><BadgeCheck className="h-5 w-5" /><div><b>People in the loop</b><span>Anything flagged, and every change to universities or scholarships, waits for an admin before students see it.</span></div></li>
            </ul>
          </motion.div>
        </div>
      </section>
    </>
  );
}
