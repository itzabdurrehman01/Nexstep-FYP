import './src/preloadEnv.js';
import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import cookieParser from 'cookie-parser';
import { clerkMiddleware } from '@clerk/express';
import rateLimit from 'express-rate-limit';
import { GoogleGenAI } from '@google/genai';


/** Postgraduate routes open after most bachelor degrees (scope: MS, MBA, LLM). */
const GENERAL_POSTGRAD_OPTIONS = [
  { degree: 'MS / MPhil', test: 'GAT General (often 50%) or university test', note: 'Same field as your bachelor degree; HEC indigenous scholarships available' },
  { degree: 'MBA', test: 'University test or GAT', note: 'Management pivot after any degree, usually with work experience' },
  { degree: 'LLM', test: 'University test / GAT', note: 'For LLB graduates moving into specialised law or academia' },
];

/** Free certificate providers named in the scope. */
const FREE_CERTIFICATIONS = [
  { provider: 'DigiSkills.pk', title: 'Freelancing, digital marketing, graphic design', url: 'https://digiskills.pk' },
  { provider: 'Google Career Certificates', title: 'Data Analytics, IT Support, UX, Project Management', url: 'https://grow.google/certificates/' },
  { provider: 'Coursera', title: 'Audit a course in your field for free', url: 'https://www.coursera.org' },
];
import { createRiasecRouter } from './src/routes/riasec.routes.js';
import { ensureClassScopeSchema } from './src/services/classScope.js';
import { createQuestionBankAdminRouter, questionBankCron } from './src/routes/questionBank.routes.js';
import { createMlPublicRouter } from './src/routes/mlModels.routes.js';
import { FIELDS as JOB_FIELDS, fieldFor, learnedCorrections, recordFeedback } from './src/ml/jobFieldLearning.js';
import { ensureQuestionSourceColumns, retireHandWrittenEntryQuestions } from './src/services/aiQuestionBank.js';
import { officialCourseUrl, officialJobUrl, officialScholarshipUrl, officialUniversityUrl } from './src/data/officialLinks.js';
import { CAREER_KNOWLEDGE_BASE } from './src/data/careerKnowledgeBase.js';

import { authRouter }          from './src/routes/auth.routes.js';
import { userRouter, ensureProfileExtras, requireSetup } from './src/routes/user.routes.js';
import { roadmapRouter }       from './src/routes/roadmap.routes.js';
import { interviewsRouter }    from './src/routes/interviews.routes.js';
import { conversationsRouter } from './src/routes/conversations.routes.js';
import { mentorRouter }        from './src/routes/mentor.routes.js';
import { adminRouter }         from './src/routes/admin.routes.js';
import { adminAuthRouter, requireAdmin, ensureAdminSchema } from './src/routes/adminPortal.routes.js';
import { paymentsRouter }      from './src/routes/payments.routes.js';
import { publicDataRouter }    from './src/routes/publicData.routes.js';
import { usageRouter }         from './src/routes/usage.routes.js';
import { feedbackRouter }      from './src/routes/feedback.routes.js';
import { contactRouter }       from './src/routes/contact.routes.js';
import { entryTestsRouter }    from './src/routes/entryTests.routes.js';
import { createNsctRouter }    from './src/routes/nsct.routes.js';
import { createCvRouter }      from './src/routes/cv.routes.js';
import { createWebImportRouter } from './src/routes/webImport.routes.js';
import { translationRouter }   from './src/routes/translation.routes.js';
import { requireAuth, requirePlan, requireRole, optionalAuth } from './src/routes/auth.middleware.js';
import { educationRouter, ensureEducationSchema, requestLevel, levelClause, publicRowFilter } from './src/routes/education.routes.js';
import { mentorshipRouter, ensureMentorshipSchema } from './src/routes/mentorship.routes.js';
import { alertsRouter, ensureAlertsSchema, startAlertScheduler } from './src/routes/alerts.routes.js';
import { startDeadlineMailer } from './src/services/deadlineMail.service.js';
import { careerAiRouter, ensureCareerAiSchema, careerToApi } from './src/routes/careerAi.routes.js';
import { manualPaymentsRouter, ensureManualPaymentsSchema } from './src/routes/manualPayments.routes.js';
import { ensureSampleData, ensureSampleSchema } from './src/services/sampleData.service.js';
import { ensureVerifiedScholarships } from './src/services/verifiedScholarships.service.js';
import { ensureVerifiedUniversities } from './src/services/verifiedUniversities.service.js';
import { ensureVerifiedMeritCutoffs } from './src/services/verifiedMeritCutoffs.service.js';
import { ensureVerifiedCourses } from './src/services/verifiedCourses.service.js';
import { ensureVerifiedFeesAndTests } from './src/services/verifiedFeesAndTests.service.js';
import { REAL_USER } from './src/services/usageAnalytics.js';
import { evaluateAnswerOffline, explainCareerOffline } from './src/services/offlineCoach.js';
import { ensureErrorLogSchema, installErrorCapture, recordError } from './src/services/errorLog.js';
import { mockInterviewRouter, ensureMockInterviewSchema } from './src/routes/mockInterview.routes.js';
import { aiQuota, requirePremium } from './src/services/plan.service.js';
import { pool, query, queryOne } from './src/routes/db.js';
import { startBackgroundScheduler } from './src/services/scheduler.js';
import { careerRoute } from './src/services/streamRoutes.js';
import { catalogCareers, catalogCourses, catalogDegrees, catalogPathways } from './src/services/catalog.service.js';
import { liveDataAdminRouter, liveDataCron, liveDataPublicRouter } from './src/routes/liveData.routes.js';
import { ensureLiveDataSchema, listEntryTests } from './src/services/liveData.service.js';
import { generateCounselingResponse } from './src/services/aiCounselorEngine.js';
import { STAGE_LABELS, STAGE_LISTS, stageForLevel, universityOptions } from './src/data/institutions.js';
import { passingPercentProblem, scoresProblem } from './src/utils/accountValidation.js';

dotenv.config();

