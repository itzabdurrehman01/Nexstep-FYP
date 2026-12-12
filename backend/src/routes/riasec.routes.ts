/**
 * RIASEC interest-test API.
 *
 *   GET  /api/riasec/questions  — pack for a class + interest (Gemini when available)
 *   POST /api/riasec/generate   — force a fresh Gemini pack
 *   POST /api/riasec/score      — score Likert answers into a Holland code
 */
import { Router, Request, Response, NextFunction } from 'express';
import { optionalAuth, requireAuth } from './auth.middleware.js';
import { queryOne } from './db.js';
import { PSYCH_QUESTIONS, PSYCH_TRAITS, TECH_AREAS, publicTechnical, scorePsych, scoreTech, missingProfileAnswers } from '../data/profileQuestions.js';
import { predictFields, predictProba, profileFeatures, profileForestInfo, resultConfidence } from '../ml/profileForest.js';
import {
  buildRiasecPack,
  scoreRiasecAnswers,
  type RiasecQuestion,
} from '../services/riasecGemini.service.js';

export type RiasecAiDeps = {
  generate: (prompt: string) => Promise<string>;
  geminiEnabled: () => boolean;
  aiLimiter?: (req: Request, res: Response, next: NextFunction) => void;
  /** Counts the request against the user's daily AI allowance. */
  aiQuota?: (req: Request, res: Response, next: NextFunction) => void;
};

function readInt(value: unknown, fallback = 0) {
  const n = parseInt(String(value ?? ''), 10);
  return Number.isFinite(n) ? n : fallback;
}

async function resolveProfileContext(req: Request) {
  const q = req.query as Record<string, string>;
  const b = (req.body || {}) as Record<string, unknown>;
  let level = String(b.level ?? q.level ?? q.class ?? '').trim() || null;
  let stream = String(b.stream ?? q.stream ?? b.group ?? q.group ?? '').trim() || null;
  let interest = String(b.interest ?? q.interest ?? b.focus ?? q.focus ?? '').trim() || null;

  if (req.user?.id && (!level || !stream)) {
    try {
      const row = await queryOne<any>(
        `SELECT grade_level, preferred_stream, top_riasec_cluster
           FROM profiles WHERE user_id = $1`,
        [req.user.id],
      );
      if (row) {
        if (!level) level = row.grade_level || null;
        if (!stream) stream = row.preferred_stream || null;
        if (!interest && row.top_riasec_cluster) {
          const letter = String(row.top_riasec_cluster).toUpperCase().match(/[RIASEC]/)?.[0];
          if (letter) interest = letter;
        }
      }
    } catch {
      /* profile lookup is best-effort */
    }
  }

  return { level, stream, interest };
}

function publicQuestion(q: RiasecQuestion) {
  return {
    id: q.id,
    category: q.category,
    textEn: q.textEn,
    textUr: q.textUr,
  };
}

/** Parts 2 and 3 of the test: psychology (agree/disagree) and technical aptitude (one right answer; the key stays here). */
const PROFILE_SECTIONS = { psychology: PSYCH_QUESTIONS, technical: publicTechnical(), traits: PSYCH_TRAITS, areas: TECH_AREAS };

