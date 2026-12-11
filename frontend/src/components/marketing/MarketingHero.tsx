import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';

const HeroStairs3D = lazy(() => import('./HeroStairs3D'));

interface MarketingHeroProps { onNavigate: (tab: string) => void; }

/** Tracks the site's light/dark class so the 3D scene matches it. */
function useDarkClass() {
  const [dark, setDark] = useState(() => typeof document !== 'undefined' && document.documentElement.classList.contains('dark'));
  useEffect(() => {
    const el = document.documentElement;
    const obs = new MutationObserver(() => setDark(el.classList.contains('dark')));
    obs.observe(el, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);
  return dark;
}

/** If WebGL is unavailable the stage shows simple stairs instead of breaking the page. */
class StageBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? <StairsFallback /> : this.props.children; }
}

function StairsFallback() {
  return (
    <div className="lp2-stage-fallback" aria-hidden="true">
      {[22, 38, 54, 70, 86].map((h) => <span key={h} style={{ height: `${h}%` }} />)}
    </div>
  );
}

const LINE_1 = ['Every', 'big', 'decision,'];
const LINE_2 = ['one'];

export function MarketingHero({ onNavigate }: MarketingHeroProps) {
  const reduce = useReducedMotion();
  const dark = useDarkClass();
  const word = (i: number) => ({
    initial: reduce ? false : { opacity: 0, y: '0.45em', rotateX: -40 },
    animate: { opacity: 1, y: 0, rotateX: 0 },
    transition: { duration: 0.7, delay: 0.08 + i * 0.07, ease: [0.2, 0.7, 0.2, 1] as const },
  });

  return (
    <section className="lp2-hero">
      <div className="lp-container lp2-hero-grid">
        <div>
          <motion.span className="lp-kicker" initial={reduce ? false : { opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.5 }}>
            For students in Pakistan — Class 8 to university
          </motion.span>

          <h1 className="lp2-title" style={{ perspective: 600 }}>
            {LINE_1.map((w, i) => <motion.span key={w} className="w" {...word(i)}>{w}{' '}</motion.span>)}
            <br />
            {LINE_2.map((w, i) => <motion.span key={w} className="w" {...word(3 + i)}>{w}{' '}</motion.span>)}
            <motion.em className="w" {...word(4)}>
              next step
              <svg className="lp2-underline" viewBox="0 0 300 24" preserveAspectRatio="none" aria-hidden="true">
                <motion.path d="M4 16 C 60 6, 140 4, 296 12" initial={reduce ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.9, delay: 0.85, ease: 'easeInOut' }} />
              </svg>
            </motion.em>
            {' '}<motion.span className="w" {...word(5)}>at a time.</motion.span>
          </h1>

          <motion.p className="lp2-lede" initial={reduce ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.55 }}>
            Choose a stream, a degree, a university and the scholarship that pays for it — with merit lists,
            HEC records and government job ads that NexStep reads from the official websites every day.
          </motion.p>

          <motion.div className="lp2-actions" initial={reduce ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.7 }}>
            <motion.button type="button" className="lp2-cta" onClick={() => onNavigate('quiz')} whileHover={reduce ? undefined : { y: -2 }} whileTap={{ scale: 0.98 }}>
              Take the interest quiz
              <span className="lp2-cta-dot"><ArrowRight className="h-4 w-4" strokeWidth={2.2} /></span>
            </motion.button>
            <button type="button" className="lp2-link" onClick={() => onNavigate('universities')}>
              Browse 280+ HEC universities <ArrowUpRight className="h-4 w-4" strokeWidth={2} />
            </button>
          </motion.div>

          <motion.div className="lp2-meta" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6, delay: 0.9 }}>
            <span><i /> Free for students</span>
            <span><i /> English &amp; اردو</span>
            <span><i /> Data from HEC, NJP, PEEF &amp; more</span>
          </motion.div>
        </div>

        <motion.div className="lp2-stage" initial={reduce ? false : { opacity: 0, scale: 0.96, rotate: -1.5 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} transition={{ duration: 0.9, delay: 0.2, ease: [0.2, 0.7, 0.2, 1] }}>
          <StageBoundary>
            <Suspense fallback={<StairsFallback />}>
              <HeroStairs3D dark={dark} />
            </Suspense>
          </StageBoundary>
          <div className="lp2-stage-label" aria-hidden="true">
            <span>Class 8 · Matric · Inter</span>
            <span style={{ textAlign: 'right' }}><b>University → career</b>one step at a time</span>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
