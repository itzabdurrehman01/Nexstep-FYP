import React, { useState } from 'react';
import {
  Compass, Sparkles, Target, GraduationCap, Users, CalendarClock, Mic, ShieldCheck, ArrowRight, Building2, Lock, FileText, Cookie,
  Mail, Send, Loader2, CheckCircle2,
} from 'lucide-react';
import { emailProblem, nameProblem } from '../../auth/accountRules.js';

const wrap = 'lp-container max-w-4xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-12';
const h1 = 'text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 dark:text-white';
const h2 = 'text-xl font-semibold text-slate-900 dark:text-white';
const p = 'text-base leading-relaxed text-slate-600 dark:text-slate-300';
const card = 'rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5';

function PageHead({ icon: Icon, eyebrow, title, intro }) {
  return (
    <header className="space-y-4">
      <p className="inline-flex items-center gap-2 text-sm font-medium text-emerald-700 dark:text-emerald-400"><Icon className="w-4 h-4" aria-hidden="true" />{eyebrow}</p>
      <h1 className={h1}>{title}</h1>
      {intro && <p className={`${p} max-w-2xl`}>{intro}</p>}
    </header>
  );
}

const FEATURES = [
  { icon: Compass, title: 'Guidance for every class', text: 'Pages and advice change with your level — Class 8, Matric, Inter, DAE or university.' },
  { icon: Sparkles, title: 'Career AI', text: 'Careers ranked against your interests, group, skills and marks, with the reasons explained.' },
  { icon: Target, title: 'Skill Gap', text: 'See which skills a career needs, which you already have and how to learn the rest.' },
  { icon: Building2, title: 'Universities & scholarships', text: 'Explore institutions and funding added and checked by our team.' },
  { icon: Users, title: 'Real mentors', text: 'An admin assigns you a mentor. Book sessions and get your mock interviews scored.' },
  { icon: CalendarClock, title: 'Alerts that matter', text: 'Set reminders for exams, admissions and deadlines and get notified on time.' },
  { icon: Mic, title: 'Voice & Urdu', text: 'Use the whole portal in English or Urdu and practise speaking with the voice tools.' },
  { icon: ShieldCheck, title: 'Your data stays yours', text: 'Sign in securely with Google or email. Voice answers are kept as text only and shared only with your own mentor.' },
];

/** Public "About us" page — no sign-in needed. */
export function AboutPage({ onNavigate }) {
  return (
    <div className={wrap}>
      <PageHead icon={Compass} eyebrow="About NexStep" title="Helping Pakistani students choose their next step with confidence"
        intro="NexStep is a career and education guidance platform for students from Class 8 to university, including DAE and technical students. It brings interest assessment, career matching, mentors and planning tools together in one place, in English and Urdu." />

      <section className="space-y-4">
        <h2 className={h2}>Why we built it</h2>
        <p className={p}>Choosing a group after Matric, an Inter stream or a university degree is one of the biggest decisions a student makes, and good guidance is hard to find — especially outside big cities. NexStep gives every student a clear, personal starting point: what suits them, what the path looks like and what to do next.</p>
      </section>

      <section className="space-y-4">
        <h2 className={h2}>What you can do</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <div key={title} className={`${card} flex gap-3`}>
              <span className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0"><Icon className="w-5 h-5" aria-hidden="true" /></span>
              <div><p className="text-sm font-semibold text-slate-900 dark:text-white">{title}</p><p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{text}</p></div>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className={h2}>How it works</h2>
        <ol className="grid sm:grid-cols-3 gap-4">
          {[['Tell us about you', 'Pick your class, group and interests, and take the interest quiz.'], ['Get your matches', 'Career AI ranks careers for you and Skill Gap shows what to learn.'], ['Plan and act', 'Set alerts, talk to your mentor and track your progress.']].map(([t, d], i) => (
            <li key={t} className={card}><span className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">Step {i + 1}</span><p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">{t}</p><p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{d}</p></li>
          ))}
        </ol>
      </section>

      <section className={`${card} space-y-2`}>
        <h2 className={`${h2} inline-flex items-center gap-2`}><GraduationCap className="w-5 h-5 text-emerald-600" aria-hidden="true" />The team</h2>
        <p className={p}>NexStep is a Final Year Project at Air University, Islamabad, built by <span data-no-translate>Muhammad Abdur Rehman, Areej Fatima and Faria Ahmed</span>.</p>
      </section>

      <section className="flex flex-wrap gap-3">
        <button type="button" onClick={() => onNavigate?.('auth')} className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium cursor-pointer">Get started free <ArrowRight className="w-4 h-4" /></button>
        <button type="button" onClick={() => onNavigate?.('contact')} className="inline-flex items-center gap-2 h-11 px-5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"><Mail className="w-4 h-4" />Contact us</button>
        <button type="button" onClick={() => onNavigate?.('helpCenter')} className="inline-flex items-center gap-2 h-11 px-5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">Help centre</button>
      </section>
    </div>
  );
}

