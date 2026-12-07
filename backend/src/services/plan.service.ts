/**
 * plan.service.ts — which plan a user is on (Free or Premium) and what each plan allows.
 * A user is Premium while they have an ACTIVE subscription to a paid plan
 * that has not expired. Expired subscriptions are closed here as well.
 *
 * AI use is counted per user per day (Pakistan time). The scope document budgets the
 * free Gemini tier (about 10,000 requests a day for the whole platform) and asks for
 * per-user limits to stay inside it, so every AI request goes through takeAiRequest().
 */
import type { Request, Response, NextFunction } from 'express';
import { pool, query, queryOne } from '../routes/db.js';

export interface UserPlan {
  tier: 'free' | 'premium';
  planSlug: string;
  planName: string;
  expiresAt: string | null;
}

export const FREE_LIMITS = {
  careerMatches: 3,          // Career AI: matches shown
  skillPlanSkills: 3,        // Skill Gap: missing skills with a learning plan
};

/** AI requests a day (chat, career explanations, interview feedback, AI quiz insights). */
export const AI_DAILY_LIMITS = {
  free: Number(process.env.AI_DAILY_LIMIT_FREE) || 20,
  premium: Number(process.env.AI_DAILY_LIMIT_PREMIUM) || 200,
};

export async function getUserPlan(userId: string): Promise<UserPlan> {
  await query(
    `UPDATE subscriptions SET status = 'EXPIRED', updated_at = NOW()
      WHERE user_id = $1 AND status = 'ACTIVE' AND expires_at IS NOT NULL AND expires_at < NOW()`, [userId],
  ).catch(() => {});
  const row = await queryOne<any>(
    `SELECT p.slug, p.name, p.price_pkr, s.expires_at
       FROM subscriptions s JOIN plans p ON p.id = s.plan_id
      WHERE s.user_id = $1 AND s.status = 'ACTIVE' AND (s.expires_at IS NULL OR s.expires_at > NOW())
      ORDER BY p.price_pkr DESC, s.created_at DESC LIMIT 1`, [userId],
  ).catch(() => null);
  if (row && Number(row.price_pkr) > 0) {
    return { tier: 'premium', planSlug: row.slug, planName: row.name, expiresAt: row.expires_at };
  }
  return { tier: 'free', planSlug: 'free', planName: 'Free', expiresAt: null };
}

export const isPremium = async (userId: string) => (await getUserPlan(userId)).tier === 'premium';

// ── Daily AI allowance ───────────────────────────────────────────────────────

let usageReady: Promise<void> | null = null;
function ensureAiUsageSchema() {
  if (!usageReady) {
    usageReady = pool.query(`
      CREATE TABLE IF NOT EXISTS ai_usage_daily (
        user_id  UUID    NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        day      DATE    NOT NULL,
        requests INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (user_id, day)
      );
    `).then(() => undefined).catch((err) => { usageReady = null; throw err; });
  }
  return usageReady;
}

const TODAY_PK = `(NOW() AT TIME ZONE 'Asia/Karachi')::date`;

/** Next midnight in Pakistan, as an ISO time. */
function resetsAt() {
  const pk = new Date(Date.now() + 5 * 3600_000);
  pk.setUTCHours(24, 0, 0, 0);
  return new Date(pk.getTime() - 5 * 3600_000).toISOString();
}

async function dailyLimitFor(userId: string, role?: string) {
  // Mentors and admins use AI to help students; give them the Premium allowance.
  if (role && role !== 'STUDENT') return { tier: 'premium' as const, limit: AI_DAILY_LIMITS.premium };
  const plan = await getUserPlan(userId);
  return { tier: plan.tier, limit: AI_DAILY_LIMITS[plan.tier] };
}

export interface AiUsage { tier: 'free' | 'premium'; used: number; limit: number; remaining: number; resetsAt: string }

export async function getAiUsage(userId: string, role?: string): Promise<AiUsage> {
  await ensureAiUsageSchema();
  const { tier, limit } = await dailyLimitFor(userId, role);
  const row = await queryOne<any>(`SELECT requests FROM ai_usage_daily WHERE user_id = $1 AND day = ${TODAY_PK}`, [userId]);
  const used = Number(row?.requests || 0);
  return { tier, used, limit, remaining: Math.max(0, limit - used), resetsAt: resetsAt() };
}

/**
 * Uses one AI request from today's allowance. The check and the count happen in one
 * statement, so parallel requests cannot go over the limit.
 */
export async function takeAiRequest(userId: string, role?: string): Promise<AiUsage & { allowed: boolean }> {
  await ensureAiUsageSchema();
  const { tier, limit } = await dailyLimitFor(userId, role);
  const row = await queryOne<any>(`
    INSERT INTO ai_usage_daily (user_id, day, requests) VALUES ($1, ${TODAY_PK}, 1)
    ON CONFLICT (user_id, day) DO UPDATE SET requests = ai_usage_daily.requests + 1
      WHERE ai_usage_daily.requests < $2
    RETURNING requests`, [userId, limit]);
  if (!row) return { tier, used: limit, limit, remaining: 0, resetsAt: resetsAt(), allowed: false };
  const used = Number(row.requests);
  return { tier, used, limit, remaining: Math.max(0, limit - used), resetsAt: resetsAt(), allowed: true };
}

/** Express middleware: needs req.user (put it after requireAuth). Answers 429 when today's AI allowance is used up. */
export function aiQuota() {
  return async (req: Request, res: Response, next: NextFunction) => {
    const user = (req as any).user;
    if (!user?.id) return res.status(401).json({ error: 'Sign in to use AI features.' });
    try {
      const usage = await takeAiRequest(user.id, user.role);
      res.setHeader('X-AI-Limit', String(usage.limit));
      res.setHeader('X-AI-Remaining', String(usage.remaining));
      if (!usage.allowed) {
        const premium = usage.tier === 'premium';
        return res.status(429).json({
          error: premium
            ? `You have used all ${usage.limit} AI requests for today. They reset at midnight (Pakistan time).`
            : `The Free plan includes ${usage.limit} AI requests a day and you have used them all. They reset at midnight (Pakistan time), or upgrade to Premium for ${AI_DAILY_LIMITS.premium} a day.`,
          code: 'AI_DAILY_LIMIT',
          usage,
        });
      }
      (req as any).aiUsage = usage;
      next();
    } catch (err: any) {
      console.error('[ai quota]', err?.message);
      res.status(503).json({ error: 'Could not check your AI allowance. Please try again.' });
    }
  };
}

/** Express middleware: Premium only (mentors and admins pass). */
export function requirePremium(feature: string) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const user = (req as any).user;
    if (!user?.id) return res.status(401).json({ error: 'Sign in first.' });
    if (user.role && user.role !== 'STUDENT') return next();
    if (await isPremium(user.id)) return next();
    res.status(402).json({ error: `${feature} is a Premium feature. Upgrade to Premium to use it.`, code: 'PREMIUM_REQUIRED' });
  };
}
