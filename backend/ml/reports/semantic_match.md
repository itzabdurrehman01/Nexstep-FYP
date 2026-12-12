# Semantic matching

Lets the CV analyser match jobs and careers by meaning, not only by shared keywords.

- **Vectors:** GloVe 2024 (Stanford NLP; Wikipedia + Gigaword 5, 11.9B tokens; 50 dimensions; PDDL). The newest GloVe release.
- **Kept:** 19,220 words — the 12,000 most frequent plus every word in O*NET 31.0 titles, descriptions and software skills and NexStep's jobs and degrees; stored as 8-bit integers.
- **Text vector:** SIF-weighted average of word vectors (rarer words count more), unit length; similarity = cosine.

| Check | Result | Chance / baseline |
|---|---|---|
| O*NET related occupations vs. random (AUC, 4,602 expert-rated pairs) | 0.815 | 0.500 |
| NexStep job field, nearest centroid, leave-one-out | 0.566 | 0.180 (always "Engineering & Technical") |

Examples: Frontend Engineer ~ React Developer: 0.40; Staff Nurse ~ Registered Nurse: 0.84; Staff Nurse ~ Software Engineer: 0.53; Accountant ~ Finance Officer: 0.68; Civil Engineer ~ Site Engineer: 0.81; Teacher ~ Data Analyst: 0.40

Limits: general English vectors, not trained on Pakistani job ads; Urdu and Roman Urdu words are mostly missing.
Used only to re-rank and widen keyword matches, never alone.
