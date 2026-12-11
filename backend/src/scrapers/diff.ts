/**
 * Compares freshly scraped records with what NexStep publishes.
 *  - creates:   records the site lists that NexStep does not have yet
 *  - updates:   records whose listed fields differ (only fields the site actually states; a field the
 *               site leaves out never clears a published value)
 *  - unchangedIds: published rows the site confirms as they are (their freshness is renewed)
 */
export interface FieldChange { from: unknown; to: unknown }
export interface DiffResult<T> {
  creates: T[];
  updates: { targetId: string; record: T; changes: Record<string, FieldChange> }[];
  unchangedIds: string[];
  /** Every scraped record that found its published row (unchanged or changed). */
  matched: { targetId: string; record: T }[];
}

const norm = (v: unknown) => {
  if (v === undefined || v === null || v === '') return '';
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v)) return v.slice(0, 10);
  return String(v).replace(/\s+/g, ' ').trim().toLowerCase();
};

export function diffRecords<T extends Record<string, any>>(
  scraped: T[],
  published: Record<string, any>[],
  opts: {
    key: (r: Record<string, any>) => string;
    fields: string[];
    publishedField?: (field: string) => string;
    /** Looser key tried when `key` finds nothing, used only when exactly one record on each side has it
     *  (e.g. the same university listed under another city of its district). */
    fallbackKey?: (r: Record<string, any>) => string;
  },
): DiffResult<T> {
  const col = opts.publishedField ?? ((f: string) => f);
  const byKey = new Map<string, Record<string, any>>();
  for (const p of published) { const k = opts.key(p); if (k && !byKey.has(k)) byKey.set(k, p); }
  const count = (list: Record<string, any>[], fk: (r: Record<string, any>) => string) => {
    const m = new Map<string, number>();
    for (const r of list) { const k = fk(r); if (k) m.set(k, (m.get(k) ?? 0) + 1); }
    return m;
  };
  const fb = opts.fallbackKey;
  const fbPublished = fb ? count(published, fb) : null;
  const fbScraped = fb ? count(scraped, fb) : null;
  const byFallback = new Map<string, Record<string, any>>();
  if (fb) for (const p of published) { const k = fb(p); if (k && fbPublished!.get(k) === 1) byFallback.set(k, p); }
  const usedIds = new Set<string>();
  const matchedPrimary = new Set(scraped.map(opts.key).filter((k) => byKey.has(k)).map((k) => String(byKey.get(k)!.id)));
  const out: DiffResult<T> = { creates: [], updates: [], unchangedIds: [], matched: [] };
  const seen = new Set<string>();
  for (const r of scraped) {
    const k = opts.key(r);
    if (!k || seen.has(k)) continue;
    seen.add(k);
    let p = byKey.get(k);
    if (!p && fb) {
      const f = fb(r);
      const cand = f && fbScraped!.get(f) === 1 ? byFallback.get(f) : undefined;
      if (cand && !matchedPrimary.has(String(cand.id)) && !usedIds.has(String(cand.id))) p = cand;
    }
    if (!p) { out.creates.push(r); continue; }
    usedIds.add(String(p.id));
    out.matched.push({ targetId: String(p.id), record: r });
    const changes: Record<string, FieldChange> = {};
    for (const f of opts.fields) {
      const to = r[f];
      if (to === undefined || to === null || to === '') continue;
      const from = p[col(f)];
      if (norm(from) !== norm(to)) changes[f] = { from: from ?? null, to };
    }
    if (Object.keys(changes).length) out.updates.push({ targetId: String(p.id), record: r, changes });
    else out.unchangedIds.push(String(p.id));
  }
  return out;
}
