import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Bot,
  Calculator,
  ChevronLeft,
  ChevronRight,
  FileText,
  FlaskConical,
  Globe,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  ScanText,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  Video,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  Chapter,
  DashboardSummary,
  DocumentItem,
  Formula,
  Lesson,
  NavSection,
  ProblemType,
  Question,
  TextbookSeries,
  UserProfile,
  UserSettings,
  VideoLesson,
  WrongAnswerRecord,
} from './types';
import { apiFetch, setAuthToken } from './utils/api';
import { t } from './utils/i18n';
import { soundEngine } from './utils/soundEngine';
import { CinematicIntro } from './components/CinematicIntro';
import { AuthView } from './components/AuthView';
import { DashboardView } from './components/DashboardView';
import { CoursesView } from './components/CoursesView';
import { FormulaHandbookView } from './components/FormulaHandbookView';
import { Lab2DView } from './components/Lab2DView';
import { AiTutorView } from './components/AiTutorView';
import { AiVisionSolverView } from './components/AiVisionSolverView';
import { VideoLibraryView } from './components/VideoLibraryView';
import { PracticeAndExamView } from './components/PracticeAndExamView';
import { AnalyticsView, DocumentLibraryView } from './components/AnalyticsAndDocsView';
import { AdminCmsView } from './components/AdminCmsView';
import { SettingsView } from './components/SettingsAndProfileModal';

const DEFAULT_SETTINGS: UserSettings = {
  theme: 'light',
  language: 'vi',
  textbook: 'kntt',
  soundEnabled: true,
  bgmEnabled: false,
  soundVolume: 0.45,
  introEnabled: true,
};

interface ToastItem {
  id: number;
  message: string;
  type: 'success' | 'error';
}

