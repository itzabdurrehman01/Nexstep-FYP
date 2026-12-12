# Career-field model: interests + psychology + technical aptitude

Built 2026-12-12T18:09:47+00:00. Data: O*NET 31.0 (876 occupations, CC BY 4.0). Exported model: **forest**
(200 trees, max depth None, min leaf 3).

Each occupation's 18 features are its O*NET ratings in three groups of six (interests, work styles, technical
abilities/knowledge), each made ipsative (z-score across its own six) so a student's quiz percentages compare
on the same footing. Label: the occupation's NexStep field from its SOC group.

## Cross-validation (stratified 5-fold, repeated 3 times)

| Model | Accuracy | Macro-F1 | Top-3 accuracy |
|---|---|---|---|
| Baseline (always "Engineering & Technical") | 0.312 | 0.048 | 0.628 |
| Random forest, RIASEC only | 0.745 | 0.622 | 0.961 |
| Random forest, RIASEC + psychology | 0.776 | 0.670 | 0.965 |
| Random forest, RIASEC + technical | 0.779 | 0.666 | 0.970 |
| Decision tree, all 18 features | 0.635 | 0.548 | 0.870 |
| **Random forest, all 18 features** | 0.792 | 0.683 | 0.974 |

Tuning (2 repeats, by macro-F1): best forest `forest depth=None leaf=3`, best tree `tree depth=6 leaf=10`.

## Fields (occupations per field)

- Agriculture & Environment: 30
- Business & Management: 94
- Education & Research: 99
- Engineering & Technical: 273
- Finance & Banking: 21
- Health & Medicine: 104
- IT & Software: 36
- Law & Policy: 7
- Media, Arts & Design: 39
- Support Services: 173

## Most important features (forest)

- riasec.R: 0.111
- riasec.E: 0.110
- riasec.A: 0.094
- riasec.C: 0.076
- riasec.I: 0.075
- riasec.S: 0.064
- tech.numerical: 0.062
- tech.verbal: 0.050
- psych.innovation: 0.050
- psych.empathy: 0.043

## Readable rule set (a single depth-4 tree, for explanation only)

Values are ipsative z-scores: above 0 means "stronger than the person's own average in that part of the test".

```
|--- riasec.A <= 0.70
|   |--- riasec.E <= -0.03
|   |   |--- riasec.S <= -0.29
|   |   |   |--- riasec.R <= 0.43
|   |   |   |   |--- class: IT & Software
|   |   |   |--- riasec.R >  0.43
|   |   |   |   |--- class: Engineering & Technical
|   |   |--- riasec.S >  -0.29
|   |   |   |--- riasec.A <= -0.97
|   |   |   |   |--- class: Health & Medicine
|   |   |   |--- riasec.A >  -0.97
|   |   |   |   |--- class: Education & Research
|   |--- riasec.E >  -0.03
|   |   |--- tech.numerical <= -0.14
|   |   |   |--- riasec.R <= -1.17
|   |   |   |   |--- class: Law & Policy
|   |   |   |--- riasec.R >  -1.17
|   |   |   |   |--- class: Support Services
|   |   |--- tech.numerical >  -0.14
|   |   |   |--- riasec.E <= 1.05
|   |   |   |   |--- class: Finance & Banking
|   |   |   |--- riasec.E >  1.05
|   |   |   |   |--- class: Business & Management
|--- riasec.A >  0.70
|   |--- riasec.I <= -0.17
|   |   |--- tech.computing <= -0.03
|   |   |   |--- class: Media, Arts & Design
|   |   |--- tech.computing >  -0.03
|   |   |   |--- class: Media, Arts & Design
|   |--- riasec.I >  -0.17
|   |   |--- class: Media, Arts & Design
```
