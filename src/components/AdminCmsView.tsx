import React, { useState } from 'react';
import {
  BookOpen,
  Calculator,
  FileText,
  HelpCircle,
  ImagePlus,
  Layers,
  Lock,
  Plus,
  ShieldCheck,
  Trash2,
  Upload,
  Video,
} from 'lucide-react';
import { Chapter, DocumentItem, Formula, Lesson, ProblemType, Question, UserProfile, VideoLesson } from '../types';
import { apiFetch, setAuthToken, uploadWithProgress } from '../utils/api';
import { soundEngine } from '../utils/soundEngine';

interface AdminCmsViewProps {
  user: UserProfile;
  chapters: Chapter[];
  lessons: Lesson[];
  problemTypes: ProblemType[];
  videos: VideoLesson[];
  formulas: Formula[];
  questions: Question[];
  documents: DocumentItem[];
  initialTab?: 'lessons' | 'videos' | 'problem_types' | 'formulas' | 'questions' | 'documents';
  onUserUpdated: (user: UserProfile) => void;
  onRefreshData: () => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

export const AdminCmsView: React.FC<AdminCmsViewProps> = ({
  user,
  chapters,
  lessons,
  problemTypes,
  videos,
  formulas,
  questions,
  documents,
  initialTab = 'videos',
  onUserUpdated,
  onRefreshData,
  onToast,
}) => {
  const [passcode, setPasscode] = useState('');
  const [claiming, setClaiming] = useState(false);
  const [tab, setTab] = useState<'lessons' | 'videos' | 'problem_types' | 'formulas' | 'questions' | 'documents'>(
    initialTab
  );

  // Lesson Image Upload state
  const [imgLessonId, setImgLessonId] = useState(lessons[0]?.id || '');
  const [imgFiles, setImgFiles] = useState<FileList | null>(null);
  const [imgCaption, setImgCaption] = useState('');
  const [imgDesc, setImgDesc] = useState('');
  const [imgCategory, setImgCategory] = useState<'illustration' | 'mindmap' | 'graph' | 'experiment' | 'apparatus'>('illustration');
  const [imgPosition, setImgPosition] = useState<'top' | 'middle' | 'bottom'>('middle');

  // New Lesson state
  const [lessonGrade, setLessonGrade] = useState<10 | 11 | 12>(11);
  const [lessonChapterId, setLessonChapterId] = useState('ch11_1');
  const [lessonTitle, setLessonTitle] = useState('');
  const [lessonCore, setLessonCore] = useState('');

  // Video Upload state
  const [vidTitle, setVidTitle] = useState('');
  const [vidDesc, setVidDesc] = useState('');
  const [vidGrade, setVidGrade] = useState<10 | 11 | 12>(11);
  const [vidChapterId, setVidChapterId] = useState('ch11_1');
  const [vidProblemTypeId, setVidProblemTypeId] = useState(problemTypes[0]?.id || '');
  const [vidLevel, setVidLevel] = useState<'basic' | 'intermediate' | 'advanced'>('basic');
  const [vidTeacher, setVidTeacher] = useState(user.fullName);
  const [vidFile, setVidFile] = useState<File | null>(null);
  const [vidThumb, setVidThumb] = useState<File | null>(null);
  const [vidProgress, setVidProgress] = useState(0);
  const [vidUploading, setVidUploading] = useState(false);

  // New Problem Type state
  const [ptGrade, setPtGrade] = useState<10 | 11 | 12>(11);
  const [ptChapterId, setPtChapterId] = useState('ch11_1');
  const [ptTitle, setPtTitle] = useState('');
  const [ptMethod, setPtMethod] = useState('');

  // New Formula state
  const [fGrade, setFGrade] = useState<10 | 11 | 12>(10);
  const [fChapterId, setFChapterId] = useState('ch10_2');
  const [fName, setFName] = useState('');
  const [fLatex, setFLatex] = useState('');
  const [fMeaning, setFMeaning] = useState('');

  // New Question state
  const [qGrade, setQGrade] = useState<10 | 11 | 12>(11);
  const [qChapterId, setQChapterId] = useState('ch11_1');
  const [qStem, setQStem] = useState('');
  const [qOptA, setQOptA] = useState('');
  const [qOptB, setQOptB] = useState('');
  const [qOptC, setQOptC] = useState('');
  const [qOptD, setQOptD] = useState('');
  const [qCorrect, setQCorrect] = useState('A');
  const [qExplain, setQExplain] = useState('');

  // New Document state
  const [docTitle, setDocTitle] = useState('');
  const [docDesc, setDocDesc] = useState('');
  const [docGrade, setDocGrade] = useState<10 | 11 | 12>(11);
  const [docFile, setDocFile] = useState<File | null>(null);

  const isAuthorized = user.role === 'admin' || user.role === 'editor';

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setClaiming(true);
    try {
      const res = await apiFetch<{ user: UserProfile; token: string }>('/api/admin/claim', {
        method: 'POST',
        body: JSON.stringify({ passcode }),
      });
      if (res.token) setAuthToken(res.token);
      onUserUpdated(res.user);
      soundEngine.play('badge');
      onToast('Đã kích hoạt quyền Quản trị nội dung!', 'success');
    } catch (err: any) {
      onToast(err.message || 'Mã xác thực không hợp lệ.', 'error');
      soundEngine.play('error');
    } finally {
      setClaiming(false);
    }
  };

