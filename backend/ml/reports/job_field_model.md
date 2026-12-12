# Job-field classifier

Predicts which field a job ad belongs to, so NexStep can link jobs to careers and degrees.

- **Data:** 189 jobs live on NexStep on 2026-12-12 (National Jobs Portal, KPPSC, SPSC, FPSC and partner listings), labelled by the project team. Title and employer only.
- **Extra data:** 45,099 job titles from O*NET 31.0 (U.S. Department of Labor, CC BY 4.0), mapped to the same fields by occupation group, weighted 8× the NexStep jobs in total.
- **Model:** TF-IDF (word 1–2 grams, sublinear tf, l2) → multinomial logistic regression, C = 30.0 (chosen by cross-validation).
- **Evaluation:** stratified 5-fold cross-validation.

| | Accuracy | Macro-F1 |
|---|---|---|
| Model | 0.746 | 0.700 |
| Same model without O*NET | 0.677 | 0.593 |
| Baseline (always "Engineering & Technical") | 0.180 | 0.028 |

Per field (cross-validated):

```
                             precision    recall  f1-score   support

  Agriculture & Environment       0.90      1.00      0.95         9
      Business & Management       0.48      0.69      0.56        16
       Education & Research       0.38      0.45      0.42        11
    Engineering & Technical       0.72      0.82      0.77        34
          Finance & Banking       1.00      0.50      0.67         8
Government (multiple posts)       1.00      0.67      0.80         6
          Health & Medicine       0.74      0.92      0.82        25
              IT & Software       0.82      0.72      0.77        32
               Law & Policy       1.00      0.33      0.50         9
       Media, Arts & Design       1.00      0.40      0.57         5
           Support Services       0.91      0.85      0.88        34

                   accuracy                           0.75       189
                  macro avg       0.81      0.67      0.70       189
               weighted avg       0.78      0.75      0.74       189

```

Limits: a small, single-snapshot dataset labelled by one team; fields with few examples (Agriculture & Environment, Finance & Banking, Government (multiple posts), Law & Policy, Media, Arts & Design) are the least reliable. Retrain as more labelled jobs arrive.
