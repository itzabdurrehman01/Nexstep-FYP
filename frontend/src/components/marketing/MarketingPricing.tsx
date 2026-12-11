import { useEffect, useMemo, useState } from 'react';
import { Check } from 'lucide-react';

/** A plan as the API stores it — the same rows the payment page and the mobile app use. */
export interface Plan { id: string; slug: string; name: string; description?: string; price_pkr: number; billing_period: string; features?: string[] }

const rs = (n: number) => `PKR ${Number(n).toLocaleString('en-PK')}`;

/** Live plans from /api/payments/plans (admins set prices in the admin portal). */
export function usePlans() {
  const [plans, setPlans] = useState<Plan[] | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let alive = true;
    fetch('/api/payments/plans')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d) => { if (alive) setPlans(Array.isArray(d?.data) ? d.data : []); })
      .catch(() => { if (alive) { setPlans([]); setError(true); } });
    return () => { alive = false; };
  }, []);
  return { plans, error };
}

export function MarketingPricing({ onNavigate }: { onNavigate: (tab: string) => void }) {
  const { plans, error } = usePlans();
  const [annual, setAnnual] = useState(true);

  const free = plans?.find((p) => Number(p.price_pkr) === 0);
  const monthly = plans?.find((p) => Number(p.price_pkr) > 0 && p.billing_period === 'MONTHLY');
  const yearly = plans?.find((p) => Number(p.price_pkr) > 0 && p.billing_period === 'ANNUAL');
  const saving = monthly && yearly ? Math.round((1 - yearly.price_pkr / (monthly.price_pkr * 12)) * 100) : 0;
  const paid = (annual ? yearly : monthly) || monthly || yearly;
  const cards = useMemo(() => [free, paid].filter(Boolean) as Plan[], [free, paid]);

  return (
    <section className="lp-section lp-section-alt" id="pricing">
      <div className="lp-container">
        <div className="lp-section-head">
          <span className="lp-eyebrow">Pricing</span>
          <h2>Start free, upgrade when you need more</h2>
          <p>The same plans and prices as on the payment page.</p>
        </div>
        {monthly && yearly && (
          <div className="lp-toggle" role="tablist" aria-label="Billing period">
            <button type="button" role="tab" aria-selected={!annual} onClick={() => setAnnual(false)} className={!annual ? 'is-active' : ''}>Monthly</button>
            <button type="button" role="tab" aria-selected={annual} onClick={() => setAnnual(true)} className={annual ? 'is-active' : ''}>Yearly {saving > 0 && <small>Save {saving}%</small>}</button>
          </div>
        )}
        {plans === null ? <p className="text-sm" style={{ color: 'var(--ns-text-muted)' }}>Loading plans…</p>
          : cards.length === 0 ? (
            <p className="text-sm" style={{ color: 'var(--ns-text-muted)' }}>
              {error ? 'Plans could not be loaded right now.' : 'No plans are available yet.'}{' '}
              <button type="button" className="lp2-link" onClick={() => onNavigate('pricing')}>Open the pricing page</button>
            </p>
          ) : (
            <div className="lp-price-grid" style={{ gridTemplateColumns: cards.length === 2 ? 'repeat(auto-fit, minmax(280px, 1fr))' : undefined }}>
              {cards.map((plan) => {
                const isPaid = Number(plan.price_pkr) > 0;
                return (
                  <article key={plan.id} className={`lp-price ${isPaid ? 'is-featured' : ''}`}>
                    <div className="lp-price-top">
                      <h3>{plan.name}</h3>
                      {isPaid && plan.billing_period === 'ANNUAL' && saving > 0 && <span className="lp-badge">Save {saving}%</span>}
                    </div>
                    {plan.description && <p>{plan.description}</p>}
                    <div className="lp-price-amount">
                      <strong>{isPaid ? rs(plan.price_pkr) : 'Free'}</strong>
                      {isPaid && <span>{plan.billing_period === 'ANNUAL' ? '/ year' : '/ month'}</span>}
                    </div>
                    <ul>{(plan.features || []).map((feature) => <li key={feature}><Check className="h-4 w-4" strokeWidth={2} />{feature}</li>)}</ul>
                    <button type="button" className={isPaid ? 'ns-btn-solid' : 'ns-btn-outline'} onClick={() => onNavigate(isPaid ? 'pricing' : 'auth')}>
                      {isPaid ? `Choose ${plan.name.replace(/\s*\((monthly|yearly)\)/i, '')}` : 'Get started free'}
                    </button>
                  </article>
                );
              })}
            </div>
          )}
        <p className="text-sm mt-6" style={{ color: 'var(--ns-text-muted)' }}>
          Schools and colleges guiding whole classes: <button type="button" className="lp2-link" onClick={() => onNavigate('contact')}>contact us</button>.
        </p>
      </div>
    </section>
  );
}
