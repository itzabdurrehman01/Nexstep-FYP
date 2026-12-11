/**
 * Certified courses — the mobile version of the website's tabs/CoursesTab.jsx:
 * GET /api/courses, search + provider/skill dropdowns, course cards with Official Portal and Enroll
 * (POST /api/applications, type "Course Enrollment").
 */
import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, ActivityIndicator, Linking } from 'react-native';
import { BookOpen, Award, Search, Clock, Star, Sparkles, ExternalLink, Download, CheckCircle2, Play, AlertTriangle, GraduationCap } from 'lucide-react-native';
import { IndusLink } from '../../components/IndusLink';
import { useTheme } from '../../context/ThemeContext';
import { FontSize, FontWeight, Radius, Spacing, Fonts } from '../../utils/theme';
import { Card } from '../../components/Card';
import { SelectField, SampleDataNotice } from '../../components/SelectField';
import { fetchCourses } from '../../api/careers';
import { createApplication, fetchApplications } from '../../api/features';
import { trackUsage } from '../../utils/usageTracker';

type Course = {
  id: string; title: string; provider: string; category: string; price: string; duration: string; rating: number;
  officialUrl?: string; skills: string[]; description: string; studentsCount?: number; isSample?: boolean;
};

const toCourse = (course: any, index: number): Course => ({
  ...course,
  id: String(course?.id ?? `course-${index}`),
  title: course?.title || 'Learning pathway',
  provider: course?.provider || 'NexStep learning partner',
  category: course?.category || course?.format || 'Career Skills',
  price: course?.price || (course?.pricePkr ? `PKR ${Number(course.pricePkr).toLocaleString()}` : 'FREE'),
  duration: course?.duration || 'Self-paced',
  // Only a real rating is shown; never a made-up default.
  rating: Number(course?.rating) || 0,
  officialUrl: course?.officialUrl || course?.enrollUrl || course?.applicationUrl,
  skills: Array.isArray(course?.skills) ? course.skills : Array.isArray(course?.skillsCovered) ? course.skillsCovered : [],
  description: course?.description || 'Explore the official course listing for learning outcomes and enrollment details.',
});

