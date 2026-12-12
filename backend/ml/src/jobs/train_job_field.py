"""
Job-field classifier for NexStep: which field (IT, Engineering, Health, …) a job ad belongs to.

Data: ml/data/job_fields_labelled.json — every job live on NexStep when it was built, labelled by the team —
      plus O*NET 31.0 (US Department of Labor, CC BY 4.0): ~60,000 job titles mapped to the same fields by
      their SOC occupation group (datasets/onet-31.0, downloaded by datasets/fetch.py).
Model: TF-IDF (word 1-2 grams, sublinear tf, l2) on title + employer -> multinomial logistic regression.
Evaluation: stratified 5-fold cross-validation over the Pakistani jobs only (O*NET rows join the training
folds, never the test folds), against always predicting the most common field; with and without O*NET,
and O*NET is kept only if it helps. The final model is trained on all rows and exported to src/ml/jobFieldModel.json for the
TypeScript runtime (src/ml/jobFieldModel.ts), with parity cases the backend tests check.

Run:  D:/FYP/.venv-py312/Scripts/python.exe ml/src/jobs/train_job_field.py   (NEXSTEP_DATASETS=<folder> if the
      datasets folder is not at the project root)
"""
import json, re, datetime, pathlib
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import StratifiedKFold, cross_val_predict
from sklearn.metrics import accuracy_score, f1_score, classification_report

ROOT = pathlib.Path(__file__).resolve().parents[3]
DATA = ROOT / 'ml' / 'data' / 'job_fields_labelled.json'
OUT = ROOT / 'src' / 'ml' / 'jobFieldModel.json'
REPORT = ROOT / 'ml' / 'reports' / 'job_field_model.md'
import os
ONET = pathlib.Path(os.environ.get('NEXSTEP_DATASETS', ROOT.parent / 'datasets')) / 'onet-31.0' / 'db_31_0_text'

# SOC 2018 major groups (and a few minor groups) -> NexStep fields. Military (55) is left out.
SOC_FIELD = {
    '11': 'Business & Management', '13-1': 'Business & Management', '13-2': 'Finance & Banking',
    '15': 'IT & Software', '17': 'Engineering & Technical',
    '19-1': 'Agriculture & Environment', '19-2': 'Education & Research', '19-3': 'Education & Research',
    '19-4': 'Engineering & Technical', '19-4012': 'Agriculture & Environment', '19-4013': 'Agriculture & Environment',
    '19-1042': 'Health & Medicine', '21': 'Education & Research', '23': 'Law & Policy', '25': 'Education & Research',
    '27': 'Media, Arts & Design', '29': 'Health & Medicine', '31': 'Health & Medicine', '33': 'Support Services',
    '35': 'Support Services', '37': 'Support Services', '39': 'Support Services', '41': 'Business & Management',
    '43': 'Support Services', '43-3': 'Finance & Banking', '45': 'Agriculture & Environment',
    '47': 'Engineering & Technical', '49': 'Engineering & Technical', '51': 'Engineering & Technical', '53': 'Support Services',
}

def soc_field(code):
    c = code.split('.')[0]
    for k in (c, c[:6], c[:4], c[:2]):
        if k in SOC_FIELD: return SOC_FIELD[k]
    return None

def onet_rows():
    if not ONET.exists():
        print('O*NET not found at', ONET, '- run datasets/fetch.py; training on NexStep jobs only'); return []
    seen, out = set(), []
    for fname, col in (('Occupation Data.txt', 'Title'), ('Sample of Reported Titles.txt', 'Reported Job Title'), ('Job Titles.txt', 'Job Title')):
        lines = (ONET / fname).read_text(encoding='utf8').splitlines()
        head = lines[0].split('\t'); ci, ti = head.index('O*NET-SOC Code'), head.index(col)
        for ln in lines[1:]:
            parts = ln.split('\t'); f = soc_field(parts[ci]); t = parts[ti].strip()
            if f and t and t.lower() not in seen:
                seen.add(t.lower()); out.append((t, f))
    return out

_TOKEN = re.compile(r'[a-z0-9]+')

def tokens(text: str):
    # Mirrors jobFieldTokens() in src/ml/jobFieldModel.ts exactly.
    toks = [t for t in _TOKEN.findall(str(text or '').lower()) if 2 <= len(t) <= 30]
    return toks + [f'{toks[i]} {toks[i + 1]}' for i in range(len(toks) - 1)]

def text_of(r):
    return f"{r['title']} {r['company']}"