export default function App() {
  const [booting, setBooting] = useState(true);
  const [showIntro, setShowIntro] = useState(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') return false;
    return localStorage.getItem('physilearn_skip_intro') !== '1';
  });

  const [user, setUser] = useState<UserProfile | null>(null);
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [section, setSection] = useState<NavSection>('dashboard');
  const [navPayload, setNavPayload] = useState<any>(null);

  // Core data stores from SQLite
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [formulas, setFormulas] = useState<Formula[]>([]);
  const [problemTypes, setProblemTypes] = useState<ProblemType[]>([]);
  const [videos, setVideos] = useState<VideoLesson[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);

  // UI chrome state
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any | null>(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const searchTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3800);
  }, []);

  // Apply Tailwind v4 dark class & sound settings
  useEffect(() => {
    if (settings.theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    soundEngine.configure({
      enabled: settings.soundEnabled,
      bgmEnabled: settings.bgmEnabled,
      volume: settings.soundVolume,
    });
  }, [settings]);

  const loadAllData = useCallback(async () => {
    try {
      const [sum, ch, les, form, pts, vids, qs, docs] = await Promise.all([
        apiFetch<DashboardSummary>('/api/dashboard/summary'),
        apiFetch<Chapter[]>('/api/chapters'),
        apiFetch<Lesson[]>('/api/lessons'),
        apiFetch<Formula[]>('/api/formulas'),
        apiFetch<ProblemType[]>('/api/problem-types'),
        apiFetch<VideoLesson[]>('/api/videos'),
        apiFetch<Question[]>('/api/questions'),
        apiFetch<DocumentItem[]>('/api/documents'),
      ]);
      setSummary(sum);
      setChapters(ch);
      setLessons(les);
      setFormulas(form);
      setProblemTypes(pts);
      setVideos(vids);
      setQuestions(qs);
      setDocuments(docs);

      // Keep user XP/level synced cleanly from summary stats
      setUser((prev) =>
        prev
          ? {
              ...prev,
              xp: sum.stats.xp,
              level: sum.stats.level,
              streakDays: sum.stats.streakDays,
            }
          : prev
      );
    } catch {
      // ignore if logged out
    }
  }, []);

  useEffect(() => {
    apiFetch<{ user: UserProfile | null; settings: UserSettings | null }>('/api/auth/me')
      .then((res) => {
        if (res.user) {
          setUser(res.user);
          if (res.settings) {
            setSettings(res.settings);
            if (!res.settings.introEnabled) setShowIntro(false);
          }
          loadAllData();
        }
      })
      .catch(() => {})
      .finally(() => setBooting(false));
  }, [loadAllData]);

  // Real study time heartbeat (1 min per 60s active while signed in)
  useEffect(() => {
    if (!user) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        apiFetch('/api/study-time', {
          method: 'POST',
          body: JSON.stringify({ minutes: 1 }),
        }).catch(() => {});
      }
    }, 60000);
    return () => clearInterval(id);
  }, [user]);

  const handleNavigate = useCallback((nextSection: NavSection, payload?: any) => {
    soundEngine.play('navigate');
    setSection(nextSection);
    setNavPayload(payload ?? null);
    setMobileMenuOpen(false);
    setSearchResults(null);
  }, []);

  const handleSearchChange = (val: string) => {
    setSearchQuery(val);
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    if (!val.trim()) {
      setSearchResults(null);
      return;
    }
    searchTimerRef.current = window.setTimeout(async () => {
      try {
        const res = await apiFetch(`/api/search?q=${encodeURIComponent(val.trim())}`);
        setSearchResults(res);
      } catch {
        setSearchResults(null);
      }
    }, 240);
  };

  const handleUpdateSettingPatch = async (patch: Partial<UserSettings>) => {
    const optimistic = { ...settings, ...patch };
    setSettings(optimistic);
    soundEngine.play('click');
    try {
      const res = await apiFetch<{ settings: UserSettings }>('/api/settings', {
        method: 'PUT',
        body: JSON.stringify(patch),
      });
      setSettings(res.settings);
    } catch {
      // revert silently if network fails
    }
  };

  const handleLogout = async () => {
    await apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    setAuthToken(null);
    setUser(null);
    setSummary(null);
    soundEngine.stopAmbient();
  };

  const handleRedoWrongQuestion = (wrong: WrongAnswerRecord) => {
    handleNavigate('exercises', {
      grade: wrong.grade,
      chapterId: wrong.chapterId,
      onlyWrong: true,
    });
  };

  const navItems: { id: NavSection; labelKey: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'dashboard', labelKey: 'nav_dashboard', icon: LayoutDashboard },
    { id: 'courses', labelKey: 'nav_courses', icon: BookOpen },
    { id: 'formulas', labelKey: 'nav_formulas', icon: Calculator },
    { id: 'lab2d', labelKey: 'nav_lab2d', icon: FlaskConical },
    { id: 'ai_tutor', labelKey: 'nav_ai_tutor', icon: Bot },
    { id: 'ai_vision', labelKey: 'nav_ai_vision', icon: ScanText },
    { id: 'videos', labelKey: 'nav_videos', icon: Video },
    { id: 'exercises', labelKey: 'nav_exercises', icon: HelpCircle },
    { id: 'exam', labelKey: 'nav_exam', icon: Award },
    { id: 'analytics', labelKey: 'nav_analytics', icon: BarChart3 },
    { id: 'documents', labelKey: 'nav_documents', icon: FileText },
    { id: 'admin', labelKey: 'nav_admin', icon: ShieldCheck },
    { id: 'settings', labelKey: 'nav_settings', icon: Settings },
  ];

  if (showIntro) {
    return (
      <CinematicIntro
        onComplete={(disableFuture) => {
          if (disableFuture) {
            localStorage.setItem('physilearn_skip_intro', '1');
            if (user) handleUpdateSettingPatch({ introEnabled: false });
          }
          setShowIntro(false);
        }}
      />
    );
  }

  if (booting) {
    return (
      <div className="min-h-screen bg-[#F4F8FC] dark:bg-slate-950 flex items-center justify-center text-sm text-[#123B64] dark:text-slate-300">
        Đang khởi tạo PHYSILEARN – Physics Learning Hub...
      </div>
    );
  }

  if (!user) {
    return (
      <AuthView
        onSuccess={(loggedUser, loadedSettings) => {
          setUser(loggedUser);
          setSettings(loadedSettings);
          loadAllData();
        }}
      />
    );
  }

  const pendingMissionsCount = summary?.missions.filter((m) => !m.completed).length ?? 0;

  return (
    <div className="min-h-screen bg-[#F4F8FC] dark:bg-slate-950 text-[#172B45] dark:text-slate-100 flex">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Left Collapsible Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col transition-all duration-200 shrink-0 ${
          sidebarCollapsed ? 'lg:w-20' : 'lg:w-64'
        } ${mobileMenuOpen ? 'translate-x-0 w-64' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Brand Header */}
        <div className="h-16 px-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => handleNavigate('dashboard')}
            className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
          >
            <img
              src="/src/assets/images/physilearn_emblem_1796227473560.jpg"
              alt="PHYSILEARN Logo"
              className="w-9 h-9 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
            />
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <div className="text-sm font-extrabold tracking-tight text-[#123B64] dark:text-white truncate">
                  PHYSILEARN
                </div>
                <div className="text-[11px] text-[#0878D1] dark:text-cyan-400 font-medium truncate">
                  {t(settings.language, 'brandSubtitle')}
                </div>
              </div>
            )}
          </button>

          <button
            type="button"
            aria-label={sidebarCollapsed ? 'Mở rộng thanh điều hướng' : 'Thu gọn thanh điều hướng'}
            onClick={() => setSidebarCollapsed((c) => !c)}
            className="hidden lg:flex p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
          >
            {sidebarCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>

          <button
            type="button"
            aria-label="Đóng menu"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-500"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                title={sidebarCollapsed ? t(settings.language, item.labelKey) : undefined}
                onClick={() => handleNavigate(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#0878D1] text-white font-semibold'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium'
                } ${sidebarCollapsed ? 'lg:justify-center' : ''}`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {!sidebarCollapsed && <span className="truncate">{t(settings.language, item.labelKey)}</span>}
              </button>
            );
          })}
        </nav>

        {/* User Footer */}
        <div className="p-3 border-t border-slate-200 dark:border-slate-800">
          <div className={`flex items-center gap-2.5 ${sidebarCollapsed ? 'lg:justify-center' : ''}`}>
            <img
              src={user.avatarUrl || '/src/assets/images/physilearn_emblem_1796227473560.jpg'}
              alt={user.fullName}
              className="w-8 h-8 rounded-xl object-cover shrink-0 border border-slate-200 dark:border-slate-700"
            />
            {!sidebarCollapsed && (
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-[#123B64] dark:text-white truncate">{user.fullName}</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {t(settings.language, 'gradeLabel')} {user.grade} · {user.xp} XP
                </div>
              </div>
            )}
            <button
              type="button"
              title={t(settings.language, 'logout')}
              aria-label={t(settings.language, 'logout')}
              onClick={handleLogout}
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-30 h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-4 md:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-1 max-w-xl relative">
            <button
              type="button"
              aria-label="Mở menu điều hướng"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder={t(settings.language, 'searchPlaceholder')}
                className="w-full pl-9 pr-8 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-[#0878D1]"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Xóa tìm kiếm"
                  onClick={() => {
                    setSearchQuery('');
                    setSearchResults(null);
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-4 h-4" />
                </button>
              )}

              {/* Global Search Dropdown */}
              {searchResults && (
                <div className="absolute left-0 right-0 top-12 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xl p-3 max-h-96 overflow-y-auto space-y-2 z-50">
                  {searchResults.lessons?.length === 0 &&
                  searchResults.formulas?.length === 0 &&
                  searchResults.problemTypes?.length === 0 &&
                  searchResults.videos?.length === 0 &&
                  searchResults.documents?.length === 0 ? (
                    <div className="text-xs text-slate-500 py-3 text-center">Không tìm thấy kết quả phù hợp.</div>
                  ) : (
                    <>
                      {searchResults.lessons?.map((l: any) => (
                        <button
                          key={`sl-${l.id}`}
                          type="button"
                          onClick={() => handleNavigate('courses', { lessonId: l.id })}
                          className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-xs flex justify-between cursor-pointer"
                        >
                          <span className="font-semibold text-[#123B64] dark:text-white">{l.titleVi}</span>
                          <span className="text-slate-400">Bài học · Lớp {l.grade}</span>
                        </button>
                      ))}
                      {searchResults.formulas?.map((f: any) => (
                        <button
                          key={`sf-${f.id}`}
                          type="button"
                          onClick={() => handleNavigate('formulas', { formulaId: f.id })}
                          className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-xs flex justify-between cursor-pointer"
                        >
                          <span className="font-semibold text-[#0878D1] dark:text-cyan-300">{f.nameVi}</span>
                          <span className="text-slate-400">Công thức · Lớp {f.grade}</span>
                        </button>
                      ))}
                      {searchResults.problemTypes?.map((pt: any) => (
                        <button
                          key={`spt-${pt.id}`}
                          type="button"
                          onClick={() => handleNavigate('videos', { problemTypeId: pt.id })}
                          className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-xs flex justify-between cursor-pointer"
                        >
                          <span className="font-semibold text-[#123B64] dark:text-white">{pt.titleVi}</span>
                          <span className="text-slate-400">Dạng bài · Lớp {pt.grade}</span>
                        </button>
                      ))}
                      {searchResults.videos?.map((v: any) => (
                        <button
                          key={`sv-${v.id}`}
                          type="button"
                          onClick={() => handleNavigate('videos', { videoId: v.id })}
                          className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-xs flex justify-between cursor-pointer"
                        >
                          <span className="font-semibold text-[#123B64] dark:text-white">{v.title}</span>
                          <span className="text-slate-400">Video · Lớp {v.grade}</span>
                        </button>
                      ))}
                      {searchResults.documents?.map((d: any) => (
                        <button
                          key={`sd-${d.id}`}
                          type="button"
                          onClick={() => handleNavigate('documents')}
                          className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-xs flex justify-between cursor-pointer"
                        >
                          <span className="font-semibold text-[#123B64] dark:text-white">{d.title}</span>
                          <span className="text-slate-400">Tài liệu · Lớp {d.grade}</span>
                        </button>
                      ))}
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right Header Controls */}
          <div className="flex items-center gap-2">
            {/* Sound Toggle */}
            <button
              type="button"
              title={settings.soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
              aria-label="Bật tắt âm thanh"
              onClick={() => handleUpdateSettingPatch({ soundEnabled: !settings.soundEnabled })}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {settings.soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>

            {/* Language VI / EN */}
            <button
              type="button"
              aria-label="Đổi ngôn ngữ Tiếng Việt / English"
              onClick={() => handleUpdateSettingPatch({ language: settings.language === 'vi' ? 'en' : 'vi' })}
              className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-[#123B64] dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5 text-[#0878D1]" />
              {settings.language.toUpperCase()}
            </button>

            {/* Theme Light / Dark */}
            <button
              type="button"
              aria-label={settings.theme === 'dark' ? 'Chuyển sang chế độ sáng' : 'Chuyển sang chế độ tối'}
              onClick={() => handleUpdateSettingPatch({ theme: settings.theme === 'dark' ? 'light' : 'dark' })}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {settings.theme === 'dark' ? <Sun className="w-4 h-4 text-[#FFC857]" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Notifications Popover */}
            <div className="relative">
              <button
                type="button"
                aria-label="Thông báo học tập"
                onClick={() => setNotificationsOpen((o) => !o)}
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 relative cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {pendingMissionsCount > 0 && (
                  <span className="w-2 h-2 rounded-full bg-[#0878D1] absolute top-1.5 right-1.5" />
                )}
              </button>

              {notificationsOpen && (
                <div className="absolute right-0 top-12 w-72 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xl p-4 space-y-2.5 z-50">
                  <div className="text-xs font-bold text-[#123B64] dark:text-white">
                    Nhiệm vụ hôm nay ({pendingMissionsCount} chưa xong)
                  </div>
                  <div className="space-y-1.5 max-h-60 overflow-y-auto">
                    {summary?.missions.map((m) => (
                      <div key={m.missionKey} className="text-xs p-2 rounded-xl bg-slate-50 dark:bg-slate-950">
                        <div className={m.completed ? 'line-through text-slate-400' : 'font-medium'}>
                          {settings.language === 'en' ? m.titleEn : m.titleVi}
                        </div>
                        <div className="text-[11px] text-[#0878D1]">
                          {m.progress}/{m.target} · +{m.xpReward} XP
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Active View Body */}
        <main className="flex-1 p-4 md:p-6 max-w-[1440px] w-full mx-auto">
          {section === 'dashboard' && (
            <DashboardView
              user={user}
              summary={summary}
              formulas={formulas}
              language={settings.language}
              onNavigate={handleNavigate}
              onRedoWrongQuestion={handleRedoWrongQuestion}
            />
          )}

          {section === 'courses' && (
            <CoursesView
              chapters={chapters}
              lessons={lessons}
              formulas={formulas}
              videos={videos}
              textbook={settings.textbook}
              initialLessonId={navPayload?.lessonId}
              onChangeTextbook={(tb: TextbookSeries) => handleUpdateSettingPatch({ textbook: tb })}
              onRefreshData={loadAllData}
              onNavigate={handleNavigate}
              onToast={showToast}
            />
          )}

          {section === 'formulas' && (
            <FormulaHandbookView
              formulas={formulas}
              chapters={chapters}
              initialFormulaId={navPayload?.formulaId}
              onRefreshData={loadAllData}
              onNavigate={handleNavigate}
              onToast={showToast}
            />
          )}

          {section === 'lab2d' && (
            <Lab2DView onNavigate={handleNavigate} onRefreshData={loadAllData} onToast={showToast} />
          )}

          {section === 'ai_tutor' && (
            <AiTutorView
              formulas={formulas}
              problemTypes={problemTypes}
              language={settings.language}
              initialPrompt={navPayload?.prompt}
              onNavigate={handleNavigate}
              onToast={showToast}
            />
          )}

          {section === 'ai_vision' && (
            <AiVisionSolverView
              formulas={formulas}
              problemTypes={problemTypes}
              onNavigate={handleNavigate}
              onToast={showToast}
            />
          )}

          {section === 'videos' && (
            <VideoLibraryView
              user={user}
              chapters={chapters}
              problemTypes={problemTypes}
              videos={videos}
              formulas={formulas}
              initialProblemTypeId={navPayload?.problemTypeId}
              initialVideoId={navPayload?.videoId}
              onRefreshData={loadAllData}
              onNavigate={handleNavigate}
              onToast={showToast}
            />
          )}

          {(section === 'exercises' || section === 'exam') && (
            <PracticeAndExamView
              mode={section}
              chapters={chapters}
              questions={questions}
              wrongAnswers={summary?.wrongAnswers || []}
              formulas={formulas}
              initialFilter={navPayload}
              onRefreshData={loadAllData}
              onNavigate={handleNavigate}
              onToast={showToast}
            />
          )}

          {section === 'analytics' && (
            <AnalyticsView user={user} summary={summary} onNavigate={handleNavigate} onToast={showToast} />
          )}

          {section === 'documents' && (
            <DocumentLibraryView documents={documents} onRefreshData={loadAllData} onToast={showToast} />
          )}

          {section === 'admin' && (
            <AdminCmsView
              user={user}
              chapters={chapters}
              lessons={lessons}
              problemTypes={problemTypes}
              videos={videos}
              formulas={formulas}
              questions={questions}
              documents={documents}
              initialTab={navPayload?.tab}
              onUserUpdated={setUser}
              onRefreshData={loadAllData}
              onToast={showToast}
            />
          )}

          {section === 'settings' && (
            <SettingsView
              user={user}
              settings={settings}
              onUserUpdated={setUser}
              onSettingsUpdated={setSettings}
              onToast={showToast}
            />
          )}
        </main>
      </div>

      {/* Toast Stack */}
      {toasts.length > 0 && (
        <div className="fixed bottom-4 right-4 z-50 space-y-2 max-w-sm">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`px-4 py-3 rounded-xl shadow-lg border text-xs font-semibold ${
                toast.type === 'error'
                  ? 'bg-rose-600 border-rose-500 text-white'
                  : 'bg-[#123B64] border-[#0878D1] text-white'
              }`}
            >
              {toast.message}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
