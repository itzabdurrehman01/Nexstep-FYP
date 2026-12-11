"""
ml/src/fraud/train_fake_jobs.py

Trains NexStep's fake-job detector and exports it for the TypeScript API.

Data:   EMSCAD "Real or Fake Job Posting" (University of the Aegean; CC0 mirror on Hugging Face,
        victor/real-or-fake-fake-jobposting-prediction). 17,880 postings, 866 labelled fraudulent.
        Expected at ml/datasets/raw/emscad/fake_job_postings.csv (not committed).
Model:  TF-IDF over word unigrams + bigrams (own tokenizer, mirrored exactly in
        backend/src/ml/fakeJobModel.ts) -> logistic regression with balanced class weights.
Split:  stratified 80/20 hold-out. EMSCAD has no posting dates, so this is not a time series and the
        walk-forward rule does not apply; StratifiedShuffleSplit is used, never train_test_split.
Gate:   the model must beat a keyword-rule baseline on the same hold-out set (average precision of the
        fraud class), then is registered as PENDING. The API only lets it block jobs after an admin approves.

Run:    D:/FYP/.venv-py312/Scripts/python.exe ml/src/fraud/train_fake_jobs.py   (from backend/)
Writes: src/ml/fakeJobModel.json  (vocabulary, idf, weights, threshold, metrics)
        src/ml/fakeJobModel.parity.json  (sample texts + Python probabilities for the TS parity test)
        ml/reports/fake_job_model.md
"""
from __future__ import annotations

import hashlib
import json
import math
import os
import re
import sys
from datetime import datetime, timezone

import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import average_precision_score, f1_score, precision_score, recall_score, roc_auc_score
from sklearn.model_selection import StratifiedShuffleSplit

HERE = os.path.dirname(os.path.abspath(__file__))
BACKEND = os.path.abspath(os.path.join(HERE, "..", "..", ".."))
sys.path.insert(0, os.path.abspath(os.path.join(HERE, "..", "..")))  # for `src.registry`
from src.registry import ModelRegistry  # noqa: E402

DATA = os.path.join(BACKEND, "ml", "datasets", "raw", "emscad", "fake_job_postings.csv")
# Pakistani domain adaptation: live ads from the official National Jobs Portal (all legitimate),
# collected by `npm run ml:collect-njp`. 70% join training (weighted), 30% measure false alarms.
NJP = os.path.join(BACKEND, "ml", "datasets", "raw", "njp", "njp_live_jobs.jsonl")
NJP_WEIGHT = 8.0
OUT_MODEL = os.path.join(BACKEND, "src", "ml", "fakeJobModel.json")
OUT_PARITY = os.path.join(BACKEND, "src", "ml", "fakeJobModel.parity.json")
OUT_REPORT = os.path.join(BACKEND, "ml", "reports", "fake_job_model.md")
SEED = 20261211
MAX_FEATURES = 20000

# ── Text normalisation: keep in step with normalizeJobText() in src/ml/fakeJobModel.ts ─────────
_PLACEHOLDER = re.compile(r"#(url|email|phone)_[0-9a-f]+#", re.I)
_TAG = re.compile(r"<[^>]*>")
_URL = re.compile(r"(?:https?://|www\.)\S+", re.I)
_EMAIL = re.compile(r"[^\s@]+@[^\s@]+\.[a-z]{2,}", re.I)
_PHONE = re.compile(r"\+?\d[\d\s().-]{8,}\d")
_TOKEN = re.compile(r"[a-z0-9]+")


def normalize(text: str) -> str:
    t = str(text or "")
    t = _PLACEHOLDER.sub(lambda m: f" {m.group(1).lower()}token ", t)
    t = _TAG.sub(" ", t)
    t = _URL.sub(" urltoken ", t)
    t = _EMAIL.sub(" emailtoken ", t)
    t = _PHONE.sub(" phonetoken ", t)
    return t.lower()


def analyzer(text: str) -> list[str]:
    toks = [w for w in _TOKEN.findall(normalize(text)) if 2 <= len(w) <= 30]
    return toks + [f"{a} {b}" for a, b in zip(toks, toks[1:])]


def njp_text(r: dict) -> str:
    """Same fields the API scores for an NJP job: title, employer, description line."""
    return " \n ".join(str(r.get(k) or "") for k in ("title", "company", "description") if r.get(k))


def job_text(row) -> str:
    """The parts of a posting NexStep also has for scraped and imported jobs."""
    parts = [row.get("title"), row.get("company_profile"), row.get("description"), row.get("requirements"), row.get("benefits")]
    return " \n ".join(str(p) for p in parts if isinstance(p, str) and p.strip())


# ── Baseline: the keyword rules a reviewer would write without a model ─────────────────────────
BASELINE_RULES = [
    r"work from home", r"earn \$?\d", r"no experience (needed|required)", r"data entry", r"(wire|western union|money gram)",
    r"processing fee|registration fee|application fee", r"weekly pay|paid weekly", r"immediate(ly)? start",
    r"whatsapp", r"send (your )?(bank|ssn|cnic|password)", r"guaranteed", r"easy money|quick money",
]
_BASE = [re.compile(r, re.I) for r in BASELINE_RULES]


