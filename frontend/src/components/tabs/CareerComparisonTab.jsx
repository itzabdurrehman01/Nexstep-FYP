import React from 'react';
import { Loader2 } from 'lucide-react';
import { CareerComparisonTool } from '../career/CareerComparisonTool.jsx';
import { usePlan, UpgradeCard } from '../premium/premium.jsx';

/** Compare two careers side by side — a Premium feature, as the plans on the payment page say. */
export function CareerComparisonTab({ lang = 'en', onNavigate }) {
  const { plan, isPremium } = usePlan();
  if (!plan) return <div className="py-12 flex justify-center" role="status"><Loader2 className="w-5 h-5 animate-spin text-[var(--ns-text-muted)]" aria-label="Loading" /></div>;
  if (!isPremium) {
    return (
      <div className="ns-page-wrapper space-y-4">
        <header className="dash-head ns-pagehead"><div>
          <p className="dash-date">Side by side</p>
          <h1 className="dash-title">{lang === 'ur' ? 'کیریئرز کا موازنہ' : <>Compare <em>careers</em></>}</h1>
        </div></header>
        <UpgradeCard title="Comparing careers is a Premium feature"
          text="Upgrade to Premium to put two careers side by side: starting pay in PKR, growth, remote work, the skills each needs and an AI verdict."
          onUpgrade={() => onNavigate?.('pricing')} />
      </div>
    );
  }
  return <CareerComparisonTool lang={lang} />;
}

export default CareerComparisonTab;
