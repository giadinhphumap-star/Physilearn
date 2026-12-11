import React from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Flame,
  FlaskConical,
  Play,
  RefreshCw,
  Target,
  Video,
} from 'lucide-react';
import { AppLanguage, DashboardSummary, Formula, NavSection, UserProfile, WrongAnswerRecord } from '../types';
import { MathFormula } from './MathText';
import { soundEngine } from '../utils/soundEngine';

interface DashboardViewProps {
  user: UserProfile;
  summary: DashboardSummary | null;
  formulas: Formula[];
  language: AppLanguage;
  onNavigate: (section: NavSection, payload?: any) => void;
  onRedoWrongQuestion: (wrong: WrongAnswerRecord) => void;
}

const QUOTES_VI = [
  '“Điều quan trọng là không bao giờ ngừng đặt câu hỏi.” — Albert Einstein',
  '“Nếu tôi nhìn xa hơn những người khác, đó là vì tôi đứng trên vai những người khổng lồ.” — Isaac Newton',
  '“Trong khoa học, không có gì đáng sợ, chỉ có những điều cần được thấu hiểu.” — Marie Curie',
];

const ERROR_CATEGORY_LABELS: Record<string, string> = {
  knowledge: 'Sai kiến thức',
  formula: 'Sai công thức',
  unit: 'Sai đơn vị',
  calculation: 'Sai tính toán',
  reasoning: 'Sai suy luận',
  reading: 'Sai do đọc đề',
  unclassified: 'Chưa phân loại',
};

