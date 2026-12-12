"""
Semantic matching for NexStep: word vectors that let "Frontend Engineer" match "React Developer" even when
no keyword is shared.

Vectors: GloVe 2024 (Stanford NLP; Wikipedia + Gigaword 5, 11.9B tokens, 50 dimensions; PDDL licence),
         datasets/glove-2024-wikigiga-50d, downloaded by datasets/fetch.py.
Kept:    the most frequent English words plus every word in O*NET 31.0 job titles, occupation descriptions and
         software skills, NexStep's labelled jobs and its degree catalogue — stored as 8-bit integers.
Text vector: frequency-weighted average of word vectors (SIF weights from GloVe's frequency order), unit length.
Evaluation (no NexStep data needed):
  1. O*NET "Related Occupations" (expert-rated): cosine similarity of an occupation's title to a related
     occupation's title vs. to a random occupation's title -> AUC (0.5 = chance).
  2. NexStep job fields: nearest field centroid with leave-one-out over the labelled jobs, vs. the majority field.
Writes src/ml/semanticVectors.json and ml/reports/semantic_match.md (plus parity cases for the TS runtime).

Run:  NEXSTEP_DATASETS=<datasets folder> D:/FYP/.venv-py312/Scripts/python.exe -I ml/src/semantic/build_vectors.py
"""
import base64, datetime, json, os, pathlib, random, re
import numpy as np

ROOT = pathlib.Path(__file__).resolve().parents[3]
DS = pathlib.Path(os.environ.get('NEXSTEP_DATASETS', ROOT.parent / 'datasets'))
GLOVE_DIR = DS / 'glove-2024-wikigiga-50d'
ONET = DS / 'onet-31.0' / 'db_31_0_text'
OUT = ROOT / 'src' / 'ml' / 'semanticVectors.json'
REPORT = ROOT / 'ml' / 'reports' / 'semantic_match.md'
TOP_COMMON = 12000
SIF_A = 1e-3
_TOKEN = re.compile(r'[a-z0-9]+')

def words(text):
    # Mirrors semanticWords() in src/ml/semanticModel.ts.
    return [t for t in _TOKEN.findall(str(text or '').lower()) if 2 <= len(t) <= 30]

def onet_table(name):
    lines = (ONET / name).read_text(encoding='utf8').splitlines()
    head = lines[0].split('\t')
    return [dict(zip(head, ln.split('\t'))) for ln in lines[1:]]

