import React, { useState } from 'react';
import { 
  HelpCircle, 
  MessageSquare, 
  Send, 
  CheckCircle2, 
  Bug, 
  Search,
  ChevronDown
} from 'lucide-react';
import { FaqAccordion } from '../faq/FaqAccordion.jsx';

export function HelpCenterTab({ lang = 'en', onNavigate }) {
  const [activeSubTab, setActiveSubTab] = useState('faq'); // 'faq', 'bug'
  const [bugDesc, setBugDesc] = useState('');
  const [bugSubmitted, setBugSubmitted] = useState(false);
  const [bugError, setBugError] = useState('');
  const [sending, setSending] = useState(false);

  // Saved on the server (support_tickets) so the team can reply by email.
  const handleBugSubmit = async (e) => {
    e.preventDefault();
    const message = bugDesc.trim();
    setBugSubmitted(false);
    if (message.length < 10) { setBugError('Describe the problem in at least 10 characters.'); return; }
    setBugError('');
    setSending(true);
    try {
      const res = await fetch('/api/support-tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ message, category: 'bug' }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not send your report.');
      setBugSubmitted(true);
      setBugDesc('');
    } catch (err) {
      setBugError(err.message || 'Could not send your report.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="ns-hero text-white rounded-3xl p-6 shadow-md flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500 text-slate-950 flex items-center justify-center font-bold">
            <HelpCircle className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">Help Center & Support Desk</h1>
            <p className="text-xs text-slate-400">NexStep AI platform assistance and technical support</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 bg-slate-800 p-1.5 rounded-xl text-xs font-semibold">
          <button
            onClick={() => setActiveSubTab('faq')}
            className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
              activeSubTab === 'faq' ? 'bg-emerald-500 text-white font-bold' : 'text-slate-300'
            }`}
          >
            FAQ
          </button>
          <button
            onClick={() => setActiveSubTab('bug')}
            className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
              activeSubTab === 'bug' ? 'bg-emerald-500 text-white font-bold' : 'text-slate-300'
            }`}
          >
            Report Bug
          </button>
        </div>
      </div>

      {activeSubTab === 'faq' ? (
        <FaqAccordion lang={lang} onNavigate={onNavigate} />
      ) : (
        <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4 shadow-xs max-w-xl">
          <h2 className="text-base font-bold text-slate-900">Report a Bug or Suggest Feature</h2>
          {bugSubmitted && (
            <div className="p-3 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Report sent. We saved it and will reply to your account email.</span>
            </div>
          )}

          <form onSubmit={handleBugSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Issue Description</label>
              <textarea
                rows="4"
                value={bugDesc}
                onChange={(e) => setBugDesc(e.target.value)}
                placeholder="Describe what went wrong or suggest an improvement..."
                className="w-full p-2.5 rounded-xl border border-slate-200 text-xs font-medium focus:outline-emerald-500"
                required
                maxLength={2000}
              ></textarea>
              {bugError && <p role="alert" className="mt-1 text-[11px] font-semibold text-red-600">{bugError}</p>}
            </div>
            <button type="submit" disabled={sending} className="px-5 py-2.5 rounded-xl bg-emerald-600 text-white font-bold text-xs cursor-pointer hover:bg-emerald-700 disabled:opacity-60">
              {sending ? 'Sending…' : 'Submit Feedback'}
            </button>
          </form>
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-slate-900 dark:text-white">{lang === 'ur' ? 'جواب نہیں ملا؟' : "Didn't find your answer?"}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">{lang === 'ur' ? 'ہماری ٹیم کو پیغام بھیجیں، ہم آپ کی ای میل پر جواب دیں گے۔' : 'Send our team a message and we will reply to your email.'}</p>
        </div>
        <button type="button" onClick={() => onNavigate?.('contact')} className="h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium cursor-pointer">{lang === 'ur' ? 'رابطہ کریں' : 'Contact us'}</button>
      </div>
    </div>
  );
}

export default HelpCenterTab;