export function createRiasecRouter(deps: RiasecAiDeps) {
  const router = Router();
  const limit = deps.aiLimiter || ((_req, _res, next) => next());
  const quota = deps.aiQuota || ((_req, _res, next) => next());

  /** Personalized RIASEC statements for the student's class and interest. */
  router.get('/questions', optionalAuth(), async (req, res) => {
    try {
      const attempt = Math.max(0, readInt(req.query.attempt, 0));
      const countPerType = Math.min(8, Math.max(3, readInt(req.query.perType, 5)));
      const forceStatic = String(req.query.source || '').toLowerCase() === 'static'
        || String(req.query.ai || '1') === '0';
      const { level, stream, interest } = await resolveProfileContext(req);

      const pack = await buildRiasecPack(
        {
          userId: req.user?.id,
          attempt,
          level,
          stream,
          interest,
          countPerType,
        },
        {
          generate: deps.generate,
          aiEnabled: deps.geminiEnabled,
          preferAi: !forceStatic,
        },
      );

      res.json({
        count: pack.questions.length,
        personalized: true,
        source: pack.source,
        ai: pack.source === 'gemini',
        attempt: pack.attempt,
        level: pack.level,
        stream: pack.stream,
        interest: pack.interest,
        seed: pack.seed,
        data: pack.questions.map(publicQuestion),
        ...PROFILE_SECTIONS,
      });
    } catch (err: any) {
      console.error('[riasec/questions]', err?.message);
      res.status(500).json({ error: 'Could not load RIASEC questions.' });
    }
  });

  /** Force a Gemini-generated pack for a given class / interest. */
  router.post('/generate', requireAuth(), limit, quota, async (req, res) => {
    if (!deps.geminiEnabled()) {
      return res.status(503).json({
        error: 'AI features are currently unavailable.',
        code: 'AI_UNAVAILABLE',
        message: 'Configure GEMINI_API_KEY in backend/.env to enable AI question generation.',
      });
    }
    try {
      const attempt = Math.max(0, readInt(req.body?.attempt, 0));
      const countPerType = Math.min(8, Math.max(3, readInt(req.body?.perType, 5)));
      const ctx = await resolveProfileContext(req);
      const pack = await buildRiasecPack(
        {
          userId: req.user!.id,
          attempt,
          level: req.body?.level ?? ctx.level,
          stream: req.body?.stream ?? ctx.stream,
          interest: req.body?.interest ?? ctx.interest,
          countPerType,
        },
        {
          generate: deps.generate,
          aiEnabled: () => true,
          preferAi: true,
        },
      );

      if (pack.source !== 'gemini') {
        return res.status(503).json({
          error: 'Gemini could not generate a fresh pack. Static questions were prepared instead.',
          code: 'AI_FALLBACK',
          source: pack.source,
          count: pack.questions.length,
          data: pack.questions.map(publicQuestion),
        });
      }

      res.json({
        count: pack.questions.length,
        source: pack.source,
        ai: true,
        attempt: pack.attempt,
        level: pack.level,
        stream: pack.stream,
        interest: pack.interest,
        seed: pack.seed,
        data: pack.questions.map(publicQuestion),
        ...PROFILE_SECTIONS,
      });
    } catch (err: any) {
      console.error('[riasec/generate]', err?.message);
      res.status(500).json({ error: 'Could not generate RIASEC questions.' });
    }
  });

  /** Score answered questions into RIASEC percentages + Holland code. */
  router.post('/score', optionalAuth(), async (req, res) => {
    try {
      const answers = (req.body?.answers || {}) as Record<string, number>;
      const questions = Array.isArray(req.body?.questions) ? req.body.questions as RiasecQuestion[] : [];
      if (!questions.length) {
        return res.status(400).json({ error: 'questions array is required.' });
      }
      const result = scoreRiasecAnswers(answers, questions);
      res.json({
        data: {
          ...result,
          level: req.body?.level || null,
          stream: req.body?.stream || null,
          interest: req.body?.interest || null,
        },
      });
    } catch (err: any) {
      console.error('[riasec/score]', err?.message);
      res.status(500).json({ error: 'Could not score RIASEC answers.' });
    }
  });

  /**
   * Parts 2 and 3 of the test: scores the psychology and technical answers and runs the career-field model
   * (random forest on RIASEC + psychology + technical, src/ml/profileForest.ts) with the rules behind it.
   */
  router.post('/profile', optionalAuth(), (req, res) => {
    try {
      const { riasecPct = {}, psych = {}, tech = {} } = req.body || {};
      const letters = ['R', 'I', 'A', 'S', 'E', 'C'];
      if (!letters.every((l) => riasecPct?.[l] !== null && riasecPct?.[l] !== '' && Number.isFinite(Number(riasecPct?.[l])))) {
        return res.status(400).json({ error: 'riasecPct needs a 0-100 value for R, I, A, S, E and C.' });
      }
      const missing = missingProfileAnswers(psych, tech);
      if (missing.length) return res.status(400).json({ error: 'Please answer every psychology and technical question.', missing });
      const psychPct = scorePsych(psych);
      const techPct = scoreTech(tech);
      const riasec = Object.fromEntries(letters.map((l) => [l, Math.max(0, Math.min(100, Number(riasecPct[l])))]));
      const input = { riasecPct: riasec, psychPct, techPct };
      const { fields, model } = predictFields(input, 3);
      const proba = Object.fromEntries(Object.entries(predictProba(profileFeatures(input))).map(([k, v]) => [k, Math.round(v * 1000) / 1000]));
      const info = profileForestInfo();
      res.json({ data: { psychPct, techPct, fields, proba, model, confidence: resultConfidence(input, fields),
        method: `Random forest (${info.params.trees} trees) on O*NET 31.0 occupations; cross-validated accuracy ${Math.round(info.metrics.accuracy * 100)}%, right field in the top 3 ${Math.round(info.metrics.top3 * 100)}% of the time.` } });
    } catch (err: any) {
      console.error('[riasec/profile]', err?.message);
      res.status(500).json({ error: 'Could not score the psychology and technical parts.' });
    }
  });

  return router;
}
