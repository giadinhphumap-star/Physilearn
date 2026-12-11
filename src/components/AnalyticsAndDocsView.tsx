import React, { useMemo, useState } from 'react';
import {
  Award,
  Bookmark,
  Download,
  ExternalLink,
  FileText,
  Flame,
  Search,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DashboardSummary, DocumentItem, NavSection, UserProfile } from '../types';
import { apiFetch } from '../utils/api';
import { computeLevelFromXp } from '../utils/quizEngine';
import { RichPhysicsText } from './MathText';
import { soundEngine } from '../utils/soundEngine';

interface AnalyticsViewProps {
  user: UserProfile;
  summary: DashboardSummary | null;
  onNavigate: (section: NavSection, payload?: any) => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({ user, summary, onNavigate, onToast }) => {
  const [aiInsight, setAiInsight] = useState<string>('');
  const [loadingInsight, setLoadingInsight] = useState(false);

  const lvl = computeLevelFromXp(user.xp);
  const pctLevel = Math.round((lvl.currentXp / lvl.nextLevelXp) * 100);

  const handleGenerateInsight = async () => {
    setLoadingInsight(true);
    soundEngine.play('click');
    try {
      const res = await apiFetch<{ insight: string }>('/api/analytics/ai-insight', { method: 'POST' });
      setAiInsight(res.insight);
      soundEngine.play('success');
    } catch (err: any) {
      onToast(err.message || 'Không thể phân tích AI lúc này.', 'error');
      soundEngine.play('error');
    } finally {
      setLoadingInsight(false);
    }
  };

  if (!summary) {
    return <div className="p-8 text-center text-sm text-slate-500">Đang tải dữ liệu thống kê...</div>;
  }

  return (
    <div className="space-y-5">
      {/* Level & Streak Hero */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
        <div className="lg:col-span-7 space-y-3">
          <div className="text-xs font-bold uppercase tracking-wider text-[#0878D1] dark:text-cyan-400">
            Hồ sơ năng lực & Tiến độ cá nhân
          </div>
          <h2 className="text-2xl font-bold text-[#123B64] dark:text-white">
            Cấp độ {lvl.level} · {user.xp} XP
          </h2>
          <div className="w-full h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-[#0878D1] transition-all duration-500"
              style={{ width: `${pctLevel}%` }}
            />
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {lvl.currentXp} / {lvl.nextLevelXp} XP để lên Cấp độ {lvl.level + 1} · Chuỗi học tập liên tục:{' '}
            <strong className="text-[#123B64] dark:text-white">{user.streakDays} ngày</strong>
          </div>
        </div>

        <div className="lg:col-span-5 grid grid-cols-3 gap-3">
          <div className="p-3.5 rounded-xl bg-[#F4F8FC] dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-center">
            <div className="text-xl font-bold text-[#123B64] dark:text-white">{summary.stats.completedLessons}</div>
            <div className="text-[11px] text-slate-500 mt-0.5">Bài học xong</div>
          </div>
          <div className="p-3.5 rounded-xl bg-[#F4F8FC] dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-center">
            <div className="text-xl font-bold text-[#0878D1] dark:text-cyan-400">{summary.stats.accuracyPercent}%</div>
            <div className="text-[11px] text-slate-500 mt-0.5">Độ chính xác</div>
          </div>
          <div className="p-3.5 rounded-xl bg-[#F4F8FC] dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-center">
            <div className="text-xl font-bold text-amber-500 flex items-center justify-center gap-1">
              <Flame className="w-5 h-5" />
              {user.streakDays}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">Ngày liên tiếp</div>
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <h3 className="text-sm font-bold text-[#123B64] dark:text-white mb-4 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#0878D1]" />
            Năng lực theo chuyên đề (%)
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={summary.topicMastery}>
                <PolarGrid stroke="#cbd5e1" />
                <PolarAngleAxis dataKey="topic" tick={{ fontSize: 11, fill: '#64748b' }} />
                <Radar dataKey="accuracy" stroke="#0878D1" fill="#0878D1" fillOpacity={0.25} />
                <Tooltip />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <h3 className="text-sm font-bold text-[#123B64] dark:text-white mb-4">
            Câu sai chưa khắc phục theo chương
          </h3>
          {summary.wrongByChapter.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
              Tuyệt vời! Bạn chưa có câu hỏi sai tồn đọng nào.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summary.wrongByChapter}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="titleVi" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#FFC857" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Badges */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
        <h3 className="text-sm font-bold text-[#123B64] dark:text-white flex items-center gap-2">
          <Award className="w-4 h-4 text-[#FFC857]" />
          Huy hiệu thành tích thực tế
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {summary.badges.map((b) => (
            <div
              key={b.id}
              className={`p-3.5 rounded-xl border transition-colors ${
                b.unlocked
                  ? 'bg-[#FFC857]/10 border-[#FFC857] text-[#123B64] dark:text-amber-200'
                  : 'bg-slate-50 dark:bg-slate-950/60 border-slate-200 dark:border-slate-800 opacity-65'
              }`}
            >
              <div className="text-xs font-bold">{b.nameVi}</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{b.requirementVi}</div>
              <div className="text-[11px] font-semibold mt-2">
                {b.unlocked ? 'Đã đạt được' : 'Chưa mở khóa'}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* AI Personalized Study Plan */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-[#123B64] dark:text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#0878D1]" />
              Đề xuất lộ trình ôn tập cá nhân hóa bằng AI
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Phân tích từ dữ liệu lỗi sai và tiến độ thực tế của tài khoản bạn
            </p>
          </div>
          <div className="flex gap-2">
            {summary.wrongAnswers.length > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('exercises', { onlyWrong: true })}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-[#123B64] dark:text-slate-200 cursor-pointer"
              >
                Ôn lại {summary.wrongAnswers.length} câu sai
              </button>
            )}
            <button
              type="button"
              disabled={loadingInsight}
              onClick={handleGenerateInsight}
              className="px-4 py-2 rounded-xl bg-[#0878D1] hover:bg-[#123B64] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
            >
              {loadingInsight ? 'Đang phân tích...' : 'Phân tích lộ trình AI'}
            </button>
          </div>
        </div>

        {aiInsight && (
          <div className="p-4 rounded-xl bg-[#F4F8FC] dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <RichPhysicsText content={aiInsight} />
          </div>
        )}
      </div>
    </div>
  );
};

interface DocumentLibraryViewProps {
  documents: DocumentItem[];
  onRefreshData: () => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

export const DocumentLibraryView: React.FC<DocumentLibraryViewProps> = ({
  documents,
  onRefreshData,
  onToast,
}) => {
  const [gradeFilter, setGradeFilter] = useState<'all' | 10 | 11 | 12>('all');
  const [catFilter, setCatFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [previewDoc, setPreviewDoc] = useState<DocumentItem | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return documents.filter((d) => {
      if (gradeFilter !== 'all' && d.grade !== gradeFilter) return false;
      if (catFilter !== 'all' && d.category !== catFilter) return false;
      if (q && !d.title.toLowerCase().includes(q) && !d.description.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [documents, gradeFilter, catFilter, search]);

  const toggleFav = async (id: number) => {
    try {
      await apiFetch(`/api/documents/${id}/favorite`, { method: 'POST' });
      onRefreshData();
      soundEngine.play('click');
    } catch (err: any) {
      onToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
        <div>
          <h2 className="text-lg font-bold text-[#123B64] dark:text-white flex items-center gap-2">
            <FileText className="w-5 h-5 text-[#0878D1] dark:text-cyan-400" />
            Thư viện tài liệu & Đề cương Vật lý
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Chuyên đề tóm tắt, đề thi tham khảo và phiếu bài tập hỗ trợ xem trực tiếp hoặc tải về
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          <div className="md:col-span-6 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm tài liệu, đề cương, phiếu bài tập..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            />
          </div>
          <div className="md:col-span-3">
            <select
              value={gradeFilter}
              onChange={(e) => setGradeFilter(e.target.value === 'all' ? 'all' : (Number(e.target.value) as 10 | 11 | 12))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            >
              <option value="all">Tất cả lớp</option>
              <option value="10">Vật lý 10</option>
              <option value="11">Vật lý 11</option>
              <option value="12">Vật lý 12</option>
            </select>
          </div>
          <div className="md:col-span-3">
            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            >
              <option value="all">Mọi phân loại</option>
              <option value="reference">Chuyên đề / Sổ tay</option>
              <option value="exam">Đề thi tham khảo</option>
              <option value="worksheet">Phiếu bài tập</option>
            </select>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((doc) => (
          <div
            key={doc.id}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-semibold text-[#0878D1] dark:text-cyan-400">
                  Lớp {doc.grade} · {doc.fileType}
                </span>
                <button
                  type="button"
                  aria-label="Lưu tài liệu"
                  onClick={() => toggleFav(doc.id)}
                  className={`p-1.5 rounded-lg border cursor-pointer ${
                    doc.isFavorite
                      ? 'bg-[#FFC857]/20 border-[#FFC857] text-amber-600'
                      : 'border-slate-200 dark:border-slate-700 text-slate-400'
                  }`}
                >
                  <Bookmark className="w-3.5 h-3.5" />
                </button>
              </div>
              <h3 className="text-base font-bold text-[#123B64] dark:text-white mt-2">{doc.title}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                {doc.description}
              </p>
            </div>

            <div className="flex items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setPreviewDoc(doc)}
                className="flex-1 py-2 px-3 rounded-xl bg-[#0878D1] hover:bg-[#123B64] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Xem tài liệu
              </button>
              <a
                href={doc.fileUrl}
                download
                className="py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1"
              >
                <Download className="w-3.5 h-3.5" />
                Tải về
              </a>
            </div>
          </div>
        ))}
      </div>

      {/* Preview Modal */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-4xl h-[82vh] flex flex-col overflow-hidden">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-bold text-[#123B64] dark:text-white">{previewDoc.title}</h3>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
              >
                Đóng
              </button>
            </div>
            <iframe
              src={previewDoc.fileUrl}
              title={previewDoc.title}
              className="flex-1 w-full bg-white"
            />
          </div>
        </div>
      )}
    </div>
  );
};
