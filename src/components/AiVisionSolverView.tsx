import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  Calculator,
  Camera,
  CheckCircle2,
  Crop,
  History,
  PlayCircle,
  RotateCw,
  ScanText,
  Sparkles,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import { Formula, NavSection, ProblemType, VideoLesson } from '../types';
import { apiFetch } from '../utils/api';
import { RichPhysicsText } from './MathText';
import { soundEngine } from '../utils/soundEngine';

type SolveMode = 'detailed' | 'hints' | 'find_error' | 'concept';

interface LocalImageItem {
  id: string;
  file: File;
  previewUrl: string;
  rotation: number;
}

interface VisionHistoryItem {
  id: number;
  mode: SolveMode;
  imageUrl: string;
  extractedText: string;
  solutionMarkdown: string;
  detectedGrade: number | null;
  detectedChapter: string | null;
  detectedProblemTypeId: string | null;
  isFavorite: boolean;
  createdAt: string;
}

interface AiVisionSolverViewProps {
  formulas: Formula[];
  problemTypes: ProblemType[];
  onNavigate: (section: NavSection, payload?: any) => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

const SOLVE_MODES: { id: SolveMode; label: string; desc: string }[] = [
  { id: 'detailed', label: 'Giải chi tiết từng bước', desc: 'Tóm tắt, công thức, thay số & đáp án' },
  { id: 'hints', label: 'Gợi ý hướng dẫn', desc: 'Đưa gợi ý tư duy theo từng chặng' },
  { id: 'find_error', label: 'Tìm lỗi sai bài làm', desc: 'Soi bước biến đổi & đơn vị sai' },
  { id: 'concept', label: 'Phân tích hiện tượng', desc: 'Làm rõ bản chất vật lý đằng sau đề' },
];

export const AiVisionSolverView: React.FC<AiVisionSolverViewProps> = ({
  formulas,
  problemTypes,
  onNavigate,
  onToast,
}) => {
  const [tab, setTab] = useState<'solve' | 'history'>('solve');
  const [localImages, setLocalImages] = useState<LocalImageItem[]>([]);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState('');

  // Step 1: Extract state
  const [extracting, setExtracting] = useState(false);
  const [uploadedUrls, setUploadedUrls] = useState<string[]>([]);
  const [confirmedText, setConfirmedText] = useState('');
  const [givenData, setGivenData] = useState<string[]>([]);
  const [targetVariable, setTargetVariable] = useState('');
  const [diagramAnalysis, setDiagramAnalysis] = useState('');
  const [warnings, setWarnings] = useState<string[]>([]);
  const [extractedReady, setExtractedReady] = useState(false);

  // Step 2: Solve state
  const [solveMode, setSolveMode] = useState<SolveMode>('detailed');
  const [solving, setSolving] = useState(false);
  const [solutionResult, setSolutionResult] = useState<{
    solutionMarkdown: string;
    detectedGrade: number | null;
    detectedChapterId: string | null;
    detectedProblemTypeId: string | null;
    relatedFormulaIds: string[];
    similarPracticePrompt: string;
    recommendedVideos: VideoLesson[];
    similarQuestions: { id: string; grade: number; chapterId: string; stemVi: string; difficulty: number }[];
  } | null>(null);

  // History state
  const [historyList, setHistoryList] = useState<VisionHistoryItem[]>([]);
  const [historyFilterFav, setHistoryFilterFav] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const loadHistory = async () => {
    try {
      const list = await apiFetch<VisionHistoryItem[]>('/api/ai/vision/history');
      setHistoryList(list);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadHistory();
    return () => {
      stopCamera();
    };
  }, []);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  };