export const DashboardView: React.FC<DashboardViewProps> = ({
  user,
  summary,
  formulas,
  language,
  onNavigate,
  onRedoWrongQuestion,
}) => {
  const hour = new Date().getHours();
  const greeting =
    language === 'en'
      ? hour < 12
        ? 'Good morning'
        : hour < 18
        ? 'Good afternoon'
        : 'Good evening'
      : hour < 12
      ? 'Chào buổi sáng'
      : hour < 18
      ? 'Chào buổi chiều'
      : 'Chào buổi tối';

  const todayFormatted = new Intl.DateTimeFormat(language === 'en' ? 'en-US' : 'vi-VN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  const quote = QUOTES_VI[new Date().getDate() % QUOTES_VI.length];

  const stats = summary?.stats ?? {
    totalStudyMinutes: 0,
    completedLessons: 0,
    totalQuestions: 0,
    correctQuestions: 0,
    wrongQuestions: 0,
    accuracyPercent: 0,
    experimentsRun: 0,
    videosCompleted: 0,
    xp: user.xp,
    level: user.level,
    streakDays: user.streakDays,
  };

  const pieData = [
    { name: 'Đúng', value: stats.correctQuestions, color: '#0878D1' },
    { name: 'Sai', value: stats.wrongQuestions, color: '#EF4444' },
  ];

  const featuredFormulas = formulas.filter((f) => f.grade === user.grade).slice(0, 3);

  return (
    <div className="space-y-6">
      {/* Welcome Hero Banner */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 md:p-8 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-3">
              <span>{todayFormatted}</span>
              <span aria-hidden="true">·</span>
              <span>
                {language === 'en' ? `Grade ${user.grade}` : `Vật lý Lớp ${user.grade}`}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono font-semibold text-[#0878D1] dark:text-cyan-400">
                Level {stats.level} · {stats.xp} XP
              </span>
            </div>

            <h2 className="font-display text-2xl md:text-3xl font-bold text-[#172B45] dark:text-white text-balance">
              {greeting}, {user.fullName}
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 italic">{quote}</p>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                soundEngine.play('navigate');
                if (summary?.recentLesson) {
                  onNavigate('courses', { lessonId: summary.recentLesson.lessonId });
                } else {
                  onNavigate('courses');
                }
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0878D1] hover:bg-[#123B64] text-white text-sm font-semibold transition-colors whitespace-nowrap"
            >
              <Play className="w-4 h-4" />
              <span>
                {summary?.recentLesson
                  ? `Tiếp tục: ${summary.recentLesson.titleVi}`
                  : language === 'en'
                  ? 'Continue Learning'
                  : 'Tiếp tục học tập'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.play('navigate');
                onNavigate('lab2d');
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium text-[#172B45] dark:text-slate-200 transition-colors whitespace-nowrap"
            >
              <FlaskConical className="w-4 h-4 text-[#12B8D5]" />
              <span>Phòng thí nghiệm 2D</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.play('navigate');
                onNavigate('ai_vision');
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium text-[#172B45] dark:text-slate-200 transition-colors whitespace-nowrap"
            >
              <span>Giải bài bằng ảnh AI</span>
              <ArrowRight className="w-4 h-4 text-violet-500" />
            </button>
          </div>
        </div>

        <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-[#123B64] relative min-h-[200px]">
          <img
            src="/src/assets/images/hero_physics_lab_1796227475694.jpg"
            alt="PHYSILEARN Physics Apparatus"
            className="w-full h-full object-cover"
            referrerPolicy="no-referrer"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B1422]/90 via-[#0B1422]/30 to-transparent p-5 flex flex-col justify-end text-white">
            <p className="text-xs font-medium text-cyan-300">Lộ trình học tập Vật lý 10–12</p>
            <p className="text-sm font-semibold mt-0.5">
              Lý thuyết → Video → Thí nghiệm 2D → AI Tutor → Luyện đề
            </p>
          </div>
        </div>
      </section>

      {/* 6+ Real-data KPI Stat Cards */}
      <section className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-4">
        {[
          {
            label: 'Thời gian học',
            value: `${stats.totalStudyMinutes} phút`,
            icon: Clock,
            color: 'text-[#0878D1]',
          },
          {
            label: 'Bài học hoàn thành',
            value: String(stats.completedLessons),
            icon: BookOpen,
            color: 'text-[#12B8D5]',
          },
          {
            label: 'Câu hỏi đã luyện',
            value: String(stats.totalQuestions),
            icon: Target,
            color: 'text-violet-600 dark:text-violet-400',
          },
          {
            label: 'Tỷ lệ chính xác',
            value: `${stats.accuracyPercent}%`,
            icon: CheckCircle2,
            color: 'text-emerald-600 dark:text-emerald-400',
          },
          {
            label: 'Tổng XP · Thí nghiệm',
            value: `${stats.xp} · ${stats.experimentsRun} TN`,
            icon: Award,
            color: 'text-amber-500',
          },
          {
            label: 'Chuỗi ngày học',
            value: `${stats.streakDays} ngày`,
            icon: Flame,
            color: 'text-orange-500',
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between hover:border-[#0878D1]/40 transition-colors"
            >
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>{card.label}</span>
                <Icon className={`w-4 h-4 ${card.color}`} />
              </div>
              <div className="mt-2 font-mono text-base md:text-lg font-bold text-[#172B45] dark:text-white tabular-nums whitespace-nowrap">
                {card.value}
              </div>
            </div>
          );
        })}
      </section>

      {/* Charts + Daily Missions */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display text-base font-bold text-[#172B45] dark:text-white">
                Thời gian học & XP trong 7 ngày gần nhất
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Số liệu ghi nhận trực tiếp từ hoạt động học tập thực tế của bạn
              </p>
            </div>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={summary?.weeklyStudy ?? []}>
                <defs>
                  <linearGradient id="studyGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0878D1" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#0878D1" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" opacity={0.4} />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Area type="monotone" dataKey="minutes" name="Phút học" stroke="#0878D1" fill="url(#studyGrad)" strokeWidth={2} />
                <Area type="monotone" dataKey="xp" name="XP đạt được" stroke="#12B8D5" fill="transparent" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Daily Missions */}
        <div className="lg:col-span-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 flex flex-col justify-between">
          <div>
            <h3 className="font-display text-base font-bold text-[#172B45] dark:text-white mb-1">
              Nhiệm vụ hằng ngày
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Hoàn thành mục tiêu để tích lũy XP và duy trì chuỗi học tập
            </p>
            <div className="space-y-3">
              {(summary?.missions ?? []).map((m) => (
                <div key={m.missionKey} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70">
                  <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                    <span className={m.completed ? 'text-emerald-600 dark:text-emerald-400 line-through' : 'text-[#172B45] dark:text-slate-200'}>
                      {language === 'en' ? m.titleEn : m.titleVi}
                    </span>
                    <span className="font-mono text-amber-600 dark:text-amber-400 shrink-0">+{m.xpReward} XP</span>
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <div className="flex-1 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${m.completed ? 'bg-emerald-500' : 'bg-[#0878D1]'}`}
                        style={{ width: `${Math.min(100, (m.progress / m.target) * 100)}%` }}
                      />
                    </div>
                    <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                      {m.progress}/{m.target}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Wrong Answer Analysis & Accuracy / Chapter Charts */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-500" />
              <h3 className="font-display text-base font-bold text-[#172B45] dark:text-white">
                Thống kê & Phân tích câu trả lời sai
              </h3>
            </div>
            <span className="text-xs font-mono text-slate-500 tabular-nums">
              Cần ôn lại: {summary?.wrongAnswers.length ?? 0} câu
            </span>
          </div>

          {!summary || summary.wrongAnswers.length === 0 ? (
            <div className="py-10 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
              <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                Chưa có câu trả lời sai nào chưa được khắc phục.
              </p>
              <p className="text-xs text-slate-500 mt-1 mb-4">
                Hãy luyện tập bài tập hoặc thi thử để hệ thống phân tích điểm yếu theo từng chương.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('exercises')}
                className="px-4 py-2 rounded-lg bg-[#0878D1] text-white text-xs font-semibold hover:bg-[#123B64] transition-colors"
              >
                Vào Ngân hàng bài tập
              </button>
            </div>
          ) : (
            <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
              {summary.wrongAnswers.map((w) => (
                <div
                  key={w.id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 mb-1.5">
                    <span>
                      Lớp {w.grade} · {ERROR_CATEGORY_LABELS[w.errorType] ?? w.errorType} · {w.createdAt.slice(0, 10)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onRedoWrongQuestion(w)}
                      className="inline-flex items-center gap-1 text-[#0878D1] dark:text-cyan-400 font-semibold hover:underline"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Làm lại câu hỏi</span>
                    </button>
                  </div>
                  <p className="text-sm font-medium text-[#172B45] dark:text-slate-100">{w.stemVi}</p>
                  <div className="mt-2 flex flex-wrap gap-4 text-xs">
                    <span className="text-red-600 dark:text-red-400">
                      Bạn chọn: <strong>{w.selectedAnswer || '(Bỏ trống)'}</strong>
                    </span>
                    <span className="text-emerald-600 dark:text-emerald-400">
                      Đáp án đúng: <strong>{w.correctAnswer}</strong>
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">{w.explanationVi}</p>
                  {w.formulaIds.length > 0 && (
                    <div className="mt-2">
                      <button
                        type="button"
                        onClick={() => onNavigate('formulas', { formulaId: w.formulaIds[0] })}
                        className="text-xs font-medium text-[#0878D1] hover:underline"
                      >
                        Xem lại công thức liên quan trong Sổ tay →
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6">
            <h3 className="font-display text-base font-bold text-[#172B45] dark:text-white mb-3">
              Tỷ lệ Đúng / Sai & Điểm thi theo thời gian
            </h3>
            {stats.totalQuestions === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">
                Biểu đồ sẽ cập nhật ngay sau khi bạn hoàn thành bài luyện tập đầu tiên.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                <div className="h-44">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={pieData} dataKey="value" innerRadius={40} outerRadius={64} paddingAngle={2}>
                        {pieData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="h-44">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={summary?.scoreHistory ?? []}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                      <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                      <YAxis domain={[0, 10]} tick={{ fontSize: 10 }} />
                      <Tooltip />
                      <Bar dataKey="score" name="Điểm (thang 10)" fill="#12B8D5" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </div>

          {/* Featured Formulas & Videos */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display text-base font-bold text-[#172B45] dark:text-white">
                Công thức trọng tâm Lớp {user.grade}
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('formulas')}
                className="text-xs font-semibold text-[#0878D1] hover:underline"
              >
                Mở Sổ tay →
              </button>
            </div>
            <div className="space-y-2.5">
              {featuredFormulas.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => onNavigate('formulas', { formulaId: f.id })}
                  className="w-full text-left p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-[#0878D1] transition-colors flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#172B45] dark:text-slate-100 truncate">{f.nameVi}</div>
                    <div className="text-[11px] text-slate-500">{f.topicVi}</div>
                  </div>
                  <div className="text-sm text-[#0878D1] dark:text-cyan-300 shrink-0">
                    <MathFormula latex={f.latex} />
                  </div>
                </button>
              ))}
            </div>

            {summary && summary.recentVideos.length > 0 && (
              <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-slate-500">Video bài giảng mới</span>
                  <button
                    type="button"
                    onClick={() => onNavigate('videos')}
                    className="text-xs font-semibold text-[#0878D1] hover:underline"
                  >
                    Xem tất cả
                  </button>
                </div>
                <div className="space-y-1.5">
                  {summary.recentVideos.slice(0, 2).map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => onNavigate('videos', { videoId: v.id })}
                      className="w-full flex items-center gap-2 text-left p-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 text-xs"
                    >
                      <Video className="w-4 h-4 text-[#0878D1] shrink-0" />
                      <span className="truncate font-medium">{v.title}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
