import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  BookOpen,
  CheckCircle2,
  Maximize,
  Pause,
  Play,
  Search,
  Upload,
  Video,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Chapter, Formula, NavSection, ProblemType, UserProfile, VideoLesson } from '../types';
import { apiFetch } from '../utils/api';
import { MathFormula, RichPhysicsText } from './MathText';
import { soundEngine } from '../utils/soundEngine';

interface VideoLibraryViewProps {
  user: UserProfile;
  chapters: Chapter[];
  problemTypes: ProblemType[];
  videos: VideoLesson[];
  formulas: Formula[];
  initialProblemTypeId?: string | null;
  initialVideoId?: number | null;
  onRefreshData: () => void;
  onNavigate: (section: NavSection, payload?: any) => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];

export const VideoLibraryView: React.FC<VideoLibraryViewProps> = ({
  user,
  chapters,
  problemTypes,
  videos,
  formulas,
  initialProblemTypeId,
  initialVideoId,
  onRefreshData,
  onNavigate,
  onToast,
}) => {
  const [gradeFilter, setGradeFilter] = useState<'all' | 10 | 11 | 12>('all');
  const [chapterFilter, setChapterFilter] = useState<string>('all');
  const [levelFilter, setLevelFilter] = useState<'all' | 'basic' | 'intermediate' | 'advanced'>('all');
  const [favOnly, setFavOnly] = useState(false);
  const [search, setSearch] = useState('');

  const [selectedProblemTypeId, setSelectedProblemTypeId] = useState<string>(
    initialProblemTypeId || problemTypes[0]?.id || ''
  );
  const [activeVideo, setActiveVideo] = useState<VideoLesson | null>(null);

  // Custom HTML5 player state
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const playerContainerRef = useRef<HTMLDivElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [muted, setMuted] = useState(false);
  const lastSavedSecRef = useRef(0);

  useEffect(() => {
    if (initialVideoId) {
      const found = videos.find((v) => v.id === initialVideoId);
      if (found) {
        setActiveVideo(found);
        if (found.problemTypeId) setSelectedProblemTypeId(found.problemTypeId);
      }
    } else if (initialProblemTypeId) {
      setSelectedProblemTypeId(initialProblemTypeId);
    }
  }, [initialProblemTypeId, initialVideoId, videos]);

  const visibleChapters = useMemo(
    () => chapters.filter((c) => gradeFilter === 'all' || c.grade === gradeFilter),
    [chapters, gradeFilter]
  );

  const filteredProblemTypes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return problemTypes.filter((pt) => {
      if (gradeFilter !== 'all' && pt.grade !== gradeFilter) return false;
      if (chapterFilter !== 'all' && pt.chapterId !== chapterFilter) return false;
      if (q && !pt.titleVi.toLowerCase().includes(q) && !pt.descriptionVi.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [problemTypes, gradeFilter, chapterFilter, search]);

  const activeProblemType = useMemo(
    () => problemTypes.find((pt) => pt.id === selectedProblemTypeId) || filteredProblemTypes[0] || null,
    [problemTypes, selectedProblemTypeId, filteredProblemTypes]
  );

  const filteredVideos = useMemo(() => {
    const q = search.trim().toLowerCase();
    return videos.filter((v) => {
      if (gradeFilter !== 'all' && v.grade !== gradeFilter) return false;
      if (chapterFilter !== 'all' && v.chapterId !== chapterFilter) return false;
      if (levelFilter !== 'all' && v.level !== levelFilter) return false;
      if (favOnly && !v.isFavorite) return false;
      if (q && !v.title.toLowerCase().includes(q) && !v.description.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [videos, gradeFilter, chapterFilter, levelFilter, favOnly, search]);

  const problemTypeVideos = useMemo(
    () => (activeProblemType ? filteredVideos.filter((v) => v.problemTypeId === activeProblemType.id) : []),
    [filteredVideos, activeProblemType]
  );

  const saveVideoProgress = async (vid: VideoLesson, sec: number, dur: number) => {
    try {
      const res = await apiFetch<{ completed: boolean; xpAdded: number }>(`/api/videos/${vid.id}/progress`, {
        method: 'POST',
        body: JSON.stringify({ watchedSec: sec, durationSec: dur }),
      });
      if (res.xpAdded > 0) {
        onToast(`Hoàn thành video "${vid.title}" (+${res.xpAdded} XP)!`, 'success');
        soundEngine.play('xp');
        onRefreshData();
      }
    } catch {
      // silent autosave
    }
  };

  const handleToggleFav = async (videoId: number) => {
    try {
      await apiFetch(`/api/videos/${videoId}/favorite`, { method: 'POST' });
      onRefreshData();
      soundEngine.play('click');
    } catch (err: any) {
      onToast(err.message, 'error');
    }
  };

  const togglePlay = () => {
    const el = videoElRef.current;
    if (!el) return;
    if (el.paused) {
      el.play().catch(() => {});
      setPlaying(true);
    } else {
      el.pause();
      setPlaying(false);
    }
  };

  const formatTime = (sec: number) => {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${m}:${rem < 10 ? '0' : ''}${rem}`;
  };

  return (
    <div className="space-y-5">
      {/* Filters Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#123B64] dark:text-white flex items-center gap-2">
              <Video className="w-5 h-5 text-[#0878D1] dark:text-cyan-400" />
              Video bài giảng & Phương pháp giải theo dạng bài
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Tra cứu dấu hiệu nhận biết, công thức, từng bước giải & xem video giảng trực tiếp (tự động lưu vị trí xem)
            </p>
          </div>
          {(user.role === 'admin' || user.role === 'editor') && (
            <button
              type="button"
              onClick={() => onNavigate('admin', { tab: 'videos' })}
              className="px-3.5 py-2 rounded-xl bg-[#0878D1] hover:bg-[#123B64] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              Tải lên Video MP4/WEBM
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          <div className="md:col-span-4 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm dạng bài hoặc tên video..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-[#172B45] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0878D1]"
            />
          </div>

          <div className="md:col-span-2">
            <select
              value={gradeFilter}
              onChange={(e) => {
                const v = e.target.value === 'all' ? 'all' : (Number(e.target.value) as 10 | 11 | 12);
                setGradeFilter(v);
                setChapterFilter('all');
              }}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-[#172B45] dark:text-slate-100"
            >
              <option value="all">Tất cả lớp</option>
              <option value="10">Vật lý 10</option>
              <option value="11">Vật lý 11</option>
              <option value="12">Vật lý 12</option>
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              value={chapterFilter}
              onChange={(e) => setChapterFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-[#172B45] dark:text-slate-100"
            >
              <option value="all">Tất cả chương</option>
              {visibleChapters.map((c) => (
                <option key={c.id} value={c.id}>
                  Lớp {c.grade} · {c.titleVi}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={levelFilter}
              onChange={(e) => setLevelFilter(e.target.value as any)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-[#172B45] dark:text-slate-100"
            >
              <option value="all">Mọi mức độ</option>
              <option value="basic">Cơ bản</option>
              <option value="intermediate">Trung bình</option>
              <option value="advanced">Nâng cao</option>
            </select>
          </div>

          <button
            type="button"
            onClick={() => setFavOnly((v) => !v)}
            className={`md:col-span-1 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
              favOnly
                ? 'bg-[#FFC857]/20 border-[#FFC857] text-[#123B64] dark:text-amber-200'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            Đã lưu
          </button>
        </div>
      </div>

      {/* Custom Video Player (shown when a video is active) */}
      {activeVideo && (
        <div
          ref={playerContainerRef}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden"
        >
          <div className="bg-black relative">
            <video
              ref={videoElRef}
              src={activeVideo.videoUrl}
              poster={activeVideo.thumbnailUrl}
              onLoadedMetadata={(e) => {
                const el = e.currentTarget;
                setDuration(el.duration || 0);
                if (activeVideo.watchedSec && activeVideo.watchedSec > 2 && activeVideo.watchedSec < (el.duration || 9999) - 2) {
                  el.currentTime = activeVideo.watchedSec;
                }
                el.playbackRate = speed;
              }}
              onTimeUpdate={(e) => {
                const el = e.currentTarget;
                setCurrentTime(el.currentTime);
                if (Math.abs(el.currentTime - lastSavedSecRef.current) >= 5) {
                  lastSavedSecRef.current = el.currentTime;
                  saveVideoProgress(activeVideo, el.currentTime, el.duration || 60);
                }
              }}
              onEnded={(e) => {
                setPlaying(false);
                saveVideoProgress(activeVideo, e.currentTarget.duration || 60, e.currentTarget.duration || 60);
              }}
              onClick={togglePlay}
              className="w-full max-h-[460px] mx-auto cursor-pointer"
            />
          </div>

          {/* Player Controls */}
          <div className="p-4 space-y-3 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <button
                type="button"
                aria-label={playing ? 'Tạm dừng' : 'Phát video'}
                onClick={togglePlay}
                className="w-9 h-9 rounded-xl bg-[#0878D1] text-white flex items-center justify-center cursor-pointer"
              >
                {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              </button>

              <span className="text-xs font-mono text-slate-600 dark:text-slate-300 w-24 shrink-0">
                {formatTime(currentTime)} / {formatTime(duration)}
              </span>

              <input
                type="range"
                min={0}
                max={duration || 100}
                step={0.5}
                value={currentTime}
                onChange={(e) => {
                  const t = Number(e.target.value);
                  setCurrentTime(t);
                  if (videoElRef.current) videoElRef.current.currentTime = t;
                }}
                className="flex-1 accent-[#0878D1]"
              />

              <select
                aria-label="Tốc độ phát"
                value={speed}
                onChange={(e) => {
                  const s = Number(e.target.value);
                  setSpeed(s);
                  if (videoElRef.current) videoElRef.current.playbackRate = s;
                }}
                className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-semibold"
              >
                {SPEEDS.map((s) => (
                  <option key={s} value={s}>
                    {s}x
                  </option>
                ))}
              </select>

              <button
                type="button"
                aria-label={muted ? 'Bật tiếng' : 'Tắt tiếng'}
                onClick={() => {
                  const next = !muted;
                  setMuted(next);
                  if (videoElRef.current) videoElRef.current.muted = next;
                }}
                className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>

              <button
                type="button"
                aria-label="Toàn màn hình"
                onClick={() => playerContainerRef.current?.requestFullscreen?.()}
                className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                <Maximize className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-[#123B64] dark:text-white">{activeVideo.title}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Lớp {activeVideo.grade} · {activeVideo.teacherName} · {activeVideo.description}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleToggleFav(activeVideo.id)}
                className={`px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                  activeVideo.isFavorite
                    ? 'bg-[#FFC857]/20 border-[#FFC857] text-[#123B64] dark:text-amber-200'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" />
                {activeVideo.isFavorite ? 'Đã lưu video' : 'Lưu video'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Split: Problem Types List + 12-Section Detail & Video List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left List of Problem Types */}
        <aside className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-2 max-h-[720px] overflow-y-auto">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400 px-1 mb-2">
            Các dạng bài Vật lý ({filteredProblemTypes.length})
          </div>
          {filteredProblemTypes.map((pt) => {
            const count = videos.filter((v) => v.problemTypeId === pt.id).length;
            const active = activeProblemType?.id === pt.id;
            return (
              <button
                key={pt.id}
                type="button"
                onClick={() => {
                  soundEngine.play('click');
                  setSelectedProblemTypeId(pt.id);
                }}
                className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#0878D1]/10 border-[#0878D1] text-[#123B64] dark:text-sky-200'
                    : 'border-slate-200/70 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70 text-[#172B45] dark:text-slate-200'
                }`}
              >
                <div className="text-sm font-bold">{pt.titleVi}</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Vật lý {pt.grade} · {count} video bài giảng
                </div>
              </button>
            );
          })}
        </aside>

        {/* Right Problem Type 12-section Detail + Videos */}
        <section className="lg:col-span-8 space-y-5">
          {activeProblemType && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-5">
              <div>
                <div className="text-xs font-semibold text-[#0878D1] dark:text-cyan-400">
                  Vật lý {activeProblemType.grade} · Phương pháp giải chuẩn dạng bài
                </div>
                <h3 className="text-xl font-bold text-[#123B64] dark:text-white mt-1">
                  {activeProblemType.titleVi}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                  {activeProblemType.descriptionVi}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-[#F4F8FC] dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                  <div className="text-xs font-bold uppercase text-[#123B64] dark:text-sky-300 mb-2">
                    Dấu hiệu nhận biết
                  </div>
                  <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
                    {activeProblemType.recognitionSignsVi.map((s, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#0878D1] mt-2 shrink-0" />
                        <span>{s}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="p-4 rounded-xl bg-[#F4F8FC] dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                  <div className="text-xs font-bold uppercase text-[#123B64] dark:text-sky-300 mb-2">
                    Kiến thức trọng tâm cần nhớ
                  </div>
                  <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
                    {activeProblemType.keyKnowledgeVi.map((k, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" />
                        <span>{k}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Formulas */}
              {activeProblemType.formulaIds.length > 0 && (
                <div>
                  <div className="text-xs font-bold uppercase text-slate-500 dark:text-slate-400 mb-2">
                    Công thức sử dụng trong dạng bài
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {activeProblemType.formulaIds.map((fid) => {
                      const f = formulas.find((item) => item.id === fid);
                      if (!f) return null;
                      return (
                        <button
                          key={fid}
                          type="button"
                          onClick={() => onNavigate('formulas', { formulaId: f.id })}
                          className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-[#0878D1] text-left transition-colors cursor-pointer"
                        >
                          <div className="text-xs font-semibold text-[#0878D1] dark:text-cyan-400">{f.nameVi}</div>
                          <MathFormula latex={f.latex} displayMode className="text-sm my-1" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Method & Steps */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-2.5">
                <div className="text-sm font-bold text-[#123B64] dark:text-white flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[#0878D1]" />
                  Phương pháp & Quy trình giải từng bước
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300">{activeProblemType.solvingMethodVi}</p>
                <ol className="space-y-1.5 text-sm text-slate-700 dark:text-slate-200 pt-1">
                  {activeProblemType.stepsVi.map((step, i) => (
                    <li key={i} className="flex items-start gap-2.5">
                      <span className="w-5 h-5 rounded-md bg-[#0878D1] text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                        {i + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              {/* Common Mistakes */}
              {activeProblemType.commonMistakesVi.length > 0 && (
                <div className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 space-y-1.5">
                  <div className="text-xs font-bold uppercase text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4" />
                    Lỗi sai thường gặp cần tránh
                  </div>
                  <ul className="space-y-1 text-sm text-amber-900 dark:text-amber-200">
                    {activeProblemType.commonMistakesVi.map((m, i) => (
                      <li key={i}>• {m}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Sample Exercises */}
              {activeProblemType.sampleExercises?.length > 0 && (
                <div className="space-y-2.5">
                  <div className="text-xs font-bold uppercase text-slate-500 dark:text-slate-400">
                    Bài tập mẫu có hướng dẫn
                  </div>
                  {activeProblemType.sampleExercises.map((ex, i) => (
                    <div
                      key={i}
                      className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2"
                    >
                      <div className="text-sm font-bold text-[#123B64] dark:text-white">{ex.title}</div>
                      <RichPhysicsText content={ex.problem} />
                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1">
                        {ex.solutionSteps.map((st, idx) => (
                          <RichPhysicsText key={idx} content={`- ${st}`} />
                        ))}
                        <div className="text-sm font-bold text-emerald-600 dark:text-emerald-400 pt-1">
                          Đáp số: <RichPhysicsText content={ex.answer} className="inline" />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Videos for this Problem Type */}
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-[#123B64] dark:text-white">
                    Video bài giảng cho dạng bài này ({problemTypeVideos.length})
                  </h4>
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate('exercises', {
                        grade: activeProblemType.grade,
                        chapterId: activeProblemType.chapterId,
                      })
                    }
                    className="text-xs font-semibold text-[#0878D1] dark:text-cyan-400 hover:underline cursor-pointer"
                  >
                    Luyện bài tập dạng này →
                  </button>
                </div>

                {problemTypeVideos.length === 0 ? (
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
                    Chưa có tệp video MP4/WEBM nào được tải lên cho dạng bài này. Quản trị viên hoặc Giáo viên có thể vào{' '}
                    <span className="font-semibold text-[#0878D1]">Quản trị nội dung</span> để tải video thật từ máy tính.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {problemTypeVideos.map((v) => (
                      <div
                        key={v.id}
                        onClick={() => {
                          setActiveVideo(v);
                          soundEngine.play('click');
                        }}
                        className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-[#0878D1] cursor-pointer flex items-center gap-3 transition-colors"
                      >
                        <img
                          src={v.thumbnailUrl}
                          alt={v.title}
                          className="w-20 h-14 rounded-lg object-cover shrink-0 bg-slate-200"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-bold text-[#123B64] dark:text-white truncate">{v.title}</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            {v.teacherName} · {v.completed ? 'Đã hoàn thành' : 'Chưa xem hết'}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* All Matching Videos Section */}
          {filteredVideos.length > 0 && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
              <h4 className="text-sm font-bold text-[#123B64] dark:text-white">
                Tất cả Video phù hợp bộ lọc ({filteredVideos.length})
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filteredVideos.map((v) => (
                  <div
                    key={v.id}
                    onClick={() => {
                      setActiveVideo(v);
                      soundEngine.play('click');
                    }}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-[#0878D1] cursor-pointer flex items-center gap-3 transition-colors"
                  >
                    <img
                      src={v.thumbnailUrl}
                      alt={v.title}
                      className="w-20 h-14 rounded-lg object-cover shrink-0 bg-slate-200"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-bold text-[#123B64] dark:text-white truncate">{v.title}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        Lớp {v.grade} · {v.level} · {v.teacherName}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
