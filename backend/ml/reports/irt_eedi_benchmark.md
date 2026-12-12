# IRT trainer — benchmark on real student answers

NexStep's own IRT (Rasch) trainer, `src/ml/irtModel.ts`, run unchanged on the Eedi NeurIPS 2020 Education Challenge data
(task 3/4: 1,382,727 answers to maths questions by real students; Eedi / Microsoft Research, CC BY-NC-ND 4.0 —
used only to evaluate the method; nothing from it is shipped or stored in NexStep). Same 20% hold-out as production training.

```
{
  "heldOutAnswers": 276222,
  "logLossModel": 0.563,
  "logLossBaseline": 0.642,
  "accuracyModel": 0.708,
  "accuracyBaseline": 0.629,
  "auc": 0.778,
  "note": "On 20% of answers held out from training. Baseline = each question's own success rate. Lower log-loss is better."
}
```

Trained on {"answersLogged":1382727,"answersUsed":1382667,"questions":933,"studentTests":4918,"minPerQuestion":5,"minPerStudent":5} in 302.6 s.