// ── Schema Bootstrap (ensure user_otps + social cols always exist on startup)
//    Creates any missing OTPS/social tables/columns idempotently, so password
//    login + OTP flow can never fail because of a forgotten `npm run migrate`.
// #region debug-point dp-schema-bootstrap
async function ensureSchemaBootstrap() {
  try {
    await pool.query(`
      ALTER TABLE users ADD COLUMN IF NOT EXISTS auth_provider    VARCHAR(50)   DEFAULT 'LOCAL';
      ALTER TABLE users ADD COLUMN IF NOT EXISTS provider_id      VARCHAR(255);
      ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url       TEXT;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS phone            VARCHAR(50);
      ALTER TABLE users ADD COLUMN IF NOT EXISTS is_phone_verified BOOLEAN       DEFAULT FALSE;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS clerk_user_id    VARCHAR(64);
      CREATE UNIQUE INDEX IF NOT EXISTS users_clerk_user_id_key ON users(clerk_user_id);
    `);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS user_otps (
        id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        email              VARCHAR(255) NOT NULL,
        phone              VARCHAR(50),
        otp_code           VARCHAR(10)  NOT NULL,
        purpose            VARCHAR(50)  NOT NULL DEFAULT 'REGISTER',
        attempts           INT          NOT NULL DEFAULT 0,
        is_verified        BOOLEAN      NOT NULL DEFAULT FALSE,
        verification_token VARCHAR(255),
        expires_at         TIMESTAMP WITH TIME ZONE NOT NULL,
        created_at         TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
      );
    `);
    try {
      await pool.query(`CREATE INDEX IF NOT EXISTS idx_user_otps_email_purpose ON user_otps(email, purpose);`);
      await pool.query(`CREATE INDEX IF NOT EXISTS idx_user_otps_token         ON user_otps(verification_token);`);
    } catch { /* ignore index race */ }
    await ensureProfileExtras().catch(() => {});
    console.log('[BOOTSTRAP] Schema OK: users.social_cols + user_otps table exist.');
  } catch (err: any) {
    console.warn('[BOOTSTRAP] Schema bootstrap note (OK if DB not ready yet):', err.message?.slice(0, 200));
  }
}
ensureSchemaBootstrap();
ensureSampleData()
  .catch((err) => console.warn('[BOOTSTRAP] Sample data note:', err?.message?.slice(0, 200)))
  .then(() => ensureVerifiedScholarships())
  .catch((err) => console.warn('[BOOTSTRAP] Verified scholarships note:', err?.message?.slice(0, 200)))
  .then(() => ensureVerifiedUniversities())
  .catch((err) => console.warn('[BOOTSTRAP] Verified universities note:', err?.message?.slice(0, 200)))
  .then(() => ensureVerifiedMeritCutoffs())
  .catch((err) => console.warn('[BOOTSTRAP] Verified merit cutoffs note:', err?.message?.slice(0, 200)))
  .then(() => ensureVerifiedCourses())
  .catch((err) => console.warn('[BOOTSTRAP] Verified courses note:', err?.message?.slice(0, 200)))
  .then(() => ensureVerifiedFeesAndTests())
  .catch((err) => console.warn('[BOOTSTRAP] Verified fees and entry tests note:', err?.message?.slice(0, 200)));
ensureCareerAiSchema().catch((err) => console.warn('[BOOTSTRAP] Career AI schema note:', err?.message?.slice(0, 200)));
ensureManualPaymentsSchema().catch((err) => console.warn('[BOOTSTRAP] Payments schema note:', err?.message?.slice(0, 200)));
ensureQuestionSourceColumns().catch((err) => console.warn('[BOOTSTRAP] Question source columns:', err?.message?.slice(0, 200)));
// Entry tests use only Gemini-written, answer-checked questions: hand-written ones are removed (or retired if a student answered them).
ensureQuestionSourceColumns().then(retireHandWrittenEntryQuestions).then((n) => { if (n.deleted || n.retired) console.log('[BOOTSTRAP] Hand-written entry-test questions removed:', n); }).catch((err) => console.warn('[BOOTSTRAP] Retire hand-written questions:', err?.message?.slice(0, 200)));
ensureAlertsSchema().then(() => { startAlertScheduler(); startDeadlineMailer(); }).then(() => ensureClassScopeSchema()).catch((err) => console.warn('[BOOTSTRAP] Alerts schema note:', err?.message?.slice(0, 200)));
ensureMentorshipSchema().then(() => ensureMockInterviewSchema()).catch((err) => console.warn('[BOOTSTRAP] Mock interview schema note:', err?.message?.slice(0, 200)));
ensureMentorshipSchema().catch((err) => console.warn('[BOOTSTRAP] Mentorship schema note:', err?.message?.slice(0, 200)));
ensureEducationSchema().catch((err) => console.warn('[BOOTSTRAP] Education schema note:', err?.message?.slice(0, 200)));
ensureAdminSchema().catch((err) => console.warn('[BOOTSTRAP] Admin schema note:', err?.message?.slice(0, 200)));
// Store server errors in error_logs so admins can see them in the admin portal.
installErrorCapture();
ensureErrorLogSchema().catch((err) => console.warn('[BOOTSTRAP] Error log schema note:', err?.message?.slice(0, 200)));
// #endregion

// `process.cwd()` is stable for both the TypeScript development server and
// the bundled CommonJS production server. `import.meta.url` is not available
// after the CommonJS bundle is produced.
const __dirname = process.cwd();

const app  = express();
// Behind proxies (Vercel's /api rewrite, then an ngrok tunnel) every request reaches
// Express from the tunnel on localhost. TRUST_PROXY tells Express how many proxy hops
// to trust in X-Forwarded-For, so rate limits count each visitor, not the tunnel.
// Example: TRUST_PROXY=2 for browser -> Vercel -> ngrok -> this server.
if (process.env.TRUST_PROXY) {
  const hops = Number(process.env.TRUST_PROXY);
  app.set('trust proxy', Number.isInteger(hops) ? hops : process.env.TRUST_PROXY === 'true');
}
// Keep the backend fallback aligned with the frontend proxy and Expo client.
const PORT = Number(process.env.PORT) || 3001;

// Do not disclose the underlying framework, and apply a conservative baseline
// of browser protections to every API and combined-production response.
app.disable('x-powered-by');
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), geolocation=(), microphone=()');

  if (process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'; img-src 'self' data: blob: https:; font-src 'self' data: https://fonts.gstatic.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; script-src 'self'; connect-src 'self' https: wss:"
    );
  }
  next();
});

const GEMINI_API_KEY = (process.env.GEMINI_API_KEY ?? '').trim();
const _GEMINI_KEY_PREFIX_4 = GEMINI_API_KEY.slice(0, 4);
const _IS_GCP_KEY = _GEMINI_KEY_PREFIX_4 === 'AQ.A' || _GEMINI_KEY_PREFIX_4 === 'AQ.B' || GEMINI_API_KEY.startsWith('AQ.');
// Tiered per-key defaults verified against Google's live endpoint:
//   AI Studio keys (AIzaSy...) → guide default: gemini-1.5-flash + v1 (stable GA, documented free tier)
//   GCP API Keys Manager (AQ...) → gateway exposes ONLY gemini-3.8-flash + v1alpha (all older models 404)
const _DEFAULT_MODEL_BY_KEY = _IS_GCP_KEY
  ? { model: 'gemini-3.8-flash', apiVersion: 'v1alpha' as const }
  : { model: 'gemini-1.5-flash', apiVersion: 'v1'      as const };
const GEMINI_MODEL =
  (process.env.GEMINI_MODEL ?? '').trim() ||
  _DEFAULT_MODEL_BY_KEY.model;
const GEMINI_API_VERSION =
  ((process.env.GEMINI_API_VERSION ?? '').trim() as 'v1' | 'v1beta' | 'v1alpha' | '') ||
  _DEFAULT_MODEL_BY_KEY.apiVersion;
const _GEMINI_KEY_PRESENT = Boolean(GEMINI_API_KEY);

// `GEMINI_ENABLED` is re-evaluated every read so a boot-time smoke-test
// failure (permanent 503/404 from wrong model+apiVersion+key combo)
// silently disables live-Gemini mode for the rest of the process lifetime,
// instead of hammering retries and falling through to the KB answer on
// every chat request (which would incorrectly surface the "model offline"
// indicator in the frontend even though the fallback itself is fine).
Object.defineProperty(globalThis, '__NEXSTEP_GEMINI_ENABLED_RUNTIME', {
  value: { enabled: _GEMINI_KEY_PRESENT },
  writable: true,
  configurable: true,
});
const GEMINI_ENABLED = {
  get value() {
    return Boolean((globalThis as any).__NEXSTEP_GEMINI_ENABLED_RUNTIME?.enabled);
  },
  set value(v: boolean) {
    if ((globalThis as any).__NEXSTEP_GEMINI_ENABLED_RUNTIME) {
      (globalThis as any).__NEXSTEP_GEMINI_ENABLED_RUNTIME.enabled = Boolean(v);
    }
  },
  [Symbol.toPrimitive]() {
    return this.value;
  },
  valueOf() {
    return this.value;
  },
} as unknown as boolean;
// Guard direct checks like `if (!GEMINI_ENABLED)` by coercing through the getter.
// `GEMINI_ENABLED as unknown as { value: boolean }` is used inside generateGeminiContent.
type _GemEnabled = { value: boolean; valueOf(): boolean; [Symbol.toPrimitive](): boolean };

const AI_UNAVAILABLE = {
  error:   'AI features are currently unavailable.',
  code:    'AI_UNAVAILABLE',
  message: 'Configure GEMINI_API_KEY in backend/.env to enable AI features.',
};

// ── Gemini connection (auto-detected) ─────────────────────────────────────────
// Two kinds of Google keys exist:
//   • AI Studio keys ("AIza…")            → Gemini API (generativelanguage.googleapis.com)
//   • Vertex AI express-mode keys ("AQ.…") → Vertex AI (aiplatform.googleapis.com)
// At start-up (and again later if it fails) we try each connection mode with a list
// of current models and keep the first one that answers. GEMINI_MODEL in .env is
// tried first when set. The result is visible at GET /api/ai/status.
type AiMode = 'gemini-api' | 'vertex-express';
interface AiCombo { mode: AiMode; model: string }
const AI_STATUS: { state: 'no-key' | 'checking' | 'live' | 'limited' | 'offline'; mode?: AiMode; model?: string; error?: string; checkedAt?: string } =
  { state: _GEMINI_KEY_PRESENT ? 'checking' : 'no-key' };
// Scope specifies Gemini 1.5 Flash; probe that first, then newer flash models as fallbacks.
const AI_MODELS = ['gemini-1.5-flash', 'gemini-2.0-flash', 'gemini-2.5-flash', 'gemini-flash-latest', 'gemini-3.8-flash'];
const AI_FALLBACK_MODELS = ['gemini-1.5-flash', 'gemini-2.0-flash', 'gemini-flash-latest'];
const AI_REPROBE_MS = 5 * 60 * 1000;
const _aiClients: Partial<Record<AiMode, GoogleGenAI>> = {};
let activeAiCombo: AiCombo | null = null;
let aiProbe: Promise<boolean> | null = null;
let aiLastProbeAt = 0;

function aiClient(mode: AiMode): GoogleGenAI {
  if (!_aiClients[mode]) {
    // AQ. GCP keys only answer on v1alpha + gemini-3.8-flash. Do not omit apiVersion
    // just because GEMINI_API_VERSION is unset in .env — use the computed default.
    _aiClients[mode] = mode === 'vertex-express'
      ? new GoogleGenAI({ vertexai: true, apiKey: GEMINI_API_KEY, apiVersion: GEMINI_API_VERSION, httpOptions: { headers: { 'User-Agent': 'nexstep-backend' } } })
      : new GoogleGenAI({
          apiKey: GEMINI_API_KEY,
          apiVersion: GEMINI_API_VERSION,
          httpOptions: { headers: { 'User-Agent': 'nexstep-backend' } },
        });
  }
  return _aiClients[mode]!;
}

/** Models this key can use for generateContent (Gemini API only), newest "flash" first. */
async function discoverAiModels(): Promise<string[]> {
  try {
    const pager: any = await aiClient('gemini-api').models.list({ config: { pageSize: 100 } });
    const names: string[] = [];
    for await (const m of pager) {
      const actions: string[] = m?.supportedActions || m?.supportedGenerationMethods || [];
      const name = String(m?.name || '').replace(/^models\//, '');
      if (!name || !/gemini/i.test(name) || /embedding|image|tts|audio|live|vision-only/i.test(name)) continue;
      if (actions.length && !actions.includes('generateContent')) continue;
      names.push(name);
      if (names.length > 60) break;
    }
    const ver = (n: string) => parseFloat((n.match(/gemini-(\d+(?:\.\d+)?)/) || [])[1] || '0');
    return names
      .filter((n) => /flash/i.test(n) && !/preview|exp|thinking/i.test(n))
      .sort((x, y) => ver(y) - ver(x) || x.length - y.length)
      .slice(0, 4);
  } catch (e: any) {
    console.warn(`  [AI] Could not list models: ${safeAiError(e).slice(0, 160)}`);
    return [];
  }
}

async function aiCandidates(hints: string[] = []): Promise<AiCombo[]> {
  const envModel = (process.env.GEMINI_MODEL ?? '').trim() || GEMINI_MODEL;
  const discovered = _IS_GCP_KEY ? [] : await discoverAiModels();
  // AQ. keys: gemini-api + v1alpha. Vertex express 404s for these models, so skip it.
  const models = _IS_GCP_KEY
    ? [...new Set([envModel, 'gemini-3.8-flash', 'gemini-3.7-flash', 'gemini-3.6-flash', 'gemini-flash-latest', ...hints].filter(Boolean))]
    : [...new Set([envModel, 'gemini-1.5-flash', ...hints, ...discovered, ...AI_MODELS, ...AI_FALLBACK_MODELS].filter(Boolean))];
  const modes: AiMode[] = _IS_GCP_KEY ? ['gemini-api'] : ['gemini-api', 'vertex-express'];
  return modes.flatMap((mode) => models.map((model) => ({ mode, model })));
}

/** Error text without the API key in it. */
function safeAiError(e: any): string {
  let s = String(e?.message ?? e ?? '');
  if (GEMINI_API_KEY) s = s.split(GEMINI_API_KEY).join('[key]');
  return s.replace(/AIza[0-9A-Za-z_-]{20,}|AQ\.[0-9A-Za-z_.-]{20,}/g, '[key]').replace(/\s+/g, ' ').slice(0, 300);
}

async function callAiModel(combo: AiCombo, prompt: string, fast = false): Promise<string> {
  // fast: skip the model's "thinking" step. Much quicker for long structured output (e.g. the 30-question quiz).
  const request = { model: combo.model, contents: prompt };
  let r;
  try {
    r = await aiClient(combo.mode).models.generateContent(fast ? { ...request, config: { thinkingConfig: { thinkingBudget: 0 } } } : request);
  } catch (err: any) {
    if (!fast || !/thinking/i.test(String(err?.message))) throw err;
    r = await aiClient(combo.mode).models.generateContent(request); // model does not accept the setting
  }
  const candidate = (r as any)?.candidates?.[0];
  if ((candidate?.finishReason ?? '') === 'SAFETY') {
    throw Object.assign(new Error('SAFETY_BLOCKED'), { code: 'SAFETY_BLOCKED' });
  }
  let text = '';
  try { text = (r as any).text ?? ''; } catch {
    text = (candidate?.content?.parts ?? []).map((p: any) => p.text ?? '').join(' ');
  }
  return text;
}

const isQuotaError = (msg: string) => /\b429\b|quota|resource_exhausted|rate limit/i.test(msg);
const isPermanentAiError = (msg: string) =>
  /\b40[134]\b|permission_denied|api_key_invalid|api key not valid|denied access|not found|no longer available|does not have access|unauthenticated|billing/i.test(msg);
const isBusyAiError = (msg: string) =>
  /\b503\b|high demand|overloaded|unavailable/i.test(msg) && !isPermanentAiError(msg);

/** Finds a working connection mode + model. Returns true when AI is usable. */
function probeAi(force = false): Promise<boolean> {
  if (!_GEMINI_KEY_PRESENT) return Promise.resolve(false);
  if (aiProbe) return aiProbe;
  if (!force && activeAiCombo) return Promise.resolve(true);
  if (!force && Date.now() - aiLastProbeAt < AI_REPROBE_MS) return Promise.resolve(false);
  aiLastProbeAt = Date.now();
  aiProbe = (async () => {
    AI_STATUS.state = 'checking';
    const errors: string[] = [];
    const tried = new Set<string>();
    const busyTries = new Map<string, number>();
    let busyCombo: AiCombo | null = null;
    const queue = await aiCandidates();
    while (queue.length) {
      const combo = queue.shift()!;
      const key = `${combo.mode}/${combo.model}`;
      if (tried.has(key)) continue;
      try {
        const text = await callAiModel(combo, 'Reply with the single word OK.');
        if (text.trim()) {
          activeAiCombo = combo;
          Object.assign(AI_STATUS, { state: 'live', mode: combo.mode, model: combo.model, error: undefined, checkedAt: new Date().toISOString() });
          setGeminiEnabled(true);
          console.log(`  [AI] ✅ Gemini is live — ${combo.mode} / ${combo.model}`);
          return true;
        }
        tried.add(key);
        errors.push(`${combo.mode}/${combo.model}: empty reply`);
      } catch (e: any) {
        const msg = safeAiError(e);
        if (isQuotaError(msg)) {
          // The key and model work; the free-tier quota is used up for now.
          activeAiCombo = combo;
          Object.assign(AI_STATUS, { state: 'limited', mode: combo.mode, model: combo.model, error: `Quota exceeded: ${msg}`, checkedAt: new Date().toISOString() });
          setGeminiEnabled(true);
          setGemini429Cooldown(60);
          console.warn(`  [AI] 🟡 Gemini reachable (${combo.mode} / ${combo.model}) but the quota is exhausted.`);
          return true;
        }
        if (isBusyAiError(msg)) {
          const n = (busyTries.get(key) || 0) + 1;
          busyTries.set(key, n);
          if (n < 2) {
            await new Promise((r) => setTimeout(r, n * 1500));
            queue.unshift(combo);
            continue;
          }
          tried.add(key);
          busyCombo = busyCombo || combo;
          errors.push(`${combo.mode}/${combo.model}: ${msg}`);
          continue;
        }
        tried.add(key);
        errors.push(`${combo.mode}/${combo.model}: ${msg}`);
        const suggested = msg.match(/use models\/([a-z0-9.\-]+)/i)?.[1];
        if (suggested && !tried.has(`${combo.mode}/${suggested}`)) queue.unshift({ mode: combo.mode, model: suggested });
      }
    }
    if (busyCombo) {
      activeAiCombo = busyCombo;
      Object.assign(AI_STATUS, {
        state: 'limited',
        mode: busyCombo.mode,
        model: busyCombo.model,
        error: 'Gemini is busy (high demand). Retrying on the next request.',
        checkedAt: new Date().toISOString(),
      });
      setGeminiEnabled(true);
      console.warn(`  [AI] 🟡 Gemini is busy (503). Keeping ${busyCombo.mode}/${busyCombo.model} instead of going offline.`);
      return true;
    }
    activeAiCombo = null;
    const summary = errors.map((e) => e.slice(0, 220)).slice(0, 8).join(' | ');
    Object.assign(AI_STATUS, { state: 'offline', mode: undefined, model: undefined, error: summary, checkedAt: new Date().toISOString() });
    setGeminiEnabled(false);
    console.warn(`  [AI] 🔴 Gemini unavailable with this key. Tried: ${[...tried].join(', ')}`);
    console.warn(`       First errors: ${summary}`);
    return false;
  })().finally(() => { aiProbe = null; });
  return aiProbe;
}

async function generateGeminiContent(prompt: string, opts: { fast?: boolean } = {}): Promise<string> {
  if (!_GEMINI_KEY_PRESENT) throw Object.assign(new Error('AI_UNAVAILABLE'), { code: 'AI_UNAVAILABLE' });
  if (!activeAiCombo && !(await probeAi())) throw Object.assign(new Error('AI_UNAVAILABLE'), { code: 'AI_UNAVAILABLE' });

  const MAX_503_RETRIES = 3;
  let attempt = 0;
  let quotaRetried = false;
  let reprobed = false;
  while (true) {
    attempt += 1;
    const combo = activeAiCombo!;
    try {
      const text = await callAiModel(combo, prompt, !!opts.fast);
      if (AI_STATUS.state !== 'live') Object.assign(AI_STATUS, { state: 'live', error: undefined, checkedAt: new Date().toISOString() });
      return text;
    } catch (err: any) {
      if (err?.code === 'SAFETY_BLOCKED') throw err;
      const msg = safeAiError(err);
      if (isQuotaError(msg)) {
        Object.assign(AI_STATUS, { state: 'limited', error: `Quota exceeded: ${msg}`, checkedAt: new Date().toISOString() });
        const retryMatch = msg.match(/retry in ([\d.]+)s/i);
        const waitMs = retryMatch ? Math.max(2500, Math.min(20000, Math.ceil(parseFloat(retryMatch[1]) * 1000) + 1000)) : 8000;
        if (!quotaRetried && waitMs <= 20000) { quotaRetried = true; await new Promise((r) => setTimeout(r, waitMs)); continue; }
        setGemini429Cooldown(Math.ceil(waitMs / 1000) + 30);
        throw Object.assign(new Error(msg), { code: 'AI_QUOTA' });
      }
      if (/\b503\b|high demand|overloaded|unavailable/i.test(msg) && !isPermanentAiError(msg) && attempt <= MAX_503_RETRIES) {
        await new Promise((r) => setTimeout(r, attempt * 1500));
        continue;
      }
      if (isPermanentAiError(msg) && !reprobed) {
        // The model or mode stopped working: look for another one once, then retry.
        reprobed = true;
        activeAiCombo = null;
        console.warn(`  [AI] ${combo.mode}/${combo.model} failed (${msg.slice(0, 120)}). Re-checking…`);
        if (await probeAi(true)) continue;
      }
      throw Object.assign(new Error(msg), { code: err?.code || 'AI_ERROR' });
    }
  }
}

function sendAiUnavailable(res: express.Response) {
  return res.status(503).json(AI_UNAVAILABLE);
}

function geminiEnabled(): boolean {
  if (!_GEMINI_KEY_PRESENT) return false;
  const rt = (globalThis as any).__NEXSTEP_GEMINI_ENABLED_RUNTIME;
  // After a failed check, allow a new attempt every few minutes (generateGeminiContent re-checks).
  if (!rt?.enabled && Date.now() - aiLastProbeAt < AI_REPROBE_MS) return false;
  const cooldownUntil = (globalThis as any).__NEXSTEP_GEMINI_429_COOLDOWN_UNTIL;
  if (cooldownUntil && Date.now() < cooldownUntil) return false;
  return true;
}
function setGeminiEnabled(v: boolean) {
  if ((globalThis as any).__NEXSTEP_GEMINI_ENABLED_RUNTIME) {
    (globalThis as any).__NEXSTEP_GEMINI_ENABLED_RUNTIME.enabled = Boolean(v);
  }
}
function setGemini429Cooldown(seconds: number) {
  (globalThis as any).__NEXSTEP_GEMINI_429_COOLDOWN_UNTIL = Date.now() + Math.max(5, seconds) * 1000;
}

function asStringList(value: unknown): string[] {
  if (Array.isArray(value)) return value.filter((item): item is string => typeof item === 'string');
  if (typeof value !== 'string') return [];
  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) return parsed.filter((item): item is string => typeof item === 'string');
  } catch { /* Plain text list is handled below. */ }
  return value.split(',').map((item) => item.trim()).filter(Boolean);
}

function profileWords(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(profileWords);
  return typeof value === 'string' ? value.toLowerCase().split(/[^a-z0-9]+/).filter((word) => word.length > 2) : [];
}

function entryTestsForCareer(career: any): string[] {
  const haystack = `${career.title ?? ''} ${career.category ?? ''} ${career.preferred_stream ?? career.streamRequired ?? ''}`.toLowerCase();
  if (/medical|dent|pharm|clinical/.test(haystack)) return ['MDCAT'];
  if (/engineer|architect|electrical|mechanical|civil|telecom/.test(haystack)) return ['ECAT', 'NET'];
  if (/software|data|cyber|ai|computer|technology/.test(haystack)) return ['NAT-ICS', 'NET / FAST Admission Test'];
  if (/law/.test(haystack)) return ['LAT'];
  return ['University-specific admission criteria'];
}

/** Group names as the FSc mapper and old career data write them → the canonical Inter groups. */
function normalizeGroup(raw: string): string {
  const t = raw.toLowerCase();
  if (/pre[- ]?med/.test(t)) return 'FSc Pre-Medical';
  if (/pre[- ]?eng/.test(t)) return 'FSc Pre-Engineering';
  if (/ics|computer science\)/.test(t)) return 'ICS';
  if (/icom|commerce/.test(t)) return 'ICom';
  if (/fa|arts|humanit/.test(t)) return 'FA / Humanities';
  if (/a[- ]level/.test(t)) return 'A-Levels';
  if (/dae|diploma/.test(t)) return 'DAE';
  return raw;
}

/** The groups that lead to a career: its `streams` list, or parsed from its "streamRequired" text. */
function careerGroups(career: any): string[] {
  if (Array.isArray(career.streams) && career.streams.length) return career.streams.map(String);
  const t = String(career.preferred_stream ?? career.streamRequired ?? '').toLowerCase();
  if (!t || /any (stream|group)/.test(t)) return [];
  const out = new Set<string>();
  if (/pre[- ]?med|biology|medical/.test(t)) out.add('FSc Pre-Medical');
  if (/pre[- ]?eng|engineering/.test(t)) out.add('FSc Pre-Engineering');
  if (/ics|computer/.test(t)) out.add('ICS');
  if (/icom|commerce/.test(t)) out.add('ICom');
  if (/fa|arts|humanit|social/.test(t)) out.add('FA / Humanities');
  if (/a[- ]level/.test(t)) out.add('A-Levels');
  if (/dae|diploma|technical/.test(t)) out.add('DAE');
  return [...out];
}


function careerProgramTokens(career: any): string[] {
  const haystack = `${career.title ?? ''} ${career.category ?? ''} ${career.description ?? ''} ${career.streamRequired ?? ''}`.toLowerCase();
  const tokens: string[] = [];
  if (/medic|mbbs|doctor|bds|surg/.test(haystack)) tokens.push('medicine', 'mbbs', 'medical', 'bds', 'health');
  if (/pharm|biotech|nurs/.test(haystack)) tokens.push('pharmacy', 'biotech', 'nursing', 'biological');
  if (/software|computer|ai |data|cyber|ics/.test(haystack)) tokens.push('computer', 'software', 'cs', 'computing', 'information', 'artificial');
  if (/electric|mechanical|civil|engineer/.test(haystack)) tokens.push('engineering', 'electrical', 'mechanical', 'civil');
  if (/account|finance|bba|ca |acca|commerce/.test(haystack)) tokens.push('business', 'commerce', 'accounting', 'finance', 'bba');
  if (/design|media|ui\/ux|graphic/.test(haystack)) tokens.push('design', 'media', 'arts', 'fine');
  if (/tevta|hvac|robot|automat|vocational/.test(haystack)) tokens.push('technology', 'engineering', 'technical');
  if (!tokens.length) tokens.push(...haystack.split(/[^a-z0-9]+/).filter((w) => w.length > 4).slice(0, 4));
  return tokens;
}

function universityCareerFit(university: any, career: any, tokens: string[]): number {
  const programs = asStringList(university.programs).map((p) => p.toLowerCase());
  const programText = programs.join(' | ');
  const name = `${university.name || ''} ${university.shortName || ''}`.toLowerCase();
  const careerText = `${career.title ?? ''} ${career.category ?? ''}`.toLowerCase();
  let score = 0;

  if (/medic|mbbs|doctor|bds/.test(careerText)) {
    if (/medical|mbbs|medicine|dental|health sciences/.test(`${name} ${programText}`)) score += 12;
  } else if (/software|computer|ai |data|cyber/.test(careerText)) {
    if (/computer science|software|data science|cyber|artificial|\bai\b|information technology/.test(programText)) score += 12;
    if (/fast|nust|comsats|itu|air university|giki/.test(name)) score += 8;
  } else if (/electric|mechanical|civil|engineer/.test(careerText)) {
    if (/electrical|mechanical|civil|engineering/.test(programText)) score += 12;
    if (/uet|nust|giki|ned|pieas/.test(name)) score += 8;
  } else if (/account|finance|bba|commerce/.test(careerText)) {
    if (/bba|business|commerce|accounting|finance|economics/.test(programText)) score += 12;
    if (/lums|iba|iba |nust business|szabist/.test(name)) score += 6;
  } else if (/pharm|biotech/.test(careerText)) {
    if (/pharm|biotech|biological|microbiology/.test(programText)) score += 12;
  } else if (/design|media|ui\/ux|graphic/.test(careerText)) {
    if (/design|fine arts|media|architecture|film/.test(programText)) score += 12;
    if (/nca|bnu|itu/.test(name)) score += 6;
  } else if (/tevta|hvac|robot|automat|vocational/.test(careerText)) {
    if (/technology|engineering|technical|computer/.test(`${name} ${programText}`)) score += 8;
  }

  for (const t of tokens) {
    if (programs.some((p) => p.includes(t))) score += 2;
    if (name.includes(t)) score += 1;
  }
  return score;
}

function matchUniversitiesForCareer(
  career: any,
  universities: any[],
  budget: number,
  city: string,
  aggregateScore: number,
) {
  const tokens = careerProgramTokens(career);
  return universities
    .map((university: any) => {
      if (budget && Number(university.annualFeePkr) > 0 && Number(university.annualFeePkr) > budget) return null;
      if (city && city !== 'all' && String(university.city || '').toLowerCase() !== city) return null;
      const fit = universityCareerFit(university, career, tokens);
      if (fit < 8) return null;
      const cutoff = Number(university.lastMeritCutoffPct) || 0;
      const cutoffDistance = cutoff > 0 ? Math.abs(cutoff - aggregateScore) : 25;
      return { university, fit, cutoffDistance };
    })
    .filter(Boolean)
    .sort((a: any, b: any) => b.fit - a.fit || a.cutoffDistance - b.cutoffDistance || Number(a.university.annualFeePkr || 0) - Number(b.university.annualFeePkr || 0))
    .slice(0, 3)
    .map(({ university }: any) => ({
      name: university.shortName || university.name,
      city: university.city,
      feePkr: Number(university.annualFeePkr) || 0,
      meritCutoffPct: Number(university.lastMeritCutoffPct) || 0,
      verifiedYear: university.lastVerifiedAt
        ? (Number(new Date(university.lastVerifiedAt).getFullYear()) || null)
        : null,
    }));
}

function historicalCutoffLine(career: any, cutoffs: any[], universities: any[]): string {
  const tokens = careerProgramTokens(career);
  const hits = cutoffs
    .filter((row: any) => {
      const blob = `${row.program_name || row.programName || ''} ${row.university_name || row.universityName || ''}`.toLowerCase();
      return tokens.some((t) => blob.includes(t));
    })
    .slice(0, 3);
  if (hits.length) {
    return hits
      .map((h: any) => `${h.university_name || h.universityName} ${h.program_name || h.programName}: ${h.merit_pct ?? h.meritPct}% (${h.academic_year || h.academicYear})`)
      .join('; ');
  }
  const uniHits = universities
    .filter((u: any) => Number(u.lastMeritCutoffPct) > 0)
    .filter((u: any) => {
      const blob = `${u.name} ${asStringList(u.programs).join(' ')}`.toLowerCase();
      return tokens.some((t) => blob.includes(t));
    })
    .slice(0, 3);
  if (uniHits.length) {
    return uniHits
      .map((u: any) => `${u.shortName || u.name}: ${u.lastMeritCutoffPct}% merit (stored sample)`)
      .join('; ');
  }
  if (/medic|mbbs|doctor|pharm|nurs/i.test(`${career.title} ${career.category || ''}`)) {
    return 'Public medical sample band: about 90% aggregate. Confirm the verified year on the university record.';
  }
  if (/eng|software|computer/i.test(`${career.title} ${career.category || ''}`)) {
    return 'Public engineering and computing sample band: about 72–85%. Confirm the verified year on the university record.';
  }
  return 'Sample merit band stored on each university. Confirm the verified year before you apply.';
}

function scholarshipsForCareer(career: any, scholarships: any[]): string[] {
  const haystack = `${career.title ?? ''} ${career.category ?? ''}`.toLowerCase();
  const scored = scholarships.map((s: any) => {
    const title = String(s.title || s.name || '');
    const blob = `${title} ${s.category || ''} ${s.description || ''} ${s.provider || ''}`.toLowerCase();
    let score = 0;
    if (/\bhec\b|ehsaas|peef/.test(blob)) score += 8;
    else if (/beef|mora|need-based|need based|endowment/.test(blob)) score += 4;
    if (/medic|health|pharm|nurs/.test(haystack) && /medic|health|pharm|nurs|ehsaas|allied/.test(blob)) score += 5;
    if (/software|computer|ai|data|cyber|engineer/.test(haystack) && /tech|stem|engineer|\bit\b|computer|ict|digital/.test(blob)) score += 3;
    if (/account|finance|bba|commerce/.test(haystack) && /business|commerce|finance|account/.test(blob)) score += 4;
    if (/design|media|arts/.test(haystack) && /art|design|media|talent|creative/.test(blob)) score += 4;
    if (/tevta|vocational|hvac/.test(haystack) && /skill|trade|vocational|navttc|tevta/.test(blob)) score += 5;
    return { title, score };
  });
  const picked = scored.filter((s) => s.score >= 4).sort((a, b) => b.score - a.score).map((s) => s.title).filter(Boolean);
  const fallback = [
    'HEC Need-Based',
    /medic|health|pharm|nurs/i.test(haystack) ? 'Ehsaas Undergraduate' : 'PEEF (Punjab domicile)',
    'Provincial endowment for your domicile',
  ];
  return [...new Set([...picked, ...fallback])].slice(0, 4);
}

async function loadGuidanceCatalog() {
  let universities: any[] = [];
  let scholarships: any[] = [];
  let cutoffs: any[] = [];
  try {
    await ensureSampleSchema();
    const uniRes = await pool.query(`
      SELECT id, name, short_name AS "shortName", city, province, type,
             annual_fee_pkr AS "annualFeePkr", programs,
             merit_cutoff_pct AS "lastMeritCutoffPct",
             last_verified_at AS "lastVerifiedAt"
      FROM universities ORDER BY name ASC LIMIT 400`);
    universities = uniRes.rows.map((university: any) => ({
      ...university,
      programs: asStringList(university.programs),
      annualFeePkr: Number(university.annualFeePkr) || 0,
      lastMeritCutoffPct: Number(university.lastMeritCutoffPct) || 0,
    }));
    const schRes = await pool.query(`
      SELECT id, name AS title, provider, description, province, category,
             coverage AS "awardAmountPkr", education_levels
      FROM scholarships ORDER BY name ASC LIMIT 300`);
    scholarships = schRes.rows;
    const cutRes = await pool.query(`
      SELECT university_name, program_name, merit_pct, academic_year, entry_test
      FROM merit_cutoffs ORDER BY academic_year DESC, merit_pct DESC LIMIT 500`);
    cutoffs = cutRes.rows;
  } catch (err: any) { console.error('[guidance] catalogue', err?.message); }
  return { universities, scholarships, cutoffs };
}

async function personalizedCareerMatches(input: any) {
  const fscPct = Math.max(0, Math.min(100, Number(input.fscPct) || 0));
  const entryTestScore = Math.max(0, Math.min(100, Number(input.entryTestScore) || 0));
  const aggregateScore = Math.round((fscPct * 0.5 + entryTestScore * 0.5) * 10) / 10;
  const interests = profileWords(input.interests);
  const riasec = String(input.riasecCode || input.topRiasecCluster || '').toUpperCase().match(/[RIASEC]/)?.[0] || '';
  const budget = Math.max(0, Number(input.budgetAnnualPkr) || 0);
  const city = String(input.city || '').toLowerCase();
  const { universities, scholarships, cutoffs } = await loadGuidanceCatalog();

  const careers = await catalogCareers();
  const matches = careers.map((career: any, index: number) => {
    const haystack = `${career.title ?? ''} ${career.category ?? ''} ${career.description ?? ''} ${career.required_skills ?? career.requiredSkills ?? ''}`.toLowerCase();
    // The student's group is a route, not a gate (src/services/streamRoutes.ts).
    const route = careerRoute({ level: input.level || null, stream: input.stream ? normalizeGroup(String(input.stream)) : null }, { title: career.title, streams: careerGroups(career) });
    const routePts = { direct: 18, open: 18, via: 16, bridge: 10, switch: 4 }[route.kind];
    const riasecFit = Boolean(riasec && String(career.riasec_code ?? career.riasecMatch ?? '').toUpperCase().includes(riasec));
    const interestHits = interests.filter((word) => haystack.includes(word)).length;
    const meritFit = aggregateScore >= 82 ? 26 : aggregateScore >= 68 ? 20 : aggregateScore >= 55 ? 13 : 7;
    const score = Math.min(99, Math.max(18, 32 + meritFit + routePts + (riasecFit ? 13 : 0) + Math.min(10, interestHits * 3)));
    const likelyUniversities = matchUniversitiesForCareer(career, universities, budget, city, aggregateScore);
    const fallbackUnis = (career.topUniversities || []).slice(0, 3).map((name: string) =>
      typeof name === 'string' ? { name, city: '', feePkr: 0, meritCutoffPct: 0 } : name);
    return {
      ...career,
      id: career.id || `career-${index + 1}`,
      aggregateScore,
      matchScore: score,
      // Outside the student's group it stays a match, with the route that gets them there.
      fitCategory: route.kind === 'switch' ? 'Reach' : score >= 76 ? 'Strong Match' : score >= 58 ? 'Possible Match' : 'Reach',
      route,
      entryTests: entryTestsForCareer(career),
      topUniversities: likelyUniversities.length ? likelyUniversities : fallbackUnis,
      historicalCutoff: historicalCutoffLine(career, cutoffs, universities),
      scholarships: scholarshipsForCareer(career, scholarships),
      why: [
        route.summary,
        riasecFit ? `It fits your ${riasec} RIASEC preference.` : 'Complete the RIASEC quiz to improve this preference score.',
        interestHits ? `It reflects ${interestHits} of your stated interests or skills.` : 'Add interests and skills to make this result more precise.',
        budget && likelyUniversities.length ? `${likelyUniversities.length} listed option${likelyUniversities.length > 1 ? 's' : ''} fit your annual budget.` : 'Check university fee and merit details before applying.',
      ],
    };
  });
  return {
    aggregateScore,
    catalog: { universities: universities.length, scholarships: scholarships.length, cutoffs: cutoffs.length },
    matches: matches.sort((a, b) => b.matchScore - a.matchScore).slice(0, 12),
  };
}

// ─────────────────────────────────────────────────────────────────────────────
app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());

const DEV_ORIGINS = new Set([
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:3001',
  'http://127.0.0.1:3001',
  'http://localhost:30001',
  'http://127.0.0.1:30001',
]);

const CONFIGURED_ORIGINS = new Set(
  [process.env.APP_URL, process.env.FRONTEND_URL, process.env.CORS_ORIGINS]
    .flatMap((value) => value?.split(',') ?? [])
    .map((value) => value.trim())
    .filter(Boolean)
);

app.use((req, res, next) => {
  const origin = req.headers.origin;
  const isLocalDev = origin && (DEV_ORIGINS.has(origin) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin));
  const isConfiguredOrigin = Boolean(origin && CONFIGURED_ORIGINS.has(origin));
  if (origin && (isConfiguredOrigin || (process.env.NODE_ENV !== 'production' && isLocalDev))) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization,ngrok-skip-browser-warning');
    res.setHeader('Vary', 'Origin');
  }
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

// ── Clerk authentication ─────────────────────────────────────────────────────
// Verifies the Clerk session token (Authorization: Bearer … or __session cookie)
// and exposes it to getAuth(req). Route-level guards live in auth.middleware.ts.
if (process.env.CLERK_SECRET_KEY?.trim() && process.env.CLERK_PUBLISHABLE_KEY?.trim()) {
  const authorizedParties = [...CONFIGURED_ORIGINS, ...(process.env.NODE_ENV === 'production' ? [] : ['http://localhost:5173', 'http://127.0.0.1:5173'])];
  const enforceParties = process.env.NODE_ENV === 'production' && authorizedParties.length > 0;
  const clerk = clerkMiddleware(enforceParties ? { authorizedParties } : { debug: process.env.CLERK_DEBUG === 'true' });
  // Tokens from the native mobile app carry no azp claim (there is no web
  // origin), so the authorized-parties check would reject every one of them.
  // Browser tokens always carry azp, and those are still checked.
  const clerkNative = enforceParties ? clerkMiddleware() : clerk;
  const tokenHasAzp = (req: express.Request): boolean => {
    const bearer = req.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!bearer) return true;
    try {
      const payload = JSON.parse(Buffer.from(bearer.split('.')[1] ?? '', 'base64url').toString('utf8'));
      return typeof payload?.azp === 'string' && payload.azp.length > 0;
    } catch {
      return true;
    }
  };
  app.use((req, res, next) => {
    if (req.path === '/health' || req.path === '/api/health') return next();
    return (tokenHasAzp(req) ? clerk : clerkNative)(req, res, next);
  });
} else {
  console.warn('[auth] CLERK_SECRET_KEY / CLERK_PUBLISHABLE_KEY missing in backend/.env — every protected route will return 401 until they are set.');
}

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  // /me is an authenticated, read-only session restoration endpoint. Applying
  // the action limiter to it can lock a valid user out of the app after client
  // retries or React development remounts. Clerk still verifies every request.
  skip: (req) => req.method === 'GET' && req.path === '/me',
  max: process.env.NODE_ENV === 'production' ? 20 : 1000,
  message: { error: 'Too many requests. Please wait 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Every API call: a generous per-IP ceiling that stops scripted flooding without
// affecting normal use (the website makes a few requests per page).
const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: Number(process.env.API_RATE_LIMIT_PER_MIN) || (process.env.NODE_ENV === 'production' ? 300 : 3000),
  skip: (req) => req.path === '/health',
  message: { error: 'Too many requests. Please slow down and try again in a minute.' },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api', apiLimiter);

// Posting in the community and sending feedback: stops spam floods.
const writeLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: process.env.NODE_ENV === 'production' ? 30 : 500,
  skip: (req) => req.method === 'GET',
  message: { error: 'You are posting too quickly. Please wait a few minutes and try again.' },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use(['/api/forum', '/api/feedback'], writeLimiter);

// Crash reports from the website's error boundary. Public (a crash can happen
// before sign-in), so it is rate limited and only stores a trimmed message.
const clientErrorLimiter = rateLimit({ windowMs: 60 * 1000, max: 10, standardHeaders: true, legacyHeaders: false,
  message: { error: 'Too many error reports.' } });
app.post('/api/client-errors', clientErrorLimiter, (req, res) => {
  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
  if (!message) return res.status(400).json({ error: 'message is required.' });
  const stack = typeof req.body?.stack === 'string' ? `
${req.body.stack.slice(0, 1200)}` : '';
  recordError('client', message.slice(0, 500) + stack, typeof req.body?.path === 'string' ? req.body.path : null);
  res.status(204).end();
});

// Recent errors for the admin portal's System health card.
app.get('/api/admin-errors', requireAdmin, async (_req, res) => {
  try {
    const [recent, summary] = await Promise.all([
      pool.query(`SELECT id, created_at AS "createdAt", source, message, path FROM error_logs ORDER BY created_at DESC LIMIT 50`),
      pool.query(`SELECT COUNT(*) FILTER (WHERE created_at > NOW() - INTERVAL '24 hours')::int AS "last24h",
                         COUNT(*) FILTER (WHERE created_at > NOW() - INTERVAL '7 days')::int AS "last7d" FROM error_logs`),
    ]);
    res.json({ ...summary.rows[0], errors: recent.rows });
  } catch (err: any) {
    res.status(500).json({ error: 'Could not load error logs.' });
  }
});

const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: Number(process.env.AI_RATE_LIMIT_PER_MIN) || 10,
  message: { error: 'AI request limit reached. Please wait a moment before trying again.' },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => (req as any).user?.id ?? req.ip ?? 'unknown',
});

const KNOWLEDGE_BASE_SYSTEM_PROMPT = `You are NexStep AI, a free bilingual career counselor for every student on this platform, from Class 8 through university. Answer in Urdu or English as instructed for this turn. Remember earlier turns. Follow the knowledge base below for career tracks, entry tests, universities, and scholarships. Also explain school subjects when asked. If a question is unrelated to study or careers, refuse it briefly. Use Markdown. Do not guarantee a seat or a scholarship.

${CAREER_KNOWLEDGE_BASE}`;

// ══════════════════════════════════════════════════════════════════════════════
// SECTION 1 — Unauthenticated / public routes
// ══════════════════════════════════════════════════════════════════════════════

app.get(['/health', '/api/health'], async (_req, res) => {
  const start = Date.now();
  let dbStatus = 'unreachable';
  let dbLatencyMs = -1;
  try {
    const dbStart = Date.now();
    await pool.query('SELECT 1');
    dbLatencyMs = Date.now() - dbStart;
    dbStatus = 'connected';
  } catch { /* status stays unreachable */ }
  res.json({
    status: 'ok',
    service: 'NexStep AI Backend',
    timestamp: new Date().toISOString(),
    uptime: Math.round(process.uptime()),
    environment: process.env.NODE_ENV || 'development',
    database: { status: dbStatus, latencyMs: dbLatencyMs },
    ai: { enabled: geminiEnabled() },
    responseMs: Date.now() - start,
  });
});

app.use('/api/auth', authLimiter, authRouter);
app.use('/api/admin-auth', adminAuthRouter);
// Live data from official sites: public freshness status and the Vercel cron hook.
app.use('/api/live-data', liveDataPublicRouter);
app.get('/api/cron/live-data', liveDataCron);
// Daily: Gemini writes checked, past-paper-style mock-test questions for the tests with the fewest.
app.get('/api/cron/question-bank', questionBankCron({ generate: (p) => generateGeminiContent(p, { fast: true }), geminiEnabled }));
app.use('/api/payments', manualPaymentsRouter);
app.use('/api/payments', paymentsRouter);

// First-time setup order for signed-in students: class → RIASEC quiz → everything else.
// Guests are not affected (these pages need sign-in anyway); mentors and admins are always set up.
app.use('/api/riasec/generate', optionalAuth(), requireSetup('riasec'));
for (const path of ['/api/career-ai', '/api/recommendations', '/api/career', '/api/roadmap', '/api/mock-interviews', '/api/interview', '/api/interviews']) {
  app.use(path, optionalAuth(), requireSetup('done'));
}

app.use('/api/career-ai', careerAiRouter);

// Institution choices for the "School / college / university" field, matched to the class:
// schools for 8–10, colleges for 11–12, polytechnics for DAE, universities for university.
app.get('/api/institutions', optionalAuth(), async (req, res) => {
  try {
    const level = String(req.query.level || '') || (await requestLevel(req)) || '';
    const stage = stageForLevel(level);
    if (stage === 'university') {
      await ensureSampleSchema();
      const { rows } = await pool.query(`SELECT name, city, type FROM universities ORDER BY name ASC`);
      return res.json({ stage, label: STAGE_LABELS[stage], data: universityOptions(rows.map((u: any) => ({ name: u.name, hint: [u.city, u.type].filter(Boolean).join(' · ') }))) });
    }
    res.json({ stage, label: STAGE_LABELS[stage], data: STAGE_LISTS[stage] });
  } catch (err: any) {
    res.status(500).json({ error: 'Could not load institutions.' });
  }
});

app.get('/api/universities', optionalAuth(), async (req, res) => {
  try {
    await ensureSampleSchema();
    await ensureLiveDataSchema();
    const { city, maxFee, tier, type, search } = req.query as Record<string, string>;
    let query = `
      SELECT u.id, u.name, u.short_name AS "shortName", u.city, u.province, u.type,
             u.hec_rank_tier AS "hecRankTier", u.is_hec_recognized AS "isHecRecognized",
             u.annual_fee_pkr AS "annualFeePkr", u.official_website AS "officialWebsite",
             u.admissions_url AS "admissionsUrl", u.programs, u.last_verified_at AS "lastVerifiedAt",
             u.verification_status AS "verificationStatus",
             u.merit_cutoff_pct AS "lastMeritCutoffPct", u.has_hostel AS "hasHostel", u.description, u.is_sample AS "isSample",
             u.verified_year AS "verifiedYear", u.source_url AS "sourcePageUrl",
             CASE WHEN u.source_slug IS NOT NULL THEN u.retrieved_at END AS "retrievedAt",
             u.freshness_status AS "freshnessStatus",
             ds.name AS "sourceName", ds.source_type AS "sourceType", ds.base_url AS "sourceUrl", ds.is_official AS "isOfficial"
      FROM universities u
      LEFT JOIN data_sources ds ON u.source_id = ds.id
      WHERE 1=1 ${publicRowFilter('u')}
    `;
    const params: any[] = [];
    if (city && city !== 'All') { params.push(city); query += ` AND LOWER(u.city) = LOWER($${params.length})`; }
    if (type && type !== 'All') { params.push(type); query += ` AND LOWER(u.type) = LOWER($${params.length})`; }
    if (tier && tier !== 'All') { params.push(tier); query += ` AND LOWER(u.hec_rank_tier) = LOWER($${params.length})`; }
    if (maxFee) { const f = parseInt(maxFee, 10); if (!isNaN(f)) { params.push(f); query += ` AND u.annual_fee_pkr <= $${params.length}`; } }
    if (search) { const q = `%${search.toLowerCase()}%`; params.push(q); query += ` AND (LOWER(u.name) LIKE $${params.length} OR LOWER(u.city) LIKE $${params.length})`; }
    query += levelClause('u', params, await requestLevel(req));
    query += ` ORDER BY u.name ASC`;
    const { rows } = await pool.query(query, params);
    const data = rows.length > 0 ? rows.map((university: any) => ({
      ...university,
      programs: asStringList(university.programs),
      websiteUrl: university.admissionsUrl || officialUniversityUrl(university),
      annualFeePkr: Number(university.annualFeePkr) || 0,
      lastMeritCutoffPct: Number(university.lastMeritCutoffPct) || 0,
    })) : [];
    res.json({ count: data.length, data });
  } catch (err: any) {
    console.error('[universities]', err?.message);
    res.status(503).json({ error: 'Universities are not available right now. Please try again shortly.' });
  }
});

app.get('/api/scholarships', optionalAuth(), async (req, res) => {
  try {
    await ensureSampleSchema();
    await ensureLiveDataSchema();
    const { province, category, maxIncome } = req.query as Record<string, string>;
    let query = `
      SELECT s.id, s.name AS title, s.provider, s.description, s.province, s.category,
             s.coverage AS "awardAmountPkr", s.amount_pkr AS "amountPkr", s.max_family_income AS "maxFamilyIncomePkr",
             s.deadline, s.application_url AS "applicationUrl", s.official_url AS "officialUrl",
             s.last_verified_at AS "lastVerifiedAt", s.freshness_status AS "freshnessStatus",
             s.verification_status AS "verificationStatus",
             s.min_academic_pct AS "minAcademicPct", s.deadline_note AS "deadlineNote", s.is_sample AS "isSample", s.education_levels AS "educationLevels",
             s.fields_of_study AS "fieldsOfStudy", s.eligibility, s.verified_year AS "verifiedYear",
             s.source_url AS "sourcePageUrl", CASE WHEN s.source_slug IS NOT NULL THEN s.retrieved_at END AS "retrievedAt",
             ds.name AS "sourceName", ds.source_type AS "sourceType", ds.base_url AS "sourceUrl", ds.is_official AS "isOfficial"
      FROM scholarships s
      LEFT JOIN data_sources ds ON s.source_id = ds.id
      WHERE 1=1 ${publicRowFilter('s')}
    `;
    const params: any[] = [];
    if (province && province !== 'All') { params.push(`%${province}%`); query += ` AND (s.province ILIKE $${params.length} OR s.province ILIKE '%Federal%')`; }
    if (category && category !== 'All') { params.push(category); query += ` AND LOWER(s.category) = LOWER($${params.length})`; }
    if (maxIncome) { const i = parseInt(maxIncome, 10); if (!isNaN(i)) { params.push(i); query += ` AND s.max_family_income >= $${params.length}`; } }
    query += levelClause('s', params, await requestLevel(req));
    query += ` ORDER BY s.created_at DESC`;
    const { rows } = await pool.query(query, params);
    const databaseRecords = rows.map((scholarship: any) => ({
      ...scholarship,
      awardAmountPkr: scholarship.awardAmountPkr || scholarship.amountPkr || 'Award not listed',
      maxFamilyIncomePkr: Number(scholarship.maxFamilyIncomePkr) || 0,
      minAcademicPct: Number(scholarship.minAcademicPct) || 0,
      applicationUrl: officialScholarshipUrl({ ...scholarship, name: scholarship.title }),
    }));
    res.json({ count: databaseRecords.length, data: databaseRecords });
  } catch (err: any) {
    console.error('[scholarships]', err?.message);
    res.status(503).json({ error: 'Scholarships are not available right now. Please try again shortly.' });
  }
});

app.get('/api/careers', optionalAuth(), async (req, res) => {
  try {
    await ensureCareerAiSchema();
    // ?level=… wins; otherwise a signed-in student sees careers for their class.
    const level = (await requestLevel(req)) || '';
    const { rows } = await pool.query(`SELECT * FROM careers ORDER BY title ASC LIMIT 500`);
    const data = rows.map(careerToApi).filter((c) => !level || !c.educationLevels.length || c.educationLevels.includes(level));
    res.json({ count: data.length, data });
  } catch (err: any) {
    console.error('[careers] list', err?.message);
    res.status(500).json({ error: 'Could not load careers.' });
  }
});

// Entry tests: NexStep's description of each test + registration/test dates scraped from the official
// sites (after admin review).
app.get('/api/entry-tests', async (_req, res) => {
  try {
    const data = await listEntryTests();
    res.json({ count: data.length, data });
  } catch (err: any) {
    console.error('[entry-tests]', err?.message);
    res.status(503).json({ error: 'Entry tests are not available right now. Please try again shortly.' });
  }
});

// University Student module: degree → jobs, salary bands, hiring sectors and postgraduate routes.
// Same data the website's Degree to Career page uses, so the mobile app can show it too.
app.get('/api/degree-outcomes', async (_req, res) => {
  try {
    const data = (await catalogCareers()).filter((c: any) => c.employability).map((c: any) => ({
      id: c.id, title: c.title, titleUr: c.titleUr, category: c.category, streamRequired: c.streamRequired,
      jobTitles: c.jobTitles || [], demandLevel: c.demandLevel, avgSalaryPkr: c.avgSalaryPkr,
      ...c.employability,
    }));
    res.json({ count: data.length, data, postgraduateOptions: GENERAL_POSTGRAD_OPTIONS, certifications: FREE_CERTIFICATIONS });
  } catch (err: any) {
    console.error('[degree-outcomes]', err?.message);
    res.status(503).json({ error: 'Degree outcomes are not available right now.' });
  }
});
// Career profiles and degrees, from the database (admins edit them there).
app.get('/api/catalog/careers', async (_req, res) => {
  try { const data = await catalogCareers(); res.json({ count: data.length, data }); }
  catch (err: any) { console.error('[catalog/careers]', err?.message); res.status(503).json({ error: 'Careers are not available right now.' }); }
});
app.get('/api/degrees', async (_req, res) => {
  try { const data = await catalogDegrees(); res.json({ count: data.length, data }); }
  catch (err: any) { console.error('[degrees]', err?.message); res.status(503).json({ error: 'Degrees are not available right now.' }); }
});
app.use('/api/riasec', createRiasecRouter({
  generate: (prompt) => generateGeminiContent(prompt, { fast: true }),
  geminiEnabled,
  aiLimiter,
  aiQuota: aiQuota(),
}));
// CV reading: keyword matching from our ADBMS resume-screening project, matched to NexStep jobs/careers/courses.
app.use('/api/cv', createCvRouter());
app.use('/api/nsct', createNsctRouter({
  generate: (prompt) => generateGeminiContent(prompt, { fast: true }),
  geminiEnabled,
  aiLimiter,
  aiQuota: aiQuota(),
}));
// Catalogue from the database (imported once from the old files, then edited by admins / refreshed by scrapers).
app.get('/api/tevta-it', async (_req, res) => {
  try { const [tevta, freeIt] = await Promise.all([catalogCourses('tevta'), catalogCourses('free-it')]); res.json({ tevta, freeIt }); }
  catch (err: any) { console.error('[tevta-it]', err?.message); res.status(503).json({ error: 'Courses are not available right now.' }); }
});
app.get('/api/transnational', async (_req, res) => {
  try { res.json({ data: await catalogPathways() }); }
  catch (err: any) { console.error('[transnational]', err?.message); res.status(503).json({ error: 'Pathways are not available right now.' }); }
});

// A student says a job's field is wrong: the job-field model learns from it (src/ml/jobFieldLearning.ts).
app.post('/api/jobs/:id/field-feedback', requireAuth(), async (req, res) => {
  try {
    const job = await queryOne<any>('SELECT id, title, company FROM jobs WHERE id::text = $1', [String(req.params.id)]);
    if (!job) return res.status(404).json({ error: 'Job not found.' });
    const r = await recordFeedback({ id: String(job.id), title: job.title, company: job.company }, String(req.user!.id), String(req.body?.field ?? ''));
    res.json({ data: r });
  } catch (err: any) {
    if (err?.status === 400) return res.status(400).json({ error: err.message });
    console.error('[api] field feedback', err?.message); res.status(500).json({ error: 'Could not save your correction.' });
  }
});

app.get('/api/jobs', optionalAuth(), async (req, res) => {
  try {
    await ensureLiveDataSchema();
    const { search, keyword, type, city, location, page = '1', limit = '100' } = req.query as Record<string, string>;
    const p = Math.max(1, parseInt(page, 10) || 1);
    const l = Math.min(200, Math.max(1, parseInt(limit, 10) || 100));
    const offset = (p - 1) * l;

    let queryText = `
      SELECT j.id, j.title, j.company, j.location, j.city, j.province,
             j.employment_type AS type, j.experience_level AS experience,
             j.description, j.required_skills AS skills, j.salary_min AS "salaryMin",
             j.salary_max AS "salaryMax", j.application_url AS "applyUrl",
             j.freshness_status AS "freshnessStatus", j.verification_status AS "verificationStatus",
             j.last_verified_at AS "lastVerifiedAt", j.is_sample AS "isSample",
             j.expires_at::date::text AS "expiresAt", j.source_url AS "sourcePageUrl",
             CASE WHEN j.source_slug IS NOT NULL THEN j.retrieved_at END AS "retrievedAt", j.fraud_verdict AS "fraudVerdict",
             ds.name AS "sourceName", ds.source_type AS "sourceType", ds.base_url AS "sourceUrl", ds.is_official AS "isOfficial"
      FROM jobs j
      LEFT JOIN data_sources ds ON j.source_id = ds.id
      WHERE 1=1 ${publicRowFilter('j', { expires: true })}
    `;
    const params: any[] = [];
    const qTerm = (search || keyword || '').trim().toLowerCase();
    if (qTerm) {
      params.push(`%${qTerm}%`);
      queryText += ` AND (LOWER(j.title) LIKE $${params.length} OR LOWER(j.company) LIKE $${params.length} OR LOWER(j.description) LIKE $${params.length})`;
    }
    const filterType = (type || '').trim();
    if (filterType && filterType !== 'All') {
      params.push(`%${filterType.toLowerCase()}%`);
      queryText += ` AND LOWER(j.employment_type) LIKE $${params.length}`;
    }
    const filterCity = (city || location || '').trim().toLowerCase();
    if (filterCity && filterCity !== 'all') {
      params.push(`%${filterCity}%`);
      queryText += ` AND (LOWER(j.city) LIKE $${params.length} OR LOWER(j.location) LIKE $${params.length})`;
    }

    queryText += levelClause('j', params, await requestLevel(req));
    queryText += ` ORDER BY j.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(l, offset);

    const { rows } = await pool.query(queryText, params);
    const data = rows.length > 0 ? rows.map((j: any) => ({
      ...j,
      applyUrl: officialJobUrl(j),
      officialUrl: officialJobUrl(j),
      stipendSalary: j.salaryMin
        ? `PKR ${Number(j.salaryMin).toLocaleString()}${j.salaryMax ? ' - ' + Number(j.salaryMax).toLocaleString() : ''} / mo`
        : 'Competitive market salary',
      requirements: typeof j.skills === 'string'
        ? j.skills.split(',').map((s: string) => s.trim()).filter(Boolean)
        : Array.isArray(j.skills) ? j.skills : [],
    })) : [];
    // Job field from the trained classifier (IT, Health, Engineering…) — or the correction students taught it —
    // and ?field= to filter by it.
    const corrections = await learnedCorrections();
    const withField = data.map((j: any) => { const f = fieldFor(j, corrections); return { ...j, field: f.field, fieldConfidence: f.confidence, fieldSource: f.source }; });
    const wanted = String(req.query.field ?? '').trim();
    const out = wanted ? withField.filter((j: any) => j.field === wanted) : withField;

    res.json({ count: out.length, total: rows.length, page: p, limit: l, data: out, fields: JOB_FIELDS });
  } catch (err: any) {
    console.error('[jobs]', err?.message);
    res.status(503).json({ error: 'Jobs are not available right now. Please try again shortly.' });
  }
});