def baseline_score(text: str) -> float:
    hits = sum(1 for r in _BASE if r.search(text))
    return min(1.0, hits / 3)


def main() -> None:
    if not os.path.exists(DATA):
        sys.exit(f"Dataset not found: {DATA}")
    sha = hashlib.sha256(open(DATA, "rb").read()).hexdigest()
    df = pd.read_csv(DATA)
    df["text"] = df.apply(job_text, axis=1)
    df = df[df["text"].str.len() > 20].reset_index(drop=True)
    y = df["fraudulent"].astype(int).to_numpy()
    print(f"{len(df)} postings, {int(y.sum())} fraudulent")

    split = StratifiedShuffleSplit(n_splits=1, test_size=0.2, random_state=SEED)
    train_idx, test_idx = next(split.split(df["text"], y))
    X_train, X_test = df["text"].iloc[train_idx], df["text"].iloc[test_idx]
    y_train, y_test = y[train_idx], y[test_idx]
    w_train = np.ones(len(y_train))

    njp_train, njp_test = [], []
    if os.path.exists(NJP):
        rows = [json.loads(line) for line in open(NJP, encoding="utf-8") if line.strip()]
        texts = [njp_text(r) for r in rows]
        order = np.random.default_rng(SEED).permutation(len(texts))
        cut = int(len(texts) * 0.7)
        njp_train = [texts[i] for i in order[:cut]]
        njp_test = [texts[i] for i in order[cut:]]
        X_train = pd.concat([X_train, pd.Series(njp_train)], ignore_index=True)
        y_train = np.concatenate([y_train, np.zeros(len(njp_train), dtype=int)])
        w_train = np.concatenate([w_train, np.full(len(njp_train), NJP_WEIGHT)])
        print(f"NJP: {len(njp_train)} training, {len(njp_test)} held out")

    vec = TfidfVectorizer(analyzer=analyzer, lowercase=False, min_df=3, max_df=0.9, max_features=MAX_FEATURES,
                          sublinear_tf=True, norm="l2", smooth_idf=True)
    Xtr = vec.fit_transform(X_train)
    Xte = vec.transform(X_test)

    best = None
    # Regularisation picked on a slice of the training data only (the hold-out set stays untouched).
    inner = StratifiedShuffleSplit(n_splits=1, test_size=0.2, random_state=SEED + 1)
    a, b = next(inner.split(Xtr, y_train))
    for C in (1.0, 3.0, 10.0, 30.0):
        clf = LogisticRegression(C=C, class_weight="balanced", max_iter=3000, solver="liblinear")
        clf.fit(Xtr[a], y_train[a], sample_weight=w_train[a])
        ap = average_precision_score(y_train[b], clf.predict_proba(Xtr[b])[:, 1])
        print(f"C={C}: inner average precision {ap:.4f}")
        if best is None or ap > best[1]:
            best = (C, ap)
    C = best[0]
    clf = LogisticRegression(C=C, class_weight="balanced", max_iter=3000, solver="liblinear")
    clf.fit(Xtr, y_train, sample_weight=w_train)

    # Threshold: best F1 on the inner validation slice, from a model trained without it.
    probe = LogisticRegression(C=C, class_weight="balanced", max_iter=3000, solver="liblinear").fit(Xtr[a], y_train[a], sample_weight=w_train[a])
    pv = probe.predict_proba(Xtr[b])[:, 1]
    thresholds = np.linspace(0.3, 0.95, 66)
    f1s = [f1_score(y_train[b], pv >= t) for t in thresholds]
    threshold = float(thresholds[int(np.argmax(f1s))])

    p = clf.predict_proba(Xte)[:, 1]
    pred = p >= threshold
    base = np.array([baseline_score(t) for t in X_test])
    metrics = {
        "averagePrecision": round(float(average_precision_score(y_test, p)), 4),
        "rocAuc": round(float(roc_auc_score(y_test, p)), 4),
        "precision": round(float(precision_score(y_test, pred)), 4),
        "recall": round(float(recall_score(y_test, pred)), 4),
        "f1": round(float(f1_score(y_test, pred)), 4),
        "threshold": round(threshold, 3),
        "testSize": int(len(y_test)),
        "testFraudulent": int(y_test.sum()),
    }
    baseline = {
        "averagePrecision": round(float(average_precision_score(y_test, base)), 4),
        "f1": round(float(f1_score(y_test, base >= 1 / 3)), 4),
    }
    if njp_test:
        pn = clf.predict_proba(vec.transform(njp_test))[:, 1]
        metrics["pkGovFalseAlarmRate"] = round(float((pn >= threshold).mean()), 4)
        metrics["pkGovHeldOut"] = len(njp_test)
        metrics["pkGovMedianScore"] = round(float(np.median(pn)), 4)
    print("model   ", metrics)
    print("baseline", baseline)

    meta = ModelRegistry().register_model({
        "modelType": "FAKE_JOB_CLASSIFIER",
        "modelVersion": "fake-job-tfidf-lr-1.0.0",
        "datasetVersion": f"emscad-sha256-{sha[:12]}",
        "featureSchemaVersion": "tokens-uni-bi-1",
        "metrics": metrics,
        "baselineComparison": {
            "baselineName": "keyword-rules",
            "metricName": "averagePrecision",
            "baselineMetricValue": baseline["averagePrecision"],
            "challengerMetricValue": metrics["averagePrecision"],
            "higherIsBetter": True,
        },
    })

    vocab = vec.vocabulary_
    terms = [None] * len(vocab)
    for term, i in vocab.items():
        terms[i] = term
    r5 = lambda x: float(f"{x:.5g}")  # noqa: E731
    model = {
        **meta,
        "trainedAt": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        "dataset": {"name": "EMSCAD (Real or Fake Job Posting)", "rows": int(len(df)), "fraudulent": int(y.sum()), "sha256": sha,
                    "pakistaniAdaptation": {"source": "njp.gov.pk live jobs", "train": len(njp_train), "heldOut": len(njp_test), "weight": NJP_WEIGHT}},
        "hyperparameters": {"C": C, "maxFeatures": MAX_FEATURES, "minDf": 3, "maxDf": 0.9, "sublinearTf": True},
        "threshold": round(threshold, 3),
        "terms": terms,
        "idf": [r5(v) for v in vec.idf_],
        "coef": [r5(v) for v in clf.coef_[0]],
        "intercept": r5(float(clf.intercept_[0])),
    }
    os.makedirs(os.path.dirname(OUT_MODEL), exist_ok=True)
    with open(OUT_MODEL, "w", encoding="utf-8") as f:
        json.dump(model, f, separators=(",", ":"))

    # Parity samples: the TS implementation must reproduce these probabilities.
    rng = np.random.default_rng(SEED)
    pick = list(rng.choice(test_idx, 25, replace=False)) + list(df.index[df["fraudulent"] == 1][:5])
    texts = [df["text"].iloc[i][:4000] for i in pick] + [
        "Data entry operator needed. Work from home, earn Rs 50,000 weekly. Pay registration fee via JazzCash and send CNIC on WhatsApp.",
        "Assistant Director (BPS-17), Ministry of Planning. Master's degree in Economics. Apply through the National Jobs Portal before 20 Dec 2026.",
    ]
    # Recompute with the rounded weights the API will use, so parity tests compare like with like.
    coef = np.array(model["coef"]); idf = np.array(model["idf"])
    def rounded_prob(t: str) -> float:
        counts: dict[int, int] = {}
        for tok in analyzer(t):
            j = vocab.get(tok)
            if j is not None:
                counts[j] = counts.get(j, 0) + 1
        if not counts:
            return 1 / (1 + math.exp(-model["intercept"]))
        idx = np.array(list(counts.keys())); tf = 1 + np.log(np.array(list(counts.values()), dtype=float))
        w = tf * idf[idx]; w = w / np.linalg.norm(w)
        z = float(w @ coef[idx]) + model["intercept"]
        return 1 / (1 + math.exp(-z))
    with open(OUT_PARITY, "w", encoding="utf-8") as f:
        json.dump([{"text": t, "prob": round(rounded_prob(t), 6)} for t in texts], f, indent=0)

    with open(OUT_REPORT, "w", encoding="utf-8") as f:
        f.write(f"""# Fake job detector — training report

- Model: `{meta['modelVersion']}` (TF-IDF word 1–2 grams, {len(terms):,} features → logistic regression, C={C}, balanced classes)
- Data: EMSCAD, {len(df):,} postings ({int(y.sum())} fraudulent), sha256 `{sha[:16]}…`
- Pakistani adaptation: {len(njp_train)} live National Jobs Portal ads (legitimate, weight {NJP_WEIGHT}); {len(njp_test)} more held out
- Hold-out: stratified 20% ({metrics['testSize']:,} postings, {metrics['testFraudulent']} fraudulent), never used for tuning
- Status: **{meta['approvalStatus']}** — advisory until an admin approves it in the admin portal

| Metric (hold-out, fraud class) | Model | Keyword baseline |
|---|---|---|
| Average precision | {metrics['averagePrecision']} | {baseline['averagePrecision']} |
| F1 | {metrics['f1']} (threshold {metrics['threshold']}) | {baseline['f1']} |
| Precision | {metrics['precision']} | |
| Recall | {metrics['recall']} | |
| ROC AUC | {metrics['rocAuc']} | |
| False alarms on held-out Pakistani government ads (NJP) | {metrics.get('pkGovFalseAlarmRate', 'n/a')} of {metrics.get('pkGovHeldOut', 0)} | |

Limits: EMSCAD is mostly US/UK postings from 2012–2014. Pakistani scam patterns (fees by JazzCash/Easypaisa,
CNIC or bank details over WhatsApp, "no interview" government jobs) are covered by the rule layer in
`src/ml/fraudRules.ts`, which is combined with this model's score.
""")
    print(f"Wrote {OUT_MODEL} ({os.path.getsize(OUT_MODEL) / 1e6:.2f} MB), {OUT_PARITY}, {OUT_REPORT}")


if __name__ == "__main__":
    main()
