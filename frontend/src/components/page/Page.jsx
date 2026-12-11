/**
 * Page parts in the Dashboard's style, shared by every student page:
 *   PageHead — a small line above, a serif title (with an optional italic accent) and a short lead.
 *   Ledger   — a row of big serif numbers with a label and a note, divided by thin rules.
 *   Panel    — a section with a serif title and an optional text link on the right.
 * The look lives in styles/brand.css (.dash-* classes), so a page only describes its content.
 */
import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowRight } from 'lucide-react';

const EASE = [0.22, 1, 0.36, 1];

/**
 * @param eyebrow  small line above the title ("Your progress", a date…)
 * @param title    main words of the title
 * @param accent   last words, set in italic green ("Progress *analytics*")
 * @param lead     one or two sentences under the title
 * @param actions  buttons on the right (refresh, export…)
 * @param aside    something larger on the right instead of actions (a score, a badge)
 */
export function PageHead({ eyebrow, title, accent, lead, actions, aside, children }) {
  const reduce = useReducedMotion();
  return (
    <motion.header
      className="dash-head ns-pagehead"
      initial={reduce ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: EASE }}
    >
      <div className="min-w-0">
        {eyebrow && <p className="dash-date">{eyebrow}</p>}
        <h1 className="dash-title">
          {title}{accent && <>{title ? ' ' : ''}<em>{accent}</em></>}
        </h1>
        {lead && <p className="dash-context">{lead}</p>}
        {children}
      </div>
      {(actions || aside) && <div className="ns-pagehead-side">{aside}{actions && <div className="ns-pagehead-actions">{actions}</div>}</div>}
    </motion.header>
  );
}

/** items: [{ label, value, unit?, note?, onClick? }] — value is shown as given (format it first). */
export function Ledger({ items, label = 'Key figures' }) {
  const shown = items.filter(Boolean);
  return (
    <section className="dash-ledger" style={{ '--cols': shown.length }} aria-label={label}>
      {shown.map((it) => {
        const Tag = it.onClick ? 'button' : 'div';
        return (
          <Tag key={it.label} className="dash-ledger-cell" {...(it.onClick ? { type: 'button', onClick: it.onClick } : {})} style={it.onClick ? undefined : { cursor: 'default' }}>
            <span className="dash-ledger-label">{it.label}</span>
            <span className="dash-ledger-n">{it.value}{it.unit && <small>{it.unit}</small>}</span>
            {it.note && <span className="dash-ledger-sub" title={typeof it.note === 'string' ? it.note : undefined}>{it.note}</span>}
          </Tag>
        );
      })}
    </section>
  );
}

/** A section card; `action` is { label, onClick } for the text link on the right, or any node. */
export function Panel({ title, note, action, children, className = '', as: Tag = 'section', delay = 0, ...rest }) {
  const reduce = useReducedMotion();
  const MotionTag = motion[Tag] || motion.section;
  return (
    <MotionTag
      className={`dash-panel ${className}`}
      initial={reduce ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay, ease: EASE }}
      {...rest}
    >
      {(title || action) && (
        <div className="dash-panel-head">
          <div className="min-w-0">
            {title && <h2>{title}</h2>}
            {note && <p className="ns-panel-note">{note}</p>}
          </div>
          {action && (action.label
            ? <button type="button" className="dash-more" onClick={action.onClick}>{action.label} <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" /></button>
            : action)}
        </div>
      )}
      {children}
    </MotionTag>
  );
}

/** The quiet pill buttons used next to a page title. */
export function HeadButton({ children, primary = false, ...props }) {
  return <button type="button" className={primary ? 'ns-headbtn ns-headbtn-primary' : 'ns-headbtn'} {...props}>{children}</button>;
}
