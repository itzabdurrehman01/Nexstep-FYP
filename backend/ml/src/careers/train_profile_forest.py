"""
Career-field model for NexStep's interest test: RIASEC interests + psychology (work styles) + technical aptitude
-> the career field that fits (IT & Software, Engineering & Technical, Health & Medicine, ...), with readable rules.

Data: O*NET 31.0 (U.S. Department of Labor/ETA, CC BY 4.0), ~900 occupations, each rated by experts on
  * the six RIASEC interests (Career Interest Types, scale OI),
  * work styles — the personality side (Work Styles, 2025 taxonomy, importance scale WI),
  * abilities and knowledge — the technical side (Abilities IM; Knowledge IM for Mechanical and Computers).
The label is the occupation's NexStep field from its SOC group (same mapping as the job-field model).

Features (18), in three groups of six, matching the three parts of the student test:
  interests  R I A S E C
  psychology Attention to Detail, Innovation, Leadership Orientation, Empathy, Stress Tolerance, Cooperation
  technical  logical, numerical, verbal, spatial, mechanical, computing
Each group is made ipsative (z-score across the person's own six values): a student's quiz percentages and an
occupation's O*NET ratings are on different scales, but "which of my six is strongest" compares the same thing.

Models: a single decision tree and a random forest, tuned and compared by repeated stratified 5-fold
cross-validation (accuracy, macro-F1, top-3 accuracy) against always predicting the most common field and against
the same forest on RIASEC alone (does psychology + technical add anything?). The better of the two all-feature
models is exported as plain trees to src/ml/profileForest.json for the TypeScript runtime (src/ml/profileForest.ts),
with parity cases the backend tests check. A depth-4 tree's rules go in the report as a readable rule set.

Run:  NEXSTEP_DATASETS=<datasets folder> D:/FYP/.venv-py312/Scripts/python.exe -I ml/src/careers/train_profile_forest.py
"""
import datetime, json, os, pathlib, sys
import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.tree import DecisionTreeClassifier, export_text
from sklearn.model_selection import RepeatedStratifiedKFold
from sklearn.metrics import accuracy_score, f1_score

ROOT = pathlib.Path(__file__).resolve().parents[3]
ONET = pathlib.Path(os.environ.get('NEXSTEP_DATASETS', ROOT.parent / 'datasets')) / 'onet-31.0' / 'db_31_0_text'
OUT = ROOT / 'src' / 'ml' / 'profileForest.json'
REPORT = ROOT / 'ml' / 'reports' / 'profile_forest.md'
sys.path.insert(0, str(ROOT / 'ml' / 'src' / 'jobs'))
from train_job_field import soc_field  # noqa: E402  (same SOC -> field mapping as the job-field model)

RIASEC = [('R', 'Realistic'), ('I', 'Investigative'), ('A', 'Artistic'), ('S', 'Social'), ('E', 'Enterprising'), ('C', 'Conventional')]
PSYCH = [('detail', 'Attention to Detail'), ('innovation', 'Innovation'), ('leadership', 'Leadership Orientation'),
         ('empathy', 'Empathy'), ('stress', 'Stress Tolerance'), ('cooperation', 'Cooperation')]
TECH = [('logical', ('Abilities', ['Deductive Reasoning', 'Inductive Reasoning'])),
        ('numerical', ('Abilities', ['Mathematical Reasoning', 'Number Facility'])),
        ('verbal', ('Abilities', ['Written Comprehension', 'Oral Comprehension'])),
        ('spatial', ('Abilities', ['Visualization', 'Spatial Orientation'])),
        ('mechanical', ('Knowledge', ['Mechanical'])),
        ('computing', ('Knowledge', ['Computers and Electronics']))]
FEATURES = [f'riasec.{k}' for k, _ in RIASEC] + [f'psych.{k}' for k, _ in PSYCH] + [f'tech.{k}' for k, _ in TECH]


def read(fname, scale):
    out = {}
    lines = (ONET / fname).read_text(encoding='utf8').splitlines()
    head = lines[0].split('\t'); ci, ni, si, vi = (head.index(c) for c in ('O*NET-SOC Code', 'Element Name', 'Scale ID', 'Data Value'))
    for ln in lines[1:]:
        p = ln.split('\t')
        if p[si] == scale: out.setdefault(p[ci], {})[p[ni]] = float(p[vi])
    return out


def ipsative(m):
    """z-score each row across its own columns (the person's own average and spread)."""
    mu = m.mean(axis=1, keepdims=True); sd = m.std(axis=1, keepdims=True)
    return np.where(sd > 1e-9, (m - mu) / np.maximum(sd, 1e-9), 0.0)


