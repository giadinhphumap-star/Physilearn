import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Calculator,
  ImagePlus,
  MessageSquarePlus,
  Send,
  Sparkles,
  Trash2,
  User,
  Video,
  X,
} from 'lucide-react';
import { AppLanguage, Formula, NavSection, ProblemType } from '../types';
import { apiFetch } from '../utils/api';
import { RichPhysicsText } from './MathText';
import { soundEngine } from '../utils/soundEngine';

type TutorMode = 'qa' | 'tutor' | 'solve' | 'analyze' | 'review';

interface TutorMessage {
  role: 'user' | 'model';
  text: string;
  imageUrl?: string;
  relatedFormulaIds?: string[];
  recommendedProblemTypeId?: string | null;
}

interface TutorConversation {
  id: number;
  mode: TutorMode;
  title: string;
  messages: TutorMessage[];
  updatedAt: string;
}

interface AiTutorViewProps {
  formulas: Formula[];
  problemTypes: ProblemType[];
  language: AppLanguage;
  initialPrompt?: string;
  onNavigate: (section: NavSection, payload?: any) => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

const MODES: { id: TutorMode; labelVi: string; labelEn: string; descVi: string }[] = [
  { id: 'qa', labelVi: 'Hỏi đáp nhanh', labelEn: 'Quick Q&A', descVi: 'Giải thích trực tiếp bản chất & công thức' },
  { id: 'tutor', labelVi: 'Gia sư gợi mở', labelEn: 'Socratic Tutor', descVi: 'Gợi ý từng bước để bạn tự tư duy' },
  { id: 'solve', labelVi: 'Giải chi tiết', labelEn: 'Full Solution', descVi: 'Trình bày tóm tắt, công thức & đáp số' },
  { id: 'analyze', labelVi: 'Phân tích hiện tượng', labelEn: 'Phenomenon', descVi: 'Giải thích cơ chế & đồ thị Vật lý' },
  { id: 'review', labelVi: 'Ôn tập & Kiểm tra', labelEn: 'Concept Check', descVi: 'Hệ thống trọng tâm & lỗi hay gặp' },
];

const SUGGESTED_PROMPTS = [
  'Tại sao chu kỳ con lắc lò xo $T = 2\\pi\\sqrt{\\frac{m}{k}}$ không phụ thuộc vào gia tốc trọng trường $g$?',
  'Giải thích điều kiện dao động điều hòa của con lắc đơn và ý nghĩa góc lệch nhỏ $\\alpha_0 \\le 10^\\circ$.',
  'Một vật $m = 0{,}5\\text{ kg}$ dao động điều hòa với $A = 4\\text{ cm}$, $\\omega = 10\\text{ rad/s}$. Tính cơ năng.',
  'Phân biệt định luật Ôm cho toàn mạch $I = \\frac{\\mathcal{E}}{R + r}$ và hiện tượng đoản mạch.',
];

export const AiTutorView: React.FC<AiTutorViewProps> = ({
  formulas,
  problemTypes,
  language,
  initialPrompt,
  onNavigate,
  onToast,
}) => {
  const [conversations, setConversations] = useState<TutorConversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<number | null>(null);
  const [messages, setMessages] = useState<TutorMessage[]>([]);
  const [mode, setMode] = useState<TutorMode>('qa');
  const [input, setInput] = useState(initialPrompt || '');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string>('');
  const [sending, setSending] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadConversations = async () => {
    try {
      const list = await apiFetch<TutorConversation[]>('/api/ai/conversations');
      setConversations(list);
      if (list.length > 0 && activeConvId === null && !initialPrompt) {
        setActiveConvId(list[0].id);
        setMessages(list[0].messages);
        setMode(list[0].mode || 'qa');
      }
    } catch {
      // ignore initial load error if offline
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    loadConversations();
  }, []);

  useEffect(() => {
    if (initialPrompt) {
      setActiveConvId(null);
      setMessages([]);
      setInput(initialPrompt);
    }
  }, [initialPrompt]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const handleSelectImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(file.type)) {
      onToast('Chỉ hỗ trợ ảnh JPG, PNG hoặc WEBP.', 'error');
      return;
    }
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const clearImage = () => {
    if (imagePreview) URL.revokeObjectURL(imagePreview);
    setImageFile(null);
    setImagePreview('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleNewChat = () => {
    soundEngine.play('click');
    setActiveConvId(null);
    setMessages([]);
    setInput('');
    clearImage();
  };

  const handleSelectConv = (conv: TutorConversation) => {
    soundEngine.play('click');
    setActiveConvId(conv.id);
    setMessages(conv.messages || []);
    setMode(conv.mode || 'qa');
    clearImage();
  };

  const handleDeleteConv = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await apiFetch(`/api/ai/conversations/${id}`, { method: 'DELETE' });
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (activeConvId === id) {
        setActiveConvId(null);
        setMessages([]);
      }
      soundEngine.play('click');
    } catch (err: any) {
      onToast(err.message || 'Không thể xóa hội thoại.', 'error');
    }
  };

