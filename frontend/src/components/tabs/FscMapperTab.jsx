import React, { useEffect, useState } from 'react';
import { useRestoredValue } from '../../hooks/useRestoredValue.js';
import { streamsForLevel, profileStream, normalizeStream } from '../../config/educationLevels.js';
import { EmptyState } from '../common/EmptyState.jsx';
import { 
  Award, 
  BookOpen, 
  Calculator, 
  CheckCircle2, 
  ArrowRight, 
  TrendingUp,
  ChevronDown,
  ChevronUp,
  FileText
} from 'lucide-react';
import { SourceStamp, formatDay } from '../common/SourceStamp.jsx';
import { RouteNote } from '../career/RouteNote.jsx';
import { translations } from '../../data/translations.js';
import { tr } from '../../utils/translator.js';
import { SampleDataNotice } from '../common/SearchableSelect.jsx';
import { passingPercentProblem } from '../../auth/accountRules.js';

export function FscMapperTab({ profile, onNavigate, lang }) {
  const t = translations[lang];

  const [fscPct, setFscPct] = useRestoredValue(profile?.marks?.fscPct || '', 80);
  const [entryTestScore, setEntryTestScore] = useRestoredValue(profile?.marks?.entryTestScore || '', 75);
  const [stream, setStream] = useRestoredValue(profileStream(profile), '');
  const [city, setCity] = useRestoredValue(profile?.city || '', '');
  const [budgetAnnualPkr, setBudgetAnnualPkr] = useRestoredValue(profile?.budgetAnnualPkr || profile?.budget?.annualPkr || '', '');
  const streamChoices = streamsForLevel(profile?.education?.level);
  const [interests, setInterests] = useRestoredValue(Array.isArray(profile?.interests) ? profile.interests.join(', ') : (profile?.interests || ''), '');
  const [calcResult, setCalcResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [marksError, setMarksError] = useState('');
  const [expandedTest, setExpandedTest] = useState(null);
  // Entry tests come from the API: NexStep's guide plus dates read from the official sites.
  const [entryTests, setEntryTests] = useState(null);
  useEffect(() => {
    let alive = true;
    fetch('/api/entry-tests')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d) => { if (alive) setEntryTests(Array.isArray(d?.data) ? d.data : []); })
      .catch(() => { if (alive) setEntryTests([]); });
    return () => { alive = false; };
  }, []);
  const today = new Date().toISOString().slice(0, 10);
  // IBCC equivalence: the average of the three A-Level grades, as a share of 1100 marks.
  const [aLevelGrades, setALevelGrades] = useState([90, 90, 90]);
  const ibccPct = Math.round(aLevelGrades.reduce((sum, g) => sum + g, 0) / aLevelGrades.length);
  const ibccMarks = Math.round((ibccPct / 100) * 1100);

  const handleCalculateMerit = async () => {
    const problem = passingPercentProblem(fscPct, 'FSc percentage', 'fscUniversity') || passingPercentProblem(entryTestScore, 'Entry test score', 'entryTest');
    setMarksError(problem || '');
    if (problem) return;
    setLoading(true);
    try {
      const response = await fetch('/api/calculate-fsc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fscPct,
          entryTestScore,
          stream,
          city,
          budgetAnnualPkr,
          interests,
          topRiasecCluster: profile?.topRiasecCluster || profile?.riasecCode || '',
        })
      });
      const data = await response.json();
      setCalcResult({
        ...data,
        aggregateScore: Number(data?.aggregateScore) || 0,
        matches: Array.isArray(data?.matches) ? data.matches.map((career) => ({
          ...career,
          topUniversities: Array.isArray(career?.topUniversities) ? career.topUniversities : [],
          entryTests: Array.isArray(career?.entryTests) ? career.entryTests : [],
        })) : [],
      });
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <header className="dash-head ns-pagehead"><div>
        <p className="dash-date">{lang === 'ur' ? 'انٹر کا گروپ' : 'Your Inter group'}</p>
        <h1 className="dash-title">{lang === 'ur' ? t.fscMapper.title : <>Stream <em>mapper</em></>}</h1>
        <p className="dash-context">{lang === 'ur' ? t.fscMapper.inputMarks : 'Enter your marks to see which groups, degrees and careers they open, and the bridge to any you are not in yet.'}</p>
      </div></header>
      <SampleDataNotice lang={lang} />
      {/* Merit Calculator Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-2">
          <Award className="w-5 h-5 text-emerald-600" />
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">{lang === 'ur' ? 'میرٹ' : 'Your marks'}</h2>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">{t.fscMapper.inputMarks}</p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">FSc / Inter Percentage %</label>
            <input
              type="number"
              value={fscPct}
              onChange={(e) => setFscPct(parseFloat(e.target.value) || 0)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 font-bold text-slate-900 focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Preferred city</label>
            <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="e.g. Islamabad" className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Annual budget (PKR)</label>
            <input type="number" value={budgetAnnualPkr} onChange={(e) => setBudgetAnnualPkr(e.target.value)} placeholder="e.g. 250000" className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Interests or skills</label>
            <input value={interests} onChange={(e) => setInterests(e.target.value)} placeholder="e.g. coding, maths" className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Entry Test Score % (or Marks)</label>
            <input
              type="number"
              value={entryTestScore}
              onChange={(e) => setEntryTestScore(parseFloat(e.target.value) || 0)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 font-bold text-slate-900 focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">{t.profile.fscStream}</label>
            <select
              value={normalizeStream(stream) || stream}
              onChange={(e) => setStream(normalizeStream(e.target.value) || e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
            >
              <option value="">Select stream</option>
              {streamChoices.map((s) => (
                <option key={s} value={s}>{tr(s, lang)}</option>
              ))}
              {stream && !streamChoices.includes(normalizeStream(stream)) && !streamChoices.includes(stream) && (
                <option value={stream}>{stream}</option>
              )}
            </select>
          </div>
        </div>

        <button
          onClick={handleCalculateMerit}
          disabled={loading}
          className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md transition-all flex items-center gap-2"
        >
          <Calculator className="w-4 h-4" />
          <span>{loading ? 'Calculating Merit Score...' : t.fscMapper.calculateMatches}</span>
        </button>
        {marksError && <p role="alert" className="text-sm text-red-600">{marksError}</p>}
      </div>

      {/* IBCC Cambridge A-Level Equivalence Calculator */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-blue-600" />
            <h2 className="text-base font-bold text-slate-900">Cambridge O/A-Level IBCC Equivalence Calculator</h2>
          </div>
          <span className="px-2.5 py-1 rounded-md bg-blue-50 text-blue-700 text-xs font-bold border border-blue-200">
            Official IBCC Formula
          </span>
        </div>
        <p className="text-xs text-slate-500">
          Convert A-Level letter grades (A*, A, B, C, D) into certified IBCC percentage and 1100-mark aggregate for Pakistani medical and engineering admission.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
          {['Subject 1', 'Subject 2', 'Subject 3'].map((sub, idx) => (
            <div key={idx} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <label className="block text-xs font-bold text-slate-700">{sub} Grade</label>
              <select
                value={aLevelGrades[idx]}
                onChange={(e) => setALevelGrades((prev) => prev.map((g, i) => (i === idx ? Number(e.target.value) : g)))}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-300 font-bold text-slate-900 text-xs"
              >
                <option value="90">A* (90% Marks)</option>
                <option value="85">A (85% Marks)</option>
                <option value="75">B (75% Marks)</option>
                <option value="65">C (65% Marks)</option>
                <option value="55">D (55% Marks)</option>
              </select>
            </div>
          ))}
        </div>
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between text-xs">
          <div>
            <span className="font-bold text-slate-900 block">Estimated IBCC Equivalent Marks:</span>
            <span className="text-slate-600">{ibccPct >= 60 ? 'Meets eligibility for PMDC Medical & PEC Engineering entry tests.' : 'Below the 60% needed for PMDC Medical & PEC Engineering entry tests.'}</span>
          </div>
          <span className="text-lg font-extrabold text-emerald-700">{ibccMarks} / 1100 ({ibccPct}%)</span>
        </div>
      </div>

      {/* Calculator Output */}
      {calcResult && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-6">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-base font-bold text-slate-900">{t.fscMapper.eligibleTracks}</h2>
              <p className="text-xs text-slate-500">Based on Pakistan standard 50% FSc + 50% Entry Test aggregate formula</p>
            </div>
            <div className="text-right">
              <span className="text-xs text-slate-500 block">Your Aggregate</span>
              <span className="text-xl font-extrabold text-emerald-700">{calcResult.aggregateScore}%</span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {Array.isArray(calcResult.matches) && calcResult.matches.map((car) => {
              // Strong / Possible / Reach each get their own colour.
              const fitTone = car.fitCategory === 'Strong Match' ? 'bg-emerald-100 text-emerald-800'
                : car.fitCategory === 'Possible Match' ? 'bg-amber-100 text-amber-800' : 'bg-rose-100 text-rose-800';
              return (
                <div key={car.id} className="p-5 rounded-2xl border border-slate-200 bg-slate-50 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-sm text-slate-900">
                      {lang === 'ur' ? car.titleUr : car.title}
                    </h3>
                    <span className={`px-2.5 py-0.5 rounded text-[11px] font-bold ${fitTone}`}>
                      {car.fitCategory}
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 line-clamp-2">{car.description}</p>

                  <div className="text-xs space-y-1 text-slate-700 dark:text-slate-300">
                    <div><strong>Suggested campuses:</strong> {car.topUniversities.length ? car.topUniversities.map((university) => typeof university === 'string' ? university : `${university.name} (${university.city})`).join(', ') : 'Review university options'}</div>
                    <div><strong>Entry Tests:</strong> {car.entryTests.join(', ')}</div>
                    <div><strong>Past cutoff:</strong> {car.historicalCutoff || 'See the verified year on each university.'}</div>
                    <div><strong>Scholarships:</strong> {(car.scholarships || []).join(', ') || 'HEC, PEEF, and provincial schemes'}</div>
                    <div><strong>Monthly Salary PKR:</strong> {car.avgSalaryPkr}</div>
                  </div>

                  {car.route && (car.route.kind === 'bridge' || car.route.kind === 'switch') && <div className="mt-2"><RouteNote route={car.route} /></div>}
                  {Array.isArray(car.why) && (
                    <ul className="text-[11px] leading-5 text-slate-600 dark:text-slate-400 list-disc ps-4">
                      {car.why.slice(0, 3).map((reason, reasonIndex) => <li key={reasonIndex}>{reason}</li>)}
                    </ul>
                  )}

                  <button
                    onClick={() => onNavigate('universities')}
                    className="w-full mt-2 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <span>View University Merit Cutoffs</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Entry Test Guide Section */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
          <BookOpen className="w-5 h-5 text-emerald-600" />
          <h2 className="text-base font-bold text-slate-900">{t.fscMapper.entryTestGuide}</h2>
        </div>

        <div className="space-y-3">
          {entryTests === null && <p className="text-xs text-slate-500">Loading entry tests…</p>}
          {entryTests?.length === 0 && <EmptyState title="No entry tests yet" message="Entry test details (MDCAT, ECAT, NET, etc.) will appear here once they are added." />}
          {(entryTests || []).map((test) => {
            const isExpanded = expandedTest === test.id;
            return (
              <div key={test.id} className="rounded-xl border border-slate-200 bg-slate-50 overflow-hidden">
                <div 
                  onClick={() => setExpandedTest(isExpanded ? null : test.id)}
                  className="p-4 flex items-center justify-between cursor-pointer hover:bg-slate-100/80 transition-colors"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-sm text-slate-900">{test.name}</span>
                      <span className="text-[11px] px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">
                        {test.conductedBy}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">{test.fullName}</p>
                    {(test.registrationDeadline || test.testDate) && (
                      <p className="text-[11px] font-semibold text-slate-700">
                        {test.registrationDeadline && (test.registrationDeadline < today
                          ? <span className="text-slate-500">Registration closed {formatDay(test.registrationDeadline)}</span>
                          : <span className="text-red-700">Register by {formatDay(test.registrationDeadline)}</span>)}
                        {test.registrationDeadline && test.testDate && ' · '}
                        {test.testDate && <span>Test {test.testDate < today ? 'was on' : 'on'} {formatDay(test.testDate)}</span>}
                      </p>
                    )}
                  </div>

                  {isExpanded ? <ChevronUp className="w-5 h-5 text-slate-500" /> : <ChevronDown className="w-5 h-5 text-slate-500" />}
                </div>

                {isExpanded && (
                  <div className="p-4 pt-0 border-t border-slate-200/60 bg-white space-y-3 text-xs">
                    <div>
                      <strong className="text-slate-800">Merit Cutoff & Eligibility:</strong>
                      <p className="text-slate-600 mt-0.5">{test.cutoffRangePct}</p>
                    </div>

                    <div>
                      <strong className="text-slate-800">Syllabus and paper pattern:</strong>
                      <p className="text-slate-600 mt-0.5">{test.testPattern}</p>
                    </div>

                    <div>
                      <strong className="text-slate-800">Registration Season:</strong>
                      <p className="text-emerald-700 font-semibold mt-0.5">{test.registrationMonth}</p>
                    </div>

                    {test.latestNotice && (
                      <div>
                        <strong className="text-slate-800">Latest official notice:</strong>
                        <p className="text-slate-600 mt-0.5">{test.latestNotice}</p>
                      </div>
                    )}

                    <div>
                      <strong className="text-slate-800">Preparation Tips:</strong>
                      <ul className="list-disc list-inside text-slate-600 mt-1 space-y-1">
                        {(test.preparationTips || []).map((tip, idx) => (
                          <li key={idx}>{tip}</li>
                        ))}
                      </ul>
                    </div>

                    <SourceStamp sourceUrl={test.sourceUrl || test.officialUrl} retrievedAt={test.retrievedAt} verificationStatus={test.verificationStatus} freshnessStatus={test.freshnessStatus} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