export function CoursesScreen() {
  const { dark, colors: c } = useTheme();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedSkill, setSelectedSkill] = useState('All');
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [enrolledIds, setEnrolledIds] = useState<string[]>([]);
  const [fetchError, setFetchError] = useState<string | null>(null);
  // Hundreds of official courses: show them a page at a time.
  const PAGE = 20;
  const [shown, setShown] = useState(PAGE);
  useEffect(() => { setShown(PAGE); }, [searchTerm, selectedCategory, selectedSkill]);

  useEffect(() => {
    fetchCourses()
      .then((rows) => setCourses(rows.map(toCourse)))
      .catch(() => setFetchError('Could not load courses right now. Please try again later.'))
      .finally(() => setLoading(false));
    fetchApplications().then((apps) => setEnrolledIds(apps.map((a: any) => String(a.targetId || a.id)))).catch(() => {});
  }, []);

  const q = searchTerm.toLowerCase();
  const filteredCourses = courses.filter((co) => {
    const matchesSearch = co.title.toLowerCase().includes(q) || co.skills.some((s) => s.toLowerCase().includes(q));
    const matchesCat = selectedCategory === 'All' || co.provider === selectedCategory;
    const matchesSkill = selectedSkill === 'All' || co.skills.includes(selectedSkill);
    return matchesSearch && matchesCat && matchesSkill;
  });
  const providerOptions = useMemo(() => {
    const m = new Map<string, number>();
    courses.forEach((co) => m.set(co.provider, (m.get(co.provider) || 0) + 1));
    return [...m].sort((a, b) => a[0].localeCompare(b[0])).map(([p, n]) => ({ value: p, label: p, hint: `${n} ${n === 1 ? 'course' : 'courses'}` }));
  }, [courses]);
  const skillOptions = useMemo(() => [...new Set(courses.flatMap((co) => co.skills))].sort().map((sk) => ({ value: sk, label: sk })), [courses]);

  const toggleEnroll = (course: Course) => {
    trackUsage('course_view', course.id);
    if (enrolledIds.includes(course.id)) {
      setEnrolledIds((prev) => prev.filter((i) => i !== course.id));
    } else {
      setEnrolledIds((prev) => [...prev, course.id]);
      createApplication({ targetId: course.id, title: course.title, targetName: course.provider, type: 'Course Enrollment', officialUrl: course.officialUrl })
        .catch((e) => console.error(e));
    }
  };

  const caps = { fontSize: 11, fontWeight: FontWeight.extrabold, letterSpacing: 0.6, textTransform: 'uppercase' as const };

  return (
    <ScrollView style={[styles.container, { backgroundColor: c.bg }]} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {/* Hero */}
      <Card dark={dark} elevated style={styles.card}>
        <View style={{ flexDirection: 'row', gap: Spacing.md, alignItems: 'flex-start' }}>
          <View style={styles.heroIcon}><BookOpen size={28} color="#020617" strokeWidth={2.25} /></View>
          <View style={{ flex: 1, gap: 6 }}>
            <View style={styles.heroPill}>
              <Award size={13} color="#0f7a58" />
              <Text style={{ color: '#0f7a58', fontSize: 11, fontWeight: FontWeight.bold }}>{courses.length} Certified Courses</Text>
            </View>
            <Text style={[styles.h1, { color: c.text }]}>Certified Courses & Digital Skill Pathways</Text>
            <Text style={{ color: c.muted, fontSize: FontSize.sm, lineHeight: 20 }}>
              Free DigiSkills, Google Career Certificates, NAVTTC Diplomas & HEC-Recognized Micro-Credentials
            </Text>
          </View>
        </View>
        <View style={[styles.searchBox, { borderColor: c.border, backgroundColor: c.surface }]}>
          <Search size={16} color={c.muted} />
          <TextInput value={searchTerm} onChangeText={setSearchTerm} placeholder="Search courses, skills, tools..." placeholderTextColor={c.muted}
            accessibilityLabel="Search courses by title or skill keyword" style={{ flex: 1, color: c.text, paddingVertical: 9, fontSize: FontSize.sm }} />
        </View>
      </Card>
      <IndusLink section="courses" />

      <SelectField label="Provider" value={selectedCategory} onChange={setSelectedCategory} options={providerOptions} allLabel="All providers" searchPlaceholder="Search provider…" />
      <SelectField label="Skill" value={selectedSkill} onChange={setSelectedSkill} options={skillOptions} allLabel="All skills" searchPlaceholder="Search skill, e.g. Python…" />
      <SampleDataNotice show={courses.some((co) => co.isSample)} />

      {!!fetchError && (
        <View style={styles.alert}>
          <AlertTriangle size={20} color="#264940" />
          <Text style={{ flex: 1, color: '#1e3a8a', fontWeight: FontWeight.semibold, fontSize: FontSize.sm }}>{fetchError}</Text>
        </View>
      )}

      {loading ? <ActivityIndicator color="#0f7a58" size="large" /> : filteredCourses.length === 0 ? (
        <View style={{ alignItems: 'center', padding: Spacing.xl, gap: Spacing.sm }}>
          <GraduationCap size={36} color={c.muted} strokeWidth={1.8} />
          <Text style={{ color: c.text, fontWeight: FontWeight.bold, fontSize: FontSize.base }}>No matching courses found</Text>
          <Text style={{ color: c.muted, fontSize: FontSize.sm, textAlign: 'center' }}>
            Try searching a different skill or switch to &quot;All&quot; to browse every DigiSkills, Coursera & NAVTTC pathway.
          </Text>
          <TouchableOpacity onPress={() => { setSearchTerm(''); setSelectedCategory('All'); }} style={[styles.secondaryBtn, { borderColor: c.border }]}>
            <Text style={{ color: c.text, fontWeight: FontWeight.bold, fontSize: FontSize.xs }}>Reset Search</Text>
          </TouchableOpacity>
        </View>
      ) : <>{filteredCourses.slice(0, shown).map((co) => {
        const isEnrolled = enrolledIds.includes(co.id);
        const isFree = String(co.price).toUpperCase().includes('FREE');
        return (
          <Card key={co.id} dark={dark} elevated style={styles.card}>
            <View style={{ flexDirection: 'row', gap: Spacing.sm, alignItems: 'flex-start' }}>
              <View style={{ flex: 1, gap: 4 }}>
                <Text numberOfLines={1} style={[caps, { color: '#0d6349' }]}>{co.provider}</Text>
                <Text style={{ color: c.text, fontWeight: FontWeight.bold, fontSize: FontSize.lg }}>{co.title}</Text>
              </View>
              <Text style={[styles.badge, isFree ? { backgroundColor: '#d1fae5', color: '#0e4f3c' } : { backgroundColor: '#e0f2fe', color: '#075985' }]}>{co.price}</Text>
            </View>

            <Text numberOfLines={2} style={{ color: c.muted, fontSize: FontSize.sm, lineHeight: 20 }}>{co.description}</Text>

            <View style={[styles.metaRow, { borderTopColor: c.border }]}>
              <View style={styles.meta}><Clock size={15} color="#94a3b8" /><Text style={{ color: c.muted, fontSize: FontSize.sm }}>{co.duration}</Text></View>
              {co.rating > 0 && (
                <View style={styles.meta}><Star size={15} color="#e3a03a" fill="#e3a03a" /><Text style={{ color: c.text, fontWeight: FontWeight.bold, fontSize: FontSize.sm }}>{co.rating}</Text></View>
              )}
              <View style={styles.meta}><Sparkles size={15} color="#179068" /><Text style={{ color: c.muted, fontSize: FontSize.sm }}>{co.studentsCount ? `${co.studentsCount.toLocaleString()} Enrolled` : 'New course'}</Text></View>
            </View>

            <View style={{ gap: 6 }}>
              <Text style={[caps, { color: '#94a3b8' }]}>Skills You&apos;ll Learn</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {co.skills.slice(0, 4).map((s, i) => <Text key={i} style={[styles.badge, { backgroundColor: c.surface2, color: c.text }]}>{s}</Text>)}
                {co.skills.length > 4 && <Text style={[styles.badge, { backgroundColor: c.surface2, color: c.text }]}>+{co.skills.length - 4}</Text>}
                {co.skills.length === 0 && <Text style={[styles.badge, { backgroundColor: c.surface2, color: c.text }]}>Skills listed on the official portal</Text>}
              </View>
            </View>

            <View style={[styles.footer, { borderTopColor: c.border }]}>
              {co.officialUrl ? (
                <TouchableOpacity onPress={() => { trackUsage('course_view', co.id); void Linking.openURL(co.officialUrl!); }} accessibilityLabel={`Visit official portal for ${co.title}`} style={styles.meta}>
                  <Text style={{ color: c.text, fontWeight: FontWeight.bold, fontSize: FontSize.xs }}>Official Portal</Text>
                  <ExternalLink size={14} color={c.text} />
                </TouchableOpacity>
              ) : (
                <View style={styles.meta}><Download size={14} color="#94a3b8" /><Text style={{ color: '#94a3b8', fontWeight: FontWeight.semibold, fontSize: FontSize.xs }}>Verified Certificate</Text></View>
              )}
              <TouchableOpacity onPress={() => toggleEnroll(co)} accessibilityState={{ selected: isEnrolled }}
                accessibilityLabel={isEnrolled ? `Continue enrolled course: ${co.title}` : `Enroll now in ${co.title}`}
                style={[isEnrolled ? [styles.secondaryBtn, { borderColor: c.border }] : styles.primaryBtn, styles.meta]}>
                {isEnrolled ? <CheckCircle2 size={16} color={c.text} /> : <Play size={14} color="#fff" fill="#fff" />}
                <Text style={{ color: isEnrolled ? c.text : '#fff', fontWeight: FontWeight.bold, fontSize: FontSize.xs }}>{isEnrolled ? 'Enrolled • Continue' : 'Enroll Now Free'}</Text>
              </TouchableOpacity>
            </View>
          </Card>
        );
      })}
      {filteredCourses.length > shown && (
        <View style={{ alignItems: 'center', gap: 6, paddingVertical: Spacing.sm }}>
          <Text style={{ color: c.muted, fontSize: FontSize.sm }}>Showing {shown} of {filteredCourses.length} courses</Text>
          <TouchableOpacity onPress={() => setShown((n) => n + PAGE)} accessibilityRole="button" style={{ borderWidth: 1, borderColor: c.border, borderRadius: 999, paddingHorizontal: 18, paddingVertical: 10, backgroundColor: c.surface }}>
            <Text style={{ color: c.text, fontWeight: FontWeight.bold }}>Show {Math.min(PAGE, filteredCourses.length - shown)} more</Text>
          </TouchableOpacity>
        </View>
      )}</>}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.lg, paddingBottom: 60, gap: Spacing.md },
  card: { padding: Spacing.lg, borderRadius: Radius['2xl'], gap: Spacing.md },
  h1: { fontFamily: Fonts.display, fontSize: FontSize['2xl'], fontWeight: FontWeight.extrabold },
  heroIcon: { width: 56, height: 56, borderRadius: Radius['2xl'], backgroundColor: '#38bdf8', alignItems: 'center', justifyContent: 'center' },
  heroPill: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: 'rgba(16,185,129,0.1)', borderWidth: 1, borderColor: 'rgba(16,185,129,0.2)' },
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: Radius.lg, paddingHorizontal: Spacing.md },
  alert: { flexDirection: 'row', gap: Spacing.sm, alignItems: 'center', padding: Spacing.md, borderRadius: Radius.xl, backgroundColor: '#eef3f2', borderWidth: 1, borderColor: '#bfdbfe' },
  badge: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999, fontSize: FontSize.xs, fontWeight: FontWeight.bold, overflow: 'hidden' },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.md, paddingTop: Spacing.sm, borderTopWidth: 1 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  footer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: Spacing.sm, paddingTop: Spacing.md, borderTopWidth: 1 },
  primaryBtn: { backgroundColor: '#0f7a58', borderRadius: Radius.lg, paddingHorizontal: Spacing.md, paddingVertical: 8 },
  secondaryBtn: { borderWidth: 1, borderRadius: Radius.lg, paddingHorizontal: Spacing.md, paddingVertical: 8 },
});
