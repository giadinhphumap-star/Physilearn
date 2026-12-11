import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Bookmark,
  CheckCircle2,
  ChevronRight,
  FlaskConical,
  Image as ImageIcon,
  Save,
  Search,
  Video,
} from 'lucide-react';
import { Chapter, Formula, Lesson, NavSection, TextbookSeries, VideoLesson } from '../types';
import { apiFetch } from '../utils/api';
import { MathFormula } from './MathText';
import { soundEngine } from '../utils/soundEngine';

interface CoursesViewProps {
  chapters: Chapter[];
  lessons: (Lesson & { progress?: { completed: boolean; isFavorite: boolean; notes: string; lastPosition: string } })[];
  formulas: Formula[];
  videos: VideoLesson[];
  textbook: TextbookSeries;
  initialLessonId?: string;
  onChangeTextbook: (tb: TextbookSeries) => void;
  onRefreshData: () => void;
  onNavigate: (section: NavSection, payload?: any) => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

const TEXTBOOKS: { id: TextbookSeries; label: string }[] = [
  { id: 'kntt', label: 'Kết nối tri thức với cuộc sống' },
  { id: 'ctst', label: 'Chân trời sáng tạo' },
  { id: 'cd', label: 'Cánh Diều' },
];

export const CoursesView: React.FC<CoursesViewProps> = ({
  chapters,
  lessons,
  formulas,
  videos,
  textbook,
  initialLessonId,
  onChangeTextbook,
  onRefreshData,
  onNavigate,
  onToast,
}) => {
  const [gradeFilter, setGradeFilter] = useState<'all' | 10 | 11 | 12>('all');
  const [chapterFilter, setChapterFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>(initialLessonId || lessons[0]?.id || '');
  const [notesDraft, setNotesDraft] = useState<string>('');
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);

  const visibleChapters = useMemo(
    () => chapters.filter((c) => gradeFilter === 'all' || c.grade === gradeFilter),
    [chapters, gradeFilter]
  );

  const filteredLessons = useMemo(() => {
    return lessons.filter((l) => {
      if (gradeFilter !== 'all' && l.grade !== gradeFilter) return false;
      if (chapterFilter !== 'all' && l.chapterId !== chapterFilter) return false;
      if (!l.textbooks.includes(textbook)) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        if (!l.titleVi.toLowerCase().includes(q) && !l.coreKnowledgeVi.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [lessons, gradeFilter, chapterFilter, textbook, search]);

  const activeLesson = useMemo(
    () => lessons.find((l) => l.id === selectedId) || filteredLessons[0] || lessons[0],
    [lessons, filteredLessons, selectedId]
  );

  React.useEffect(() => {
    if (initialLessonId) setSelectedId(initialLessonId);
  }, [initialLessonId]);

  React.useEffect(() => {
    if (activeLesson) {
      setNotesDraft(activeLesson.progress?.notes || '');
      setQuizAnswers({});
      setQuizSubmitted(false);
    }
  }, [activeLesson?.id]);

  const lessonFormulas = useMemo(
    () => formulas.filter((f) => activeLesson?.formulaIds.includes(f.id)),
    [formulas, activeLesson]
  );

  const lessonVideos = useMemo(
    () => videos.filter((v) => v.lessonId === activeLesson?.id || v.chapterId === activeLesson?.chapterId),
    [videos, activeLesson]
  );

  const handleProgressUpdate = async (patch: { completed?: boolean; isFavorite?: boolean; notes?: string; lastPosition?: string }) => {
    if (!activeLesson) return;
    setSaving(true);
    try {
      const res = await apiFetch<{ xpAdded?: number }>(`/api/lessons/${activeLesson.id}/progress`, {
        method: 'POST',
        body: JSON.stringify(patch),
      });
      if (patch.completed) {
        soundEngine.play(res.xpAdded ? 'xp' : 'success');
        onToast(res.xpAdded ? `Hoàn thành bài học! +${res.xpAdded} XP` : 'Đã đánh dấu hoàn thành bài học.');
      } else if (patch.notes !== undefined) {
        soundEngine.play('success');
        onToast('Đã lưu ghi chú cá nhân.');
      } else {
        soundEngine.play('click');
      }
      onRefreshData();
    } catch (err: any) {
      soundEngine.play('error');
      onToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const renderImagesAt = (pos: 'top' | 'middle' | 'bottom') => {
    const imgs = (activeLesson?.images ?? []).filter((im) => im.position === pos);
    if (imgs.length === 0) return null;
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-4">
        {imgs.map((img) => (
          <figure key={img.id} className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-950">
            <img
              src={img.url}
              alt={img.caption || activeLesson?.titleVi || 'Hình minh họa Vật lý'}
              className="w-full max-h-72 object-contain bg-slate-50 dark:bg-slate-900"
              referrerPolicy="no-referrer"
            />
            {(img.caption || img.description) && (
              <figcaption className="p-3 border-t border-slate-200 dark:border-slate-800">
                <div className="text-xs font-semibold text-[#172B45] dark:text-slate-200">{img.caption}</div>
                {img.description && <p className="text-xs text-slate-500 mt-0.5">{img.description}</p>}
              </figcaption>
            )}
          </figure>
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Top Filters & Textbook Series Selector */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold text-[#172B45] dark:text-white">
              Hệ thống bài học Vật lý THPT (Lớp 10 – 12)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Nội dung chuẩn Chương trình GDPT 2018 · Đầy đủ 12 phần cấu trúc bài học
            </p>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="textbook-select" className="text-xs font-semibold text-slate-500">
              Bộ sách:
            </label>
            <select
              id="textbook-select"
              value={textbook}
              onChange={(e) => {
                soundEngine.play('click');
                onChangeTextbook(e.target.value as TextbookSeries);
              }}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
            >
              {TEXTBOOKS.map((tb) => (
                <option key={tb.id} value={tb.id}>
                  {tb.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            {(['all', 10, 11, 12] as const).map((g) => (
              <button
                key={String(g)}
                type="button"
                onClick={() => {
                  setGradeFilter(g);
                  setChapterFilter('all');
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  gradeFilter === g
                    ? 'bg-white dark:bg-slate-900 text-[#0878D1] shadow-sm'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {g === 'all' ? 'Tất cả lớp' : `Vật lý ${g}`}
              </button>
            ))}
          </div>

          <select
            aria-label="Lọc theo chương"
            value={chapterFilter}
            onChange={(e) => setChapterFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium"
          >
            <option value="all">Tất cả chương</option>
            {visibleChapters.map((c) => (
              <option key={c.id} value={c.id}>
                Lớp {c.grade} – {c.titleVi}
              </option>
            ))}
          </select>

          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm tên bài học hoặc từ khóa..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
            />
          </div>
        </div>
      </div>

      {/* Main Split: Lesson List + Lesson Detail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Lesson Sidebar List */}
        <div className="lg:col-span-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-2 max-h-[75vh] overflow-y-auto">
          <div className="text-xs font-semibold text-slate-500 px-2 pb-1">
            Danh sách bài học ({filteredLessons.length})
          </div>
          {filteredLessons.length === 0 ? (
            <p className="text-xs text-slate-500 p-4 text-center">Không tìm thấy bài học phù hợp bộ lọc.</p>
          ) : (
            filteredLessons.map((lesson) => {
              const isSelected = activeLesson?.id === lesson.id;
              const isDone = lesson.progress?.completed;
              return (
                <button
                  key={lesson.id}
                  type="button"
                  onClick={() => {
                    soundEngine.play('click');
                    setSelectedId(lesson.id);
                    handleProgressUpdate({ lastPosition: 'reading' });
                  }}
                  className={`w-full text-left p-3 rounded-xl border transition-colors flex items-start justify-between gap-2 ${
                    isSelected
                      ? 'border-[#0878D1] bg-[#0878D1]/5 dark:bg-[#0878D1]/15'
                      : 'border-slate-200/70 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium text-slate-500">
                      Lớp {lesson.grade} · {chapters.find((c) => c.id === lesson.chapterId)?.titleVi}
                    </div>
                    <div className="text-sm font-semibold text-[#172B45] dark:text-slate-100 mt-0.5">
                      {lesson.titleVi}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0 mt-1">
                    {isDone && <CheckCircle2 className="w-4 h-4 text-emerald-500" />}
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Active Lesson Content (12 Structured Sections) */}
        {activeLesson && (
          <div className="lg:col-span-8 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 md:p-8 space-y-6">
            {/* 1. Tên bài học + Actions */}
            <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
              <div>
                <div className="text-xs font-medium text-[#0878D1] dark:text-cyan-400 mb-1">
                  Vật lý Lớp {activeLesson.grade} · {chapters.find((c) => c.id === activeLesson.chapterId)?.titleVi}
                </div>
                <h1 className="font-display text-2xl font-bold text-[#172B45] dark:text-white">
                  {activeLesson.titleVi}
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleProgressUpdate({ isFavorite: !activeLesson.progress?.isFavorite })}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold transition-colors ${
                    activeLesson.progress?.isFavorite
                      ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/30 text-amber-600 dark:text-amber-300'
                      : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>{activeLesson.progress?.isFavorite ? 'Đã yêu thích' : 'Yêu thích'}</span>
                </button>

                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleProgressUpdate({ completed: !activeLesson.progress?.completed })}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
                    activeLesson.progress?.completed
                      ? 'bg-emerald-600 text-white'
                      : 'bg-[#0878D1] hover:bg-[#123B64] text-white'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{activeLesson.progress?.completed ? 'Đã hoàn thành' : 'Đánh dấu hoàn thành (+40 XP)'}</span>
                </button>
              </div>
            </div>

            {renderImagesAt('top')}

            {/* 2. Mục tiêu */}
            <section>
              <h3 className="font-display text-base font-bold text-[#123B64] dark:text-sky-300 mb-2">
                1. Mục tiêu bài học
              </h3>
              <ul className="list-disc pl-5 space-y-1 text-sm text-slate-700 dark:text-slate-300">
                {activeLesson.objectivesVi.map((obj, idx) => (
                  <li key={idx}>{obj}</li>
                ))}
              </ul>
            </section>

            {/* 3, 4, 5. Kiến thức nền tảng, Định nghĩa, Định luật */}
            <section className="space-y-4">
              <div>
                <h3 className="font-display text-base font-bold text-[#123B64] dark:text-sky-300 mb-1.5">
                  2. Kiến thức nền tảng & Trọng tâm
                </h3>
                <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">{activeLesson.coreKnowledgeVi}</p>
              </div>

              {activeLesson.definitionsVi.length > 0 && (
                <div>
                  <h4 className="text-sm font-bold text-[#172B45] dark:text-slate-100 mb-1">3. Định nghĩa chính</h4>
                  <ul className="list-disc pl-5 space-y-1 text-sm text-slate-700 dark:text-slate-300">
                    {activeLesson.definitionsVi.map((d, idx) => (
                      <li key={idx}>{d}</li>
                    ))}
                  </ul>
                </div>
              )}

              {activeLesson.lawsVi.length > 0 && (
                <div>
                  <h4 className="text-sm font-bold text-[#172B45] dark:text-slate-100 mb-1">4. Định luật Vật lý</h4>
                  <ul className="list-disc pl-5 space-y-1 text-sm text-slate-700 dark:text-slate-300">
                    {activeLesson.lawsVi.map((law, idx) => (
                      <li key={idx}>{law}</li>
                    ))}
                  </ul>
                </div>
              )}
            </section>

            {/* 6. Công thức (KaTeX) */}
            <section>
              <h3 className="font-display text-base font-bold text-[#123B64] dark:text-sky-300 mb-3">
                5. Công thức trọng tâm (Liên kết Sổ tay công thức)
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {lessonFormulas.map((f) => (
                  <div
                    key={f.id}
                    className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex flex-col justify-between"
                  >
                    <div>
                      <div className="text-xs font-bold text-[#0878D1] dark:text-cyan-400">{f.nameVi}</div>
                      <div className="my-2 text-base">
                        <MathFormula latex={f.latex} displayMode />
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        <strong>Điều kiện:</strong> {f.conditionsVi}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate('formulas', { formulaId: f.id })}
                      className="mt-3 text-left text-xs font-semibold text-[#0878D1] hover:underline"
                    >
                      Mở chi tiết & Máy tính công thức →
                    </button>
                  </div>
                ))}
              </div>
            </section>

            {/* 7, 8, 9. Phân tích bản chất, Hình minh họa & Đồ thị */}
            <section className="space-y-3">
              <h3 className="font-display text-base font-bold text-[#123B64] dark:text-sky-300">
                6. Phân tích bản chất Vật lý & Đồ thị
              </h3>
              <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">{activeLesson.physicsNatureVi}</p>
              <div className="p-3.5 rounded-xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200/70 dark:border-sky-900 text-xs text-slate-700 dark:text-slate-300">
                <strong>Đặc điểm đồ thị:</strong> {activeLesson.graphDescriptionVi}
              </div>
              {renderImagesAt('middle')}
            </section>

            {/* Video bài giảng liên quan */}
            <section>
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-display text-base font-bold text-[#123B64] dark:text-sky-300">
                  7. Video bài giảng & Thí nghiệm 2D liên quan
                </h3>
                <button
                  type="button"
                  onClick={() => onNavigate('lab2d')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0878D1] hover:underline"
                >
                  <FlaskConical className="w-3.5 h-3.5" />
                  <span>Mở Phòng thí nghiệm 2D</span>
                </button>
              </div>

              {lessonVideos.length === 0 ? (
                <div className="p-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-700 text-xs text-slate-500 flex items-center justify-between gap-2">
                  <span>Chưa có video bài giảng tải lên cho bài học này.</span>
                  <button
                    type="button"
                    onClick={() => onNavigate('videos')}
                    className="text-[#0878D1] font-semibold hover:underline shrink-0"
                  >
                    Xem Thư viện Video
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {lessonVideos.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => onNavigate('videos', { videoId: v.id })}
                      className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-[#0878D1] text-left flex items-center gap-3"
                    >
                      <Video className="w-5 h-5 text-[#0878D1] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{v.title}</div>
                        <div className="text-[11px] text-slate-500">{v.teacherName}</div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>

            {/* 10. Ví dụ giải mẫu */}
            <section>
              <h3 className="font-display text-base font-bold text-[#123B64] dark:text-sky-300 mb-3">
                8. Ví dụ giải mẫu
              </h3>
              <div className="space-y-3">
                {activeLesson.examples.map((ex, idx) => (
                  <div key={idx} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                    <div className="text-sm font-bold text-[#172B45] dark:text-white mb-1">{ex.title}</div>
                    <p className="text-sm text-slate-700 dark:text-slate-300 mb-2">{ex.problem}</p>
                    <div className="space-y-1 text-xs text-slate-600 dark:text-slate-300 pl-3 border-l-2 border-slate-200 dark:border-slate-700">
                      {ex.solutionSteps.map((st, sIdx) => (
                        <div key={sIdx}>{st}</div>
                      ))}
                      <div className="font-bold text-[#0878D1] dark:text-cyan-400 pt-1">Đáp số: {ex.answer}</div>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* 11. Bài tập vận dụng & 12. Câu hỏi kiểm tra */}
            <section className="space-y-4">
              <h3 className="font-display text-base font-bold text-[#123B64] dark:text-sky-300">
                9. Bài tập vận dụng & Câu hỏi kiểm tra nhanh
              </h3>
              {activeLesson.exercises.map((ex, idx) => (
                <div key={idx} className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 text-sm space-y-1">
                  <div className="font-medium">{ex.prompt}</div>
                  <div className="text-xs text-slate-500">Gợi ý: {ex.hint} · Đáp án tham khảo: {ex.answer}</div>
                </div>
              ))}

              {activeLesson.quiz.map((q, qIdx) => (
                <div key={qIdx} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5">
                  <div className="text-sm font-semibold">{q.question}</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {q.options.map((opt, oIdx) => {
                      const chosen = quizAnswers[qIdx] === oIdx;
                      const isCorrect = oIdx === q.correctIndex;
                      let cls = 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800';
                      if (quizSubmitted) {
                        if (isCorrect) cls = 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300';
                        else if (chosen) cls = 'border-red-500 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300';
                      } else if (chosen) {
                        cls = 'border-[#0878D1] bg-[#0878D1]/10';
                      }
                      return (
                        <button
                          key={oIdx}
                          type="button"
                          onClick={() => !quizSubmitted && setQuizAnswers({ ...quizAnswers, [qIdx]: oIdx })}
                          className={`p-2.5 rounded-lg border text-left text-xs font-medium transition-colors ${cls}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {!quizSubmitted ? (
                    <button
                      type="button"
                      onClick={() => {
                        setQuizSubmitted(true);
                        const correct = quizAnswers[qIdx] === q.correctIndex;
                        soundEngine.play(correct ? 'success' : 'error');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#0878D1] text-white text-xs font-semibold"
                    >
                      Kiểm tra đáp án
                    </button>
                  ) : (
                    <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 p-2.5 rounded-lg">
                      <strong>Giải thích:</strong> {q.explanation}
                    </p>
                  )}
                </div>
              ))}
            </section>

            {renderImagesAt('bottom')}

            {/* Tóm tắt & Ghi chú cá nhân */}
            <section className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
              <div className="p-4 rounded-xl bg-[#123B64]/5 dark:bg-slate-800/70 text-sm">
                <strong className="text-[#123B64] dark:text-sky-300">Tóm tắt cuối bài: </strong>
                {activeLesson.summaryVi}
              </div>

              <div>
                <label htmlFor="lesson-notes" className="block text-sm font-bold text-[#172B45] dark:text-slate-200 mb-1.5">
                  Ghi chú cá nhân của bạn
                </label>
                <textarea
                  id="lesson-notes"
                  rows={3}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  placeholder="Ghi lại công thức dễ quên hoặc lưu ý giải nhanh cho bài học này..."
                  className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-[#0878D1]"
                />
                <div className="mt-2 flex items-center justify-between">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleProgressUpdate({ notes: notesDraft })}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-[#0878D1] text-white text-xs font-semibold"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Lưu ghi chú</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('exercises', { chapterId: activeLesson.chapterId })}
                    className="text-xs font-semibold text-[#0878D1] hover:underline"
                  >
                    Làm bài tập chương này →
                  </button>
                </div>
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
};
