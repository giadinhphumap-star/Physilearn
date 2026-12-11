import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  Bot,
  Calculator,
  Check,
  Copy,
  Printer,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { Chapter, Formula, NavSection, TextbookSeries } from '../types';
import { FORMULA_CALCULATORS } from '../physics/formulasEngine';
import { MathFormula } from './MathText';
import { apiFetch } from '../utils/api';
import { soundEngine } from '../utils/soundEngine';

interface FormulaHandbookViewProps {
  formulas: (Formula & { isFavorite?: boolean })[];
  chapters: Chapter[];
  initialFormulaId?: string;
  onRefreshData: () => void;
  onNavigate: (section: NavSection, payload?: any) => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

export const FormulaHandbookView: React.FC<FormulaHandbookViewProps> = ({
  formulas,
  chapters,
  initialFormulaId,
  onRefreshData,
  onNavigate,
  onToast,
}) => {
  const [gradeTab, setGradeTab] = useState<'all' | 10 | 11 | 12>('all');
  const [chapterFilter, setChapterFilter] = useState<string>('all');
  const [tierFilter, setTierFilter] = useState<'all' | 'core' | 'advanced' | 'extension' | 'favorites'>('all');
  const [query, setQuery] = useState('');
  const [selectedFormula, setSelectedFormula] = useState<(Formula & { isFavorite?: boolean }) | null>(() =>
    initialFormulaId ? formulas.find((f) => f.id === initialFormulaId) ?? null : null
  );
  const [calcOpenId, setCalcOpenId] = useState<string | null>(null);
  const [calcInputs, setCalcInputs] = useState<Record<string, string>>({});
  const [calcResult, setCalcResult] = useState<ReturnType<typeof FORMULA_CALCULATORS[string]['solve']> | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  React.useEffect(() => {
    if (initialFormulaId) {
      const found = formulas.find((f) => f.id === initialFormulaId);
      if (found) setSelectedFormula(found);
    }
  }, [initialFormulaId, formulas]);

  const visibleChapters = useMemo(
    () => chapters.filter((c) => gradeTab === 'all' || c.grade === gradeTab),
    [chapters, gradeTab]
  );

  const filtered = useMemo(() => {
    return formulas.filter((f) => {
      if (gradeTab !== 'all' && f.grade !== gradeTab) return false;
      if (chapterFilter !== 'all' && f.chapterId !== chapterFilter) return false;
      if (tierFilter === 'favorites' && !f.isFavorite) return false;
      if (tierFilter !== 'all' && tierFilter !== 'favorites' && f.tier !== tierFilter) return false;
      if (query.trim()) {
        const q = query.toLowerCase();
        const hay = `${f.nameVi} ${f.nameEn} ${f.topicVi} ${f.latex} ${f.meaningVi} ${f.conditionsVi}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [formulas, gradeTab, chapterFilter, tierFilter, query]);

  const handleToggleFavorite = async (formulaId: string) => {
    try {
      await apiFetch(`/api/formulas/${formulaId}/favorite`, { method: 'POST' });
      soundEngine.play('click');
      onRefreshData();
    } catch (err: any) {
      onToast(err.message, 'error');
    }
  };

  const handleCopyLatex = (formula: Formula) => {
    navigator.clipboard?.writeText(formula.latex).catch(() => {});
    setCopiedId(formula.id);
    soundEngine.play('click');
    setTimeout(() => setCopiedId(null), 1500);
  };

  const openCalculator = (calculatorId: string) => {
    setCalcOpenId(calculatorId);
    setCalcInputs({});
    setCalcResult(null);
    soundEngine.play('click');
  };

  const runCalculator = () => {
    if (!calcOpenId || !FORMULA_CALCULATORS[calcOpenId]) return;
    const def = FORMULA_CALCULATORS[calcOpenId];
    const parsed: Record<string, number | null> = {};
    for (const f of def.fields) {
      const raw = (calcInputs[f.key] ?? '').trim().replace(',', '.');
      if (raw === '') {
        parsed[f.key] = null;
      } else {
        const num = Number(raw);
        if (!Number.isFinite(num)) {
          setCalcResult({ ok: false, errorVi: `Giá trị của ${f.symbol} không phải là số hợp lệ.` });
          soundEngine.play('error');
          return;
        }
        parsed[f.key] = num;
      }
    }
    const res = def.solve(parsed);
    setCalcResult(res);
    soundEngine.play(res.ok ? 'success' : 'error');
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#0878D1] dark:text-cyan-400 tracking-wide uppercase">
              Physics Formula Handbook
            </p>
            <h2 className="font-display text-2xl font-bold text-[#172B45] dark:text-white mt-0.5">
              Sổ tay công thức Vật lý THPT (Lớp 10 – 11 – 12)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Hiển thị chuẩn toán học KaTeX · Kèm điều kiện áp dụng, đơn vị SI, ví dụ mẫu và Máy tính công thức
            </p>
          </div>

          <div className="flex items-center gap-2 no-print">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold"
            >
              <Printer className="w-4 h-4" />
              <span>In / Xuất PDF</span>
            </button>
          </div>
        </div>

        {/* Grade Tabs + Quick Formula Search */}
        <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
          <div className="lg:col-span-4 flex flex-wrap gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            {[
              { id: 'all', label: 'Tất cả' },
              { id: 10, label: 'Lớp 10' },
              { id: 11, label: 'Lớp 11' },
              { id: 12, label: 'Lớp 12' },
            ].map((tab) => (
              <button
                key={String(tab.id)}
                type="button"
                onClick={() => {
                  setGradeTab(tab.id as any);
                  setChapterFilter('all');
                }}
                className={`flex-1 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  gradeTab === tab.id
                    ? 'bg-white dark:bg-slate-900 text-[#0878D1] shadow-sm'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="lg:col-span-4 relative min-w-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm nhanh: con lắc, động lượng, Ohm, phóng xạ..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
            />
          </div>

          <div className="lg:col-span-4 grid grid-cols-2 gap-2 min-w-0">
            <select
              aria-label="Lọc chương"
              value={chapterFilter}
              onChange={(e) => setChapterFilter(e.target.value)}
              className="w-full min-w-0 truncate px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
            >
              <option value="all">Mọi chương</option>
              {visibleChapters.map((c) => (
                <option key={c.id} value={c.id}>
                  Lớp {c.grade}: {c.titleVi}
                </option>
              ))}
            </select>
            <select
              aria-label="Lọc nhóm"
              value={tierFilter}
              onChange={(e) => setTierFilter(e.target.value as any)}
              className="w-full min-w-0 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
            >
              <option value="all">Tất cả mức</option>
              <option value="core">Trọng tâm</option>
              <option value="advanced">Nâng cao</option>
              <option value="extension">Mở rộng</option>
              <option value="favorites">Yêu thích</option>
            </select>
          </div>
        </div>
      </div>

      {/* Formula Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-10 text-center text-sm text-slate-500">
          Không tìm thấy công thức phù hợp với từ khóa hoặc bộ lọc hiện tại.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((f) => (
            <div
              key={f.id}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between hover:border-[#0878D1]/50 transition-colors min-w-0"
            >
              <div className="min-w-0">
                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 mb-1.5">
                  <span className="truncate">
                    Lớp {f.grade} · {f.topicVi} ·{' '}
                    {f.tier === 'core' ? 'Trọng tâm' : f.tier === 'advanced' ? 'Nâng cao' : 'Mở rộng'}
                  </span>
                  <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium whitespace-nowrap shrink-0">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    {f.verificationStatus === 'verified' ? 'Đã kiểm duyệt' : 'Chờ kiểm duyệt'}
                  </span>
                </div>

                <h3 className="font-display text-base font-bold text-[#172B45] dark:text-white">{f.nameVi}</h3>

                <div className="my-3 px-2.5 py-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700 text-center overflow-x-auto text-xs sm:text-sm">
                  <MathFormula latex={f.latex} displayMode />
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">{f.meaningVi}</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 line-clamp-2">
                  <strong>Điều kiện:</strong> {f.conditionsVi}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-200/70 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 no-print">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label={`Yêu thích ${f.nameVi}`}
                    onClick={() => handleToggleFavorite(f.id)}
                    className={`p-1.5 rounded-lg border text-xs ${
                      f.isFavorite
                        ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/30 text-amber-500'
                        : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <Bookmark className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Sao chép LaTeX ${f.nameVi}`}
                    onClick={() => handleCopyLatex(f)}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-800"
                  >
                    {copiedId === f.id ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                  {f.calculatorId && FORMULA_CALCULATORS[f.calculatorId] && (
                    <button
                      type="button"
                      onClick={() => openCalculator(f.calculatorId!)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#12B8D5]/10 text-[#0878D1] dark:text-cyan-300 text-xs font-semibold hover:bg-[#12B8D5]/20"
                    >
                      <Calculator className="w-3.5 h-3.5" />
                      <span>Máy tính</span>
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.play('click');
                    setSelectedFormula(f);
                  }}
                  className="text-xs font-semibold text-[#0878D1] dark:text-cyan-400 hover:underline"
                >
                  Xem chi tiết →
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Detailed Formula Modal (All 12 fields) */}
      {selectedFormula && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 md:p-8 space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
              <div>
                <div className="text-xs text-slate-500">
                  Lớp {selectedFormula.grade} · {selectedFormula.topicVi} · Bộ sách:{' '}
                  {selectedFormula.textbooks.map((tb: TextbookSeries) => tb.toUpperCase()).join(', ')}
                </div>
                <h3 className="font-display text-xl font-bold text-[#172B45] dark:text-white mt-1">
                  {selectedFormula.nameVi}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Đóng chi tiết công thức"
                onClick={() => setSelectedFormula(null)}
                className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-center">
              <MathFormula latex={selectedFormula.latex} displayMode className="text-lg" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div className="space-y-2">
                <h4 className="font-bold text-[#123B64] dark:text-sky-300">Ý nghĩa vật lý</h4>
                <p className="text-slate-700 dark:text-slate-300 text-xs leading-relaxed">{selectedFormula.meaningVi}</p>

                <h4 className="font-bold text-[#123B64] dark:text-sky-300 pt-2">Các đại lượng & Đơn vị SI</h4>
                <ul className="space-y-1 text-xs">
                  {selectedFormula.variables.map((v, i) => (
                    <li key={i} className="flex items-center gap-2">
                      <MathFormula latex={v.symbol} className="font-semibold text-[#0878D1] dark:text-cyan-300" />
                      <span>: {v.nameVi} {v.unit ? `(${v.unit})` : ''}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2 text-xs">
                <h4 className="font-bold text-sm text-[#123B64] dark:text-sky-300">Điều kiện áp dụng</h4>
                <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{selectedFormula.conditionsVi}</p>

                <h4 className="font-bold text-sm text-[#123B64] dark:text-sky-300 pt-2">Trường hợp đặc biệt</h4>
                <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{selectedFormula.specialCasesVi}</p>

                {selectedFormula.transformations.length > 0 && (
                  <>
                    <h4 className="font-bold text-sm text-[#123B64] dark:text-sky-300 pt-2">Công thức biến đổi</h4>
                    <div className="flex flex-wrap gap-3">
                      {selectedFormula.transformations.map((tr, i) => (
                        <div key={i} className="px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800">
                          <MathFormula latex={tr} />
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-900 text-xs space-y-1.5">
              <div>
                <strong>Ví dụ minh họa:</strong> {selectedFormula.exampleVi}
              </div>
              <div>
                <strong>Lỗi thường gặp:</strong> {selectedFormula.commonErrorsVi}
              </div>
              <div>
                <strong>Mẹo ghi nhớ:</strong> {selectedFormula.memoryTipVi}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div className="flex flex-wrap gap-2">
                {selectedFormula.calculatorId && FORMULA_CALCULATORS[selectedFormula.calculatorId] && (
                  <button
                    type="button"
                    onClick={() => {
                      const cid = selectedFormula.calculatorId!;
                      setSelectedFormula(null);
                      openCalculator(cid);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0878D1] text-white text-xs font-semibold"
                  >
                    <Calculator className="w-4 h-4" />
                    <span>Mở Máy tính công thức</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const prompt = `Hãy giải thích chi tiết công thức "${selectedFormula.nameVi}" (${selectedFormula.latex}), điều kiện áp dụng và cho 1 ví dụ giải từng bước.`;
                    setSelectedFormula(null);
                    onNavigate('ai_tutor', { initialPrompt: prompt, mode: 'qa' });
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Bot className="w-4 h-4 text-violet-500" />
                  <span>Giải thích bằng AI</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => setSelectedFormula(null)}
                className="px-4 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Formula Calculator Modal */}
      {calcOpenId && FORMULA_CALCULATORS[calcOpenId] && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-xl w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Calculator className="w-5 h-5 text-[#0878D1]" />
                <h3 className="font-display text-lg font-bold">
                  Máy tính: {FORMULA_CALCULATORS[calcOpenId].formulaNameVi}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Đóng máy tính"
                onClick={() => setCalcOpenId(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 text-center">
              <MathFormula latex={FORMULA_CALCULATORS[calcOpenId].latex} displayMode />
            </div>

            <p className="text-xs text-slate-500">
              Nhập các đại lượng đã biết theo đơn vị SI và để trống 1 đại lượng cần tính.
            </p>

            <div className="space-y-3">
              {FORMULA_CALCULATORS[calcOpenId].fields.map((field) => (
                <div key={field.key} className="grid grid-cols-12 gap-2 items-center">
                  <label htmlFor={`calc-${field.key}`} className="col-span-5 text-xs font-semibold">
                    {field.symbol} – {field.labelVi} ({field.unit || 'hệ số'})
                  </label>
                  <input
                    id={`calc-${field.key}`}
                    type="text"
                    value={calcInputs[field.key] ?? ''}
                    onChange={(e) => setCalcInputs({ ...calcInputs, [field.key]: e.target.value })}
                    placeholder={field.placeholder}
                    className="col-span-7 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-mono"
                  />
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setCalcInputs({});
                  setCalcResult(null);
                }}
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
              >
                Xóa nhập
              </button>
              <button
                type="button"
                onClick={runCalculator}
                className="px-4 py-2 rounded-lg bg-[#0878D1] hover:bg-[#123B64] text-white text-xs font-semibold"
              >
                Tính kết quả
              </button>
            </div>

            {calcResult && (
              <div
                className={`p-4 rounded-xl border text-xs space-y-1.5 ${
                  calcResult.ok
                    ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900'
                    : 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-900 text-red-700 dark:text-red-300'
                }`}
              >
                {!calcResult.ok ? (
                  <p className="font-semibold">{calcResult.errorVi}</p>
                ) : (
                  <>
                    <div className="text-sm font-bold text-emerald-700 dark:text-emerald-300">
                      {calcResult.targetSymbol} ({calcResult.targetLabelVi}) = {calcResult.formattedValue}
                    </div>
                    {calcResult.stepsVi?.map((st, idx) => (
                      <div key={idx} className="text-slate-700 dark:text-slate-200">
                        {st}
                      </div>
                    ))}
                    {calcResult.warningVi && (
                      <div className="text-amber-700 dark:text-amber-300 font-medium pt-1">{calcResult.warningVi}</div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