function Section({ title, children, id }) {
  return <section id={id} className="space-y-3"><h2 className={h2}>{title}</h2><div className={`${p} space-y-3`}>{children}</div></section>;
}
const LIST = 'list-disc ps-5 space-y-1.5';

/** Public privacy page (includes cookies). */
export function PrivacyPage({ onNavigate }) {
  return (
    <div className={wrap}>
      <PageHead icon={Lock} eyebrow="Privacy" title="How NexStep handles your information" intro="This page explains, in plain words, what we store and why. Last updated December 2026." />
      <Section title="Signing in">
        <p>Sign-in is handled by Clerk. If you sign in with Google, we receive your name, email address and profile photo from your Google account so your profile is filled in for you. We never see your Google password.</p>
      </Section>
      <Section title="What we store">
        <ul className={LIST}>
          <li>Your profile: name, email, photo, class or level, group, city, marks, skills and goals you enter.</li>
          <li>Interest quiz results, saved careers, calendar alerts and your notification and display preferences.</li>
          <li>Mentor sessions and mock interviews. When you answer out loud, your speech is turned into text and only the text is saved — no audio is recorded, stored, played back or downloaded.</li>
          <li>Payment submissions: plan, amount, transaction ID, the name and number you paid from and the payment slip you upload. We do not store card or bank passwords or PINs.</li>
          <li>Messages you send through the Contact us form.</li>
        </ul>
      </Section>
      <Section title="Who can see it">
        <ul className={LIST}>
          <li>Your assigned mentor can see your basic profile, your session requests and the mock interviews you send them.</li>
          <li>NexStep administrators can see account and payment details to run the service, verify payments and help with support.</li>
          <li>When AI features are switched on, the text of your question is sent to Google's Gemini service to create an answer.</li>
          <li>We do not sell your information.</li>
        </ul>
      </Section>
      <Section title="Cookies and local storage" id="cookies">
        <p>We use a sign-in cookie from Clerk to keep you signed in, and a separate cookie for administrator sign-in. Your browser also keeps small settings on your device, such as theme, language and which notifications you have already seen. You can clear them from your browser settings at any time.</p>
      </Section>
      <Section title="Your choices">
        <ul className={LIST}>
          <li>Edit your profile and preferences any time in Settings.</li>
          <li>Turn email, pop-up and browser notifications on or off in Settings → Preferences.</li>
          <li>To delete your account or ask a question about your data, send us a message from the Contact us page.</li>
        </ul>
      </Section>
      <button type="button" onClick={() => onNavigate?.('contact')} className="inline-flex items-center gap-2 h-11 px-5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"><Mail className="w-4 h-4" />Contact us</button>
    </div>
  );
}

/** Public terms of use page. */
export function TermsPage({ onNavigate }) {
  return (
    <div className={wrap}>
      <PageHead icon={FileText} eyebrow="Terms of use" title="Using NexStep" intro="By creating an account you agree to these terms. Last updated December 2026." />
      <Section title="Guidance, not guarantees">
        <p>Career matches, skill plans and other suggestions are guidance based on the information you give and the data we hold. They do not guarantee admission, scholarships, jobs or results. Always confirm dates, fees and requirements with the official institution.</p>
      </Section>
      <Section title="Your account">
        <ul className={LIST}>
          <li>Give accurate information and keep your sign-in secure.</li>
          <li>Be respectful in the community and with mentors. Do not post anything harmful, misleading or someone else's private information.</li>
          <li>We may suspend accounts that misuse the platform.</li>
        </ul>
      </Section>
      <Section title="Premium and payments">
        <ul className={LIST}>
          <li>Premium is paid by JazzCash, Easypaisa or bank transfer to the account shown on the Plans page.</li>
          <li>Send the transaction ID and the payment slip from the Plans page. Premium starts only after an administrator checks and approves them; if the payment cannot be confirmed, the request is rejected. Submitting a false transaction ID or slip may lead to the account being suspended.</li>
          <li>Paying again before your plan ends adds the new period to your remaining time.</li>
          <li>For questions about a payment, send us a message from the Contact us page.</li>
        </ul>
      </Section>
      <Section title="Mentors">
        <p>Mentors are volunteers or professionals assigned by NexStep administrators. Their advice is their own opinion. Sessions can be cancelled by either side.</p>
      </Section>
      <Section title="Changes">
        <p>We may update these terms as NexStep grows. The date at the top shows the latest version.</p>
      </Section>
      <button type="button" onClick={() => onNavigate?.('privacy')} className="inline-flex items-center gap-2 h-11 px-5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"><Cookie className="w-4 h-4" />Read the privacy page</button>
    </div>
  );
}

function FieldError({ text }) {
  return text ? <p className="text-xs text-red-600 dark:text-red-400" role="alert">{text}</p> : null;
}

