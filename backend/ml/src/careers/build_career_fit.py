"""
Career-fit model for NexStep: how well a student's study track (e.g. DAE Electronics) fits a career or degree.

Data: O*NET 31.0 (U.S. Department of Labor/ETA, CC BY 4.0) — expert and worker ratings of how important each of
33 knowledge areas (Computers and Electronics, Building and Construction, Medicine, …) is in ~900 occupations.

Model:
  * Every occupation becomes a knowledge profile: its 33 importance ratings, centred on the average occupation
    (so areas every job needs, such as English, do not dominate) and scaled to unit length.
  * A career or degree is placed by matching its title to O*NET's occupation titles and reported job titles
    (TF-IDF word match; runtime in src/ml/careerFitModel.ts) and averaging the top matches' profiles.
  * A DAE trade is the profile of the technician occupations it trains for (e.g. Electronics → Electrical and
    Electronic Engineering Technicians, Electronics Repairers, Mechatronics Technicians).
  * Fit = cosine similarity of the two profiles (-1 … 1).
Evaluation: O*NET's expert "Related Occupations" (primary) vs. random pairs — AUC of the profile similarity
(0.5 = chance); and each DAE trade's own technician occupations must rank in its top occupations.
Writes src/ml/careerFitModel.json and ml/reports/career_fit_model.md.

Run:  NEXSTEP_DATASETS=<datasets folder> D:/FYP/.venv-py312/Scripts/python.exe -I ml/src/careers/build_career_fit.py
"""
import datetime, json, os, pathlib, random
import numpy as np

ROOT = pathlib.Path(__file__).resolve().parents[3]
ONET = pathlib.Path(os.environ.get('NEXSTEP_DATASETS', ROOT.parent / 'datasets')) / 'onet-31.0' / 'db_31_0_text'
OUT = ROOT / 'src' / 'ml' / 'careerFitModel.json'
REPORT = ROOT / 'ml' / 'reports' / 'career_fit_model.md'

# DAE trades (Pakistani boards) -> the engineer occupation of the discipline (a DAE is an Associate Engineer) and
# the technician occupations it trains for.
TRACKS = {
    'Electronics': ['17-2072.00', '17-3023.00', '49-2094.00', '17-3024.00', '49-2093.00'],
    'Electrical': ['17-2071.00', '17-3023.00', '47-2111.00', '49-9051.00', '49-2095.00'],
    'Mechanical': ['17-2141.00', '17-3027.00', '49-9041.00', '17-3027.01', '51-4041.00'],
    'Civil': ['17-2051.00', '17-3022.00', '17-3031.00', '47-1011.00', '17-3011.00'],
    'Computer / IT': ['15-1232.00', '15-1231.00', '15-1254.00', '15-1251.00'],
    'Chemical': ['17-2041.00', '19-4031.00', '51-9011.00', '19-4099.00'],
    'Auto & Diesel': ['49-3023.00', '49-3031.00', '17-3027.01'],
    'Telecommunication': ['49-2022.00', '17-3023.00', '49-9052.00'],
    'Architecture': ['17-3011.00', '17-1011.00', '17-3019.00'],
}

def table(name):
    lines = (ONET / name).read_text(encoding='utf8').splitlines()
    head = lines[0].split('\t')
    return [dict(zip(head, ln.split('\t'))) for ln in lines[1:]]