app.get('/api/courses', optionalAuth(), async (req, res) => {
  try {
    const courseParams: any[] = [];
    const courseLevel = levelClause('c', courseParams, await requestLevel(req));
    const { rows } = await pool.query(`
      SELECT c.id, c.title, c.provider, c.description, c.skills_covered AS "skillsCovered",
             c.duration, c.format, c.price_pkr AS "pricePkr", c.enrollment_url AS "enrollUrl",
             c.verification_status AS "verificationStatus", c.last_verified_at AS "lastVerifiedAt", c.is_sample AS "isSample",
             c.source_url AS "sourcePageUrl", CASE WHEN c.source_slug IS NOT NULL THEN c.retrieved_at END AS "retrievedAt",
             ds.name AS "sourceName", ds.source_type AS "sourceType", ds.base_url AS "sourceUrl", ds.is_official AS "isOfficial"
      FROM courses c
      LEFT JOIN data_sources ds ON c.source_id = ds.id
      WHERE 1=1 ${publicRowFilter('c')} ${courseLevel}
      ORDER BY c.title ASC
    `, courseParams);
    const databaseRecords = rows.map((course: any) => ({
      ...course,
      category: course.category || course.format || 'Career Skills',
      skills: asStringList(course.skillsCovered),
      // No price published (e.g. NAVTTC institutes set their own): say so rather than "free".
      price: course.pricePkr == null ? 'See provider' : Number(course.pricePkr) > 0 ? `PKR ${Number(course.pricePkr).toLocaleString()}` : 'FREE',
      officialUrl: officialCourseUrl(course),
    }));
    res.json({ count: databaseRecords.length, data: databaseRecords });
  } catch (err: any) {
    console.error('[courses]', err?.message);
    res.status(503).json({ error: 'Courses are not available right now. Please try again shortly.' });
  }
});