def main():
    glove_file = next(p for p in GLOVE_DIR.rglob('*.txt'))
    occ = onet_table('Occupation Data.txt')
    domain = set()
    for r in occ: domain.update(words(r['Title'] + ' ' + r['Description']))
    for r in onet_table('Sample of Reported Titles.txt'): domain.update(words(r['Reported Job Title']))
    for r in onet_table('Software Skills.txt'): domain.update(words(r['Workplace Example']))
    labelled = json.loads((ROOT / 'ml' / 'data' / 'job_fields_labelled.json').read_text(encoding='utf8'))['rows']
    for r in labelled: domain.update(words(r['title'] + ' ' + r['company']))
    for d in json.loads((ROOT / 'src' / 'data' / 'degreesSeed.json').read_text(encoding='utf8')):
        domain.update(words(' '.join(str(d.get(k, '')) for k in ('name', 'field', 'eligibility', 'description'))))

    vocab, vecs, rank_of = [], [], {}
    with open(glove_file, encoding='utf8', errors='replace') as f:
        for rank, line in enumerate(f, start=1):
            parts = line.rstrip('\n').split(' ')
            if len(parts) != 51: continue
            w = parts[0]
            if not re.fullmatch(r'[a-z0-9]{2,30}', w): continue
            if rank <= TOP_COMMON or w in domain:
                vocab.append(w); vecs.append(np.array(parts[1:], dtype=np.float32)); rank_of[w] = rank
    V = np.stack(vecs)
    total = max(rank_of.values())
    # Zipf estimate of each word's probability from its frequency rank -> SIF weight a / (a + p).
    p = np.array([1.0 / (rank_of[w] * np.log(total)) for w in vocab])
    weight = SIF_A / (SIF_A + p)
    scale = float(np.abs(V).max() / 127)
    Q = np.clip(np.round(V / scale), -127, 127).astype(np.int8)
    Vq = Q.astype(np.float32) * scale            # evaluate exactly what ships
    idx = {w: i for i, w in enumerate(vocab)}

    def embed(text):
        ids = [idx[t] for t in words(text) if t in idx]
        if not ids: return None
        v = (Vq[ids] * weight[ids, None]).sum(0)
        n = np.linalg.norm(v); return v / n if n else None

    # 1. O*NET related occupations.
    title = {r['O*NET-SOC Code']: r['Title'] for r in occ}
    emb = {c: embed(t) for c, t in title.items()}
    codes = [c for c in emb if emb[c] is not None]
    rng = random.Random(42)
    pos, neg = [], []
    for r in onet_table('Related Occupations.txt'):
        a, b = r['O*NET-SOC Code'], r['Related O*NET-SOC Code']
        if r['Relatedness Tier'] != 'Primary-Short' or emb.get(a) is None or emb.get(b) is None: continue
        pos.append(float(emb[a] @ emb[b]))
        c = rng.choice(codes)
        while c in (a, b): c = rng.choice(codes)
        neg.append(float(emb[a] @ emb[c]))
    s = np.array(pos + neg); lab = np.array([1] * len(pos) + [0] * len(neg))
    order = s.argsort(); ranks = np.empty(len(s)); ranks[order] = np.arange(1, len(s) + 1)
    auc = float((ranks[lab == 1].sum() - len(pos) * (len(pos) + 1) / 2) / (len(pos) * len(neg)))

    # 2. Job fields, leave-one-out nearest centroid.
    E = [(embed(r['title'] + ' ' + r['company']), r['label']) for r in labelled]
    E = [(e, l) for e, l in E if e is not None]
    labs = sorted({l for _, l in E}); correct = 0
    for i, (e, l) in enumerate(E):
        cents = {}
        for j, (e2, l2) in enumerate(E):
            if j != i: cents.setdefault(l2, []).append(e2)
        best = max(labs, key=lambda k: float(e @ (np.mean(cents[k], 0) / np.linalg.norm(np.mean(cents[k], 0)))) if k in cents else -9)
        correct += best == l
    field_acc = correct / len(E)
    majority = max(labs, key=lambda k: sum(1 for _, l in E if l == k))
    base_acc = sum(1 for _, l in E if l == majority) / len(E)

    cases = [('Frontend Engineer', 'React Developer'), ('Staff Nurse', 'Registered Nurse'), ('Staff Nurse', 'Software Engineer'),
             ('Accountant', 'Finance Officer'), ('Civil Engineer', 'Site Engineer'), ('Teacher', 'Data Analyst')]
    parity = [{'a': a, 'b': b, 'sim': round(float(embed(a) @ embed(b)), 6)} for a, b in cases]
    model = {
        'modelVersion': 'semantic-glove2024-50d-sif-1.0.0',
        'builtAt': datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds'),
        'dim': 50, 'scale': scale, 'words': vocab,
        'weights': [round(float(x), 5) for x in weight],
        'vectors': base64.b64encode(Q.tobytes()).decode('ascii'),
        'metrics': {'relatedOccupationsAuc': round(auc, 3), 'relatedPairs': len(pos),
                    'fieldAccuracyLoo': round(field_acc, 3), 'fieldBaselineAccuracy': round(base_acc, 3)},
        'dataset': {'vectors': 'GloVe 2024 Wikipedia + Gigaword 5, 50d (Stanford NLP, PDDL)', 'words': len(vocab),
                    'vocabularyFrom': 'top English words + O*NET 31.0 (CC BY 4.0) + NexStep jobs and degrees'},
        'parity': parity,
    }
    OUT.write_text(json.dumps(model, separators=(',', ':')), encoding='utf8')
    REPORT.write_text(f"""# Semantic matching

Lets the CV analyser match jobs and careers by meaning, not only by shared keywords.

- **Vectors:** GloVe 2024 (Stanford NLP; Wikipedia + Gigaword 5, 11.9B tokens; 50 dimensions; PDDL). The newest GloVe release.
- **Kept:** {len(vocab):,} words — the {TOP_COMMON:,} most frequent plus every word in O*NET 31.0 titles, descriptions and software skills and NexStep's jobs and degrees; stored as 8-bit integers.
- **Text vector:** SIF-weighted average of word vectors (rarer words count more), unit length; similarity = cosine.

| Check | Result | Chance / baseline |
|---|---|---|
| O*NET related occupations vs. random (AUC, {len(pos):,} expert-rated pairs) | {auc:.3f} | 0.500 |
| NexStep job field, nearest centroid, leave-one-out | {field_acc:.3f} | {base_acc:.3f} (always "{majority}") |

Examples: """ + '; '.join(f"{c['a']} ~ {c['b']}: {c['sim']:.2f}" for c in parity) + """

Limits: general English vectors, not trained on Pakistani job ads; Urdu and Roman Urdu words are mostly missing.
Used only to re-rank and widen keyword matches, never alone.
""", encoding='utf8')
    print(f'words {len(vocab)} | related-occupations AUC {auc:.3f} ({len(pos)} pairs) | field LOO {field_acc:.3f} vs {base_acc:.3f} | {OUT.stat().st_size:,} bytes')
    for c in parity: print(c)

if __name__ == '__main__':
    main()