def main():
    occ = {r['O*NET-SOC Code']: r['Title'] for r in table('Occupation Data.txt')}
    areas, ratings = [], {}
    for r in table('Knowledge.txt'):
        if r['Scale ID'] != 'IM': continue
        if r['Element Name'] not in areas: areas.append(r['Element Name'])
        ratings.setdefault(r['O*NET-SOC Code'], {})[r['Element Name']] = float(r['Data Value'])
    codes = [c for c in ratings if len(ratings[c]) == len(areas) and c in occ]
    X = np.array([[ratings[c][a] for a in areas] for c in codes])
    mean = X.mean(0)
    P = X - mean
    P = P / np.linalg.norm(P, axis=1, keepdims=True)
    idx = {c: i for i, c in enumerate(codes)}

    # Titles for matching: official titles plus reported job titles.
    titles = [(occ[c], idx[c]) for c in codes]
    seen = {t.lower() for t, _ in titles}
    for r in table('Sample of Reported Titles.txt'):
        c, t = r['O*NET-SOC Code'], r['Reported Job Title'].strip()
        if c in idx and t and t.lower() not in seen:
            seen.add(t.lower()); titles.append((t, idx[c]))

    # Evaluation 1: related occupations.
    rng = random.Random(42); pos, neg = [], []
    for r in table('Related Occupations.txt'):
        a, b = r['O*NET-SOC Code'], r['Related O*NET-SOC Code']
        if r['Relatedness Tier'] != 'Primary-Short' or a not in idx or b not in idx: continue
        pos.append(float(P[idx[a]] @ P[idx[b]]))
        c = rng.choice(codes)
        while c in (a, b): c = rng.choice(codes)
        neg.append(float(P[idx[a]] @ P[idx[c]]))
    s = np.array(pos + neg); lab = np.array([1] * len(pos) + [0] * len(neg))
    ranks = np.empty(len(s)); ranks[s.argsort()] = np.arange(1, len(s) + 1)
    auc = float((ranks[lab == 1].sum() - len(pos) * (len(pos) + 1) / 2) / (len(pos) * len(neg)))

    # Evaluation 2: each trade's profile should put its own occupations near the top of all ~900.
    track_vec, track_eval = {}, {}
    for t, cs in TRACKS.items():
        cs = [c for c in cs if c in idx]
        v = P[[idx[c] for c in cs]].mean(0); v = v / np.linalg.norm(v)
        track_vec[t] = v
        order = np.argsort(-(P @ v)); rank_of = {codes[i]: r for r, i in enumerate(order)}
        track_eval[t] = {'occupations': len(cs), 'worstRankOfOwn': int(max(rank_of[c] for c in cs)) + 1,
                         'top5': [occ[codes[i]] for i in order[:5]]}

    model = {
        'modelVersion': 'career-fit-onet31-knowledge-1.0.0',
        'builtAt': datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds'),
        'areas': areas,
        'occupations': [{'code': c, 'title': occ[c], 'v': [round(float(x), 3) for x in P[i]]} for i, c in enumerate(codes)],
        'titles': titles,
        'tracks': {t: [round(float(x), 4) for x in v] for t, v in track_vec.items()},
        'metrics': {'relatedOccupationsAuc': round(auc, 3), 'relatedPairs': len(pos)},
        'trackCheck': track_eval,
        'dataset': {'source': 'O*NET 31.0 Database, U.S. Department of Labor/ETA (CC BY 4.0)', 'occupations': len(codes),
                    'knowledgeAreas': len(areas), 'titles': len(titles)},
    }
    OUT.write_text(json.dumps(model, separators=(',', ':')), encoding='utf8')
    REPORT.write_text(f"""# Career-fit model

Measures how well a student's study track fits a career or degree, so a DAE Electronics student is pointed to
electronics and electrical careers before unrelated ones.

- **Data:** O*NET 31.0 (U.S. Department of Labor/ETA, CC BY 4.0): importance of {len(areas)} knowledge areas in {len(codes)} occupations.
- **Model:** each occupation's knowledge profile, centred on the average occupation and unit length; careers and degrees are
  placed by matching their titles to {len(titles):,} O*NET titles; DAE trades by the technician occupations they train for.
  Fit = cosine similarity.
- **Check 1:** O*NET's expert-rated related occupations vs random pairs ({len(pos):,} pairs): **AUC {auc:.3f}** (0.5 = chance).
- **Check 2:** each trade's own occupations, ranked among all {len(codes)}:

| Trade | Worst rank of its own occupations | Top 5 occupations by fit |
|---|---|---|
""" + '\n'.join(f"| {t} | {e['worstRankOfOwn']} of {len(codes)} | {'; '.join(e['top5'])} |" for t, e in track_eval.items()) + """

Limits: O*NET describes US jobs; Pakistani DAE syllabi differ in detail. Used to rank careers for DAE students and to
suggest degrees; the student's interests (quiz) still count most.
""", encoding='utf8')
    print(f'occupations {len(codes)} titles {len(titles)} areas {len(areas)} | related AUC {auc:.3f} | {OUT.stat().st_size:,} bytes')
    for t, e in track_eval.items(): print(t, e['worstRankOfOwn'], e['top5'][:3])

if __name__ == '__main__':
    main()
