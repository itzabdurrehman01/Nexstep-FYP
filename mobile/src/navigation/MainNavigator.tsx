import React, { useState, useMemo, useEffect, useRef } from 'react';
import { ActivityIndicator, BackHandler, Keyboard, KeyboardAvoidingView, Platform, View, Text, StyleSheet, StatusBar, TouchableOpacity, Modal, ScrollView, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, ChevronRight, Crown, Languages, LogOut, Moon, Search, Sun, X } from 'lucide-react-native';
import { TabBar } from '../components/TabBar';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { labelOf, menuGroups, NAV_ITEMS, primaryTabs } from '../config/navigation';
import { Colors, FontSize, FontWeight, Radius, Spacing } from '../utils/theme';
import { fetchProfile } from '../api/careers';
import { onDataChanged } from '../utils/liveData';
import { getAppRole, isPageAllowed } from '../config/access';
import { RoleSelectScreen } from '../screens/account/RoleSelectScreen';
import { LiveAlertsWatcher } from '../components/LiveAlertsWatcher';

const ArrowLeftIcon: any = ArrowLeft;
const XIcon: any = X;
const SearchIcon: any = Search;
const ChevronIcon: any = ChevronRight;
const SunIcon: any = Sun;
const MoonIcon: any = Moon;
const LanguagesIcon: any = Languages;
const LogOutIcon: any = LogOut;

import {
  AnalyticsScreen, ProgressScreen, AssessmentScreen, CalendarNotifScreen, CareerAIScreen,
  CareerComparisonScreen, ChatbotScreen, CommunityScreen, CoursesScreen, DashboardScreen,
  DegreeCareerScreen, EntryTestPrepScreen, FscMapperScreen, Grade8MatricScreen, HelpCenterScreen,
  JobsScreen, MentorshipScreen, MentorPortalScreen, MeritCalculatorScreen, MockInterviewScreen,
  OnboardingScreen, PathwayScreen, PricingScreen, ProfileScreen, ResumeScreen, RoadmapScreen,
  ScholarshipsScreen, SettingsScreen, SkillGapScreen, TevtaItScreen, TransnationalScreen,
  UniversitiesScreen, VoiceAssistantScreen, NsctScreen, IndusTechScreen, CvMatchScreen, AboutScreen, PrivacyScreen, TermsScreen, ContactScreen,
} from '../screens';

const CrownIcon: any = Crown;

/**
 * First-time setup order for students (same as the website, stage comes from the server):
 *   class → riasec (quiz) → done.
 * Until 'done', only the current step's screen and the steps before it open. The profile form
 * (onboarding) is optional and opens with every other screen once setup is done.
 */
type SetupStage = 'class' | 'riasec' | 'done';
const STAGE_ORDER: SetupStage[] = ['class', 'riasec', 'done'];
const SETUP_SCREENS: { stage: SetupStage; route: string; en: string; ur: string }[] = [
  { stage: 'class', route: 'pathway', en: 'Choose class', ur: 'جماعت' },
  { stage: 'riasec', route: 'quiz', en: 'RIASEC quiz', ur: 'RIASEC کوئز' },
];
/** Screens open at any stage. */
const ALWAYS_OPEN = new Set(['helpCenter', 'about', 'privacy', 'terms', 'contact', 'pricing']);
function stageOf(profile: any): SetupStage {
  const s = profile?.setupStage;
  if (STAGE_ORDER.includes(s)) return s;
  if (!profile?.education?.level) return 'class';
  return String(profile?.topRiasecCluster || '').trim() ? 'done' : 'riasec';
}
function setupAllows(stage: SetupStage, route: string) {
  if (stage === 'done' || ALWAYS_OPEN.has(route)) return true;
  const at = STAGE_ORDER.indexOf(stage);
  return SETUP_SCREENS.some((x) => x.route === route && x.stage !== 'class' && STAGE_ORDER.indexOf(x.stage) <= at);
}
const setupRouteFor = (stage: SetupStage) => SETUP_SCREENS.find((x) => x.stage === stage)?.route || 'home';