  if (!isAuthorized) {
    return (
      <div className="max-w-lg mx-auto py-8">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
          <div className="w-11 h-11 rounded-2xl bg-[#0878D1]/10 text-[#0878D1] flex items-center justify-center">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#123B64] dark:text-white">
              Khu vực Quản trị nội dung (Admin / Giáo viên)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              Để tải lên Video MP4/WEBM, hình ảnh bài học, công thức hoặc câu hỏi mới, hãy nhập mã quản trị (`ADMIN_PASSCODE` hoặc thiết lập mã bảo vệ tối thiểu 6 ký tự cho lần kích hoạt đầu tiên).
            </p>
          </div>
          <form onSubmit={handleClaimAdmin} className="space-y-3">
            <input
              type="password"
              required
              minLength={4}
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder="Nhập mã quản trị viên..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            />
            <button
              type="submit"
              disabled={claiming}
              className="w-full py-2.5 rounded-xl bg-[#0878D1] hover:bg-[#123B64] text-white text-sm font-semibold cursor-pointer"
            >
              {claiming ? 'Đang xác thực...' : 'Mở khóa quyền Quản trị'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const handleUploadLessonImages = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!imgLessonId || !imgFiles || imgFiles.length === 0) {
      onToast('Vui lòng chọn bài học và ít nhất 1 tệp ảnh.', 'error');
      return;
    }
    try {
      const fd = new FormData();
      Array.from(imgFiles).forEach((f) => fd.append('images', f));
      fd.append('caption', imgCaption);
      fd.append('description', imgDesc);
      fd.append('category', imgCategory);
      fd.append('position', imgPosition);
      await apiFetch(`/api/admin/lessons/${imgLessonId}/images`, { method: 'POST', body: fd });
      setImgFiles(null);
      setImgCaption('');
      setImgDesc('');
      onRefreshData();
      soundEngine.play('success');
      onToast('Đã tải ảnh minh họa bài học lên thành công!', 'success');
    } catch (err: any) {
      onToast(err.message, 'error');
    }
  };

  const handleCreateLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/lessons', {
        method: 'POST',
        body: JSON.stringify({
          grade: lessonGrade,
          chapterId: lessonChapterId,
          titleVi: lessonTitle,
          coreKnowledgeVi: lessonCore,
          objectivesVi: ['Nắm vững kiến thức trọng tâm bài học'],
        }),
      });
      setLessonTitle('');
      setLessonCore('');
      onRefreshData();
      soundEngine.play('success');
      onToast('Đã thêm bài học mới!', 'success');
    } catch (err: any) {
      onToast(err.message, 'error');
    }
  };

  const handleUploadVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vidFile || !vidTitle.trim()) {
      onToast('Vui lòng nhập tiêu đề và chọn tệp video MP4/WEBM từ máy tính.', 'error');
      return;
    }
    setVidUploading(true);
    setVidProgress(0);
    try {
      const fd = new FormData();
      fd.append('video', vidFile);
      if (vidThumb) fd.append('thumbnail', vidThumb);
      fd.append('title', vidTitle);
      fd.append('description', vidDesc);
      fd.append('grade', String(vidGrade));
      fd.append('chapterId', vidChapterId);
      if (vidProblemTypeId) fd.append('problemTypeId', vidProblemTypeId);
      fd.append('level', vidLevel);
      fd.append('teacherName', vidTeacher || user.fullName);

      await uploadWithProgress('/api/admin/videos', 'POST', fd, setVidProgress);
      setVidTitle('');
      setVidDesc('');
      setVidFile(null);
      setVidThumb(null);
      onRefreshData();
      soundEngine.play('xp');
      onToast('Đã tải lên Video bài giảng thành công!', 'success');
    } catch (err: any) {
      onToast(err.message || 'Lỗi tải video.', 'error');
    } finally {
      setVidUploading(false);
    }
  };

  const handleDeleteVideo = async (id: number) => {
    try {
      await apiFetch(`/api/admin/videos/${id}`, { method: 'DELETE' });
      onRefreshData();
      soundEngine.play('click');
      onToast('Đã xóa video.', 'success');
    } catch (err: any) {
      onToast(err.message, 'error');
    }
  };

  const handleCreateProblemType = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/problem-types', {
        method: 'POST',
        body: JSON.stringify({
          grade: ptGrade,
          chapterId: ptChapterId,
          titleVi: ptTitle,
          solvingMethodVi: ptMethod,
          recognitionSignsVi: ['Nhận diện qua đại lượng đặc trưng trong đề bài'],
          keyKnowledgeVi: ['Áp dụng định luật bảo toàn hoặc phương trình động lực học'],
          stepsVi: ['Tóm tắt đề & đổi đơn vị SI', 'Chọn công thức phù hợp', 'Thay số & kiểm tra đơn vị'],
        }),
      });
      setPtTitle('');
      setPtMethod('');
      onRefreshData();
      soundEngine.play('success');
      onToast('Đã thêm dạng bài mới!', 'success');
    } catch (err: any) {
      onToast(err.message, 'error');
    }
  };

  const handleCreateFormula = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/formulas', {
        method: 'POST',
        body: JSON.stringify({
          grade: fGrade,
          chapterId: fChapterId,
          nameVi: fName,
          latex: fLatex,
          meaningVi: fMeaning,
          topicVi: 'Công thức bổ sung',
        }),
      });
      setFName('');
      setFLatex('');
      setFMeaning('');
      onRefreshData();
      soundEngine.play('success');
      onToast('Đã thêm công thức mới!', 'success');
    } catch (err: any) {
      onToast(err.message, 'error');
    }
  };

  const handleCreateQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    const opts = [qOptA, qOptB, qOptC, qOptD];
    const correctMap: Record<string, string> = { A: qOptA, B: qOptB, C: qOptC, D: qOptD };
    try {
      await apiFetch('/api/admin/questions', {
        method: 'POST',
        body: JSON.stringify({
          grade: qGrade,
          chapterId: qChapterId,
          type: 'mcq',
          difficulty: 2,
          stemVi: qStem,
          options: opts,
          correctAnswer: correctMap[qCorrect] || qOptA,
          explanationVi: qExplain,
        }),
      });
      setQStem('');
      setQOptA('');
      setQOptB('');
      setQOptC('');
      setQOptD('');
      setQExplain('');
      onRefreshData();
      soundEngine.play('success');
      onToast('Đã thêm câu hỏi vào ngân hàng!', 'success');
    } catch (err: any) {
      onToast(err.message, 'error');
    }
  };

  const handleUploadDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docFile) {
      onToast('Vui lòng chọn tệp tài liệu.', 'error');
      return;
    }
    try {
      const fd = new FormData();
      fd.append('file', docFile);
      fd.append('title', docTitle || docFile.name);
      fd.append('description', docDesc);
      fd.append('grade', String(docGrade));
      fd.append('category', 'reference');
      await apiFetch('/api/admin/documents', { method: 'POST', body: fd });
      setDocTitle('');
      setDocDesc('');
      setDocFile(null);
      onRefreshData();
      soundEngine.play('success');
      onToast('Đã tải tài liệu lên thư viện!', 'success');
    } catch (err: any) {
      onToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#123B64] dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#0878D1]" />
            Trung tâm Quản trị nội dung PHYSILEARN
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Quản lý bài học, hình ảnh minh họa, video MP4/WEBM, dạng bài, công thức và ngân hàng câu hỏi
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'videos', label: 'Video bài giảng', icon: Video },
            { id: 'lessons', label: 'Bài học & Ảnh', icon: BookOpen },
            { id: 'problem_types', label: 'Dạng bài', icon: Layers },
            { id: 'formulas', label: 'Công thức', icon: Calculator },
            { id: 'questions', label: 'Câu hỏi', icon: HelpCircle },
            { id: 'documents', label: 'Tài liệu', icon: FileText },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as any)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                  tab === t.id
                    ? 'bg-[#0878D1] text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {tab === 'videos' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={handleUploadVideo}
            className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3"
          >
            <h3 className="text-sm font-bold text-[#123B64] dark:text-white flex items-center gap-2">
              <Upload className="w-4 h-4 text-[#0878D1]" />
              Tải lên Video bài giảng (MP4 / WEBM)
            </h3>
            <input
              type="text"
              required
              value={vidTitle}
              onChange={(e) => setVidTitle(e.target.value)}
              placeholder="Tiêu đề video..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            />
            <textarea
              rows={2}
              value={vidDesc}
              onChange={(e) => setVidDesc(e.target.value)}
              placeholder="Mô tả ngắn nội dung video..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={vidGrade}
                onChange={(e) => setVidGrade(Number(e.target.value) as 10 | 11 | 12)}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              >
                <option value={10}>Lớp 10</option>
                <option value={11}>Lớp 11</option>
                <option value={12}>Lớp 12</option>
              </select>
              <select
                value={vidLevel}
                onChange={(e) => setVidLevel(e.target.value as any)}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              >
                <option value="basic">Cơ bản</option>
                <option value="intermediate">Trung bình</option>
                <option value="advanced">Nâng cao</option>
              </select>
            </div>
            <select
              value={vidChapterId}
              onChange={(e) => setVidChapterId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            >
              {chapters.filter((c) => c.grade === vidGrade).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.titleVi}
                </option>
              ))}
            </select>
            <select
              value={vidProblemTypeId}
              onChange={(e) => setVidProblemTypeId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            >
              <option value="">-- Gắn vào dạng bài --</option>
              {problemTypes.map((pt) => (
                <option key={pt.id} value={pt.id}>
                  Lớp {pt.grade} · {pt.titleVi}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={vidTeacher}
              onChange={(e) => setVidTeacher(e.target.value)}
              placeholder="Tên giáo viên..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            />
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Chọn tệp Video (.mp4, .webm):
              </label>
              <input
                type="file"
                accept="video/mp4,video/webm"
                onChange={(e) => setVidFile(e.target.files?.[0] || null)}
                className="w-full text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Ảnh bìa Thumbnail (tùy chọn):
              </label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => setVidThumb(e.target.files?.[0] || null)}
                className="w-full text-xs"
              />
            </div>

            {vidUploading && (
              <div className="space-y-1">
                <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div className="h-full bg-[#0878D1] transition-all" style={{ width: `${vidProgress}%` }} />
                </div>
                <div className="text-xs text-slate-500">Đang tải lên: {vidProgress}%</div>
              </div>
            )}

            <button
              type="submit"
              disabled={vidUploading}
              className="w-full py-2.5 rounded-xl bg-[#0878D1] hover:bg-[#123B64] text-white text-sm font-semibold cursor-pointer"
            >
              {vidUploading ? 'Đang tải video...' : 'Đăng tải Video bài giảng'}
            </button>
          </form>

          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#123B64] dark:text-white">
              Danh sách Video hiện có ({videos.length})
            </h3>
            {videos.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500">
                Chưa có video nào được tải lên. Hãy sử dụng biểu mẫu bên trái để tải tệp MP4 hoặc WEBM từ máy tính.
              </div>
            ) : (
              <div className="space-y-2.5">
                {videos.map((v) => (
                  <div
                    key={v.id}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#123B64] dark:text-white truncate">{v.title}</div>
                      <div className="text-xs text-slate-500">
                        Lớp {v.grade} · {v.teacherName} · {v.videoUrl}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteVideo(v.id)}
                      className="p-2 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'lessons' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <form
            onSubmit={handleUploadLessonImages}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3"
          >
            <h3 className="text-sm font-bold text-[#123B64] dark:text-white flex items-center gap-2">
              <ImagePlus className="w-4 h-4 text-[#0878D1]" />
              Tải ảnh minh họa / Sơ đồ tư duy vào Bài học
            </h3>
            <select
              value={imgLessonId}
              onChange={(e) => setImgLessonId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            >
              {lessons.map((l) => (
                <option key={l.id} value={l.id}>
                  Lớp {l.grade} · {l.titleVi}
                </option>
              ))}
            </select>
            <input
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => setImgFiles(e.target.files)}
              className="w-full text-xs"
            />
            <input
              type="text"
              value={imgCaption}
              onChange={(e) => setImgCaption(e.target.value)}
              placeholder="Chú thích ảnh..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            />
            <input
              type="text"
              value={imgDesc}
              onChange={(e) => setImgDesc(e.target.value)}
              placeholder="Mô tả chi tiết sơ đồ..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={imgCategory}
                onChange={(e) => setImgCategory(e.target.value as any)}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              >
                <option value="illustration">Hình minh họa</option>
                <option value="mindmap">Sơ đồ tư duy</option>
                <option value="graph">Đồ thị</option>
                <option value="experiment">Thí nghiệm</option>
              </select>
              <select
                value={imgPosition}
                onChange={(e) => setImgPosition(e.target.value as any)}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              >
                <option value="top">Đầu bài học</option>
                <option value="middle">Giữa bài học</option>
                <option value="bottom">Cuối bài học</option>
              </select>
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#0878D1] text-white text-sm font-semibold cursor-pointer"
            >
              Tải ảnh vào bài học
            </button>
          </form>

          <form
            onSubmit={handleCreateLesson}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3"
          >
            <h3 className="text-sm font-bold text-[#123B64] dark:text-white flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#0878D1]" />
              Tạo bài học mới
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={lessonGrade}
                onChange={(e) => setLessonGrade(Number(e.target.value) as 10 | 11 | 12)}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              >
                <option value={10}>Lớp 10</option>
                <option value={11}>Lớp 11</option>
                <option value={12}>Lớp 12</option>
              </select>
              <select
                value={lessonChapterId}
                onChange={(e) => setLessonChapterId(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              >
                {chapters.filter((c) => c.grade === lessonGrade).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.titleVi}
                  </option>
                ))}
              </select>
            </div>
            <input
              type="text"
              required
              value={lessonTitle}
              onChange={(e) => setLessonTitle(e.target.value)}
              placeholder="Tên bài học mới..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            />
            <textarea
              rows={4}
              required
              value={lessonCore}
              onChange={(e) => setLessonCore(e.target.value)}
              placeholder="Nội dung trọng tâm bài học..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#123B64] text-white text-sm font-semibold cursor-pointer"
            >
              Lưu bài học mới
            </button>
          </form>
        </div>
      )}

      {tab === 'problem_types' && (
        <form
          onSubmit={handleCreateProblemType}
          className="max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3"
        >
          <h3 className="text-sm font-bold text-[#123B64] dark:text-white">Tạo Dạng bài mới ({problemTypes.length} dạng sẵn có)</h3>
          <div className="grid grid-cols-2 gap-2">
            <select
              value={ptGrade}
              onChange={(e) => setPtGrade(Number(e.target.value) as 10 | 11 | 12)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            >
              <option value={10}>Lớp 10</option>
              <option value={11}>Lớp 11</option>
              <option value={12}>Lớp 12</option>
            </select>
            <select
              value={ptChapterId}
              onChange={(e) => setPtChapterId(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            >
              {chapters.filter((c) => c.grade === ptGrade).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.titleVi}
                </option>
              ))}
            </select>
          </div>
          <input
            type="text"
            required
            value={ptTitle}
            onChange={(e) => setPtTitle(e.target.value)}
            placeholder="Tên dạng bài..."
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
          />
          <textarea
            rows={3}
            required
            value={ptMethod}
            onChange={(e) => setPtMethod(e.target.value)}
            placeholder="Phương pháp giải tóm tắt..."
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
          />
          <button type="submit" className="px-4 py-2.5 rounded-xl bg-[#0878D1] text-white text-sm font-semibold cursor-pointer">
            Thêm dạng bài
          </button>
        </form>
      )}

      {tab === 'formulas' && (
        <form
          onSubmit={handleCreateFormula}
          className="max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3"
        >
          <h3 className="text-sm font-bold text-[#123B64] dark:text-white">Thêm công thức ({formulas.length} công thức)</h3>
          <div className="grid grid-cols-2 gap-2">
            <select
              value={fGrade}
              onChange={(e) => setFGrade(Number(e.target.value) as 10 | 11 | 12)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            >
              <option value={10}>Lớp 10</option>
              <option value={11}>Lớp 11</option>
              <option value={12}>Lớp 12</option>
            </select>
            <select
              value={fChapterId}
              onChange={(e) => setFChapterId(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            >
              {chapters.filter((c) => c.grade === fGrade).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.titleVi}
                </option>
              ))}
            </select>
          </div>
          <input
            type="text"
            required
            value={fName}
            onChange={(e) => setFName(e.target.value)}
            placeholder="Tên công thức..."
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
          />
          <input
            type="text"
            required
            value={fLatex}
            onChange={(e) => setFLatex(e.target.value)}
            placeholder="Biểu thức LaTeX (ví dụ: E_k = \frac{1}{2}mv^2)"
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono"
          />
          <input
            type="text"
            value={fMeaning}
            onChange={(e) => setFMeaning(e.target.value)}
            placeholder="Ý nghĩa vật lý..."
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
          />
          <button type="submit" className="px-4 py-2.5 rounded-xl bg-[#0878D1] text-white text-sm font-semibold cursor-pointer">
            Lưu công thức
          </button>
        </form>
      )}

      {tab === 'questions' && (
        <form
          onSubmit={handleCreateQuestion}
          className="max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3"
        >
          <h3 className="text-sm font-bold text-[#123B64] dark:text-white">
            Thêm câu hỏi vào Ngân hàng ({questions.length} câu)
          </h3>
          <div className="grid grid-cols-2 gap-2">
            <select
              value={qGrade}
              onChange={(e) => setQGrade(Number(e.target.value) as 10 | 11 | 12)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            >
              <option value={10}>Lớp 10</option>
              <option value={11}>Lớp 11</option>
              <option value={12}>Lớp 12</option>
            </select>
            <select
              value={qChapterId}
              onChange={(e) => setQChapterId(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            >
              {chapters.filter((c) => c.grade === qGrade).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.titleVi}
                </option>
              ))}
            </select>
          </div>
          <textarea
            rows={2}
            required
            value={qStem}
            onChange={(e) => setQStem(e.target.value)}
            placeholder="Nội dung đề bài..."
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
          />
          <div className="grid grid-cols-2 gap-2">
            <input type="text" required value={qOptA} onChange={(e) => setQOptA(e.target.value)} placeholder="Đáp án A" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm" />
            <input type="text" required value={qOptB} onChange={(e) => setQOptB(e.target.value)} placeholder="Đáp án B" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm" />
            <input type="text" required value={qOptC} onChange={(e) => setQOptC(e.target.value)} placeholder="Đáp án C" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm" />
            <input type="text" required value={qOptD} onChange={(e) => setQOptD(e.target.value)} placeholder="Đáp án D" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm" />
          </div>
          <select
            value={qCorrect}
            onChange={(e) => setQCorrect(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
          >
            <option value="A">Đáp án đúng: A</option>
            <option value="B">Đáp án đúng: B</option>
            <option value="C">Đáp án đúng: C</option>
            <option value="D">Đáp án đúng: D</option>
          </select>
          <textarea
            rows={2}
            value={qExplain}
            onChange={(e) => setQExplain(e.target.value)}
            placeholder="Giải thích chi tiết..."
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
          />
          <button type="submit" className="px-4 py-2.5 rounded-xl bg-[#0878D1] text-white text-sm font-semibold cursor-pointer">
            Lưu câu hỏi
          </button>
        </form>
      )}

      {tab === 'documents' && (
        <form
          onSubmit={handleUploadDoc}
          className="max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3"
        >
          <h3 className="text-sm font-bold text-[#123B64] dark:text-white">
            Tải tài liệu lên Thư viện ({documents.length} tài liệu)
          </h3>
          <input
            type="text"
            required
            value={docTitle}
            onChange={(e) => setDocTitle(e.target.value)}
            placeholder="Tên tài liệu..."
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
          />
          <input
            type="text"
            value={docDesc}
            onChange={(e) => setDocDesc(e.target.value)}
            placeholder="Mô tả..."
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
          />
          <select
            value={docGrade}
            onChange={(e) => setDocGrade(Number(e.target.value) as 10 | 11 | 12)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
          >
            <option value={10}>Lớp 10</option>
            <option value={11}>Lớp 11</option>
            <option value={12}>Lớp 12</option>
          </select>
          <input
            type="file"
            accept=".pdf,.doc,.docx,.html,image/*"
            onChange={(e) => setDocFile(e.target.files?.[0] || null)}
            className="w-full text-xs"
          />
          <button type="submit" className="px-4 py-2.5 rounded-xl bg-[#0878D1] text-white text-sm font-semibold cursor-pointer">
            Tải tài liệu lên
          </button>
        </form>
      )}
    </div>
  );
};