  const startCamera = async () => {
    setCameraError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 60);
    } catch {
      setCameraError('Không thể truy cập camera. Hãy cấp quyền camera hoặc tải ảnh từ máy tính.');
    }
  };

  const captureFromCamera = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `capture-${Date.now()}.jpg`, { type: 'image/jpeg' });
        addFiles([file]);
        stopCamera();
        soundEngine.play('success');
      },
      'image/jpeg',
      0.92
    );
  };

  const addFiles = (files: FileList | File[]) => {
    const arr = Array.from(files);
    const valid = arr.filter((f) => ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(f.type));
    if (valid.length < arr.length) {
      onToast('Một số tệp không đúng định dạng JPG/PNG/WEBP đã bị bỏ qua.', 'error');
    }
    setLocalImages((prev) => [
      ...prev.slice(0, 4 - valid.length),
      ...valid.slice(0, 4).map((file) => ({
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        file,
        previewUrl: URL.createObjectURL(file),
        rotation: 0,
      })),
    ]);
  };

  // Transform image by rotation or center crop using HTML5 Canvas
  const transformImageOnCanvas = async (item: LocalImageItem, action: 'rotate' | 'cropCenter'): Promise<File> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d')!;
        if (action === 'rotate') {
          canvas.width = img.height;
          canvas.height = img.width;
          ctx.translate(canvas.width / 2, canvas.height / 2);
          ctx.rotate(Math.PI / 2);
          ctx.drawImage(img, -img.width / 2, -img.height / 2);
        } else {
          // Crop outer 12% margin to focus cleanly on problem text
          const sx = img.width * 0.1;
          const sy = img.height * 0.1;
          const sw = img.width * 0.8;
          const sh = img.height * 0.8;
          canvas.width = sw;
          canvas.height = sh;
          ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
        }
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              resolve(item.file);
              return;
            }
            resolve(new File([blob], item.file.name, { type: 'image/jpeg' }));
          },
          'image/jpeg',
          0.92
        );
      };
      img.src = item.previewUrl;
    });
  };

  const handleEditImage = async (id: string, action: 'rotate' | 'cropCenter') => {
    const target = localImages.find((i) => i.id === id);
    if (!target) return;
    const newFile = await transformImageOnCanvas(target, action);
    const newPreview = URL.createObjectURL(newFile);
    URL.revokeObjectURL(target.previewUrl);
    setLocalImages((prev) =>
      prev.map((i) => (i.id === id ? { ...i, file: newFile, previewUrl: newPreview } : i))
    );
    soundEngine.play('click');
  };

  const handleRemoveImage = (id: string) => {
    setLocalImages((prev) => {
      const found = prev.find((i) => i.id === id);
      if (found) URL.revokeObjectURL(found.previewUrl);
      return prev.filter((i) => i.id !== id);
    });
  };

  const handleExtract = async () => {
    if (localImages.length === 0) {
      onToast('Vui lòng tải lên hoặc chụp ít nhất 1 ảnh đề bài.', 'error');
      return;
    }
    setExtracting(true);
    setSolutionResult(null);
    soundEngine.play('click');
    try {
      const fd = new FormData();
      localImages.forEach((im) => fd.append('images', im.file));

      const res = await apiFetch<{
        imageUrls: string[];
        extractedText: string;
        givenData: string[];
        targetVariable: string;
        diagramAnalysis: string;
        needsConfirmation: boolean;
        warnings: string[];
      }>('/api/ai/vision/extract', {
        method: 'POST',
        body: fd,
      });

      setUploadedUrls(res.imageUrls || []);
      setConfirmedText(res.extractedText || '');
      setGivenData(res.givenData || []);
      setTargetVariable(res.targetVariable || '');
      setDiagramAnalysis(res.diagramAnalysis || '');
      setWarnings(res.warnings || []);
      setExtractedReady(true);
      soundEngine.play('success');
    } catch (err: any) {
      onToast(err.message || 'Không thể nhận diện đề bài từ ảnh.', 'error');
      soundEngine.play('error');
    } finally {
      setExtracting(false);
    }
  };

  const handleSolve = async () => {
    if (!confirmedText.trim()) {
      onToast('Nội dung đề bài không được để trống.', 'error');
      return;
    }
    setSolving(true);
    soundEngine.play('click');
    try {
      const res = await apiFetch<any>('/api/ai/vision/solve', {
        method: 'POST',
        body: JSON.stringify({
          confirmedText,
          diagramAnalysis,
          mode: solveMode,
          imageUrls: uploadedUrls,
        }),
      });
      setSolutionResult(res);
      await loadHistory();
      soundEngine.play('xp');
    } catch (err: any) {
      onToast(err.message || 'Không thể giải bài từ nội dung đã nhận diện.', 'error');
      soundEngine.play('error');
    } finally {
      setSolving(false);
    }
  };

  const handleToggleFavoriteHistory = async (id: number) => {
    try {
      const res = await apiFetch<{ isFavorite: boolean }>(`/api/ai/vision/history/${id}/favorite`, {
        method: 'POST',
      });
      setHistoryList((prev) => prev.map((h) => (h.id === id ? { ...h, isFavorite: res.isFavorite } : h)));
    } catch (err: any) {
      onToast(err.message, 'error');
    }
  };

  const handleDeleteHistory = async (id: number) => {
    try {
      await apiFetch(`/api/ai/vision/history/${id}`, { method: 'DELETE' });
      setHistoryList((prev) => prev.filter((h) => h.id !== id));
      soundEngine.play('click');
    } catch (err: any) {
      onToast(err.message, 'error');
    }
  };

  const visibleHistory = historyFilterFav ? historyList.filter((h) => h.isFavorite) : historyList;

  return (
    <div className="space-y-5">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
        <div>
          <h2 className="text-lg font-bold text-[#123B64] dark:text-white flex items-center gap-2">
            <ScanText className="w-5 h-5 text-[#0878D1] dark:text-cyan-400" />
            AI Giải bài tập Vật lý bằng hình ảnh
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Chụp hoặc tải ảnh đề bài → Kiểm tra & chỉnh sửa nội dung OCR → Chọn chế độ giải & xem Video đề xuất
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab('solve')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'solve'
                ? 'bg-[#0878D1] text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            Nhận diện & Giải bài
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
              tab === 'history'
                ? 'bg-[#0878D1] text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            Lịch sử ({historyList.length})
          </button>
        </div>
      </div>

      {tab === 'history' ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-[#123B64] dark:text-white">Lịch sử giải bài bằng ảnh</h3>
            <button
              type="button"
              onClick={() => setHistoryFilterFav((v) => !v)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                historyFilterFav
                  ? 'bg-[#FFC857]/20 border-[#FFC857] text-[#123B64] dark:text-amber-200'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              Chỉ hiện mục đã lưu
            </button>
          </div>

          {visibleHistory.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
              Chưa có lịch sử giải bài bằng ảnh nào.
            </div>
          ) : (
            <div className="space-y-4">
              {visibleHistory.map((item) => (
                <div
                  key={item.id}
                  className="border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      {item.imageUrl && (
                        <img
                          src={item.imageUrl}
                          alt="Đề bài"
                          className="w-16 h-16 rounded-xl object-cover border border-slate-200 dark:border-slate-700"
                        />
                      )}
                      <div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {item.detectedGrade ? `Vật lý ${item.detectedGrade}` : 'Vật lý THPT'} · Chế độ:{' '}
                          {SOLVE_MODES.find((m) => m.id === item.mode)?.label || item.mode} ·{' '}
                          {item.createdAt.slice(0, 16)}
                        </div>
                        <p className="text-sm font-semibold text-[#123B64] dark:text-white mt-1 line-clamp-2">
                          {item.extractedText}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        aria-label="Lưu mục yêu thích"
                        onClick={() => handleToggleFavoriteHistory(item.id)}
                        className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                          item.isFavorite
                            ? 'bg-[#FFC857]/20 border-[#FFC857] text-amber-600 dark:text-amber-300'
                            : 'border-slate-200 dark:border-slate-700 text-slate-400 hover:text-slate-700'
                        }`}
                      >
                        <Bookmark className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        aria-label="Xóa khỏi lịch sử"
                        onClick={() => handleDeleteHistory(item.id)}
                        className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-rose-500 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                    <RichPhysicsText content={item.solutionMarkdown} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Left Column: Capture/Upload & OCR Verification */}
          <div className="xl:col-span-5 space-y-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#123B64] dark:text-white">
                  Bước 1: Chụp hoặc tải ảnh đề bài (tối đa 4 ảnh)
                </h3>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-dashed border-[#0878D1] bg-[#0878D1]/5 hover:bg-[#0878D1]/10 text-[#0878D1] dark:text-cyan-300 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  Tải ảnh từ máy
                </button>
                <button
                  type="button"
                  onClick={cameraOpen ? stopCamera : startCamera}
                  className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[#123B64] dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  {cameraOpen ? 'Đóng Camera' : 'Chụp từ Camera'}
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    if (e.target.files) addFiles(e.target.files);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
              </div>

              {cameraError && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-700 dark:text-amber-300">
                  {cameraError}
                </div>
              )}

              {cameraOpen && (
                <div className="space-y-2">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full rounded-xl bg-black aspect-video object-cover"
                  />
                  <button
                    type="button"
                    onClick={captureFromCamera}
                    className="w-full py-2.5 rounded-xl bg-[#0878D1] hover:bg-[#123B64] text-white text-xs font-semibold cursor-pointer"
                  >
                    Chụp ảnh đề bài ngay
                  </button>
                </div>
              )}

              {localImages.length > 0 && (
                <div className="grid grid-cols-2 gap-3">
                  {localImages.map((item) => (
                    <div
                      key={item.id}
                      className="relative rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden bg-slate-50 dark:bg-slate-950"
                    >
                      <img
                        src={item.previewUrl}
                        alt="Ảnh đề bài"
                        className="w-full h-36 object-contain"
                      />
                      <div className="flex items-center justify-between p-1.5 bg-white/95 dark:bg-slate-900/95 border-t border-slate-200 dark:border-slate-800">
                        <div className="flex gap-1">
                          <button
                            type="button"
                            title="Xoay 90°"
                            aria-label="Xoay ảnh 90 độ"
                            onClick={() => handleEditImage(item.id, 'rotate')}
                            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                          >
                            <RotateCw className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Cắt gọn lề ảnh"
                            aria-label="Cắt gọn lề ảnh"
                            onClick={() => handleEditImage(item.id, 'cropCenter')}
                            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                          >
                            <Crop className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <button
                          type="button"
                          aria-label="Xóa ảnh này"
                          onClick={() => handleRemoveImage(item.id)}
                          className="p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-500 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <button
                type="button"
                disabled={extracting || localImages.length === 0}
                onClick={handleExtract}
                className="w-full py-2.5 px-4 rounded-xl bg-[#123B64] hover:bg-[#0878D1] disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <ScanText className="w-4 h-4" />
                {extracting ? 'Đang trích xuất nội dung đề bài...' : 'Trích xuất nội dung từ ảnh'}
              </button>
            </div>

            {/* OCR Confirmation Panel */}
            {extractedReady && (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[#123B64] dark:text-white flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    NỘI DUNG ĐÃ NHẬN DIỆN
                  </h3>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Có thể sửa trực tiếp trước khi giải
                  </span>
                </div>

                {warnings.length > 0 && (
                  <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-700 dark:text-amber-300 space-y-1">
                    {warnings.map((w, i) => (
                      <div key={i} className="flex items-start gap-1.5">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>{w}</span>
                      </div>
                    ))}
                  </div>
                )}

                <textarea
                  rows={5}
                  value={confirmedText}
                  onChange={(e) => setConfirmedText(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-sm text-[#172B45] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0878D1]"
                />

                {(givenData.length > 0 || targetVariable || diagramAnalysis) && (
                  <div className="text-xs space-y-1.5 bg-slate-50 dark:bg-slate-950/60 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                    {givenData.length > 0 && (
                      <div>
                        <span className="font-semibold text-[#123B64] dark:text-sky-300">Dữ kiện đọc được: </span>
                        <span className="text-slate-600 dark:text-slate-300">{givenData.join(' · ')}</span>
                      </div>
                    )}
                    {targetVariable && (
                      <div>
                        <span className="font-semibold text-[#123B64] dark:text-sky-300">Cần tìm: </span>
                        <span className="text-slate-600 dark:text-slate-300">{targetVariable}</span>
                      </div>
                    )}
                    {diagramAnalysis && (
                      <div>
                        <span className="font-semibold text-[#123B64] dark:text-sky-300">Hình/Đồ thị: </span>
                        <span className="text-slate-600 dark:text-slate-300">{diagramAnalysis}</span>
                      </div>
                    )}
                  </div>
                )}

                <div>
                  <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
                    Bước 2: Chọn chế độ giải bài
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {SOLVE_MODES.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setSolveMode(m.id)}
                        className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                          solveMode === m.id
                            ? 'bg-[#0878D1]/10 border-[#0878D1] text-[#123B64] dark:text-cyan-300'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        <div className="text-xs font-bold">{m.label}</div>
                        <div className="text-[11px] opacity-80 mt-0.5">{m.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={solving || !confirmedText.trim()}
                  onClick={handleSolve}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#0878D1] hover:bg-[#123B64] disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  {solving ? 'AI đang phân tích & lập lời giải...' : 'Xác nhận đề bài & Giải ngay'}
                </button>
              </div>
            )}
          </div>

          {/* Right Column: Solution + Recommended Videos + Formulas */}
          <div className="xl:col-span-7 space-y-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 min-h-[420px]">
              {!solutionResult ? (
                <div className="h-full flex flex-col items-center justify-center py-16 text-center max-w-md mx-auto">
                  <div className="w-12 h-12 rounded-2xl bg-[#0878D1]/10 text-[#0878D1] dark:text-cyan-400 flex items-center justify-center mb-3">
                    <Sparkles className="w-6 h-6" />
                  </div>
                  <h3 className="text-base font-bold text-[#123B64] dark:text-white mb-1">
                    Lời giải & Video đề xuất sẽ xuất hiện tại đây
                  </h3>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    Sau khi trích xuất nội dung đề bài từ ảnh và xác nhận dữ kiện, hệ thống sẽ trình bày lời giải chuẩn Vật lý THPT kèm danh sách video giảng đúng dạng bài.
                  </p>
                </div>
              ) : (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
                    <div>
                      <h3 className="text-base font-bold text-[#123B64] dark:text-white">
                        Lời giải chi tiết từ AI Vision
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {solutionResult.detectedGrade ? `Vật lý ${solutionResult.detectedGrade}` : 'Vật lý THPT'}
                        {solutionResult.detectedProblemTypeId
                          ? ` · Dạng bài: ${
                              problemTypes.find((pt) => pt.id === solutionResult.detectedProblemTypeId)?.titleVi ||
                              solutionResult.detectedProblemTypeId
                            }`
                          : ''}
                      </p>
                    </div>
                  </div>

                  <RichPhysicsText content={solutionResult.solutionMarkdown} />

                  {/* Linked Formulas */}
                  {solutionResult.relatedFormulaIds?.length > 0 && (
                    <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
                      <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                        Công thức liên quan
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {solutionResult.relatedFormulaIds.map((fid) => {
                          const f = formulas.find((item) => item.id === fid);
                          if (!f) return null;
                          return (
                            <button
                              key={fid}
                              type="button"
                              onClick={() => onNavigate('formulas', { formulaId: f.id })}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0878D1]/10 hover:bg-[#0878D1]/20 text-[#0878D1] dark:text-cyan-300 text-xs font-semibold cursor-pointer"
                            >
                              <Calculator className="w-3.5 h-3.5" />
                              {f.nameVi}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Recommended Videos Section */}
                  <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-bold text-[#123B64] dark:text-white flex items-center gap-2">
                        <Video className="w-4 h-4 text-[#0878D1]" />
                        VIDEO ĐỀ XUẤT CHO BẠN
                      </h4>
                      {solutionResult.detectedProblemTypeId && (
                        <button
                          type="button"
                          onClick={() =>
                            onNavigate('videos', { problemTypeId: solutionResult.detectedProblemTypeId })
                          }
                          className="text-xs font-semibold text-[#0878D1] dark:text-cyan-400 hover:underline cursor-pointer"
                        >
                          Xem phương pháp giải dạng bài này →
                        </button>
                      )}
                    </div>

                    {solutionResult.recommendedVideos?.length > 0 ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {solutionResult.recommendedVideos.map((v) => (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() => onNavigate('videos', { videoId: v.id })}
                            className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-[#0878D1] text-left transition-colors cursor-pointer"
                          >
                            <div className="w-14 h-14 rounded-lg bg-[#123B64]/10 overflow-hidden shrink-0 relative flex items-center justify-center">
                              <img src={v.thumbnailUrl} alt={v.title} className="w-full h-full object-cover" />
                              <PlayCircle className="w-6 h-6 text-white absolute drop-shadow" />
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-[#123B64] dark:text-white truncate">
                                {v.title}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                Lớp {v.grade} · {v.teacherName}
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400 flex items-center justify-between gap-2">
                        <span>
                          Chưa có video MP4/WEBM nào được tải lên cho dạng bài này. Bạn vẫn có thể xem phương pháp giải chi tiết hoặc mở kho video.
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onNavigate('videos', { problemTypeId: solutionResult.detectedProblemTypeId })
                          }
                          className="shrink-0 px-3 py-1.5 rounded-lg bg-[#0878D1] text-white font-semibold cursor-pointer"
                        >
                          Mở Kho Video
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Similar Questions */}
                  {solutionResult.similarQuestions?.length > 0 && (
                    <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
                      <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Bài tập tương tự trong ngân hàng
                      </div>
                      <div className="space-y-2">
                        {solutionResult.similarQuestions.slice(0, 3).map((sq) => (
                          <div
                            key={sq.id}
                            className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3"
                          >
                            <div className="text-xs text-[#172B45] dark:text-slate-200 line-clamp-2">
                              {sq.stemVi}
                            </div>
                            <button
                              type="button"
                              onClick={() => onNavigate('exercises', { grade: sq.grade, chapterId: sq.chapterId })}
                              className="shrink-0 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-[#0878D1] dark:text-cyan-400 cursor-pointer"
                            >
                              Luyện ngay
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