export function MainNavigator() {
  const { user, logout } = useAuth();
  const role = getAppRole(user?.role);
  const { dark, colors: c, setPreference } = useTheme();
  const { language, setLanguage } = useLanguage();

  const [level, setLevel] = useState<string | null>(null);
  const [levelReady, setLevelReady] = useState(role !== 'STUDENT');
  const [needsLevel, setNeedsLevel] = useState(false);
  const [stage, setStageRaw] = useState<SetupStage>('done');
  // Setup only moves forward: once done it stays done, so a slow or stale reload can never
  // send the student back to the class or quiz screen.
  const setupDoneRef = useRef(false);
  const setStage = (next: SetupStage) => {
    if (next === 'done') setupDoneRef.current = true;
    setStageRaw(setupDoneRef.current ? 'done' : next);
  };
  const [forceQuiz, setForceQuiz] = useState(false);
  const homeTab = role === 'MENTOR' ? 'mentorPortal' : 'home';
  const [activeTab, setActiveTab] = useState<string>(homeTab);
  const [navHistory, setNavHistory] = useState<string[]>([homeTab]);
  const [isServicesOpen, setIsServicesOpen] = useState(false);
  const [pageQuery, setPageQuery] = useState('');

  const [keyboardOpen, setKeyboardOpen] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardOpen(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardOpen(false));
    return () => { show.remove(); hide.remove(); };
  }, []);

  useEffect(() => {
    if (role !== 'STUDENT') {
      setLevelReady(true);
      setNeedsLevel(false);
      return undefined;
    }
    let cancelled = false;
    // Retry a failed load (expired token, network blip) instead of treating it as "no class yet".
    const loadProfile = (attempt = 0): Promise<any> => fetchProfile().catch((err) => {
      if (cancelled || attempt >= 2) throw err;
      return new Promise((r) => setTimeout(r, 800 * (attempt + 1))).then(() => loadProfile(attempt + 1));
    });
    loadProfile().then((profile) => {
      if (cancelled) return;
      if (!profile) throw new Error('No profile');
      const nextLevel = profile?.education?.level || null;
      const nextStage = stageOf(profile);
      setLevel(nextLevel);
      setStage(nextStage);
      setNeedsLevel(!nextLevel);
      if (nextStage !== 'done' && nextStage !== 'class') {
        const route = setupRouteFor(nextStage);
        if (route === 'quiz') setForceQuiz(true);
        setActiveTab(route);
        setNavHistory([route]);
      }
    }).catch(() => {
      if (cancelled) return;
      setLevel(null);
      setNeedsLevel(false);
    }).finally(() => {
      if (!cancelled) setLevelReady(true);
    });
    return () => { cancelled = true; };
  }, [role]);

  // While setup is open, follow saves (class chosen, quiz result saved) and unlock as soon as they land.
  useEffect(() => {
    if (role !== 'STUDENT' || stage === 'done') return undefined;
    return onDataChanged(() => {
      fetchProfile().then((p) => { if (p) setStage(stageOf(p)); }).catch(() => {});
    });
  }, [role, stage]); // eslint-disable-line react-hooks/exhaustive-deps

  const inSetup = role === 'STUDENT' && stage !== 'done';
  const pageOpen = (route: string) => isPageAllowed(route, role, level) && (!inSetup || setupAllows(stage, route));
  const visibleTab = pageOpen(activeTab) || (!inSetup && activeTab === 'services') ? activeTab : inSetup ? setupRouteFor(stage) : homeTab;

  const pages = useMemo(() => menuGroups(role, level, pageQuery, language), [role, level, pageQuery, language]);
  const mainTabs = useMemo(() => new Set(primaryTabs(role, level).map((tab) => tab.id)), [role, level]);

  const handleNavigate = (route: string) => {
    if (route === 'services' || route === 'more') {
      setIsServicesOpen(true);
      return;
    }
    const open = (r: string) => {
      setIsServicesOpen(false);
      setPageQuery('');
      setNavHistory(prev => [...prev, r]);
      setActiveTab(r);
    };
    if (!isPageAllowed(route, role, level)) return;
    if (!inSetup || setupAllows(stage, route)) { open(route); return; }
    // A setup step may have just been saved: read the stage again, then open the page or the next step.
    fetchProfile().then((profile) => {
      if (!profile) return;
      const next = setupDoneRef.current ? 'done' : stageOf(profile);
      setStage(next);
      if (next === 'done' || setupAllows(next, route)) { open(route); return; }
      // Still on a setup step: stay where the student is (never restart a quiz in progress).
      const step = setupRouteFor(next);
      if (activeTab !== step) open(step);
    }).catch(() => {});
  };

  const handleBack = () => {
    if (navHistory.length > 1) {
      const nextHistory = [...navHistory];
      nextHistory.pop();
      const prevRoute = nextHistory[nextHistory.length - 1];
      setNavHistory(nextHistory);
      setActiveTab(pageOpen(prevRoute) ? prevRoute : inSetup ? setupRouteFor(stage) : homeTab);
    } else {
      setActiveTab(homeTab);
    }
  };

  // Android back button: close the pages menu, else go to the previous screen,
  // else to Home; only leave the app from Home.
  const backRef = useRef({ handleBack, isServicesOpen, atHome: visibleTab === homeTab && navHistory.length <= 1 });
  useEffect(() => {
    backRef.current = { handleBack, isServicesOpen, atHome: visibleTab === homeTab && navHistory.length <= 1 };
  });
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      const { handleBack: back, isServicesOpen: menuOpen, atHome } = backRef.current;
      if (menuOpen) { setIsServicesOpen(false); return true; }
      if (atHome) return false;
      back();
      return true;
    });
    return () => sub.remove();
  }, []);

  const isMainTab = mainTabs.has(visibleTab);

  if (!levelReady) {
    return (
      <SafeAreaView style={[styles.root, { backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center' }]}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </SafeAreaView>
    );
  }

  if (role === 'STUDENT' && needsLevel) {
    return (
      <SafeAreaView style={[styles.root, { backgroundColor: c.bg }]}>
        <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} />
        <RoleSelectScreen onSaved={(nextLevel) => {
          setLevel(nextLevel);
          setNeedsLevel(false);
          // Class chosen: the RIASEC quiz is next (skipped if it was taken before).
          setStage('riasec');
          setForceQuiz(true);
          setActiveTab('quiz');
          setNavHistory(['quiz']);
          fetchProfile().then((p) => {
            const next = stageOf(p);
            setStage(next);
            if (next === 'done') { setForceQuiz(false); setActiveTab(homeTab); setNavHistory([homeTab]); }
          }).catch(() => {});
        }} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: c.bg }]}>
      <StatusBar
        barStyle={dark ? 'light-content' : 'dark-content'}
      />
      <LiveAlertsWatcher enabled />

      {/* Top Header Bar for Sub-screens */}
      {!isMainTab && (
        <View style={[styles.headerBar, { backgroundColor: c.surface, borderBottomColor: c.border }]}>
          <TouchableOpacity onPress={handleBack} style={styles.backBtn}>
            <ArrowLeftIcon size={20} color={c.text} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: c.text }]}>
            {NAV_ITEMS[visibleTab] ? labelOf(NAV_ITEMS[visibleTab], language) : visibleTab}
          </Text>
          {!inSetup ? (
            <TouchableOpacity onPress={() => setIsServicesOpen(true)} style={styles.menuBtn}>
              <SearchIcon size={20} color={Colors.primary} />
            </TouchableOpacity>
          ) : <View style={styles.menuBtn} />}
        </View>
      )}

      {/* Main Screen Router. Android draws edge-to-edge (Expo SDK 58), so the window
          no longer shrinks for the keyboard: lift the screens above it here, once for all. */}
      <KeyboardAvoidingView style={styles.content} behavior={Platform.OS === 'android' ? 'padding' : undefined}>
      <View style={styles.content}>
        {inSetup && (
          <View style={[styles.setupBar, { backgroundColor: c.surface, borderBottomColor: c.border }]}>
            <Text style={{ color: c.muted, fontSize: FontSize.xs }}>{language === 'ur' ? 'پہلے جماعت منتخب کریں، پھر RIASEC کوئز دیں' : 'Choose your class, then take the RIASEC quiz, to unlock the rest of NexStep'}</Text>
            <View style={styles.setupSteps}>
              {SETUP_SCREENS.map((x, i) => {
                const idx = STAGE_ORDER.indexOf(x.stage);
                const at = STAGE_ORDER.indexOf(stage);
                const done = idx < at;
                const current = idx === at;
                return (
                  <View key={x.stage} style={[styles.setupStep, { backgroundColor: current ? Colors.primary : done ? Colors.primary + '22' : c.surface2 }]}>
                    <Text style={{ color: current ? '#fff' : done ? '#0d6349' : c.muted, fontSize: FontSize.xs, fontWeight: FontWeight.semibold }}>
                      {done ? '✓ ' : `${i + 1}. `}{language === 'ur' ? x.ur : x.en}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>
        )}
        {visibleTab === 'home' && <DashboardScreen onNavigate={handleNavigate} />}
        {visibleTab === 'workspace' && <MentorPortalScreen />}
        {visibleTab === 'career' && <CareerAIScreen onNavigate={handleNavigate} />}
        {visibleTab === 'roadmap' && <RoadmapScreen onNavigate={handleNavigate} />}
        {visibleTab === 'jobs' && <JobsScreen />}
        {visibleTab === 'profile' && <ProfileScreen onNavigate={handleNavigate} />}

        {/* All Extended Screens */}
        {visibleTab === 'onboarding' && <OnboardingScreen onNavigate={(route) => {
          if (route === 'quiz') setForceQuiz(true);
          handleNavigate(route);
        }} />}
        {visibleTab === 'grade8Matric' && <Grade8MatricScreen onNavigate={handleNavigate} />}
        {visibleTab === 'fscMapper' && <FscMapperScreen onNavigate={handleNavigate} />}
        {visibleTab === 'universities' && <UniversitiesScreen />}
        {visibleTab === 'scholarships' && <ScholarshipsScreen />}
        {visibleTab === 'tevtaIt' && <TevtaItScreen />}
        {visibleTab === 'nsct' && <NsctScreen onNavigate={handleNavigate} />}
        {visibleTab === 'indusTech' && <IndusTechScreen />}
        {visibleTab === 'cvMatch' && <CvMatchScreen />}
        {visibleTab === 'transnational' && <TransnationalScreen />}
        {visibleTab === 'degreeCareer' && <DegreeCareerScreen onNavigate={handleNavigate} />}
        {visibleTab === 'careerComparison' && <CareerComparisonScreen onNavigate={handleNavigate} />}
        {visibleTab === 'quiz' && <AssessmentScreen forceStart={forceQuiz} onSaved={() => { setForceQuiz(false); setStage('done'); }} onNavigate={(r) => { setForceQuiz(false); handleNavigate(r); }} onDone={() => { setForceQuiz(false); handleNavigate(isPageAllowed('career', role, level) ? 'career' : 'home'); }} />}
        {visibleTab === 'skillGap' && <SkillGapScreen onNavigate={handleNavigate} />}
        {visibleTab === 'resume' && <ResumeScreen />}
        {visibleTab === 'courses' && <CoursesScreen />}
        {visibleTab === 'mockInterview' && <MockInterviewScreen onNavigate={handleNavigate} />}
        {visibleTab === 'chatbot' && <ChatbotScreen />}
        {visibleTab === 'voiceAssistant' && <VoiceAssistantScreen />}
        {visibleTab === 'community' && <CommunityScreen />}
        {visibleTab === 'mentorship' && <MentorshipScreen />}
        {visibleTab === 'calendarNotif' && <CalendarNotifScreen />}
        {visibleTab === 'analytics' && <AnalyticsScreen onNavigate={handleNavigate} />}
        {visibleTab === 'progressTracker' && <ProgressScreen onNavigate={handleNavigate} />}
        {visibleTab === 'settings' && <SettingsScreen onNavigate={handleNavigate} />}
        {visibleTab === 'helpCenter' && <HelpCenterScreen onNavigate={handleNavigate} />}
        {visibleTab === 'about' && <AboutScreen onNavigate={handleNavigate} />}
        {visibleTab === 'privacy' && <PrivacyScreen onNavigate={handleNavigate} />}
        {visibleTab === 'terms' && <TermsScreen onNavigate={handleNavigate} />}
        {visibleTab === 'contact' && <ContactScreen onNavigate={handleNavigate} />}
        {visibleTab === 'mentorPortal' && role === 'MENTOR' && <MentorPortalScreen />}
        {visibleTab === 'pricing' && <PricingScreen />}
        {visibleTab === 'pathway' && <PathwayScreen onNavigate={handleNavigate} />}
        {visibleTab === 'meritCalculator' && <MeritCalculatorScreen />}
        {visibleTab === 'entryTestPrep' && <EntryTestPrepScreen />}
      </View>

      {/* Bottom Dock Navigation (hidden while typing so the text box has room) */}
      {!keyboardOpen && !inSetup && <TabBar activeTab={visibleTab} onTabPress={handleNavigate} dark={dark} role={role} level={level} moreOpen={isServicesOpen} />}
      </KeyboardAvoidingView>

      {/* All Services Quick Launcher Drawer Modal */}
      {/* onRequestClose: Android Back closes the menu through our state, so More can reopen it. */}
      <Modal visible={isServicesOpen} animationType="slide" transparent statusBarTranslucent onRequestClose={() => setIsServicesOpen(false)}>
        {/* The menu is its own window, so it lifts itself above the keyboard too. */}
        <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: c.surface }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: c.text }]}>{language === 'ur' ? 'تمام صفحات' : 'All pages'}</Text>
              <TouchableOpacity onPress={() => setIsServicesOpen(false)} style={styles.closeBtn} accessibilityLabel="Close">
                <XIcon size={22} color={c.text} />
              </TouchableOpacity>
            </View>
            <View style={[styles.searchBox, { backgroundColor: c.surface2 }]}>
              <SearchIcon size={16} color={c.muted} />
              <TextInput
                value={pageQuery}
                onChangeText={setPageQuery}
                placeholder={language === 'ur' ? 'صفحہ تلاش کریں…' : 'Search pages…'}
                placeholderTextColor={c.muted}
                style={[styles.searchInput, { color: c.text }]}
              />
            </View>

            <ScrollView contentContainerStyle={styles.drawerScroll} keyboardShouldPersistTaps="handled">
              {pages.map((group) => (
                <View key={group.id} style={{ gap: Spacing.xs }}>
                  <Text style={[styles.catHeading, { color: c.muted }]}>{group.title.toUpperCase()}</Text>
                  {group.items.length === 0 ? (
                    <Text style={{ color: c.muted, padding: Spacing.sm }}>{language === 'ur' ? 'کوئی صفحہ نہیں ملا' : 'No pages found'}</Text>
                  ) : group.items.map((item) => {
                    const IconComponent: any = item.icon;
                    const active = visibleTab === item.id;
                    return (
                      <TouchableOpacity
                        key={item.id}
                        onPress={() => handleNavigate(item.id)}
                        style={[styles.pageRow, { backgroundColor: active ? Colors.primary + '18' : 'transparent' }]}
                      >
                        <View style={[styles.iconBox, { backgroundColor: active ? Colors.primary : c.surface2 }]}>
                          <IconComponent size={18} color={active ? '#ffffff' : c.text} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text numberOfLines={1} style={[styles.pageTitle, { color: active ? Colors.primary : c.text }]}>{labelOf(item, language)}</Text>
                          <Text numberOfLines={1} style={[styles.pageDesc, { color: c.muted }]}>{item.desc}</Text>
                        </View>
                        <ChevronIcon size={16} color={c.muted} />
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ))}
            </ScrollView>
            {role === 'STUDENT' && !keyboardOpen && (
              <TouchableOpacity onPress={() => handleNavigate('pricing')} style={[styles.upgradeBtn, { backgroundColor: Colors.primary + '14' }]}>
                <CrownIcon size={16} color={Colors.primary} />
                <Text style={{ color: Colors.primary, fontWeight: FontWeight.semibold }}>{language === 'ur' ? 'اپ گریڈ' : 'Upgrade to Premium'}</Text>
              </TouchableOpacity>
            )}
            {!keyboardOpen && <View style={styles.sheetActions}>
              <TouchableOpacity onPress={() => setPreference(dark ? 'light' : 'dark')} style={[styles.sheetBtn, { backgroundColor: c.surface2 }]}>
                {dark ? <SunIcon size={16} color={c.text} /> : <MoonIcon size={16} color={c.text} />}
                <Text style={{ color: c.text, fontWeight: FontWeight.semibold }}>{dark ? (language === 'ur' ? 'روشن' : 'Light') : (language === 'ur' ? 'تاریک' : 'Dark')}</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setLanguage(language === 'ur' ? 'en' : 'ur')} style={[styles.sheetBtn, { backgroundColor: c.surface2 }]}>
                <LanguagesIcon size={16} color={c.text} />
                <Text style={{ color: c.text, fontWeight: FontWeight.semibold }}>{language === 'ur' ? 'English' : 'اردو'}</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => { setIsServicesOpen(false); logout(); }} style={[styles.sheetBtn, { backgroundColor: '#fbf0ec' }]}>
                <LogOutIcon size={16} color={Colors.danger} />
                <Text style={{ color: Colors.danger, fontWeight: FontWeight.semibold }}>{language === 'ur' ? 'سائن آؤٹ' : 'Sign out'}</Text>
              </TouchableOpacity>
            </View>}
          </View>
        </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  setupBar: { paddingHorizontal: Spacing.md, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, gap: 6 },
  setupSteps: { flexDirection: 'row', gap: 6 },
  setupStep: { flex: 1, alignItems: 'center', paddingVertical: 6, paddingHorizontal: 4, borderRadius: Radius.md },
  root: { flex: 1 },
  headerBar: { height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.md, borderBottomWidth: 1 },
  backBtn: { padding: Spacing.xs },
  menuBtn: { padding: Spacing.xs },
  headerTitle: { fontSize: FontSize.base, fontWeight: FontWeight.bold },
  content: { flex: 1 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'flex-end' },
  modalContent: { borderTopLeftRadius: Radius['2xl'], borderTopRightRadius: Radius['2xl'], padding: Spacing['2xl'], maxHeight: '88%', gap: Spacing.md },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  modalEyebrow: { color: Colors.primary, fontSize: FontSize.xs, letterSpacing: 1.2, fontWeight: FontWeight.extrabold },
  modalTitle: { fontSize: FontSize.xl, fontWeight: FontWeight.extrabold },
  closeBtn: { padding: Spacing.xs },
  drawerScroll: { gap: Spacing.lg, paddingBottom: Spacing.lg },
  catHeading: { fontSize: FontSize.xs, letterSpacing: 1.1, fontWeight: FontWeight.extrabold, paddingHorizontal: Spacing.xs },
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, borderRadius: Radius.lg, paddingHorizontal: Spacing.md, height: 40 },
  searchInput: { flex: 1, fontSize: FontSize.sm, paddingVertical: 0 },
  pageRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.sm, borderRadius: Radius.lg },
  pageTitle: { fontSize: FontSize.sm, fontWeight: FontWeight.bold },
  pageDesc: { fontSize: FontSize.xs },
  iconBox: { width: 36, height: 36, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
  sheetActions: { flexDirection: 'row', gap: Spacing.sm },
  sheetBtn: { flex: 1, height: 44, borderRadius: Radius.lg, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 },
  upgradeBtn: { height: 44, borderRadius: Radius.lg, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 },
});