/** Public "Contact us" page: the form emails the NexStep team. */
export function ContactPage({ onNavigate, profile }) {
  const fullName = [profile?.firstName, profile?.lastName].filter(Boolean).join(' ') || profile?.name || '';
  const [form, setForm] = useState({ name: fullName, email: profile?.email || '', subject: '', message: '', website: '' });
  const [touched, setTouched] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const problems = {
    name: nameProblem(form.name, 'Name'),
    email: emailProblem(form.email, { anyProvider: true }),
    subject: form.subject.trim().length < 3 ? 'Add a short subject (at least 3 characters).' : null,
    message: form.message.trim().length < 10 ? 'Write your message (at least 10 characters).' : null,
  };
  const show = (k) => touched[k] && problems[k];

  const submit = async (e) => {
    e.preventDefault();
    setTouched({ name: true, email: true, subject: true, message: true });
    if (Object.values(problems).some(Boolean)) return;
    setBusy(true); setError('');
    try {
      const res = await fetch('/api/contact', {
        method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, name: form.name.trim(), email: form.email.trim(), subject: form.subject.trim(), message: form.message.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setError(data.error || 'Your message could not be sent. Please try again.'); return; }
      setSent(true);
    } catch {
      setError('Your message could not be sent. Check your connection and try again.');
    } finally { setBusy(false); }
  };

  const input = 'w-full rounded-xl border bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500/30';
  const border = (k) => (show(k) ? 'border-red-400 dark:border-red-500' : 'border-slate-200 dark:border-slate-700');

  return (
    <div className={wrap}>
      <PageHead icon={Mail} eyebrow="Contact us" title="Send the NexStep team a message"
        intro="Questions about your account, a payment, a mentor or your data? Write to us here and we will reply to your email." />
      {sent ? (
        <section className={`${card} text-center space-y-3 py-10`}>
          <CheckCircle2 className="w-10 h-10 mx-auto text-emerald-600" aria-hidden="true" />
          <h2 className={h2}>Message sent</h2>
          <p className={p}>Thank you. We will reply to <strong data-no-translate>{form.email.trim()}</strong>.</p>
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            <button type="button" onClick={() => { setSent(false); setForm((f) => ({ ...f, subject: '', message: '' })); setTouched({}); }} className="inline-flex items-center gap-2 h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">Send another message</button>
            <button type="button" onClick={() => onNavigate?.('helpCenter')} className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium cursor-pointer">Help centre</button>
          </div>
        </section>
      ) : (
        <form onSubmit={submit} noValidate className={`${card} space-y-4`}>
          <div className="grid sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5"><span className="text-xs font-medium text-slate-600 dark:text-slate-300">Your name</span>
              <input value={form.name} onChange={(e) => set('name', e.target.value)} onBlur={() => setTouched((t) => ({ ...t, name: true }))} maxLength={50} autoComplete="name" aria-invalid={!!show('name')} className={`${input} ${border('name')}`} />
              <FieldError text={show('name')} /></label>
            <label className="block space-y-1.5"><span className="text-xs font-medium text-slate-600 dark:text-slate-300">Your email</span>
              <input type="email" value={form.email} onChange={(e) => set('email', e.target.value)} onBlur={() => setTouched((t) => ({ ...t, email: true }))} maxLength={254} autoComplete="email" aria-invalid={!!show('email')} className={`${input} ${border('email')}`} />
              <FieldError text={show('email')} /></label>
          </div>
          <label className="block space-y-1.5"><span className="text-xs font-medium text-slate-600 dark:text-slate-300">Subject</span>
            <input value={form.subject} onChange={(e) => set('subject', e.target.value)} onBlur={() => setTouched((t) => ({ ...t, subject: true }))} maxLength={150} placeholder="e.g. Question about my Premium payment" aria-invalid={!!show('subject')} className={`${input} ${border('subject')}`} />
            <FieldError text={show('subject')} /></label>
          <label className="block space-y-1.5"><span className="text-xs font-medium text-slate-600 dark:text-slate-300">Message</span>
            <textarea rows={6} value={form.message} onChange={(e) => set('message', e.target.value)} onBlur={() => setTouched((t) => ({ ...t, message: true }))} maxLength={5000} aria-invalid={!!show('message')} className={`${input} ${border('message')} resize-y`} />
            <span className="flex justify-between gap-2"><FieldError text={show('message')} /><span className="ms-auto text-[11px] text-slate-400">{form.message.length}/5000</span></span></label>
          {/* hidden from people; bots that fill it in are ignored */}
          <input type="text" name="website" value={form.website} onChange={(e) => set('website', e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
          {error && <p role="alert" className="rounded-xl bg-red-50 dark:bg-red-950/40 px-3 py-2 text-sm text-red-700 dark:text-red-300">{error}</p>}
          <button type="submit" disabled={busy} className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-medium cursor-pointer">
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />} Send message
          </button>
        </form>
      )}
    </div>
  );
}

export default AboutPage;
