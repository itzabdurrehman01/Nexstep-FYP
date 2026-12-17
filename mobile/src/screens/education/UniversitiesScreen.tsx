/**
 * Universities — same filters, wording and cards as the website's UniversitiesTab.jsx:
 * city pre-set from the profile, sector / HEC tier / field dropdowns with counts, fee budget,
 * programmes matched to the student's group, compare up to 3, bookmarks and the city map.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Linking, Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { AlertTriangle, Bookmark, Building2, Check, ChevronDown, ChevronUp, DollarSign, ExternalLink, Globe, GraduationCap, Layers, MapPin, Minus, Plus, Search, X } from 'lucide-react-native';
import { apiClient } from '../../api/client';
import { fetchProfile, fetchUniversities } from '../../api/careers';
import { addBookmark, fetchBookmarks, removeBookmark } from '../../api/features';
import { SampleDataNotice, SelectField } from '../../components/SelectField';
import { SourceStamp } from '../../components/SourceStamp';
import { useTheme } from '../../context/ThemeContext';
import { buildCityMapHtml, groupUniversitiesByCity, sortCitiesNear } from '../../data/pakistanCities';
import { FIELD_GROUPS, fieldsForPrograms } from '../../utils/fieldOfStudy';
import { matchesStream, profileStream } from '../../utils/streamMatch';
import { Colors, FontSize, FontWeight, Radius, Spacing, Fonts } from '../../utils/theme';
import { trackUsage } from '../../utils/usageTracker';
import { buildMeritIndex, degreeOptions, degreesFor, formatPct, formatRange, meritForDegree, meritRange, type DegreeMerit, type MeritIndex } from '../../utils/degreeMerit';

type Uni = {
  id: string; name: string; shortName?: string; city: string; province: string; type: string; hecRankTier: string;
  annualFeePkr: number; lastMeritCutoffPct: number; websiteUrl: string; programs: string[]; hasHostel: boolean | null;
  fields: string[]; description?: string; sourceName?: string; isSample?: boolean; verifiedYear?: number;
  sourcePageUrl?: string | null; retrievedAt?: string | null; freshnessStatus?: string | null;
};

const toUniversity = (u: any, index: number): Uni => {
  const programs = Array.isArray(u?.programs) ? u.programs : [];
  return {
    ...u,
    id: String(u?.id ?? `university-${index}`),
    name: u?.name || 'University listing',
    city: u?.city || 'Pakistan',
    province: u?.province || '',
    type: u?.type || 'Recognized',
    hecRankTier: u?.hecRankTier || u?.tier || 'Recognized',
    annualFeePkr: Number(u?.annualFeePkr) || 0,
    lastMeritCutoffPct: Number(u?.lastMeritCutoffPct) || 0,
    websiteUrl: u?.websiteUrl || u?.admissionsUrl || u?.officialWebsite || u?.official_website || u?.official_url || 'https://www.hec.gov.pk/english/universities/pages/recognised.aspx',
    programs,
    hasHostel: u?.hasHostel == null ? null : Boolean(u.hasHostel),
    fields: fieldsForPrograms(programs),
  };
};
// A fee, merit or hostel the university does not publish is shown as such, never as 0.
const feeText = (u: Uni) => (u.annualFeePkr ? `PKR ${(u.annualFeePkr / 1000).toFixed(0)}k/yr` : 'Not published');
const meritText = (u: Uni) => (u.lastMeritCutoffPct ? `${u.lastMeritCutoffPct}%` : 'Not published');
const hostelText = (u: Uni) => (u.hasHostel === true ? 'Available' : u.hasHostel === false ? 'No hostel' : 'Not stated');
const plural = (n: number) => `${n} ${n === 1 ? 'university' : 'universities'}`;

export function UniversitiesScreen() {
  const { colors: c } = useTheme();
  const [profile, setProfile] = useState<any>(null);
  const [allUnis, setAllUnis] = useState<Uni[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [search, setSearch] = useState('');
  const [city, setCity] = useState('All');
  const [type, setType] = useState('All');
  const [tier, setTier] = useState('All');
  const [field, setField] = useState('All');
  const [maxFee, setMaxFee] = useState(1500000);
  const [bookmarked, setBookmarked] = useState<string[]>([]);
  const [compare, setCompare] = useState<Uni[]>([]);
  const [showCompare, setShowCompare] = useState(false);
  const [limitWarn, setLimitWarn] = useState(false);
  const [view, setView] = useState<'grid' | 'map'>('grid');
  const [mapCity, setMapCity] = useState<string | null>(null);
  // Merit per degree at each university (e.g. CS 98%, Botany 97% at the same university).
  const [meritIndex, setMeritIndex] = useState<MeritIndex>(() => new Map());
  const [degree, setDegree] = useState('All');
  const [openMerit, setOpenMerit] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    fetchUniversities({ limit: '100' })
      .then((rows) => setAllUnis(rows.map(toUniversity)))
      .catch(() => setFetchError('Could not load universities right now. Please try again later.'))
      .finally(() => setLoading(false));
    fetchBookmarks().then((rows) => setBookmarked(rows.map((b: any) => String(b.id)))).catch(() => {});
    fetchProfile().then(setProfile).catch(() => {});
    apiClient.get('/api/merit-lists', { params: { type: 'university', limit: 200 } })
      .then(({ data }) => { if (Array.isArray(data?.data)) setMeritIndex(buildMeritIndex(data.data)); })
      .catch(() => {});
  }, []);

  const countBy = (key: keyof Uni) => allUnis.reduce((m, u) => { const k = u[key] as string; if (k) m.set(k, (m.get(k) || 0) + 1); return m; }, new Map<string, number>());
  const cityOptions = useMemo(() => [...countBy('city')].sort((a, b) => a[0].localeCompare(b[0])).map(([v, n]) => ({ value: v, label: v, hint: plural(n) })), [allUnis]); // eslint-disable-line react-hooks/exhaustive-deps
  const typeOptions = useMemo(() => [...countBy('type')].map(([v, n]) => ({ value: v, label: v, hint: `${n}` })), [allUnis]); // eslint-disable-line react-hooks/exhaustive-deps
  const tierOptions = useMemo(() => [...countBy('hecRankTier')].map(([v, n]) => ({ value: v, label: v, hint: `${n}` })), [allUnis]); // eslint-disable-line react-hooks/exhaustive-deps
  const fieldOptions = useMemo(() => FIELD_GROUPS.map(([name]) => ({ value: name, label: name, hint: plural(allUnis.filter((u) => u.fields.includes(name)).length) }))
    .filter((o) => !o.hint.startsWith('0 ')), [allUnis]);
  const uniOptions = useMemo(() => allUnis.map((u) => ({ value: u.id, label: u.name, hint: [u.city, u.type, u.annualFeePkr ? `PKR ${(u.annualFeePkr / 1000).toFixed(0)}k/yr` : null].filter(Boolean).join(' · ') })), [allUnis]);

  // The student's city is chosen automatically, as on the website.
  const profileCity = String(profile?.city || '').trim();
  useEffect(() => {
    if (!profileCity || !cityOptions.length) return;
    const hit = cityOptions.find((o) => o.value.toLowerCase() === profileCity.toLowerCase());
    if (hit) setCity(hit.value);
  }, [cityOptions, profileCity]);

  const studentStream = profileStream(profile);
  const unis = useMemo(() => {
    const base = allUnis.filter((u) => {
      if (city !== 'All' && u.city.toLowerCase() !== city.toLowerCase()) return false;
      if (type !== 'All' && u.type.toLowerCase() !== type.toLowerCase()) return false;
      if (tier !== 'All' && u.hecRankTier.toLowerCase() !== tier.toLowerCase()) return false;
      if (u.annualFeePkr && u.annualFeePkr > maxFee) return false;
      if (field !== 'All' && !u.fields.includes(field)) return false;
      if (search) {
        const q = search.toLowerCase();
        return u.name.toLowerCase().includes(q) || (u.shortName || '').toLowerCase().includes(q) || u.city.toLowerCase().includes(q) || u.programs.some((p) => p.toLowerCase().includes(q));
      }
      return true;
    });
    // A chosen degree shows only universities that publish merit for it, highest merit first.
    if (degree !== 'All') {
      return base
        .map((u) => ({ u, m: meritForDegree(degreesFor(meritIndex, u), degree) }))
        .filter((x): x is { u: Uni; m: DegreeMerit } => Boolean(x.m))
        .sort((a, b) => b.m.meritPct - a.m.meritPct)
        .map((x) => x.u);
    }
    // Group matches first, nothing hidden (same as the website).
    if (!studentStream || field !== 'All') return base;
    const fits = (u: Uni) => matchesStream(`${u.name} ${u.programs.join(' ')} ${u.description || ''}`, studentStream);
    return [...base].sort((a, b) => Number(fits(b)) - Number(fits(a)));
  }, [allUnis, search, city, type, tier, field, maxFee, studentStream, degree, meritIndex]);

  const meritDegreeOptions = useMemo(() => degreeOptions(meritIndex)
    .map((d) => ({ value: d.name, label: d.name, hint: plural(d.n) })), [meritIndex]);
  const toggleMeritList = (id: string) => setOpenMerit((prev) => { const next = new Set(prev); if (next.has(id)) next.delete(id); else next.add(id); return next; });

  const recommended = useMemo(() => {
    const marks = Number(profile?.marks?.fscPct || profile?.marks?.matricPct || 0);
    const budget = Number(profile?.budgetAnnualPkr || 0);
    const home = profileCity.toLowerCase();
    return [...allUnis]
      .filter((u) => !budget || !u.annualFeePkr || u.annualFeePkr <= budget)
      .filter((u) => {
        if (!marks) return true;
        // Within reach if the marks are near the merit of the chosen degree, or of any degree it offers.
        const degrees = degreesFor(meritIndex, u);
        if (degree !== 'All') { const m = meritForDegree(degrees, degree); return Boolean(m) && marks + 8 >= (m as DegreeMerit).meritPct; }
        const range = meritRange(degrees);
        const bar = range ? range.low : u.lastMeritCutoffPct;
        return !bar || marks + 8 >= bar;
      })
      .sort((a, b) => (home && a.city.toLowerCase() === home ? -1 : 0) - (home && b.city.toLowerCase() === home ? -1 : 0))
      .slice(0, 3);
  }, [allUnis, profile, profileCity, meritIndex, degree]);

  // the map always shows every university, whatever the list filters are
  const cityGroups = useMemo(() => sortCitiesNear(groupUniversitiesByCity(allUnis), profileCity), [allUnis, profileCity]);
  const activeGroup = cityGroups.find((g) => g.city === mapCity) || cityGroups[0] || null;
  const mapHtml = useMemo(() => buildCityMapHtml(cityGroups.map((g) => ({ city: g.city, lat: g.lat, lng: g.lng, count: g.universities.length })), profileCity), [cityGroups, profileCity]);

  const toggleBookmark = (u: Uni) => {
    if (bookmarked.includes(u.id)) {
      setBookmarked((b) => b.filter((id) => id !== u.id));
      removeBookmark(u.id).catch(() => {});
    } else {
      setBookmarked((b) => [...b, u.id]);
      trackUsage('university_view', u.id);
      addBookmark({ id: u.id, type: 'university', title: u.name, officialUrl: u.websiteUrl }).catch(() => {});
    }
  };
  const toggleCompare = (u: Uni) => {
    if (compare.some((x) => x.id === u.id)) { setCompare(compare.filter((x) => x.id !== u.id)); setLimitWarn(false); }
    else if (compare.length < 3) { trackUsage('university_view', u.id); setCompare([...compare, u]); setLimitWarn(false); }
    else { setLimitWarn(true); setTimeout(() => setLimitWarn(false), 4000); }
  };
  const resetFilters = () => { setSearch(''); setCity('All'); setType('All'); setTier('All'); setField('All'); setDegree('All'); setMaxFee(1500000); };
  const meritLabel = (u: Uni) => {
    const ds = degreesFor(meritIndex, u);
    if (degree !== 'All') { const m = meritForDegree(ds, degree); return m ? formatPct(m.meritPct) : 'Not published'; }
    const r = meritRange(ds);
    return r ? formatRange(r) : meritText(u);
  };
  const card = [styles.card, { backgroundColor: c.surface, borderColor: c.border }];

  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={card}>
        <View style={styles.row}>
          <View style={styles.heroIcon}><GraduationCap size={26} color="#020617" /></View>
          <View style={{ flex: 1, gap: 4 }}>
            <View style={styles.pill}><Check size={13} color="#0f7a58" /><Text style={styles.pillText}>HEC Recognized • {unis.length} Institutes</Text></View>
            <Text style={[styles.title, { color: c.text }]}>Pakistani Universities Directory</Text>
          </View>
        </View>
        {!!studentStream && <Text style={{ color: '#0d6349', fontSize: FontSize.xs, fontWeight: FontWeight.semibold }}>{studentStream} matches first — every university is still listed</Text>}
        <Text style={{ color: c.muted, fontSize: FontSize.sm, lineHeight: 20 }}>Filter Pakistani universities by HEC rank tier, annual fee budget, city, and offered programs</Text>

        <View style={[styles.row, { flexWrap: 'wrap' }]}>
          <View style={[styles.seg, { backgroundColor: c.surface2, borderColor: c.border }]} accessibilityRole="tablist">
            {(['grid', 'map'] as const).map((m) => (
              <TouchableOpacity key={m} onPress={() => setView(m)} accessibilityRole="tab" accessibilityState={{ selected: view === m }} style={[styles.segBtn, view === m && { backgroundColor: c.surface }]}>
                {m === 'map' && <MapPin size={13} color={view === m ? '#0d6349' : c.muted} />}
                <Text style={{ color: view === m ? '#0d6349' : c.muted, fontSize: FontSize.xs, fontWeight: FontWeight.bold }}>{m === 'grid' ? 'Grid View' : 'City Map'}</Text>
              </TouchableOpacity>
            ))}
          </View>
          {compare.length > 0 && (
            <TouchableOpacity onPress={() => setShowCompare(true)} style={styles.primaryBtn} accessibilityLabel={`Compare ${compare.length} selected universities`}>
              <Layers size={15} color="#fff" /><Text style={styles.primaryText}>Compare Selected (Max 3) ({compare.length})</Text>
            </TouchableOpacity>
          )}
        </View>
        {limitWarn && (
          <View style={[styles.row, styles.warn]}><Layers size={16} color="#855413" /><Text style={{ color: '#855413', fontSize: FontSize.sm, fontWeight: FontWeight.semibold, flex: 1 }}>You can compare up to 3 universities at a time. Remove one from your selection to add another.</Text></View>
        )}

        <View style={[styles.searchBox, { borderColor: c.border, backgroundColor: c.surface }]}>
          <Search size={16} color={c.muted} />
          <TextInput value={search} onChangeText={setSearch} placeholder="Search by university name, program or city..." placeholderTextColor={c.muted}
            accessibilityLabel="Search universities by name, short code, city or program" style={{ flex: 1, color: c.text, paddingVertical: 10 }} />
        </View>
        <SelectField value={city} onChange={setCity} options={cityOptions} allLabel="All Cities" searchPlaceholder="Search city…" label="City" />
        <SelectField value={type} onChange={setType} options={typeOptions} allLabel="All Sectors" searchPlaceholder="Search sector…" label="Sector" />
        <SelectField value={tier} onChange={setTier} options={tierOptions} allLabel="All Tiers" searchPlaceholder="Search tier…" label="HEC tier" />
        <SelectField value={field} onChange={setField} options={fieldOptions} allLabel="All fields of study" searchPlaceholder="Search field…" label="Field of study" />
        <SelectField value={degree} onChange={setDegree} options={meritDegreeOptions} allLabel="All degrees" searchPlaceholder="Search a degree, e.g. Computer Science…" label="Merit for a degree" />
        <SelectField label="Compare universities (up to 3)" value="" options={uniOptions.filter((o) => !compare.some((x) => x.id === o.value))}
          onChange={(id) => { const u = allUnis.find((x) => x.id === id); if (u) toggleCompare(u); }}
          placeholder={compare.length ? `${compare.length} selected — add another…` : 'Pick a university to compare…'} searchPlaceholder="Search by name, city…" />
        <SelectField label="Find a university" value="" options={uniOptions}
          onChange={(id) => { const u = allUnis.find((x) => x.id === id); if (u) { setCity('All'); setType('All'); setTier('All'); setMaxFee(2000000); setSearch(u.name); } }}
          placeholder={`Search all ${allUnis.length} universities…`} searchPlaceholder="Type a university name…" />
        <SampleDataNotice show={allUnis.some((u) => u.isSample)} />

        <View style={styles.row}><DollarSign size={15} color="#179068" /><Text style={{ color: c.text, fontSize: FontSize.sm, fontWeight: FontWeight.semibold }}>Max Annual Fee (PKR): <Text style={{ color: '#0d6349', fontWeight: FontWeight.extrabold }}>PKR {maxFee.toLocaleString()}</Text></Text></View>
        <View style={styles.row} accessibilityLabel="Maximum annual fee budget">
          <TouchableOpacity onPress={() => setMaxFee((f) => Math.max(40000, f - 50000))} style={[styles.step, { borderColor: c.border }]} accessibilityLabel="Lower budget"><Minus size={16} color={c.text} /></TouchableOpacity>
          <View style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: c.surface2, overflow: 'hidden' }}><View style={{ height: '100%', width: `${((maxFee - 40000) / (2000000 - 40000)) * 100}%`, backgroundColor: '#0f7a58' }} /></View>
          <TouchableOpacity onPress={() => setMaxFee((f) => Math.min(2000000, f + 50000))} style={[styles.step, { borderColor: c.border }]} accessibilityLabel="Raise budget"><Plus size={16} color={c.text} /></TouchableOpacity>
        </View>
      </View>

      {!!fetchError && <View style={[styles.row, styles.info]}><AlertTriangle size={16} color="#264940" /><Text style={{ color: '#264940', fontSize: FontSize.sm, fontWeight: FontWeight.semibold, flex: 1 }}>{fetchError}</Text></View>}

      {view === 'map' ? (
        <View style={{ gap: Spacing.sm }}>
          <View style={[styles.map, { borderColor: c.border }]}>
            <WebView originWhitelist={['*']} source={{ html: mapHtml }} onMessage={(e) => { try { setMapCity(JSON.parse(e.nativeEvent.data).city); } catch { /* ignore */ } }} style={{ flex: 1, backgroundColor: 'transparent' }} />
          </View>
          {activeGroup && (
            <View style={card}>
              <Text style={{ color: c.text, fontWeight: FontWeight.bold }}>{activeGroup.city}{activeGroup.province ? `, ${activeGroup.province}` : ''} · {plural(activeGroup.universities.length)}</Text>
              {activeGroup.universities.map((u: Uni) => <Text key={u.id} style={{ color: c.text, fontSize: FontSize.sm }}>• {u.name}</Text>)}
            </View>
          )}
        </View>
      ) : loading && allUnis.length === 0 ? (
        <View style={{ paddingVertical: 60, alignItems: 'center', gap: 8 }}><ActivityIndicator color={c.muted} /><Text style={{ color: c.muted, fontSize: FontSize.sm }}>Loading universities…</Text></View>
      ) : unis.length === 0 ? (
        <View style={[styles.empty, { borderColor: c.border }]}>
          <Building2 size={34} color={c.muted} />
          <Text style={{ color: c.text, fontWeight: FontWeight.bold }}>No universities match your filters</Text>
          <Text style={{ color: c.muted, fontSize: FontSize.sm, textAlign: 'center' }}>Try expanding your budget slider, selecting a different city, or clearing the search box.</Text>
          <TouchableOpacity onPress={resetFilters} style={[styles.ghostBtn, { borderColor: c.border }]}><Text style={{ color: c.text, fontWeight: FontWeight.semibold }}>Reset All Filters</Text></TouchableOpacity>
        </View>
      ) : (
        <>
          {recommended.length > 0 && (
            <View style={[styles.card, { backgroundColor: '#ecfdf5', borderColor: '#a7f3d0' }]}>
              <Text style={{ color: '#12201a', fontWeight: FontWeight.bold, fontSize: FontSize.sm }}>Matched to your marks, budget, and city</Text>
              <Text style={{ color: '#475569', fontSize: FontSize.xs, lineHeight: 18 }}>{recommended.map((u) => `${u.name} (${u.city})`).join(' · ')}</Text>
            </View>
          )}
          {unis.map((u) => {
            const sel = compare.some((x) => x.id === u.id);
            const saved = bookmarked.includes(u.id);
            const degrees = degreesFor(meritIndex, u);
            const range = meritRange(degrees);
            const chosen = degree !== 'All' ? meritForDegree(degrees, degree) : null;
            const q = search.trim().toLowerCase();
            // Degrees the student searched for or picked come first, then the rest by merit.
            const ordered = q || chosen
              ? [...degrees].sort((a, b) => {
                  const hit = (d: DegreeMerit) => ((chosen && d === chosen) || (q && d.programName.toLowerCase().includes(q)) ? 1 : 0);
                  return hit(b) - hit(a);
                })
              : degrees;
            const meritOpen = openMerit.has(u.id);
            const shown = meritOpen ? ordered : ordered.slice(0, 4);
            const meritTitle = chosen ? `MERIT · ${chosen.programName.toUpperCase()}` : range ? 'MERIT BY DEGREE' : 'LAST MERIT CUTOFF';
            const meritValue = chosen ? `${formatPct(chosen.meritPct)} (${chosen.academicYear})` : range ? `${formatRange(range)} · ${range.count} ${range.count === 1 ? 'degree' : 'degrees'}` : meritText(u);
            return (
              <View key={u.id} style={card}>
                <View style={[styles.row, { alignItems: 'flex-start' }]}>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={{ color: c.text, fontWeight: FontWeight.bold, fontSize: FontSize.base }}>{u.name}</Text>
                    <View style={styles.row}><MapPin size={13} color="#0f7a58" /><Text style={{ color: c.muted, fontSize: FontSize.xs }}>{u.city}{u.province ? `, ${u.province}` : ''}</Text></View>
                    <View style={[styles.row, styles.badge, { backgroundColor: '#ecfdf5' }]}><Check size={11} color="#0d6349" /><Text style={{ color: '#0d6349', fontSize: 10, fontWeight: FontWeight.bold, flexShrink: 1 }}>{u.sourceName || 'HEC Pakistan Recognized'} • {u.isSample ? 'SAMPLE' : 'VERIFIED'}{!u.retrievedAt && u.verifiedYear ? ` • checked ${u.verifiedYear}` : ''}</Text></View>
                    <SourceStamp sourceUrl={u.sourcePageUrl} retrievedAt={u.retrievedAt} freshnessStatus={u.freshnessStatus} color={c.muted} />
                  </View>
                  <TouchableOpacity onPress={() => toggleBookmark(u)} accessibilityLabel={saved ? 'Remove from saved bookmarks' : 'Save bookmark'} accessibilityState={{ selected: saved }}
                    style={[styles.bookmark, { borderColor: saved ? '#fde68a' : c.border, backgroundColor: saved ? '#fcf6ea' : c.surface2 }]}>
                    <Bookmark size={16} color={saved ? '#c9861f' : c.muted} fill={saved ? '#c9861f' : 'transparent'} />
                  </TouchableOpacity>
                  <Text style={[styles.badge, { backgroundColor: u.type === 'Public' ? '#eef3f2' : '#f6f0f2', color: u.type === 'Public' ? '#264940' : '#6d3f56', fontSize: 11, fontWeight: FontWeight.bold }]}>{u.type}</Text>
                </View>
                <View style={[styles.stats, { backgroundColor: c.surface2, borderColor: c.border }]}>
                  {([[meritTitle, meritValue, '#0d6349'], ['ANNUAL FEE', feeText(u), c.text], ['HEC RANKING', u.hecRankTier, c.text], ['HOSTEL', hostelText(u), c.text]] as [string, string, string][]).map(([l, v, col]) => (
                    <View key={l} style={{ width: '50%', paddingVertical: 4 }}>
                      <Text style={{ color: c.muted, fontSize: 10, fontWeight: FontWeight.extrabold }}>{l}</Text>
                      <Text style={{ color: col, fontWeight: FontWeight.bold }}>{v}</Text>
                    </View>
                  ))}
                </View>
                {degrees.length > 0 && (
                  <View style={{ gap: 6 }} accessibilityLabel={`Merit by degree at ${u.name}`}>
                    <Text style={{ color: c.muted, fontSize: 10, fontWeight: FontWeight.extrabold }}>MERIT BY DEGREE</Text>
                    <View style={[styles.meritList, { borderColor: c.border }]}>
                      {shown.map((d, i) => (
                        <View key={d.programName} style={[styles.meritRow, i > 0 && { borderTopWidth: 1, borderColor: c.border }, chosen === d && { backgroundColor: '#ecfdf5' }]}>
                          <Text style={{ color: chosen === d ? '#12201a' : c.text, fontSize: FontSize.xs, flex: 1 }} numberOfLines={1}>{d.programName}</Text>
                          <Text style={{ color: '#0d6349', fontSize: FontSize.xs, fontWeight: FontWeight.bold }}>{formatPct(d.meritPct)}</Text>
                          <Text style={{ color: c.muted, fontSize: 10 }}>{d.academicYear}</Text>
                        </View>
                      ))}
                    </View>
                    {degrees.length > 4 && (
                      <TouchableOpacity onPress={() => toggleMeritList(u.id)} accessibilityState={{ expanded: meritOpen }} style={styles.row}>
                        <Text style={{ color: '#0d6349', fontSize: FontSize.xs, fontWeight: FontWeight.semibold }}>{meritOpen ? 'Show fewer' : `Show all ${degrees.length} degrees`}</Text>
                        {meritOpen ? <ChevronUp size={14} color="#0d6349" /> : <ChevronDown size={14} color="#0d6349" />}
                      </TouchableOpacity>
                    )}
                  </View>
                )}
                <Text style={{ color: c.muted, fontSize: 10, fontWeight: FontWeight.extrabold }}>POPULAR PROGRAMS</Text>
                <View style={[styles.row, { flexWrap: 'wrap', gap: 6 }]}>
                  {u.programs.slice(0, 4).map((p, i) => <Text key={`${i}-${p}`} style={[styles.chip, { backgroundColor: c.surface2, color: c.text }]}>{p}</Text>)}
                  {u.programs.length > 4 && <Text style={[styles.chip, { backgroundColor: c.surface2, color: c.text }]}>+{u.programs.length - 4}</Text>}
                  {u.programs.length === 0 && <Text style={[styles.chip, { backgroundColor: c.surface2, color: c.text }]}>See official portal for programs</Text>}
                </View>
                <View style={[styles.row, { justifyContent: 'space-between', borderTopWidth: 1, borderColor: c.border, paddingTop: Spacing.sm }]}>
                  <TouchableOpacity onPress={() => toggleCompare(u)} accessibilityState={{ selected: sel }} accessibilityLabel={sel ? `Remove ${u.name} from compare list` : `Add ${u.name} to compare list`}
                    style={[styles.smallBtn, sel ? { backgroundColor: Colors.primaryHover, borderColor: Colors.primaryHover } : { borderColor: c.border }]}>
                    <Layers size={14} color={sel ? '#fff' : c.text} /><Text style={{ color: sel ? '#fff' : c.text, fontSize: FontSize.xs, fontWeight: FontWeight.semibold }}>{sel ? 'Selected' : 'Compare'}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => { trackUsage('university_view', u.id); void Linking.openURL(u.websiteUrl); }} accessibilityLabel={`Visit ${u.name} official admissions portal`} style={[styles.smallBtn, { borderColor: 'transparent' }]}>
                    <Globe size={14} color={c.text} /><Text style={{ color: c.text, fontSize: FontSize.xs, fontWeight: FontWeight.semibold }}>Official Portal</Text><ExternalLink size={13} color={c.text} />
                  </TouchableOpacity>
                </View>
              </View>
            );
          })}
        </>
      )}

      <Modal visible={showCompare} transparent animationType="fade" onRequestClose={() => setShowCompare(false)}>
        <View style={styles.backdrop}>
          <View style={[styles.modal, { backgroundColor: c.surface }]}>
            <View style={[styles.row, { alignItems: 'flex-start' }]}>
              <View style={{ flex: 1, gap: 4 }}>
                <View style={styles.pill}><Layers size={13} color="#0f7a58" /><Text style={styles.pillText}>Side-by-Side Comparison</Text></View>
                <Text style={{ color: c.text, fontSize: FontSize.xl, fontWeight: FontWeight.extrabold }}>University Comparison</Text>
              </View>
              <TouchableOpacity onPress={() => setShowCompare(false)} accessibilityLabel="Close comparison modal" style={{ padding: 6 }}><X size={20} color={c.muted} /></TouchableOpacity>
            </View>
            <ScrollView contentContainerStyle={{ gap: Spacing.md }}>
              {compare.map((u) => (
                <View key={u.id} style={card}>
                  <Text style={{ color: c.text, fontWeight: FontWeight.bold }}>{u.name}</Text>
                  {([['City:', u.city], ['Sector:', u.type], ['HEC Rank:', u.hecRankTier], ['Annual Fee:', u.annualFeePkr ? `PKR ${u.annualFeePkr.toLocaleString()}` : 'Not published'], [degree !== 'All' ? 'Merit (chosen degree):' : 'Merit range:', meritLabel(u)], ['Hostel:', hostelText(u)]] as [string, string][]).map(([l, v]) => (
                    <View key={l} style={[styles.row, { justifyContent: 'space-between' }]}><Text style={{ color: c.muted, fontSize: FontSize.sm }}>{l}</Text><Text style={{ color: c.text, fontSize: FontSize.sm, fontWeight: FontWeight.semibold }}>{v}</Text></View>
                  ))}
                  {degreesFor(meritIndex, u).length > 0 && <Text style={{ color: c.muted, fontSize: 10, fontWeight: FontWeight.extrabold }}>MERIT BY DEGREE</Text>}
                  {degreesFor(meritIndex, u).map((d) => (
                    <View key={d.programName} style={[styles.row, { justifyContent: 'space-between' }]}>
                      <Text style={{ color: c.muted, fontSize: FontSize.sm, flex: 1 }} numberOfLines={1}>{d.programName}</Text>
                      <Text style={{ color: '#0d6349', fontSize: FontSize.sm, fontWeight: FontWeight.semibold }}>{formatPct(d.meritPct)}</Text>
                    </View>
                  ))}
                  <Text style={{ color: c.muted, fontSize: 10, fontWeight: FontWeight.extrabold }}>PROGRAMS OFFERED</Text>
                  {u.programs.map((p, i) => <Text key={`${i}-${p}`} style={{ color: c.muted, fontSize: FontSize.sm }}>• {p}</Text>)}
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content:   { padding: Spacing.lg, paddingBottom: 100, gap: Spacing.md },
  card:      { borderWidth: 1, borderRadius: Radius['2xl'], padding: Spacing.lg, gap: Spacing.md },
  row:       { flexDirection: 'row', alignItems: 'center', gap: 8 },
  heroIcon:  { width: 54, height: 54, borderRadius: 16, backgroundColor: '#4cc497', alignItems: 'center', justifyContent: 'center' },
  pill:      { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99, backgroundColor: 'rgba(16,185,129,0.1)', borderWidth: 1, borderColor: 'rgba(16,185,129,0.2)' },
  pillText:  { color: '#0f7a58', fontSize: 11, fontWeight: FontWeight.bold },
  title:     { fontFamily: Fonts.display, fontSize: FontSize['2xl'], fontWeight: FontWeight.extrabold },
  seg:       { flexDirection: 'row', gap: 4, padding: 4, borderRadius: Radius.lg, borderWidth: 1 },
  segBtn:    { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 7, borderRadius: Radius.md },
  primaryBtn:{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 38, paddingHorizontal: 12, borderRadius: Radius.lg, backgroundColor: Colors.primaryHover },
  primaryText:{ color: '#fff', fontSize: FontSize.xs, fontWeight: FontWeight.semibold },
  warn:      { padding: Spacing.md, borderRadius: Radius.lg, backgroundColor: '#fcf6ea' },
  info:      { padding: Spacing.md, borderRadius: Radius.lg, backgroundColor: '#eef3f2' },
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: Radius.lg, paddingHorizontal: Spacing.md },
  step:      { width: 36, height: 36, borderRadius: Radius.lg, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  map:       { height: 340, borderWidth: 1, borderRadius: Radius.xl, overflow: 'hidden' },
  empty:     { borderWidth: 1, borderStyle: 'dashed', borderRadius: Radius['2xl'], padding: Spacing['2xl'], alignItems: 'center', gap: 8 },
  ghostBtn:  { height: 38, paddingHorizontal: 14, borderRadius: Radius.lg, borderWidth: 1, justifyContent: 'center' },
  badge:     { paddingHorizontal: 8, paddingVertical: 3, borderRadius: Radius.md, overflow: 'hidden', alignSelf: 'flex-start', gap: 4 },
  bookmark:  { padding: 6, borderRadius: Radius.md, borderWidth: 1 },
  stats:     { flexDirection: 'row', flexWrap: 'wrap', padding: Spacing.md, borderRadius: Radius.lg, borderWidth: 1 },
  meritList: { borderWidth: 1, borderRadius: Radius.lg, overflow: 'hidden' },
  meritRow:  { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10, paddingVertical: 6 },
  chip:      { paddingHorizontal: 8, paddingVertical: 4, borderRadius: Radius.md, fontSize: FontSize.xs, overflow: 'hidden' },
  smallBtn:  { flexDirection: 'row', alignItems: 'center', gap: 5, height: 34, paddingHorizontal: 10, borderRadius: Radius.lg, borderWidth: 1 },
  backdrop:  { flex: 1, backgroundColor: 'rgba(15,23,42,0.6)', justifyContent: 'center', padding: Spacing.lg },
  modal:     { borderRadius: Radius['2xl'], padding: Spacing.lg, gap: Spacing.md, maxHeight: '90%' },
});
