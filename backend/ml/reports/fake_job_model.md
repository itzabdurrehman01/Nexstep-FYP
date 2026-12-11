# Fake job detector — training report

- Model: `fake-job-tfidf-lr-1.0.0` (TF-IDF word 1–2 grams, 20,000 features → logistic regression, C=10.0, balanced classes)
- Data: EMSCAD, 17,879 postings (865 fraudulent), sha256 `59253295129d8b6a…`
- Pakistani adaptation: 73 live National Jobs Portal ads (legitimate, weight 8.0); 32 more held out
- Hold-out: stratified 20% (3,576 postings, 173 fraudulent), never used for tuning
- Status: **PENDING** — advisory until an admin approves it in the admin portal

| Metric (hold-out, fraud class) | Model | Keyword baseline |
|---|---|---|
| Average precision | 0.9296 | 0.1761 |
| F1 | 0.9021 (threshold 0.51) | 0.2181 |
| Precision | 0.9268 | |
| Recall | 0.8786 | |
| ROC AUC | 0.9849 | |
| False alarms on held-out Pakistani government ads (NJP) | 0.0 of 32 | |

Limits: EMSCAD is mostly US/UK postings from 2012–2014. Pakistani scam patterns (fees by JazzCash/Easypaisa,
CNIC or bank details over WhatsApp, "no interview" government jobs) are covered by the rule layer in
`src/ml/fraudRules.ts`, which is combined with this model's score.
