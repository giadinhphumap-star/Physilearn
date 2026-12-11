import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Bookmark,
  Calculator,
  CheckCircle2,
  Clock,
  Flag,
  Play,
  RefreshCw,
  Timer,
  XCircle,
} from 'lucide-react';
import {
  Chapter,
  DifficultyLevel,
  ErrorCategory,
  Formula,
  NavSection,
  Question,
  WrongAnswerRecord,
} from '../types';
import { GeneratedQuestion, generatePracticeSet, gradeQuizAttempt, QuizResultSummary } from '../utils/quizEngine';
import { apiFetch } from '../utils/api';
import { RichPhysicsText } from './MathText';
import { soundEngine } from '../utils/soundEngine';

interface PracticeAndExamViewProps {
  mode: 'exercises' | 'exam';
  chapters: Chapter[];
  questions: (Question & { isFavorite?: boolean })[];
  wrongAnswers: WrongAnswerRecord[];
  formulas: Formula[];
  initialFilter?: { grade?: number; chapterId?: string; onlyWrong?: boolean } | null;
  onRefreshData: () => void;
  onNavigate: (section: NavSection, payload?: any) => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

const DIFFICULTY_LABELS: Record<DifficultyLevel, string> = {
  1: 'Mức 1 · Nhận biết',
  2: 'Mức 2 · Thông hiểu',
  3: 'Mức 3 · Vận dụng',
  4: 'Mức 4 · Vận dụng cao',
};

const ERROR_CATEGORIES: { id: ErrorCategory; label: string }[] = [
  { id: 'knowledge', label: 'Sai kiến thức' },
  { id: 'formula', label: 'Sai công thức' },
  { id: 'unit', label: 'Sai đơn vị' },
  { id: 'calculation', label: 'Sai tính toán' },
  { id: 'reasoning', label: 'Sai suy luận' },
  { id: 'reading', label: 'Sai do đọc đề' },
];

export const PracticeAndExamView: React.FC<PracticeAndExamViewProps> = ({
  mode,
  chapters,
  questions,
  wrongAnswers,
  formulas,
  initialFilter,
  onRefreshData,
  onNavigate,
  onToast,
}) => {
  const [gradeFilter, setGradeFilter] = useState<'all' | 10 | 11 | 12>(
    (initialFilter?.grade as 10 | 11 | 12) || 'all'
  );
  const [chapterFilter, setChapterFilter] = useState<string>(initialFilter?.chapterId || 'all');
  const [difficultyFilter, setDifficultyFilter] = useState<'all' | DifficultyLevel>('all');
  const [onlyWrong, setOnlyWrong] = useState(Boolean(initialFilter?.onlyWrong));
  const [questionCount, setQuestionCount] = useState<number>(mode === 'exam' ? 20 : 10);

  // Active session state
  const [sessionItems, setSessionItems] = useState<GeneratedQuestion[] | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [flaggedIds, setFlaggedIds] = useState<Record<string, boolean>>({});
  const [recentIds, setRecentIds] = useState<string[]>([]);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [examLimitSec, setExamLimitSec] = useState(0);
  const [result, setResult] = useState<QuizResultSummary | null>(null);
  const [attemptId, setAttemptId] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (initialFilter) {
      if (initialFilter.grade) setGradeFilter(initialFilter.grade as 10 | 11 | 12);
      if (initialFilter.chapterId) setChapterFilter(initialFilter.chapterId);
      if (initialFilter.onlyWrong !== undefined) setOnlyWrong(initialFilter.onlyWrong);
    }
  }, [initialFilter]);

  useEffect(() => {
    setSessionItems(null);
    setResult(null);
    setQuestionCount(mode === 'exam' ? 20 : 10);
  }, [mode]);

  const visibleChapters = useMemo(
    () => chapters.filter((c) => gradeFilter === 'all' || c.grade === gradeFilter),
    [chapters, gradeFilter]
  );

  const wrongQuestionIdSet = useMemo(
    () => Array.from(new Set(wrongAnswers.filter((w) => !w.resolved).map((w) => w.questionId))),
    [wrongAnswers]
  );

  const matchingPoolCount = useMemo(() => {
    return questions.filter((q) => {
      if (onlyWrong && !wrongQuestionIdSet.includes(q.id)) return false;
      if (gradeFilter !== 'all' && q.grade !== gradeFilter) return false;
      if (chapterFilter !== 'all' && q.chapterId !== chapterFilter) return false;
      if (difficultyFilter !== 'all' && q.difficulty !== difficultyFilter) return false;
      return true;
    }).length;
  }, [questions, onlyWrong, wrongQuestionIdSet, gradeFilter, chapterFilter, difficultyFilter]);

  // Timer tick during active session
  useEffect(() => {
    if (!sessionItems || result) return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => {
        const next = prev + 1;
        if (mode === 'exam' && examLimitSec > 0 && next >= examLimitSec) {
          handleSubmitSession();
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [sessionItems, result, mode, examLimitSec]);

  const startSession = () => {
    const generated = generatePracticeSet(questions, {
      grade: gradeFilter,
      chapterId: chapterFilter,
      difficulty: difficultyFilter,
      count: questionCount,
      recentQuestionIds: recentIds,
      wrongQuestionIds: wrongQuestionIdSet,
      onlyWrong,
    });

    if (generated.length === 0) {
      onToast('Không có câu hỏi nào phù hợp bộ lọc hiện tại.', 'error');
      return;
    }

    soundEngine.play('click');
    setSessionItems(generated);
    setCurrentIndex(0);
    setAnswers({});
    setFlaggedIds({});
    setElapsedSec(0);
    setExamLimitSec(mode === 'exam' ? generated.length * 90 : 0);
    setResult(null);
    setAttemptId(null);
    setRecentIds((prev) => [...prev.slice(-30), ...generated.map((g) => g.question.id)]);
  };

  const handleSubmitSession = async () => {
    if (!sessionItems || submitting || result) return;
    setSubmitting(true);
    const submitMode = onlyWrong ? 'wrong_review' : mode === 'exam' ? 'exam' : 'practice';
    const localSummary = gradeQuizAttempt(sessionItems, answers, submitMode);

    try {
      const serverRes = await apiFetch<{
        attemptId: number;
        correctCount: number;
        totalQuestions: number;
        score10: number;
        xpAwarded: number;
      }>('/api/quiz/submit', {
        method: 'POST',
        body: JSON.stringify({
          mode: submitMode,
          grade: gradeFilter === 'all' ? null : gradeFilter,
          chapterId: chapterFilter === 'all' ? null : chapterFilter,
          durationSec: Math.max(1, elapsedSec),
          graded: localSummary.graded,
        }),
      });
      setAttemptId(serverRes.attemptId);
      setResult({ ...localSummary, xpAwarded: serverRes.xpAwarded });
      soundEngine.play(serverRes.correctCount > 0 ? 'xp' : 'error');
      onToast(`Đã chấm bài: ${serverRes.correctCount}/${serverRes.totalQuestions} câu đúng (+${serverRes.xpAwarded} XP)`, 'success');
      onRefreshData();
    } catch (err: any) {
      onToast(err.message || 'Không thể lưu kết quả bài làm.', 'error');
      setResult(localSummary);
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleFavoriteQuestion = async (qId: string) => {
    try {
      await apiFetch(`/api/questions/${qId}/favorite`, { method: 'POST' });
      onRefreshData();
      soundEngine.play('click');
    } catch (err: any) {
      onToast(err.message, 'error');
    }
  };

  const handleTagWrongCategory = async (questionId: string, cat: ErrorCategory) => {
    const record = wrongAnswers.find((w) => w.questionId === questionId && !w.resolved);
    if (!record) return;
    try {
      await apiFetch(`/api/wrong-answers/${record.id}/category`, {
        method: 'PUT',
        body: JSON.stringify({ errorType: cat }),
      });
      onRefreshData();
      soundEngine.play('click');
      onToast('Đã phân loại nguyên nhân sai.', 'success');
    } catch (err: any) {
      onToast(err.message, 'error');
    }
  };

  const formatTimer = (sec: number) => {
    const s = Math.max(0, sec);
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${r < 10 ? '0' : ''}${r}`;
  };

  // Setup screen
  if (!sessionItems) {
    return (
      <div className="max-w-4xl mx-auto space-y-5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
          <div>
            <h2 className="text-xl font-bold text-[#123B64] dark:text-white flex items-center gap-2">
              {mode === 'exam' ? <Timer className="w-5 h-5 text-[#0878D1]" /> : <Award className="w-5 h-5 text-[#0878D1]" />}
              {mode === 'exam' ? 'Phòng thi thử Vật lý THPT' : 'Ngân hàng bài tập thông minh'}
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              {mode === 'exam'
                ? 'Đề thi trộn ngẫu nhiên không trùng lặp, có đồng hồ đếm ngược, bảng điều hướng câu hỏi & chấm điểm 10.'
                : 'Luyện tập theo chương, mức độ 1–4 hoặc ôn riêng các câu bạn đã làm sai để ghi nhận XP.'}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Khối lớp
              </label>
              <select
                value={gradeFilter}
                onChange={(e) => {
                  const v = e.target.value === 'all' ? 'all' : (Number(e.target.value) as 10 | 11 | 12);
                  setGradeFilter(v);
                  setChapterFilter('all');
                }}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              >
                <option value="all">Tất cả lớp (10, 11, 12)</option>
                <option value="10">Vật lý 10</option>
                <option value="11">Vật lý 11</option>
                <option value="12">Vật lý 12</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Chương học
              </label>
              <select
                value={chapterFilter}
                onChange={(e) => setChapterFilter(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              >
                <option value="all">Tất cả chương</option>
                {visibleChapters.map((c) => (
                  <option key={c.id} value={c.id}>
                    Lớp {c.grade} · {c.titleVi}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Độ khó
              </label>
              <select
                value={difficultyFilter}
                onChange={(e) =>
                  setDifficultyFilter(e.target.value === 'all' ? 'all' : (Number(e.target.value) as DifficultyLevel))
                }
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              >
                <option value="all">Tổng hợp 4 mức độ</option>
                <option value="1">{DIFFICULTY_LABELS[1]}</option>
                <option value="2">{DIFFICULTY_LABELS[2]}</option>
                <option value="3">{DIFFICULTY_LABELS[3]}</option>
                <option value="4">{DIFFICULTY_LABELS[4]}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Số lượng câu hỏi
              </label>
              <div className="grid grid-cols-4 gap-2">
                {[5, 10, 20, 30, 50].slice(mode === 'exam' ? 1 : 0, mode === 'exam' ? 5 : 4).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setQuestionCount(n)}
                    className={`py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                      questionCount === n
                        ? 'bg-[#0878D1] border-[#0878D1] text-white'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {n} câu
                  </button>
                ))}
              </div>
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={onlyWrong}
              onChange={(e) => setOnlyWrong(e.target.checked)}
              className="w-4 h-4 accent-[#0878D1]"
            />
            <span>
              Chỉ ôn lại các câu từng trả lời sai ({wrongQuestionIdSet.length} câu chưa khắc phục)
            </span>
          </label>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Hiện có <strong className="text-[#123B64] dark:text-white">{matchingPoolCount}</strong> câu hỏi phù hợp trong ngân hàng
            </span>

            <button
              type="button"
              disabled={matchingPoolCount === 0}
              onClick={startSession}
              className="px-5 py-2.5 rounded-xl bg-[#0878D1] hover:bg-[#123B64] disabled:opacity-50 text-white text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Play className="w-4 h-4" />
              {mode === 'exam' ? 'Bắt đầu làm đề thi' : 'Bắt đầu luyện tập'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Results Screen
  if (result) {
    return (
      <div className="max-w-4xl mx-auto space-y-5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-[#0878D1]">
                Kết quả {mode === 'exam' ? 'Bài thi thử' : 'Phiên luyện tập'} {attemptId ? `#${attemptId}` : ''}
              </div>
              <h2 className="text-2xl font-bold text-[#123B64] dark:text-white mt-1">
                Điểm số: {result.score10.toFixed(1)} / 10 ({result.accuracyPercent}%)
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                Đúng {result.correctCount}/{result.totalQuestions} câu · Thời gian {formatTimer(elapsedSec)} ·{' '}
                <span className="font-bold text-[#0878D1]">+{result.xpAwarded} XP</span>
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setSessionItems(null);
                  setResult(null);
                }}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Chọn bộ đề khác
              </button>
              <button
                type="button"
                onClick={startSession}
                className="px-4 py-2 rounded-xl bg-[#0878D1] hover:bg-[#123B64] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Làm lượt mới
              </button>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          {sessionItems.map((item, idx) => {
            const g = result.graded[idx];
            const q = item.question;
            return (
              <div
                key={q.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs font-bold">
                    {g.isCorrect ? (
                      <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                        <CheckCircle2 className="w-4 h-4" /> Câu {idx + 1} · Chính xác
                      </span>
                    ) : (
                      <span className="text-rose-600 dark:text-rose-400 flex items-center gap-1">
                        <XCircle className="w-4 h-4" /> Câu {idx + 1} · Chưa đúng
                      </span>
                    )}
                    <span className="text-slate-400">· {DIFFICULTY_LABELS[q.difficulty]}</span>
                  </div>
                  <button
                    type="button"
                    aria-label="Lưu câu hỏi"
                    onClick={() => handleToggleFavoriteQuestion(q.id)}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-amber-500 cursor-pointer"
                  >
                    <Bookmark className="w-4 h-4" />
                  </button>
                </div>

                <RichPhysicsText content={q.stemVi} />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                    <span className="text-slate-500">Bạn chọn: </span>
                    <span className={g.isCorrect ? 'font-bold text-emerald-600' : 'font-bold text-rose-600'}>
                      {g.selectedAnswer || '(Bỏ trống)'}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900">
                    <span className="text-slate-600 dark:text-slate-300">Đáp án đúng: </span>
                    <span className="font-bold text-emerald-700 dark:text-emerald-400">{g.correctAnswer}</span>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-[#F4F8FC] dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                  <div className="text-xs font-bold text-[#123B64] dark:text-sky-300 mb-1">Giải thích chi tiết</div>
                  <RichPhysicsText content={q.explanationVi} />
                </div>

                {!g.isCorrect && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs text-slate-500 mr-1">Gắn nguyên nhân sai:</span>
                      {ERROR_CATEGORIES.map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => handleTagWrongCategory(q.id, cat.id)}
                          className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#0878D1] text-[11px] font-medium text-slate-600 dark:text-slate-300 cursor-pointer"
                        >
                          {cat.label}
                        </button>
                      ))}
                    </div>

                    {q.formulaIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => onNavigate('formulas', { formulaId: q.formulaIds[0] })}
                        className="text-xs font-semibold text-[#0878D1] dark:text-cyan-400 flex items-center gap-1 cursor-pointer"
                      >
                        <Calculator className="w-3.5 h-3.5" />
                        Ôn lại công thức
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // Active Quiz / Exam Workspace
  const activeItem = sessionItems[currentIndex];
  const q = activeItem.question;
  const answeredCount = sessionItems.filter((it) => Boolean(answers[it.question.id])).length;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Main Question Panel */}
      <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
          <div className="text-sm font-bold text-[#123B64] dark:text-white">
            Câu {currentIndex + 1} / {sessionItems.length} · Vật lý {q.grade} · {DIFFICULTY_LABELS[q.difficulty]}
          </div>
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1.5 text-xs font-mono font-semibold text-[#0878D1] dark:text-cyan-400">
              <Clock className="w-4 h-4" />
              {mode === 'exam' && examLimitSec > 0
                ? `Còn ${formatTimer(examLimitSec - elapsedSec)}`
                : formatTimer(elapsedSec)}
            </span>
            <button
              type="button"
              onClick={() => setFlaggedIds((p) => ({ ...p, [q.id]: !p[q.id] }))}
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                flaggedIds[q.id]
                  ? 'bg-[#FFC857]/20 border-[#FFC857] text-amber-700 dark:text-amber-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-500'
              }`}
            >
              <Flag className="w-3.5 h-3.5" />
              Đánh dấu
            </button>
          </div>
        </div>

        <RichPhysicsText content={q.stemVi} className="text-base" />

        {q.type === 'short' ? (
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1.5">Nhập đáp số của bạn:</label>
            <input
              type="text"
              value={answers[q.id] || ''}
              onChange={(e) => setAnswers((p) => ({ ...p, [q.id]: e.target.value }))}
              placeholder="Ví dụ: 0.4 hoặc 12.5"
              className="w-full max-w-sm px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            />
          </div>
        ) : (
          <div className="space-y-2.5">
            {activeItem.shuffledOptions.map((opt, idx) => {
              const selected = answers[q.id] === opt;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    soundEngine.play('click');
                    setAnswers((p) => ({ ...p, [q.id]: opt }));
                  }}
                  className={`w-full text-left p-3.5 rounded-xl border transition-colors flex items-start gap-3 cursor-pointer ${
                    selected
                      ? 'bg-[#0878D1]/10 border-[#0878D1] text-[#123B64] dark:text-sky-200 font-semibold'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70 text-[#172B45] dark:text-slate-200'
                  }`}
                >
                  <span
                    className={`w-6 h-6 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 ${
                      selected ? 'bg-[#0878D1] text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {String.fromCharCode(65 + idx)}
                  </span>
                  <div className="flex-1 pt-0.5">
                    <RichPhysicsText content={opt} />
                  </div>
                </button>
              );
            })}
          </div>
        )}

        <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            disabled={currentIndex === 0}
            onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 disabled:opacity-40 text-xs font-semibold cursor-pointer"
          >
            ← Câu trước
          </button>

          {currentIndex < sessionItems.length - 1 ? (
            <button
              type="button"
              onClick={() => setCurrentIndex((i) => Math.min(sessionItems.length - 1, i + 1))}
              className="px-4 py-2 rounded-xl bg-[#0878D1] text-white text-xs font-semibold cursor-pointer"
            >
              Câu tiếp theo →
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={handleSubmitSession}
              className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
            >
              {submitting ? 'Đang nộp bài...' : 'Nộp bài & Chấm điểm'}
            </button>
          )}
        </div>
      </div>

      {/* Question Navigator Sidebar */}
      <aside className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-5">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#123B64] dark:text-white">Bảng câu hỏi</h3>
            <span className="text-xs text-slate-500">
              Đã làm {answeredCount}/{sessionItems.length}
            </span>
          </div>

          <div className="grid grid-cols-5 gap-2">
            {sessionItems.map((it, idx) => {
              const isCurrent = idx === currentIndex;
              const isAnswered = Boolean(answers[it.question.id]);
              const isFlagged = Boolean(flaggedIds[it.question.id]);
              return (
                <button
                  key={it.question.id}
                  type="button"
                  onClick={() => setCurrentIndex(idx)}
                  className={`h-9 rounded-lg text-xs font-bold border transition-colors relative cursor-pointer ${
                    isCurrent
                      ? 'border-[#0878D1] ring-2 ring-[#0878D1]/30 bg-[#0878D1] text-white'
                      : isAnswered
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-400 text-emerald-700 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {idx + 1}
                  {isFlagged && (
                    <span className="w-2 h-2 rounded-full bg-[#FFC857] absolute -top-0.5 -right-0.5" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2 pt-4 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            disabled={submitting}
            onClick={handleSubmitSession}
            className="w-full py-2.5 rounded-xl bg-[#123B64] hover:bg-[#0878D1] text-white text-sm font-semibold cursor-pointer"
          >
            {submitting ? 'Đang chấm...' : 'Nộp bài ngay'}
          </button>
          <button
            type="button"
            onClick={() => {
              setSessionItems(null);
              setResult(null);
            }}
            className="w-full py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-500 cursor-pointer"
          >
            Thoát phiên làm bài
          </button>
        </div>
      </aside>
    </div>
  );
};