def main():
    d = json.loads(DATA.read_text(encoding='utf8'))
    rows = d['rows']
    # Corrections students made in the app (scripts/export_job_field_feedback.ts): the model learns from its mistakes.
    corr_file = DATA.parent / 'job_field_corrections.json'
    corrections = json.loads(corr_file.read_text(encoding='utf8'))['rows'] if corr_file.exists() else []
    fix = {r['title'].lower(): r['label'] for r in corrections}
    rows = [{**r, 'label': fix.get(r['title'].lower(), r['label'])} for r in rows]   # a wrong label is corrected
    known = {r['title'].lower() for r in rows}
    rows = rows + [r for r in corrections if r['title'].lower() not in known]        # new titles are added
    print(f'{len(corrections)} student corrections')
    X = [text_of(r) for r in rows]
    y = np.array([r['label'] for r in rows])
    labels = sorted(set(y))

    onet = onet_rows()
    OX = [t for t, _ in onet]; Oy = np.array([f for _, f in onet])
    print(f'{len(rows)} NexStep jobs, {len(onet)} O*NET titles')

    def make(C):
        vec = TfidfVectorizer(analyzer=tokens, sublinear_tf=True, norm='l2', min_df=1, max_features=15000)
        return vec, LogisticRegression(C=C, max_iter=5000)

    def fit(C, w, Xtr, ytr):
        # w = total weight of all O*NET rows relative to one NexStep row each (0 = not used)
        vec, clf = make(C)
        if w and len(OX):
            Xa, ya = Xtr + OX, np.concatenate([ytr, Oy])
            sw = np.concatenate([np.ones(len(Xtr)), np.full(len(OX), w * len(Xtr) / len(OX))])
        else:
            Xa, ya, sw = Xtr, ytr, None
        clf.fit(vec.fit_transform(Xa), ya, sample_weight=sw)
        return vec, clf

    skf = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    results = []
    for w in ([0, 1, 2, 4, 8] if len(OX) else [0]):
        for C in [10.0, 30.0, 100.0]:
            preds = np.empty(len(y), dtype=object)
            for tr, te in skf.split(X, y):
                vec, clf = fit(C, w, [X[i] for i in tr], y[tr])
                preds[te] = clf.predict(vec.transform([X[i] for i in te]))
            results.append((f1_score(y, preds, average='macro'), accuracy_score(y, preds), C, w, preds))
            print(f'  O*NET weight {w} C={C}: accuracy {results[-1][1]:.3f} macro-F1 {results[-1][0]:.3f}', flush=True)
    macro_f1, acc, C, w, preds = max(results, key=lambda r: r[0])
    no_onet = max((r for r in results if r[3] == 0), key=lambda r: r[0])
    majority = max(labels, key=lambda l: (y == l).sum())
    base_acc = float((y == majority).mean())
    base_f1 = f1_score(y, np.array([majority] * len(y)), average='macro')
    report = classification_report(y, preds, zero_division=0)

    vec, clf = fit(C, w, X, y)
    terms = vec.get_feature_names_out().tolist()
    model = {
        'modelVersion': 'job-field-tfidf-lr-1.0.0',
        'trainedAt': datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds'),
        'labels': clf.classes_.tolist(),
        'terms': terms,
        'idf': [round(float(v), 6) for v in vec.idf_],
        'coef': [[round(float(v), 4) for v in row] for row in clf.coef_],
        'intercept': [round(float(v), 6) for v in clf.intercept_],
        'metrics': {'cvAccuracy': round(float(acc), 3), 'cvMacroF1': round(float(macro_f1), 3),
                    'baselineAccuracy': round(base_acc, 3), 'baselineMacroF1': round(float(base_f1), 3), 'C': C,
                    'withoutOnetAccuracy': round(float(no_onet[1]), 3), 'withoutOnetMacroF1': round(float(no_onet[0]), 3)},
        'dataset': {'rows': len(rows), 'labels': len(labels), 'labelledAt': d.get('labelledAt'), 'source': d.get('description'),
                    'onetTitles': len(OX) if w else 0, 'onetWeight': w, 'onet': 'O*NET 31.0 Database, U.S. Department of Labor/ETA (CC BY 4.0)' if w else None},
    }
    # Parity cases for the TypeScript runtime.
    cases = ['Junior React Developer Systems Limited', 'Staff Nurse Community Hospital', 'Assistant District Attorney Law Department',
             'Electrical Technician (DAE) K-Electric', 'Naib Qasid Collectorate of Customs', 'Finance Intern Habib Bank Limited']
    probs = clf.predict_proba(vec.transform(cases))
    model['parity'] = [{'text': t, 'label': clf.classes_[int(np.argmax(p))], 'prob': round(float(np.max(p)), 6)} for t, p in zip(cases, probs)]
    OUT.write_text(json.dumps(model, separators=(',', ':')), encoding='utf8')

    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text(f"""# Job-field classifier

Predicts which field a job ad belongs to, so NexStep can link jobs to careers and degrees.

- **Data:** {len(rows)} jobs live on NexStep on {d.get('labelledAt')} (National Jobs Portal, KPPSC, SPSC, FPSC and partner listings), labelled by the project team. Title and employer only.
- **Extra data:** {f'{len(OX):,} job titles from O*NET 31.0 (U.S. Department of Labor, CC BY 4.0), mapped to the same fields by occupation group, weighted {w}× the NexStep jobs in total' if w else 'O*NET 31.0 titles were tried and did not help, so they are not used'}.
- **Model:** TF-IDF (word 1–2 grams, sublinear tf, l2) → multinomial logistic regression, C = {C} (chosen by cross-validation).
- **Evaluation:** stratified 5-fold cross-validation.

| | Accuracy | Macro-F1 |
|---|---|---|
| Model | {acc:.3f} | {macro_f1:.3f} |
| Same model without O*NET | {no_onet[1]:.3f} | {no_onet[0]:.3f} |
| Baseline (always "{majority}") | {base_acc:.3f} | {base_f1:.3f} |

Per field (cross-validated):

```
{report}
```

Limits: a small, single-snapshot dataset labelled by one team; fields with few examples ({', '.join(l for l in labels if (y == l).sum() < 10)}) are the least reliable. Retrain as more labelled jobs arrive.
""", encoding='utf8')
    print(f'chosen O*NET weight {w} C={C} cv accuracy {acc:.3f} macro-F1 {macro_f1:.3f} | baseline accuracy {base_acc:.3f} macro-F1 {base_f1:.3f} | terms {len(terms)}')
    print(report)

if __name__ == '__main__':
    main()