  const handleSend = async (customText?: string) => {
    const text = (customText ?? input).trim();
    if ((!text && !imageFile) || sending) return;

    soundEngine.play('click');
    const optimisticMsg: TutorMessage = {
      role: 'user',
      text: text || '(Đã gửi hình ảnh bài tập)',
      imageUrl: imagePreview || undefined,
    };
    setMessages((prev) => [...prev, optimisticMsg]);
    if (!customText) setInput('');
    const fileToSend = imageFile;
    clearImage();
    setSending(true);

    try {
      const fd = new FormData();
      fd.append('mode', mode);
      fd.append('message', text);
      fd.append('language', language);
      if (activeConvId) fd.append('conversationId', String(activeConvId));
      if (fileToSend) fd.append('image', fileToSend);

      const res = await apiFetch<{
        conversationId: number;
        replyMarkdown: string;
        relatedFormulaIds: string[];
        recommendedProblemTypeId: string | null;
        messages: TutorMessage[];
      }>('/api/ai/tutor', {
        method: 'POST',
        body: fd,
      });

      setActiveConvId(res.conversationId);
      setMessages(res.messages);
      await loadConversations();
      soundEngine.play('success');
    } catch (err: any) {
      onToast(err.message || 'AI Tutor hiện chưa thể phản hồi.', 'error');
      setMessages((prev) => [
        ...prev,
        {
          role: 'model',
          text: `**Thông báo hệ thống:** ${err.message || 'Không thể kết nối AI Tutor.'}`,
        },
      ]);
      soundEngine.play('error');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 h-[calc(100vh-8.5rem)] min-h-[580px]">
      {/* Left History Sidebar */}
      <aside className="lg:col-span-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col overflow-hidden">
        <button
          type="button"
          onClick={handleNewChat}
          className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-[#0878D1] hover:bg-[#123B64] text-white text-sm font-semibold transition-colors mb-3 cursor-pointer"
        >
          <MessageSquarePlus className="w-4 h-4" />
          Cuộc trò chuyện mới
        </button>

        <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2 px-1">
          Lịch sử AI Tutor ({conversations.length})
        </div>

        <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
          {loadingHistory ? (
            <div className="text-xs text-slate-400 py-4 text-center">Đang tải lịch sử...</div>
          ) : conversations.length === 0 ? (
            <div className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center px-2">
              Chưa có hội thoại nào. Hãy chọn chế độ và đặt câu hỏi Vật lý đầu tiên.
            </div>
          ) : (
            conversations.map((conv) => {
              const active = conv.id === activeConvId;
              return (
                <div
                  key={conv.id}
                  onClick={() => handleSelectConv(conv)}
                  className={`group flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-sm cursor-pointer transition-colors border ${
                    active
                      ? 'bg-[#0878D1]/10 border-[#0878D1]/30 text-[#123B64] dark:text-sky-200 font-semibold'
                      : 'border-transparent hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate">{conv.title}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {MODES.find((m) => m.id === conv.mode)?.labelVi || 'Hỏi đáp'} · {conv.messages.length} tin nhắn
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Xóa hội thoại"
                    onClick={(e) => handleDeleteConv(conv.id, e)}
                    className="opacity-70 hover:opacity-100 p-1 rounded-lg text-slate-400 hover:text-rose-500 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </aside>

      {/* Main Chat Area */}
      <section className="lg:col-span-9 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl flex flex-col overflow-hidden">
        {/* Mode Selector Header */}
        <div className="border-b border-slate-200 dark:border-slate-800 p-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#0878D1]/10 text-[#0878D1] dark:text-cyan-400 flex items-center justify-center">
                <Bot className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#123B64] dark:text-white">
                  AI Tutor Vật lý THPT
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {MODES.find((m) => m.id === mode)?.descVi}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    soundEngine.play('click');
                    setMode(m.id);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    mode === m.id
                      ? 'bg-[#0878D1] text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {language === 'en' ? m.labelEn : m.labelVi}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Message List */}
        <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-5 bg-[#F4F8FC]/60 dark:bg-slate-950/40">
          {messages.length === 0 ? (
            <div className="max-w-2xl mx-auto py-8 text-center">
              <div className="w-12 h-12 rounded-2xl bg-[#0878D1]/10 text-[#0878D1] dark:text-cyan-400 flex items-center justify-center mx-auto mb-3">
                <Sparkles className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-[#123B64] dark:text-white mb-1">
                Sẵn sàng đồng hành cùng bạn chinh phục Vật lý 10 · 11 · 12
              </h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
                Nhập câu hỏi lý thuyết, bài tập tính toán hoặc đính kèm ảnh đề bài để được phân tích theo đúng chuẩn công thức SGK.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-left">
                {SUGGESTED_PROMPTS.map((prompt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleSend(prompt)}
                    className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#0878D1] dark:hover:border-cyan-500 transition-colors text-left cursor-pointer"
                  >
                    <div className="text-xs font-semibold text-[#0878D1] dark:text-cyan-400 mb-1">
                      Gợi ý #{idx + 1}
                    </div>
                    <RichPhysicsText content={prompt} className="text-xs md:text-xs" />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg, idx) => {
              const isUser = msg.role === 'user';
              const matchedFormulas = (msg.relatedFormulaIds || [])
                .map((fid) => formulas.find((f) => f.id === fid))
                .filter(Boolean) as Formula[];
              const matchedProblemType = msg.recommendedProblemTypeId
                ? problemTypes.find((pt) => pt.id === msg.recommendedProblemTypeId)
                : null;

              return (
                <div
                  key={idx}
                  className={`flex items-start gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  {!isUser && (
                    <div className="w-8 h-8 rounded-xl bg-[#123B64] text-white flex items-center justify-center shrink-0 mt-0.5">
                      <Bot className="w-4 h-4" />
                    </div>
                  )}

                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 border ${
                      isUser
                        ? 'bg-[#0878D1] text-white border-[#0878D1]'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-[#172B45] dark:text-slate-200'
                    }`}
                  >
                    {msg.imageUrl && (
                      <img
                        src={msg.imageUrl}
                        alt="Ảnh bài tập đính kèm"
                        className="max-h-56 rounded-xl mb-2.5 border border-white/20 object-contain"
                      />
                    )}
                    {isUser ? (
                      <div className="text-sm whitespace-pre-wrap leading-relaxed">{msg.text}</div>
                    ) : (
                      <RichPhysicsText content={msg.text} />
                    )}

                    {!isUser && (matchedFormulas.length > 0 || matchedProblemType) && (
                      <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap gap-2">
                        {matchedFormulas.map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => onNavigate('formulas', { formulaId: f.id })}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#0878D1]/10 hover:bg-[#0878D1]/20 text-[#0878D1] dark:text-cyan-300 text-xs font-semibold transition-colors cursor-pointer"
                          >
                            <Calculator className="w-3.5 h-3.5" />
                            {f.nameVi}
                          </button>
                        ))}
                        {matchedProblemType && (
                          <button
                            type="button"
                            onClick={() => onNavigate('videos', { problemTypeId: matchedProblemType.id })}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#FFC857]/20 hover:bg-[#FFC857]/30 text-[#123B64] dark:text-amber-200 text-xs font-semibold transition-colors cursor-pointer"
                          >
                            <Video className="w-3.5 h-3.5" />
                            Video dạng bài: {matchedProblemType.titleVi}
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {isUser && (
                    <div className="w-8 h-8 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center shrink-0 mt-0.5">
                      <User className="w-4 h-4" />
                    </div>
                  )}
                </div>
              );
            })
          )}

          {sending && (
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-xl bg-[#123B64] text-white flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4" />
              </div>
              <div className="px-4 py-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm text-slate-500 dark:text-slate-400">
                AI Tutor đang phân tích bài toán Vật lý...
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input Composer */}
        <div className="border-t border-slate-200 dark:border-slate-800 p-3 md:p-4 bg-white dark:bg-slate-900">
          {imagePreview && (
            <div className="mb-2.5 inline-flex items-center gap-2 p-1.5 pr-3 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <img src={imagePreview} alt="Xem trước" className="w-12 h-12 rounded-lg object-cover" />
              <span className="text-xs text-slate-600 dark:text-slate-300 max-w-[160px] truncate">
                {imageFile?.name}
              </span>
              <button
                type="button"
                aria-label="Xóa ảnh"
                onClick={clearImage}
                className="p-1 text-slate-400 hover:text-rose-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <div className="flex items-end gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleSelectImage}
              className="hidden"
            />
            <button
              type="button"
              aria-label="Tải ảnh bài tập"
              onClick={() => fileInputRef.current?.click()}
              className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            >
              <ImagePlus className="w-5 h-5" />
            </button>

            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              rows={2}
              placeholder="Nhập câu hỏi Vật lý hoặc dán đề bài (Enter để gửi, Shift+Enter xuống dòng)..."
              className="flex-1 resize-none rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-[#172B45] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0878D1]"
            />

            <button
              type="button"
              disabled={sending || (!input.trim() && !imageFile)}
              onClick={() => handleSend()}
              className="px-4 py-2.5 rounded-xl bg-[#0878D1] hover:bg-[#123B64] disabled:opacity-50 text-white text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer shrink-0 h-[44px]"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">Gửi</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