app.get('/api/data-sources', async (_req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT ds.*, COUNT(dv.id) AS versions_count
      FROM data_sources ds
      LEFT JOIN dataset_versions dv ON ds.id = dv.source_id
      GROUP BY ds.id
      ORDER BY ds.name ASC
    `);
    res.json({ count: rows.length, data: rows });
  } catch (err: any) {
    { console.error('[api]', 'Failed to fetch data sources.', err?.message); res.status(500).json({ error: 'Failed to fetch data sources.' }); }
  }
});

app.get('/api/data-freshness', async (_req, res) => {
  try {
    const { rows: imports } = await pool.query(`
      SELECT di.*, dv.dataset_name, ds.name AS source_name
      FROM dataset_imports di
      LEFT JOIN dataset_versions dv ON di.dataset_version_id = dv.id
      LEFT JOIN data_sources ds ON dv.source_id = ds.id
      ORDER BY di.started_at DESC
      LIMIT 10
    `);
    res.json({ status: 'ok', recentImports: imports });
  } catch (err: any) {
    { console.error('[api]', 'Failed to fetch freshness status.', err?.message); res.status(500).json({ error: 'Failed to fetch freshness status.' }); }
  }
});

const GRADE8_SUBJECTS = [
  { key: 'mathMarks', subject: 'Mathematics', meaning: 'Keeps engineering, computing, and accounting open after Matric.', careers: 'Pre-Engineering, ICS, CA, and economics.' },
  { key: 'scienceMarks', subject: 'General Science', meaning: 'Shows whether Biology or Physics later will be realistic.', careers: 'Pre-Medical, pharmacy, nursing, and engineering.' },
  { key: 'englishMarks', subject: 'English', meaning: 'Supports law, media, teaching, and every entry-test English section.', careers: 'Law, media, teaching, and international tests.' },
  { key: 'computerMarks', subject: 'Computer', meaning: 'Points toward ICS and software rather than a pure medical group.', careers: 'ICS, software, and data careers.' },
];

app.post('/api/analyze-grade8', (req, res) => {
  const { mathMarks = 70, scienceMarks = 70, englishMarks = 70, computerMarks = 70 } = req.body;
  const failed = scoresProblem([[mathMarks, 'Mathematics'], [scienceMarks, 'General Science'], [englishMarks, 'English'], [computerMarks, 'Computer / Arts']], 'grade8');
  if (failed) return res.status(400).json({ error: failed, code: 'MARKS_BELOW_PASS' });
  const m = parseFloat(mathMarks) || 0;
  const s = parseFloat(scienceMarks) || 0;
  const e = parseFloat(englishMarks) || 0;
  const c = parseFloat(computerMarks) || 0;
  const avg = (m + s + e + c) / 4;
  const marksByKey: Record<string, number> = { mathMarks: m, scienceMarks: s, englishMarks: e, computerMarks: c };
  const subjects = GRADE8_SUBJECTS.map((item) => {
    const marks = marksByKey[item.key];
    const strength = marks >= 70 ? 'Strong' : marks >= 55 ? 'Developing' : 'Needs support';
    return { ...item, marks, strength };
  });
  const riasec = String(req.body.riasec || '').toUpperCase().match(/[RIASEC]/)?.[0] || '';
  const clusterName: Record<string, string> = { R: 'Realistic', I: 'Investigative', A: 'Artistic', S: 'Social', E: 'Enterprising', C: 'Conventional' };
  const preferred: Record<string, string> = {
    I: 'Science (Biology Group)', R: 'Science (Computer Group)',
    A: 'Arts / Humanities & Vocational Trades', S: 'Arts / Humanities & Vocational Trades',
    E: 'Commerce / ICOM Group', C: 'Commerce / ICOM Group',
  };

  const groupRecommendations: any[] = [];
  if (s >= 75 && m >= 70) {
    groupRecommendations.push({
      group: 'Science (Biology Group)',
      fitLevel: 'Strong Fit',
      reasons: 'High science and math scores indicate strong potential for MBBS, Medical, Biotechnology, and Pharmacy.'
    });
  }
  if (c >= 70 || (m >= 75 && s >= 65)) {
    groupRecommendations.push({
      group: 'Science (Computer Group)',
      fitLevel: 'Optimal Match',
      reasons: 'Excellent logical skills suitable for Software Engineering, AI, Computer Science, and Data Analytics.'
    });
  }
  if (avg >= 50) {
    groupRecommendations.push({
      group: 'Commerce / ICOM Group',
      fitLevel: 'Good Alternative',
      reasons: 'Solid foundation for Business Administration, Accounting, Finance, and Entrepreneurship.'
    });
  }
  groupRecommendations.push({
    group: 'Arts / Humanities & Vocational Trades',
    fitLevel: 'Broad Career Scope',
    reasons: 'Ideal for Law, Graphic Design, Languages, Media, or TEVTA technical skill certifications.'
  });

  const want = preferred[riasec];
  if (want) {
    const hit = groupRecommendations.find((g) => g.group === want);
    const note = `Matches your ${clusterName[riasec]} interest-quiz result.`;
    if (hit) {
      hit.reasons = `${note} ${hit.reasons}`;
      hit.quizMatch = true;
      groupRecommendations.sort((a, b) => Number(b.quizMatch) - Number(a.quizMatch));
    } else {
      groupRecommendations.unshift({ group: want, fitLevel: 'Quiz match', quizMatch: true, reasons: note });
    }
  }

  const FUTURE_BY_GROUP: Record<string, string[]> = {
    'Science (Biology Group)': ['MBBS / BDS (after MDCAT)', 'Pharm-D / DPT', 'BS Biotechnology / Microbiology', 'Nursing and allied health'],
    'Science (Computer Group)': ['BS Computer Science / SE', 'BS AI / Data Science', 'Software engineering roles', 'Cybersecurity pathways'],
    'Commerce / ICOM Group': ['BBA / BS Accounting & Finance', 'CA / ACCA foundation', 'Banking and fintech roles', 'Business analytics'],
    'Arts / Humanities & Vocational Trades': ['BA-LL.B (LAT)', 'Mass communication / media', 'Education and psychology', 'TEVTA / design trades'],
  };
  const futureCareers = groupRecommendations.flatMap((g) =>
    (FUTURE_BY_GROUP[g.group] || []).map((career) => ({ group: g.group, career, fitLevel: g.fitLevel })),
  );

  res.json({
    averageScore: Math.round(avg),
    riasec: riasec || null,
    cluster: clusterName[riasec] || null,
    recommendations: groupRecommendations,
    subjects,
    futureCareers,
    persistedHint: 'Recommendations are saved to your profile journey when you run this analysis while signed in.',
  });
});

const BOARD_THRESHOLDS: Record<string, {
  totalMarks: number; comfortLine: number; strongLine: number;
  medicalStreamMin: number; engineeringStreamMin: number; icsMin: number; note: string;
}> = {
  FBISE: {
    totalMarks: 1100, comfortLine: 55, strongLine: 70, medicalStreamMin: 70, engineeringStreamMin: 70, icsMin: 60,
    note: 'FBISE 1100-mark scheme. Public medical seats still require a competitive MDCAT aggregate.',
  },
  'BISE Lahore': {
    totalMarks: 1100, comfortLine: 50, strongLine: 70, medicalStreamMin: 70, engineeringStreamMin: 65, icsMin: 60,
    note: 'BISE Lahore (Punjab) 1100-mark scheme. Provincial medical/engineering merit lists remain highly competitive.',
  },
  'BISE Gujranwala': {
    totalMarks: 1100, comfortLine: 50, strongLine: 70, medicalStreamMin: 70, engineeringStreamMin: 65, icsMin: 60,
    note: 'BISE Gujranwala follows the Punjab 1100-mark pattern used for FSc stream planning.',
  },
  // The other Punjab boards named in the scope share Lahore's 1100-mark scheme.
  'BISE Rawalpindi': {
    totalMarks: 1100, comfortLine: 50, strongLine: 70, medicalStreamMin: 70, engineeringStreamMin: 65, icsMin: 60,
    note: 'BISE Rawalpindi follows the Punjab 1100-mark pattern used for FSc stream planning.',
  },
  'BISE Faisalabad': {
    totalMarks: 1100, comfortLine: 50, strongLine: 70, medicalStreamMin: 70, engineeringStreamMin: 65, icsMin: 60,
    note: 'BISE Faisalabad follows the Punjab 1100-mark pattern used for FSc stream planning.',
  },
  'BISE Multan': {
    totalMarks: 1100, comfortLine: 50, strongLine: 70, medicalStreamMin: 70, engineeringStreamMin: 65, icsMin: 60,
    note: 'BISE Multan follows the Punjab 1100-mark pattern used for FSc stream planning.',
  },
  'BISE Sahiwal': {
    totalMarks: 1100, comfortLine: 50, strongLine: 70, medicalStreamMin: 70, engineeringStreamMin: 65, icsMin: 60,
    note: 'BISE Sahiwal follows the Punjab 1100-mark pattern used for FSc stream planning.',
  },
  'BSEK Karachi': {
    totalMarks: 850, comfortLine: 50, strongLine: 65, medicalStreamMin: 65, engineeringStreamMin: 60, icsMin: 55,
    note: 'BSEK Karachi historically used an 850-mark Matric scheme — compare percentages carefully with 1100-mark boards.',
  },
  'BISE Peshawar': {
    totalMarks: 1100, comfortLine: 50, strongLine: 68, medicalStreamMin: 68, engineeringStreamMin: 65, icsMin: 58,
    note: 'BISE Peshawar (KPK) 1100-mark scheme; KPK domicile quotas apply for many public seats.',
  },
  'BISE Quetta': {
    totalMarks: 1100, comfortLine: 45, strongLine: 65, medicalStreamMin: 65, engineeringStreamMin: 60, icsMin: 55,
    note: 'BISE Quetta (Balochistan) 1100-mark scheme; provincial quotas and BEEF support can change realistic options.',
  },
};

function boardRules(boardName: string) {
  return BOARD_THRESHOLDS[boardName] || BOARD_THRESHOLDS.FBISE;
}

const MATRIC_PATHS: Array<{
  stream: string; leadsTo: string; needs: string[]; minPct?: number;
  minKey?: 'medicalStreamMin' | 'engineeringStreamMin' | 'icsMin';
}> = [
  { stream: 'FSc Pre-Medical', leadsTo: 'MBBS, BDS, Pharm-D, DPT, nursing, and life sciences.', needs: ['biology', 'chemistry'], minKey: 'medicalStreamMin' },
  { stream: 'FSc Pre-Engineering', leadsTo: 'BE Civil, Electrical, Mechanical, and related technology degrees.', needs: ['mathematics', 'physics'], minKey: 'engineeringStreamMin' },
  { stream: 'ICS', leadsTo: 'BS Computer Science, Software Engineering, AI, and Data Science.', needs: ['mathematics', 'computer'], minKey: 'icsMin' },
  { stream: 'ICom', leadsTo: 'BBA, CA, ACCA, accounting, and banking.', needs: ['mathematics'], minPct: 55 },
  { stream: 'FA / Humanities', leadsTo: 'Law, education, media, psychology, and social sciences.', needs: ['english'], minPct: 50 },
  { stream: 'DAE', leadsTo: 'A three-year technical diploma, sub-engineer work, or later lateral entry to a technology degree.', needs: [], minPct: 45 },
];

app.post('/api/analyze-matric', (req, res) => {
  const body = req.body || {};
  const subjectsIn = body.subjects || {};
  const subjectMarks: Record<string, number> = {
    mathematics: Number(subjectsIn.mathematics ?? body.mathMarks) || 0,
    physics: Number(subjectsIn.physics) || 0,
    chemistry: Number(subjectsIn.chemistry) || 0,
    biology: Number(subjectsIn.biology ?? body.scienceMarks) || 0,
    computer: Number(subjectsIn.computer) || 0,
    english: Number(subjectsIn.english ?? body.englishMarks) || 0,
    urdu: Number(subjectsIn.urdu) || 0,
  };
  const { totalPercentage, biseBoard = 'FBISE' } = body;
  // Blank subjects arrive as 0 and are skipped, as in the analysis below.
  const failed = scoresProblem([[totalPercentage, 'Total Matric percentage']], 'matric')
    || scoresProblem(Object.entries(subjectMarks).filter(([, n]) => n > 0).map(([name, n]) => [n, name.charAt(0).toUpperCase() + name.slice(1)]), 'subject');
  if (failed) return res.status(400).json({ error: failed, code: 'MARKS_BELOW_PASS' });
  const rules = boardRules(String(biseBoard));
  const pct = parseFloat(totalPercentage) || 0;
  const sci = subjectMarks.biology;
  const entered = Object.entries(subjectMarks).filter(([, n]) => n > 0);
  const strongSubjects = entered.filter(([, n]) => n >= rules.strongLine).map(([name, marks]) => ({ subject: name, marks, band: 'Strong' }));
  const weakSubjects = entered.filter(([, n]) => n < rules.comfortLine).map(([name, marks]) => ({ subject: name, marks, band: 'Weak' }));
  const streams: any[] = [];
  const warnings: string[] = [];
  const tevtaAlternatives: any[] = [];
  const pathMin = (path: typeof MATRIC_PATHS[number]) =>
    path.minKey ? rules[path.minKey] : Number(path.minPct) || 50;
  const allPaths = MATRIC_PATHS.map((path) => {
    const minPct = pathMin(path);
    const weakNeed = path.needs.filter((name) => subjectMarks[name] > 0 && subjectMarks[name] < rules.comfortLine);
    const unrealistic = (pct > 0 && pct < minPct) || weakNeed.length > 0;
    const warning = unrealistic
      ? `${path.stream} is unrealistic on these ${biseBoard} marks${weakNeed.length ? ` because ${weakNeed.join(' and ')} is under the ${rules.comfortLine}% board comfort line` : ` (needs about ${minPct}% overall)`}.`
      : '';
    return { ...path, minPct, unrealistic, warning, matchScore: unrealistic ? 'Unrealistic on current marks' : 'Open on current marks' };
  });

  if (pct >= 85) {
    streams.push({ stream: 'FSc Pre-Medical / Pre-Engineering', matchScore: 'Strong Fit (Top Merit Tier)', details: `Meets ${biseBoard} planning band for public medical & top engineering pathways (${rules.totalMarks}-mark scheme).` });
    streams.push({ stream: 'ICS (Computer Science)', matchScore: 'Strong Fit', details: 'High aptitude for Software Engineering, AI, and Data Science.' });
  } else if (pct >= rules.medicalStreamMin) {
    streams.push({ stream: 'ICS (Computer Science & Math)', matchScore: 'Best Match', details: 'Optimal for software, cybersecurity, tech fields.' });
    streams.push({ stream: 'ICOM / BBA / CA Foundation', matchScore: 'Strong Fit', details: 'Finance, business analytics, chartered accountancy.' });
    if (sci < rules.strongLine) warnings.push(`MBBS public merit usually needs a very high aggregate plus MDCAT. On ${biseBoard}, treat Pre-Medical as stretch unless Biology stays above ${rules.strongLine}%.`);
  } else if (pct >= rules.comfortLine) {
    streams.push({ stream: 'DAE (3-Year Diploma of Associate Engineer)', matchScore: 'High Employment Match', details: 'Electrical, Mechanical, or Automation sub-engineering roles.' });
    streams.push({ stream: 'FA / Humanities', matchScore: 'Good Fit', details: 'Leads to Law (BA-LL.B), Mass Comm, Languages, and Social Sciences.' });
  } else {
    streams.push({ stream: 'TEVTA Vocational Trade Certificates', matchScore: 'Direct Job Ready', details: 'Government-certified technical trades with monthly stipend.' });
    warnings.push(`${biseBoard}: traditional FSc merit bands are high at your percentage. TEVTA trade diplomas offer faster job entry.`);
  }

  for (const path of allPaths) {
    if (path.unrealistic && path.warning) warnings.push(path.warning);
  }

  if (pct < 65 || sci < 60) {
    tevtaAlternatives.push({ title: 'Diploma in Solar PV System Installation', duration: '3 Months', institute: 'TEVTA VTI', stipend: 'PKR 2,500/mo' });
    tevtaAlternatives.push({ title: 'Industrial Automation & Robotics', duration: '6 Months', institute: 'GCT Technical College', stipend: 'PKR 3,000/mo' });
    tevtaAlternatives.push({ title: 'Computerized Building Electrician', duration: '6 Months', institute: 'TEVTA TTC', stipend: 'PKR 2,500/mo' });
  }

  const riasec = String(req.body.riasec || '').toUpperCase().match(/[RIASEC]/)?.[0] || '';
  const clusterName: Record<string, string> = { R: 'Realistic', I: 'Investigative', A: 'Artistic', S: 'Social', E: 'Enterprising', C: 'Conventional' };
  const quizStream: Record<string, string> = {
    I: 'FSc Pre-Medical', R: 'FSc Pre-Engineering', A: 'FA / Humanities',
    S: 'FA / Humanities', E: 'ICOM / BBA / CA Foundation', C: 'ICOM / BBA / CA Foundation',
  };
  if (riasec && quizStream[riasec]) {
    const label = quizStream[riasec];
    const note = `Your ${clusterName[riasec]} quiz result points here, together with your ${biseBoard} marks.`;
    const hit = streams.find((row) => String(row.stream).toLowerCase().includes(label.split(' ')[0].toLowerCase()));
    if (hit) {
      hit.details = `${note} ${hit.details}`;
      streams.sort((a, b) => (a === hit ? -1 : b === hit ? 1 : 0));
    } else if (pct >= rules.comfortLine) {
      streams.unshift({ stream: label, matchScore: 'Quiz + marks', details: note });
    } else {
      warnings.unshift(`${note} Current marks make that FSc stream unrealistic — the vocational route below is the safer plan.`);
    }
  }

  res.json({
    pct, board: biseBoard, boardRules: rules, riasec: riasec || null, cluster: clusterName[riasec] || null,
    recommendedStreams: streams, allPaths, strongSubjects, weakSubjects,
    thresholdNote: `${biseBoard}: Strong means ${rules.strongLine}% or above. Weak means under ${rules.comfortLine}% (board comfort line). ${rules.note}`,
    warnings, tevtaAlternatives,
  });
});

app.post('/api/calculate-transnational', (req, res) => {
  const { oLevelGrades = [], aLevelGrades = [] } = req.body;
  
  const gradePoints: Record<string, number> = {
    'A*': 90, 'A': 85, 'B': 75, 'C': 65, 'D': 55, 'E': 45
  };

  let totalPts = 0;
  let count = 0;

  [...oLevelGrades, ...aLevelGrades].forEach((g: string) => {
    const uppercase = String(g).toUpperCase().trim();
    if (gradePoints[uppercase]) {
      totalPts += gradePoints[uppercase];
      count += 1;
    }
  });

  const equivalencyPct = count > 0 ? Math.round(totalPts / count) : 75;

  const eligiblePrograms: string[] = [];
  if (equivalencyPct >= 80) {
    eligiblePrograms.push('BS Computer Science (FAST, NUST, LUMS, COMSATS)');
    eligiblePrograms.push('BBA / BSc Economics (LUMS, IBA, NUST)');
    eligiblePrograms.push('BA-LL.B International Law (LUMS, TMUC)');
  } else if (equivalencyPct >= 65) {
    eligiblePrograms.push('BS Software Engineering / Cyber Security (Air Uni, Bahria)');
    eligiblePrograms.push('BBA & Accounting & Finance (SZABIST, CUST)');
    eligiblePrograms.push('Dual Degree Foreign Qualifications (UOL International)');
  } else {
    eligiblePrograms.push('Higher National Diploma (HND Pearson BTEC)');
    eligiblePrograms.push('International Foundation Year (IFY)');
  }

  res.json({ equivalencyPct, subjectsCalculated: count, eligiblePrograms });
});

app.post('/api/calculate-fsc', async (req, res) => {
  const b = req.body || {};
  const failed = passingPercentProblem(b.fscPct, 'FSc percentage', 'fscUniversity') || passingPercentProblem(b.entryTestScore, 'Entry test score', 'entryTest');
  if (failed) return res.status(400).json({ error: failed, code: 'MARKS_BELOW_PASS' });
  try {
    res.json(await personalizedCareerMatches(req.body || {}));
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'FSc mapping failed' });
  }
});

app.post('/api/recommendations', async (req, res) => {
  try {
    res.json(await personalizedCareerMatches(req.body || {}));
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Recommendations failed' });
  }
});

app.post('/api/scholarships/match', async (req, res) => {
  const profile = req.body || {};
  let pool_: any[] = [];
  try {
    await ensureSampleSchema();
    const { rows } = await pool.query(`SELECT id, name AS title, provider, description, province, category, coverage AS "awardAmountPkr",
        max_family_income AS "maxFamilyIncomePkr", min_academic_pct AS "minAcademicPct", deadline, deadline_note AS "deadlineNote",
        application_url AS "applicationUrl", education_levels, is_sample AS "isSample",
        fields_of_study AS "fieldsOfStudy", eligibility, verified_year AS "verifiedYear", verification_status AS "verificationStatus" FROM scholarships ORDER BY name`);
    if (rows.length) pool_ = rows.map((r: any) => ({ ...r, degree_levels: r.education_levels || [] }));
  } catch (err: any) {
    console.error('[scholarships/match]', err?.message);
    return res.status(503).json({ error: 'Scholarships are not available right now. Please try again shortly.' });
  }
  const income = Math.max(0, Number(profile.familyMonthlyIncomePkr) || 0);
  const academicPct = Math.max(0, Number(profile.academicPct ?? profile.fscPct ?? profile.matricPct) || 0);
  const province = String(profile.province || profile.city || '').toLowerCase();
  const grade = String(profile.gradeLevel || profile.degreeLevel || '').toLowerCase();
  const matches = pool_.map((scholarship: any, index: number) => {
    const incomeLimit = Number(scholarship.max_family_income ?? scholarship.maxFamilyIncomePkr) || 0;
    const minAcademic = Number(scholarship.min_academic_pct ?? scholarship.minAcademicPct) || 0;
    const allowedProvinces = String(scholarship.province || 'Federal / All Provinces').toLowerCase();
    const levels = (scholarship.degree_levels || scholarship.eligibleGrades || []) as string[];
    const incomeFit = !incomeLimit || income <= incomeLimit;
    const academicFit = !minAcademic || academicPct >= minAcademic;
    const provinceFit = !province || allowedProvinces.includes('all provinces') || allowedProvinces.includes('federal') || allowedProvinces.includes(province);
    const levelFit = !grade || !levels.length || levels.some((level) => level.toLowerCase().includes(grade) || grade.includes(level.toLowerCase()));
    const eligibilityScore = (incomeFit ? 35 : 0) + (academicFit ? 30 : 0) + (provinceFit ? 20 : 0) + (levelFit ? 15 : 0);
    return {
      ...scholarship,
      id: scholarship.id || `scholarship-${index + 1}`,
      title: scholarship.title || scholarship.name,
      awardAmountPkr: scholarship.awardAmountPkr || scholarship.coverage,
      applicationUrl: scholarship.applicationUrl || scholarship.application_url,
      eligibilityScore,
      eligibility: eligibilityScore >= 80 ? 'Likely eligible' : eligibilityScore >= 50 ? 'Review requirements' : 'Not currently eligible',
      checks: { incomeFit, academicFit, provinceFit, levelFit },
    };
  }).sort((a, b) => b.eligibilityScore - a.eligibilityScore);
  res.json({ count: matches.length, data: matches });
});

const translateLimiter = rateLimit({ windowMs: 60 * 1000, max: 120, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many translation requests. Please slow down.' } });

// UI translation (English → Urdu) with a shared database cache, so every string
// is sent to the AI model only once for all users.
let translationCacheReady: Promise<void> | null = null;
function ensureTranslationCache(): Promise<void> {
  if (!translationCacheReady) {
    translationCacheReady = pool.query(`
      CREATE TABLE IF NOT EXISTS translation_cache (
        id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        source_text      TEXT        NOT NULL,
        source_language  VARCHAR(10) NOT NULL,
        target_language  VARCHAR(10) NOT NULL,
        translated_text  TEXT        NOT NULL,
        char_count       INTEGER     DEFAULT 0,
        created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE UNIQUE INDEX IF NOT EXISTS translation_cache_lookup ON translation_cache (source_text, source_language, target_language);
    `).then(() => undefined).catch((err) => { translationCacheReady = null; throw err; });
  }
  return translationCacheReady;
}

const URDU_PROMPT = `You translate the interface of NexStep, a career and education guidance website for students in Pakistan, from English into natural, simple Urdu (اردو script) as used in Pakistan.
Rules:
- Keep unchanged: NexStep, acronyms and exam/board names (MDCAT, ECAT, NET, NUST, FAST, HEC, IBCC, FBISE, BISE, PEC, NTS, TEVTA, NAVTTC, DAE, FSc, ICS, ICom, FA, BS, MS, CS, AI, IELTS, CSS, PKR, O-Levels, A-Levels), numbers, URLs, emails, and placeholders like {name} or %s.
- Short labels (buttons, menu items) must stay short.
- Return ONLY a JSON array of strings: same length and order as the input. No explanations.`;

async function translateToUrdu(texts: string[]): Promise<string[]> {
  const raw = await generateGeminiContent(`${URDU_PROMPT}\n\nInput:\n${JSON.stringify(texts)}`);
  const cleaned = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  const parsed = JSON.parse(cleaned);
  if (!Array.isArray(parsed) || parsed.length !== texts.length) throw new Error('Unexpected translation format');
  return parsed.map((t: unknown, i: number) => (typeof t === 'string' && t.trim() ? t : texts[i]));
}

app.post('/api/translate', translateLimiter, async (req, res) => {
  try {
    const { text, texts, targetLang = 'ur' } = req.body ?? {};
    const single = typeof text === 'string';
    const input: string[] = single ? [text] : Array.isArray(texts) ? texts : [];
    if (!input.length) return res.status(400).json({ error: 'text or texts array is required.' });
    if (input.length > 150) return res.status(400).json({ error: 'At most 150 strings per request.' });
    const clean = input.map((t) => String(t ?? '').slice(0, 1000));
    if (targetLang !== 'ur') return res.json(single ? { translatedText: clean[0] } : { translatedTexts: clean });

    await ensureTranslationCache().catch(() => {});
    const unique = [...new Set(clean.filter((t) => t.trim()))];
    const found = new Map<string, string>();
    try {
      const { rows } = await pool.query(
        `SELECT source_text, translated_text FROM translation_cache
          WHERE source_language = 'en' AND target_language = 'ur' AND source_text = ANY($1::text[])`, [unique]);
      for (const r of rows) found.set(r.source_text, r.translated_text);
    } catch { /* cache unavailable */ }

    const misses = unique.filter((t) => !found.has(t));
    let partial = false;
    if (misses.length) {
      if (!geminiEnabled()) { partial = true; console.warn('[translate] AI is not enabled — returning English.'); }
      else {
        for (let i = 0; i < misses.length; i += 40) {
          const chunk = misses.slice(i, i + 40);
          try {
            const out = await translateToUrdu(chunk);
            const vals: any[] = [];
            const rowsSql: string[] = [];
            chunk.forEach((src, j) => {
              found.set(src, out[j]);
              vals.push(src, out[j], src.length);
              rowsSql.push(`($${vals.length - 2}, 'en', 'ur', $${vals.length - 1}, $${vals.length})`);
            });
            await pool.query(
              `INSERT INTO translation_cache (source_text, source_language, target_language, translated_text, char_count)
               VALUES ${rowsSql.join(', ')} ON CONFLICT DO NOTHING`, vals).catch(() => {});
          } catch (err: any) {
            partial = true;
            console.warn('[translate] batch failed:', err?.code || '', String(err?.message || err).slice(0, 300));
            if (err?.code === 'AI_UNAVAILABLE') break;
          }
        }
      }
    }
    const result = clean.map((t) => found.get(t) ?? t);
    return res.json(single ? { translatedText: result[0], partial } : { translatedTexts: result, partial });
  } catch (err: any) {
    res.status(500).json({ error: 'Translation failed.' });
  }
});

// ══════════════════════════════════════════════════════════════════════════════
// SECTION 2 — Authenticated routes
// ══════════════════════════════════════════════════════════════════════════════
// `userRouter` authenticates every request it receives. Limit its mount to
// its actual resource prefixes so unknown public API URLs reach the JSON 404
// handler instead of incorrectly returning an authentication error.
const USER_ROUTE_PREFIX = /^\/(?:profile|bookmarks|applications|quiz-results|class-history|support-tickets)(?:\/|$)/;
app.use('/api', (req, res, next) => {
  if (USER_ROUTE_PREFIX.test(req.path)) return userRouter(req, res, next);
  return next();
});
app.use('/api/education', educationRouter);
app.use('/api/mentorship', mentorshipRouter);
app.use('/api/alerts', alertsRouter);
app.use('/api/mock-interviews', mockInterviewRouter);
app.use('/api/roadmap', roadmapRouter);
app.use('/api/interviews', interviewsRouter);
app.use('/api/conversations', conversationsRouter);
app.use('/api/mentor', mentorRouter);
// Scheduled scrapers of official sites (their changes land in the web import review queue).
app.use('/api/admin/live-sources', requireAdmin, liveDataAdminRouter);
// Admin web import: safe fetch of one official page + Gemini extraction + review queue.
app.use('/api/admin/web-import', requireAdmin, createWebImportRouter({ generate: (prompt) => generateGeminiContent(prompt, { fast: true }), geminiEnabled, limiter: aiLimiter }));
app.use('/api/ml', createMlPublicRouter());
app.use('/api/admin/question-bank', requireAdmin, createQuestionBankAdminRouter({ generate: (p) => generateGeminiContent(p, { fast: true }), geminiEnabled }));
app.use('/api/admin', adminRouter);

// Quick health-check for Gemini — hit GET /api/chat/test to verify the key works
/** Which Gemini connection is in use (no secrets). ?recheck=1 tries again (at most once a minute). */
let aiRecheckAt = 0;
app.get('/api/ai/status', requireAuth(), async (req, res) => {
  if (req.query.recheck && _GEMINI_KEY_PRESENT && Date.now() - aiRecheckAt > 60_000) {
    aiRecheckAt = Date.now();
    await probeAi(true);
  }
  res.json({ data: { ...AI_STATUS, keyType: _GEMINI_KEY_PRESENT ? (_IS_GCP_KEY ? 'vertex-express' : 'ai-studio') : null } });
});

app.get('/api/chat/test', requireAdmin, async (_req, res) => {
  if (!_GEMINI_KEY_PRESENT) return res.status(503).json({ ok: false, error: 'GEMINI_API_KEY not set in backend/.env' });
  try {
    const reply = await generateGeminiContent('Say "NexStep AI is working" and nothing else.');
    res.json({ ok: true, reply });
  } catch (err: any) {
    res.status(500).json({ ok: false, error: String(err.message), hint: 'Check your GEMINI_API_KEY, model access, and Gemini free-tier quota.' });
  }
});

app.post('/api/chat', requireAuth(), aiLimiter, aiQuota(), async (req, res) => {
  const { message, conversationId, language = 'en', profile: clientProfile, history = [] } = req.body;
  if (!message?.trim()) return res.status(400).json({ error: 'message is required.' });
  if (message.trim().length > 4000) return res.status(413).json({ error: 'message must be 4000 characters or fewer.' });

  // Check Gemini runtime status (will attempt Gemini if ready, otherwise uses NexStep Counselor Engine)
  const isGeminiReady = geminiEnabled();

  let conversation: any;
  try {
    conversation = conversationId ? await queryOne<any>(
      'SELECT id FROM ai_conversations WHERE id=$1 AND user_id=$2',
      [conversationId, req.user!.id]
    ) : null;
    if (conversationId && !conversation) return res.status(404).json({ error: 'Conversation not found.' });
    if (!conversation) {
      conversation = await queryOne<any>(
        'INSERT INTO ai_conversations (user_id, title) VALUES ($1,$2) RETURNING id',
        [req.user!.id, message.trim().slice(0, 80)]
      );
    }
  } catch (err: any) {
    console.error('[/api/chat] Conversation database error:', err.message);
    return res.status(503).json({ error: 'Conversation storage is temporarily unavailable.', code: 'DATABASE_UNAVAILABLE' });
  }

  try {
    const storedProfile = await queryOne<any>(
      `SELECT p.*, u.first_name, u.last_name, u.email
       FROM profiles p JOIN users u ON u.id=p.user_id WHERE p.user_id=$1`,
      [req.user!.id]
    );
    const storedSkills = await query<any>(
      'SELECT name, level, category FROM user_skills WHERE user_id=$1 ORDER BY created_at LIMIT 100',
      [req.user!.id]
    );
    const profile = storedProfile ? {
      name: `${storedProfile.first_name || ''} ${storedProfile.last_name || ''}`.trim(),
      city: storedProfile.city,
      province: storedProfile.province,
      gradeLevel: storedProfile.grade_level,
      preferredStream: storedProfile.preferred_stream,
      topRiasecCluster: storedProfile.top_riasec_cluster,
      targetCareer: storedProfile.target_career,
      goals: storedProfile.goals,
      budgetAnnualPkr: storedProfile.budget_annual_pkr,
      familyMonthlyIncomePkr: storedProfile.family_monthly_income_pkr,
      certifications: storedProfile.certifications || [],
      skills: storedSkills,
      marks: {
        matricPct: storedProfile.matric_pct,
        fscPct: storedProfile.fsc_pct,
        entryTestScore: storedProfile.entry_test_score,
      },
    } : clientProfile;

    const priorRows = await query<{ role: string; content: string }>(
      'SELECT role, content FROM ai_messages WHERE conversation_id=$1 ORDER BY created_at DESC LIMIT 8',
      [conversation.id]
    );
    const savedHistory = [...priorRows].reverse();

    await query(
      'INSERT INTO ai_messages (conversation_id, role, content) VALUES ($1,$2,$3)',
      [conversation.id, 'user', message.trim()]
    );

    let ctx = '';
    if (profile) {
      const p = profile;
      const marks = p.marks || {};
      const skills = Array.isArray(p.skills) && p.skills.length ? `Skills: ${p.skills.map((x: any) => (typeof x === 'string' ? x : x?.name)).filter(Boolean).join(', ')}.` : 'No skills listed yet.';
      const certs = Array.isArray(p.certifications) && p.certifications.length ? `Certifications: ${p.certifications.join(', ')}.` : '';
      const goals = p.goals ? `Goals: ${p.goals}.` : '';
      const targetCareer = p.targetCareer ? `Target Career: ${p.targetCareer}.` : '';
      ctx = `
══════════ CURRENT STUDENT PROFILE ══════════
Name:               ${p.name || 'Not provided'}
City / Province:    ${[p.city, p.province].filter(Boolean).join(', ') || 'Not provided'}
Grade Level:        ${p.gradeLevel || 'Not specified'}
Stream:             ${p.preferredStream || 'Not selected'}
Matric %:           ${marks.matricPct ?? 'N/A'}%
FSc %:              ${marks.fscPct ?? 'N/A'}%
Entry Test Score:   ${marks.entryTestScore ?? 'N/A'}
RIASEC Cluster:     ${p.topRiasecCluster || 'Not taken yet'}
${targetCareer}
${skills}
${certs}
${goals}
Budget (annual):    PKR ${Number(p.budgetAnnualPkr || 0).toLocaleString()}
Family Income/mo:   PKR ${Number(p.familyMonthlyIncomePkr || 0).toLocaleString()}
══════════════════════════════════════════════
Use this profile to give personalised, specific advice. Reference actual numbers.
If marks are low (<55%), emphasise DAE, TEVTA, and vocational paths encouragingly.
If RIASEC is not taken, recommend taking the quiz on NexStep.
`;
    }
    const clientHistory = Array.isArray(history) ? history.slice(-8) : [];
    const boundedHistory = (savedHistory.length ? savedHistory : clientHistory).slice(-8);
    const historyBlock = boundedHistory.length
      ? '\n══════════ RECENT CONVERSATION ══════════\n' +
        boundedHistory.map((m: any) => `${m.role === 'user' ? 'STUDENT' : 'NEXSTEP AI'}: ${String(m.content || '').slice(0, 4000)}`).join('\n') +
        '\n══════════════════════════════════════════\n'
      : '';
    const langInstruction = language === 'ur'
      ? 'IMPORTANT: Respond ENTIRELY in natural, fluent Urdu script (اردو). Do NOT use English sentences. Keep technical acronyms (MDCAT, ECAT, NUST, HEC, TEVTA, PEEF) in their original form.'
      : 'Respond in clear, friendly English. Be concise but thorough. Use bullet points for lists.';
    const fullPrompt = `${KNOWLEDGE_BASE_SYSTEM_PROMPT}\n${ctx}${historyBlock}\n${langInstruction}\n\nSTUDENT QUESTION: ${message.trim()}\n\nNEXSTEP AI ANSWER:`;
    let reply = '';
    let source = 'nexstep-counselor-engine';

    if (isGeminiReady) {
      try {
        reply = await generateGeminiContent(fullPrompt);
        if (reply?.trim()) {
          source = 'gemini';
        }
      } catch (gemErr: any) {
        console.warn(`  [AI Counselor] Live Gemini call notice: ${gemErr.message?.slice(0, 100)}. Falling back seamlessly to NexStep Expert Counselor Engine.`);
      }
    }

    if (!reply?.trim()) {
      reply = generateCounselingResponse(message, profile, boundedHistory, language);
      source = 'nexstep-counselor-engine';
    }

    await query(
      'INSERT INTO ai_messages (conversation_id, role, content) VALUES ($1,$2,$3)',
      [conversation.id, 'assistant', reply.trim()]
    );
    await query('UPDATE ai_conversations SET updated_at=NOW() WHERE id=$1', [conversation.id]);

    return res.json({
      success: true,
      reply: reply.trim(),
      message: reply.trim(),
      language,
      sources: [],
      conversationId: conversation.id,
      source,
    });
  } catch (err: any) {
    console.error('[/api/chat] Error handling chat message:', err.message);
    const fallbackReply = generateCounselingResponse(message, clientProfile || {}, history, language);
    return res.json({
      success: true,
      reply: fallbackReply,
      message: fallbackReply,
      language,
      sources: [],
      conversationId: conversation?.id || 'temp',
      source: 'nexstep-counselor-engine',
    });
  }
});

app.get('/api/analytics', requireAdmin, async (_req, res) => {
  const count = async (sql: string) => {
    try { const r = await pool.query(sql); return parseInt(r.rows[0]?.count || '0', 10); } catch { return 0; }
  };
  res.json({
    totalStudentsGuided: await count(`SELECT COUNT(*) FROM users u WHERE role = 'STUDENT' AND ${REAL_USER('u')}`),
    activeUniversitiesCount: await count('SELECT COUNT(*) FROM universities'),
    activeScholarshipsCount: await count('SELECT COUNT(*) FROM scholarships'),
    tevtaCoursesCount: await count('SELECT COUNT(*) FROM courses'),
    entryTestsCount: await count('SELECT COUNT(*) FROM entry_tests'),
  });
});

app.post('/api/interview/evaluate', requireAuth(), aiLimiter, requirePremium('Mock interview feedback'), aiQuota(), async (req, res) => {
  const { question, answer, category = 'General', difficulty = 'Medium', profile } = req.body || {};
  if (!question) return res.status(400).json({ error: 'question is required.' });
  if (typeof answer !== 'string' || answer.trim().length < 5)
    return res.status(400).json({ error: 'answer is required (min 5 chars).', isValid: false });
  // Without Gemini (off, quota, bad reply) the offline checker still scores the answer.
  const offline = () => res.json(evaluateAnswerOffline(String(question), answer, String(category)));
  try {
    if (!geminiEnabled()) return offline();
    const ctx = profile ? `CANDIDATE: ${profile.name}, ${profile.preferredStream}` : '';
    const prompt = `You are an expert interview coach for Pakistani students.\n${ctx}\nCategory: ${category}, Difficulty: ${difficulty}\nQuestion: "${question}"\nAnswer: "${answer}"\n\nReturn ONLY valid JSON (no markdown):\n{"score":<0-100>,"relevance":<0-100>,"clarity":<0-100>,"completeness":<0-100>,"strengths":["<s1>","<s2>"],"weaknesses":["<w1>","<w2>"],"feedback":"<2-3 sentences>","suggestedTopics":["<t1>","<t2>"],"improvedAnswer":"<one improvement>"}\n\nRules: 80-100=specific+examples, 60-79=adequate, 40-59=partial, 0-39=off-topic. Cap under-20-word answers at 55.`;
    const raw = (await generateGeminiContent(prompt)).trim()
      .replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```$/i, '').trim();
    let ev: any;
    try { ev = JSON.parse(raw); } catch { return offline(); }
    const score = Math.max(0, Math.min(100, Number(ev.score) || 0));
    res.json({
      score,
      relevance: Math.max(0, Math.min(100, Number(ev.relevance) || score)),
      clarity: Math.max(0, Math.min(100, Number(ev.clarity) || score)),
      completeness: Math.max(0, Math.min(100, Number(ev.completeness) || score)),
      strengths: Array.isArray(ev.strengths) ? ev.strengths.slice(0, 3) : ['Answer submitted'],
      weaknesses: Array.isArray(ev.weaknesses) ? ev.weaknesses.slice(0, 3) : ['Could not evaluate'],
      feedback: typeof ev.feedback === 'string' ? ev.feedback : 'Evaluation complete.',
      suggestedTopics: Array.isArray(ev.suggestedTopics) ? ev.suggestedTopics.slice(0, 3) : [],
      improvedAnswer: typeof ev.improvedAnswer === 'string' ? ev.improvedAnswer : '',
      isValid: true,
    });
  } catch (err: any) {
    console.error('[api]', 'Interview AI evaluation failed; using offline checker.', err?.message);
    return offline();
  }
});