def load():
    interests, styles = read('Career Interest Types.txt', 'OI'), read('Work Styles.txt', 'WI')
    abil, know = read('Abilities.txt', 'IM'), read('Knowledge.txt', 'IM')
    titles = {}
    for ln in (ONET / 'Occupation Data.txt').read_text(encoding='utf8').splitlines()[1:]:
        p = ln.split('\t'); titles[p[0]] = p[1]
    codes, rows, labels = [], [], []
    for code in sorted(interests):
        f = soc_field(code)
        src = {'Abilities': abil.get(code), 'Knowledge': know.get(code)}
        if not f or code not in styles or not all(src.values()): continue
        try:
            r = [interests[code][n] for _, n in RIASEC]
            ps = [styles[code][n] for _, n in PSYCH]
            te = [float(np.mean([src[file][n] for n in names])) for _, (file, names) in TECH]
        except KeyError:
            continue
        codes.append(code); rows.append((r, ps, te)); labels.append(f)
    raw = [np.array([row[g] for row in rows]) for g in range(3)]
    X = np.hstack([ipsative(m) for m in raw])
    return codes, [titles.get(c, c) for c in codes], X, np.array(labels)


def top3(proba, classes, y):
    idx = np.argsort(-proba, axis=1)[:, :3]
    return float(np.mean([y[i] in classes[idx[i]] for i in range(len(y))]))


def evaluate(make, X, y, seeds=3):
    accs, f1s, t3s = [], [], []
    cv = RepeatedStratifiedKFold(n_splits=5, n_repeats=seeds, random_state=7)
    for tr, te in cv.split(X, y):
        m = make().fit(X[tr], y[tr]); p = m.predict_proba(X[te]); pred = m.classes_[p.argmax(1)]
        accs.append(accuracy_score(y[te], pred)); f1s.append(f1_score(y[te], pred, average='macro', zero_division=0))
        t3s.append(top3(p, m.classes_, y[te]))
    return {'accuracy': round(float(np.mean(accs)), 3), 'macroF1': round(float(np.mean(f1s)), 3), 'top3': round(float(np.mean(t3s)), 3)}


def export_tree(t, classes_all, model_classes):
    tr = t.tree_; col = [list(classes_all).index(c) for c in model_classes]
    nodes = []
    for i in range(tr.node_count):
        if tr.children_left[i] == -1:
            v = tr.value[i][0]; v = v / v.sum() if v.sum() else v
            full = [0.0] * len(classes_all)
            for j, c in enumerate(col): full[c] = round(float(v[j]), 3)
            nodes.append({'leaf': full})
        else:
            nodes.append({'f': int(tr.feature[i]), 't': float(tr.threshold[i]), 'l': int(tr.children_left[i]), 'r': int(tr.children_right[i])})
    return nodes


