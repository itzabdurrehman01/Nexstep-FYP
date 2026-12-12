/**
 * contact.routes.ts — the Contact Us form (website and app).
 *
 *   POST /api/contact   { name, email, subject, message }
 *
 * Emails the team (CONTACT_TO, else SMTP_USER; Ethereal test inbox in
 * development) with Reply-To set to the sender, and keeps a copy in
 * contact_messages so nothing is lost if email is down.
 */
import { Router, Request, Response } from 'express';
import { pool, query } from './db.js';
import { optionalAuth } from './auth.middleware.js';
import { sendContactEmail } from './email.service.js';
import { emailProblem, nameProblem } from '../utils/accountValidation.js';

export const contactRouter = Router();

let ready: Promise<unknown> | null = null;
const ensureSchema = () => (ready ??= pool.query(`
  CREATE TABLE IF NOT EXISTS contact_messages (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    UUID REFERENCES users(id) ON DELETE SET NULL,
    name       VARCHAR(100) NOT NULL,
    email      VARCHAR(254) NOT NULL,
    subject    VARCHAR(150) NOT NULL,
    message    TEXT NOT NULL,
    emailed    BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );
  CREATE INDEX IF NOT EXISTS idx_contact_messages_created ON contact_messages(created_at DESC);
`).catch((err) => { ready = null; throw err; }));

// at most 5 messages per hour from one address (IP)
const recent = new Map<string, number[]>();
function limited(key: string) {
  const now = Date.now();
  const list = (recent.get(key) || []).filter((t) => now - t < 60 * 60 * 1000);
  if (list.length >= 5) { recent.set(key, list); return true; }
  list.push(now);
  recent.set(key, list);
  return false;
}

const text = (v: unknown, max: number) => String(v ?? '').replace(/\r\n/g, '\n').trim().slice(0, max);

contactRouter.post('/', optionalAuth(), async (req: Request, res: Response) => {
  const name = text(req.body?.name, 100);
  const email = text(req.body?.email, 254).toLowerCase();
  const subject = text(req.body?.subject, 150);
  const message = text(req.body?.message, 5000);
  const website = text(req.body?.website, 200); // hidden field: bots fill it in

  const problem = nameProblem(name, 'Name') || emailProblem(email, { anyProvider: true })
    || (subject.length < 3 ? 'Add a short subject (at least 3 characters).' : null)
    || (message.length < 10 ? 'Write your message (at least 10 characters).' : null);
  if (problem) return res.status(400).json({ error: problem });
  if (website) return res.json({ success: true }); // quietly drop spam

  if (limited(req.ip || 'unknown')) return res.status(429).json({ error: 'You have sent several messages already. Please wait an hour and try again.' });

  try {
    await ensureSchema();
    const [row] = await query<any>(
      `INSERT INTO contact_messages (user_id, name, email, subject, message) VALUES ($1,$2,$3,$4,$5) RETURNING id`,
      [req.user?.id ?? null, name, email, subject, message]);
    let emailed = false;
    try {
      await sendContactEmail({ name, email, subject, message, userId: req.user?.id ?? null });
      emailed = true;
      await query(`UPDATE contact_messages SET emailed = TRUE WHERE id = $1`, [row.id]);
    } catch (err: any) {
      console.warn('[contact] email failed:', err?.message);
    }
    res.status(201).json({ success: true, emailed });
  } catch (err: any) {
    console.error('[contact] save failed:', err?.message);
    res.status(500).json({ error: 'Your message could not be sent right now. Please try again later.' });
  }
});