app.post('/api/career/explain', requireAuth(), aiLimiter, aiQuota(), async (req, res) => {
  const { careerTitle, matchScore, factors, explanation, profile } = req.body || {};
  if (!careerTitle) return res.status(400).json({ error: 'careerTitle is required.' });
  // Without Gemini the explanation is built from the ranker's factors and the careers table.
  const offline = async () => {
    try { return res.json(await explainCareerOffline({ careerTitle: String(careerTitle), matchScore, factors, explanation, profile })); }
    catch (e: any) { console.error('[api]', 'Offline career explanation failed.', e?.message); return res.status(500).json({ error: 'Career explanation failed.' }); }
  };
  try {
    if (!geminiEnabled()) return offline();
    const prompt = `You are NexStep AI, career counselor for Pakistani students.\nStudent: ${profile?.name}, ${profile?.preferredStream}, Matric ${profile?.marks?.matricPct}%, FSc ${profile?.marks?.fscPct}%\nSkills: ${explanation?.matchingSkills?.join(', ') || 'none'}\nMissing: ${explanation?.missingSkills?.join(', ') || 'none'}\nCareer: ${careerTitle}, Score: ${matchScore}/100\nRIASEC: ${factors?.riasecScore}/30, Stream: ${factors?.streamScore}/25, Skills: ${factors?.skillsScore}/25, Marks: ${factors?.marksScore}/10, Demand: ${factors?.demandScore}/10\n\nReturn ONLY valid JSON:\n{"whyThisCareer":"<2-3 sentences>","personalStrengths":["<s1>","<s2>","<s3>"],"developmentAreas":["<d1>","<d2>"],"nextSteps":["<n1>","<n2>","<n3>"],"alternativeCareers":["<a1>","<a2>"],"pakistanSpecificAdvice":"<1-2 sentences>","estimatedTimeToEntry":"<e.g. 2-3 years after FSc>"}`;
    const raw = (await generateGeminiContent(prompt)).trim()
      .replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```$/i, '').trim();
    let result: any;
    try { result = JSON.parse(raw); } catch { return offline(); }
    res.json({
      whyThisCareer: result.whyThisCareer || '',
      personalStrengths: Array.isArray(result.personalStrengths) ? result.personalStrengths : [],
      developmentAreas: Array.isArray(result.developmentAreas) ? result.developmentAreas : [],
      nextSteps: Array.isArray(result.nextSteps) ? result.nextSteps : [],
      alternativeCareers: Array.isArray(result.alternativeCareers) ? result.alternativeCareers : [],
      pakistanSpecificAdvice: result.pakistanSpecificAdvice || '',
      estimatedTimeToEntry: result.estimatedTimeToEntry || '',
    });
  } catch (err: any) {
    console.error('[api]', 'Career AI explanation failed; using offline explanation.', err?.message);
    return offline();
  }
});

app.use('/api/feedback', feedbackRouter);
app.use('/api/contact', contactRouter);
app.use('/api/translate', translateLimiter, translationRouter);
app.use('/api', entryTestsRouter);
app.use('/api', publicDataRouter);
app.use('/api', usageRouter);

// Keep unknown API routes as JSON. This prevents the production SPA fallback
// from returning HTML to a client that expects an API response.
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API route not found.', code: 'API_NOT_FOUND' });
});

// ── Production static frontend (optional combined deploy) ─────────────────────
if (process.env.NODE_ENV === 'production') {
  const distPath = path.resolve(__dirname, '..', 'frontend', 'dist');
  if (fs.existsSync(distPath)) {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => res.sendFile(path.join(distPath, 'index.html')));
  }
}

// This must be registered after every route so errors from every router share
// the same safe response shape.
app.use((err: any, _req: any, res: any, _next: any) => {
  const isProd = process.env.NODE_ENV === 'production';
  console.error(`[${new Date().toISOString()}] Unhandled error:`, err.message);
  const status = Number(err.status || err.statusCode) || 500;
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'The request body is not valid JSON.', code: 'BAD_JSON' });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'The request is too large.', code: 'TOO_LARGE' });
  }
  res.status(status).json({
    error: isProd && status >= 500 ? 'An unexpected error occurred. Please try again.' : err.message || 'Internal server error',
    code: err.code || (status >= 500 ? 'INTERNAL_ERROR' : 'BAD_REQUEST'),
  });
});

// A stray rejected promise or thrown error outside a request should be logged, not silently lost.
process.on('unhandledRejection', (reason: any) => {
  console.error(`[${new Date().toISOString()}] Unhandled promise rejection:`, reason?.message || reason);
});

// The repo root (one level above backend/), where the website and APK scripts look for it.
const PORT_FILE = path.resolve(process.cwd(), '..', '.nexstep-port');

function listenOnFreePort(startPort: number, attemptsLeft = 20) {
  const server = app.listen(startPort, '0.0.0.0', () => {
    try { fs.writeFileSync(PORT_FILE, String(startPort)); } catch { /* proxy falls back to 3001 */ }
    if (startPort !== PORT) console.log(`  Port ${PORT} was busy, so this server is using ${startPort}.`);
    console.log(`\n  NexStep Backend running`);
    console.log(`  API: http://localhost:${startPort}`);
    console.log(`  Health: http://localhost:${startPort}/api/health`);
    console.log(`  Gemini test: http://localhost:${startPort}/api/chat/test`);
  if (!_GEMINI_KEY_PRESENT) {
    console.warn('\n  ⚠️  GEMINI_API_KEY is not set — AI features use the offline answers.');
    console.warn('  Get a free key at https://aistudio.google.com/apikey and add it to backend/.env\n');
  } else {
    console.log(`  AI: key found (${_IS_GCP_KEY ? 'Vertex AI express-mode style' : 'AI Studio style'}) — checking which Gemini model works…`);
    probeAi(true).catch(() => {});
  }
  startBackgroundScheduler(pool);
  });
  server.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE' && attemptsLeft > 1) {
      console.warn(`  Port ${startPort} is already in use. Trying ${startPort + 1}…`);
      listenOnFreePort(startPort + 1, attemptsLeft - 1);
      return;
    }
    console.error(err);
    process.exit(1);
  });
}

// On Vercel the platform runs the app as a serverless function (see api/index.js),
// so it must not open a port itself.
if (!process.env.VERCEL) listenOnFreePort(PORT);

export default app;