def main():
    if not ONET.exists(): sys.exit(f'O*NET not found at {ONET} - run datasets/fetch.py or set NEXSTEP_DATASETS')
    codes, titles, X, y = load()
    classes = np.array(sorted(set(y)))
    counts = {c: int((y == c).sum()) for c in classes}
    print(len(y), 'occupations', counts)
    majority = max(counts, key=counts.get)
    base = {'accuracy': round(counts[majority] / len(y), 3), 'macroF1': round(f1_score(y, [majority] * len(y), average='macro'), 3),
            'top3': round(sum(sorted(counts.values())[-3:]) / len(y), 3)}

    rf = lambda d, leaf: (lambda: RandomForestClassifier(n_estimators=200, max_depth=d, min_samples_leaf=leaf, class_weight='balanced_subsample', random_state=7, n_jobs=-1))
    dt = lambda d, leaf: (lambda: DecisionTreeClassifier(max_depth=d, min_samples_leaf=leaf, class_weight='balanced', random_state=7))
    results = {}
    for d in (6, 8, 10, None):
        for leaf in (1, 3):
            results[f'forest depth={d} leaf={leaf}'] = (evaluate(rf(d, leaf), X, y, 2), ('forest', d, leaf))
    for d in (4, 6, 8, 10):
        for leaf in (3, 5, 10):
            results[f'tree depth={d} leaf={leaf}'] = (evaluate(dt(d, leaf), X, y, 2), ('tree', d, leaf))
    best_forest = max((k for k in results if k.startswith('forest')), key=lambda k: results[k][0]['macroF1'])
    best_tree = max((k for k in results if k.startswith('tree')), key=lambda k: results[k][0]['macroF1'])
    _, fd, fl = results[best_forest][1]; _, td, tl = results[best_tree][1]
    final = {'forest': evaluate(rf(fd, fl), X, y), 'tree': evaluate(dt(td, tl), X, y),
             'forest_riasec_only': evaluate(rf(fd, fl), X[:, :6], y),
             'forest_riasec_psych': evaluate(rf(fd, fl), X[:, :12], y),
             'forest_riasec_tech': evaluate(rf(fd, fl), np.hstack([X[:, :6], X[:, 12:]]), y)}
    for k, v in final.items(): print(k, v)
    kind = 'forest' if final['forest']['macroF1'] >= final['tree']['macroF1'] else 'tree'
    model = (rf(fd, fl) if kind == 'forest' else dt(td, tl))().fit(X, y)
    trees = model.estimators_ if kind == 'forest' else [model]
    exported = [export_tree(t, classes, model.classes_) for t in trees]

    # Parity: a few occupations and two hand-made student profiles, with the Python probabilities.
    rng = np.random.default_rng(3)
    cases = [{'title': titles[i], 'x': [float(v) for v in X[i]]} for i in rng.choice(len(y), 6, replace=False)]
    for c in cases:
        p = model.predict_proba(np.array([c['x']]))[0]
        c['proba'] = {cl: round(float(p[list(model.classes_).index(cl)]), 3) if cl in model.classes_ else 0.0 for cl in classes}
    imp = sorted(zip(FEATURES, model.feature_importances_), key=lambda t: -t[1])

    readable = DecisionTreeClassifier(max_depth=4, min_samples_leaf=10, class_weight='balanced', random_state=7).fit(X, y)
    rules = export_text(readable, feature_names=FEATURES, decimals=2)

    built = datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds')
    OUT.write_text(json.dumps({
        'modelVersion': f'profile-{kind}-{built[:10]}', 'builtAt': built, 'kind': kind,
        'params': {'maxDepth': fd if kind == 'forest' else td, 'minSamplesLeaf': fl if kind == 'forest' else tl, 'trees': len(exported)},
        'features': FEATURES, 'classes': list(classes), 'trees': exported, 'parity': cases,
        'metrics': {**final[kind], 'baseline': base, 'riasecOnly': final['forest_riasec_only']},
        'dataset': {'name': 'O*NET 31.0', 'license': 'CC BY 4.0', 'occupations': len(y)},
    }, separators=(',', ':')), encoding='utf8')

    def row(name, m): return f"| {name} | {m['accuracy']:.3f} | {m['macroF1']:.3f} | {m['top3']:.3f} |"
    REPORT.write_text(f"""# Career-field model: interests + psychology + technical aptitude

Built {built}. Data: O*NET 31.0 ({len(y)} occupations, CC BY 4.0). Exported model: **{kind}**
({'200 trees, ' if kind == 'forest' else ''}max depth {fd if kind == 'forest' else td}, min leaf {fl if kind == 'forest' else tl}).

Each occupation's 18 features are its O*NET ratings in three groups of six (interests, work styles, technical
abilities/knowledge), each made ipsative (z-score across its own six) so a student's quiz percentages compare
on the same footing. Label: the occupation's NexStep field from its SOC group.

## Cross-validation (stratified 5-fold, repeated 3 times)

| Model | Accuracy | Macro-F1 | Top-3 accuracy |
|---|---|---|---|
{row(f'Baseline (always "{majority}")', base)}
{row('Random forest, RIASEC only', final['forest_riasec_only'])}
{row('Random forest, RIASEC + psychology', final['forest_riasec_psych'])}
{row('Random forest, RIASEC + technical', final['forest_riasec_tech'])}
{row('Decision tree, all 18 features', final['tree'])}
{row('**Random forest, all 18 features**', final['forest'])}

Tuning (2 repeats, by macro-F1): best forest `{best_forest}`, best tree `{best_tree}`.

## Fields (occupations per field)

{chr(10).join(f'- {c}: {n}' for c, n in counts.items())}

## Most important features ({kind})

{chr(10).join(f'- {f}: {v:.3f}' for f, v in imp[:10])}

## Readable rule set (a single depth-4 tree, for explanation only)

Values are ipsative z-scores: above 0 means "stronger than the person's own average in that part of the test".

```
{rules}```
""", encoding='utf8')
    print('wrote', OUT, OUT.stat().st_size // 1024, 'KB and', REPORT)


if __name__ == '__main__':
    main()
