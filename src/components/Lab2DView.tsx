import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Save,
  Search,
  StepForward,
} from 'lucide-react';
import { LAB_EXPERIMENTS, LAB_GROUPS, LabDefinition } from '../physics/labSimulations';
import { MathFormula } from './MathText';
import { apiFetch } from '../utils/api';
import { soundEngine } from '../utils/soundEngine';
import { NavSection } from '../types';

interface Lab2DViewProps {
  onNavigate: (section: NavSection, payload?: any) => void;
  onRefreshData: () => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

export const Lab2DView: React.FC<Lab2DViewProps> = ({ onNavigate, onRefreshData, onToast }) => {
  const [selectedId, setSelectedId] = useState<string>('lab_spring_pendulum');
  const [gradeFilter, setGradeFilter] = useState<'all' | 10 | 11 | 12>('all');
  const [search, setSearch] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [historyList, setHistoryList] = useState<any[]>([]);

  const activeLab: LabDefinition = useMemo(
    () => LAB_EXPERIMENTS.find((e) => e.id === selectedId) || LAB_EXPERIMENTS[0],
    [selectedId]
  );

  const [params, setParams] = useState<Record<string, number>>(() => {
    const init: Record<string, number> = {};
    for (const p of activeLab.params) init[p.key] = p.defaultValue;
    return init;
  });

  const [isRunning, setIsRunning] = useState(false);
  const [simTime, setSimTime] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [quizChoice, setQuizChoice] = useState<number | null>(null);
  const [quizChecked, setQuizChecked] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const paramsRef = useRef(params);
  paramsRef.current = params;
  const simTimeRef = useRef(simTime);
  simTimeRef.current = simTime;
  const runningRef = useRef(isRunning);
  runningRef.current = isRunning;

  useEffect(() => {
    apiFetch<{ history: any[]; favorites: string[] }>('/api/lab/history')
      .then((d) => {
        setFavorites(d.favorites || []);
        setHistoryList(d.history || []);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const next: Record<string, number> = {};
    for (const p of activeLab.params) next[p.key] = p.defaultValue;
    setParams(next);
    setSimTime(0);
    setIsRunning(false);
    setQuizChoice(null);
    setQuizChecked(false);
  }, [activeLab.id]);

  // Animation loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      if (runningRef.current) {
        const nextT = simTimeRef.current + dt;
        simTimeRef.current = nextT;
        setSimTime(nextT);
      }
      drawLabCanvas(canvasRef.current, activeLab, paramsRef.current, simTimeRef.current);
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [activeLab]);

  const filteredLabs = useMemo(() => {
    return LAB_EXPERIMENTS.filter((e) => {
      if (gradeFilter !== 'all' && e.grade !== gradeFilter) return false;
      if (favoritesOnly && !favorites.includes(e.id)) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        if (!e.titleVi.toLowerCase().includes(q) && !e.summaryVi.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [gradeFilter, favoritesOnly, favorites, search]);

  const liveMetrics = useMemo(() => activeLab.computeMetrics(params, simTime), [activeLab, params, simTime]);
  const liveObservation = useMemo(() => activeLab.getObservationVi(params, simTime), [activeLab, params, simTime]);

  const handleStart = async () => {
    soundEngine.play('labStart');
    setIsRunning(true);
    try {
      const res = await apiFetch<{ xpAdded?: number }>('/api/lab/run', {
        method: 'POST',
        body: JSON.stringify({ experimentId: activeLab.id, params, results: liveMetrics }),
      });
      if (res.xpAdded) {
        soundEngine.play('xp');
        onToast(`Bắt đầu thí nghiệm ${activeLab.titleVi}! +${res.xpAdded} XP`);
      }
      onRefreshData();
      const hist = await apiFetch<{ history: any[]; favorites: string[] }>('/api/lab/history');
      setHistoryList(hist.history || []);
    } catch {
      // ignore if guest
    }
  };

  const handlePause = () => {
    soundEngine.play('labPause');
    setIsRunning(false);
  };

  const handleReset = () => {
    soundEngine.play('labReset');
    setIsRunning(false);
    setSimTime(0);
    simTimeRef.current = 0;
  };

  const handleStep = () => {
    soundEngine.play('click');
    setIsRunning(false);
    const nextT = simTime + 0.05;
    simTimeRef.current = nextT;
    setSimTime(nextT);
  };

  const handleToggleFullscreen = () => {
    if (!stageRef.current) return;
    if (!document.fullscreenElement) {
      stageRef.current.requestFullscreen?.().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen?.().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  const handleToggleFavorite = async () => {
    try {
      const res = await apiFetch<{ isFavorite: boolean }>(`/api/lab/${activeLab.id}/favorite`, { method: 'POST' });
      soundEngine.play('click');
      setFavorites((prev) => (res.isFavorite ? [...prev, activeLab.id] : prev.filter((id) => id !== activeLab.id)));
    } catch (err: any) {
      onToast(err.message, 'error');
    }
  };

  const handleSaveSnapshot = async () => {
    try {
      await apiFetch('/api/lab/run', {
        method: 'POST',
        body: JSON.stringify({ experimentId: activeLab.id, params, results: liveMetrics }),
      });
      soundEngine.play('success');
      onToast('Đã lưu bảng số liệu thí nghiệm để so sánh!');
      const hist = await apiFetch<{ history: any[]; favorites: string[] }>('/api/lab/history');
      setHistoryList(hist.history || []);
    } catch (err: any) {
      onToast(err.message, 'error');
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
      {/* LEFT: 24 Experiments Explorer */}
      <div className="xl:col-span-3 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3 xl:max-h-[82vh] overflow-y-auto">
        <div>
          <h2 className="font-display text-base font-bold text-[#172B45] dark:text-white">
            Phòng thí nghiệm 2D (24 TN)
          </h2>
          <p className="text-[11px] text-slate-500">Chọn dụng cụ & hiện tượng cần khảo sát</p>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm thí nghiệm..."
            className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg">
            {(['all', 10, 11, 12] as const).map((g) => (
              <button
                key={String(g)}
                type="button"
                onClick={() => setGradeFilter(g)}
                className={`px-2 py-1 text-[11px] font-semibold rounded-md whitespace-nowrap ${
                  gradeFilter === g ? 'bg-white dark:bg-slate-900 text-[#0878D1]' : 'text-slate-500'
                }`}
              >
                {g === 'all' ? 'Tất cả' : `L${g}`}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setFavoritesOnly(!favoritesOnly)}
            className={`px-2 py-1 rounded-lg border text-[11px] font-semibold whitespace-nowrap ${
              favoritesOnly ? 'border-amber-400 text-amber-600 bg-amber-50 dark:bg-amber-950/30' : 'border-slate-200 dark:border-slate-700 text-slate-500'
            }`}
          >
            Yêu thích
          </button>
        </div>

        <div className="space-y-3">
          {LAB_GROUPS.map((grp) => {
            const items = filteredLabs.filter((l) => l.group === grp.id);
            if (items.length === 0) return null;
            return (
              <div key={grp.id} className="space-y-1">
                <div className="text-[11px] font-bold text-[#0878D1] dark:text-cyan-400 px-1 pt-1">
                  {grp.titleVi}
                </div>
                {items.map((exp) => (
                  <button
                    key={exp.id}
                    type="button"
                    onClick={() => {
                      soundEngine.play('labConnect');
                      setSelectedId(exp.id);
                    }}
                    className={`w-full text-left px-2.5 py-2 rounded-lg text-xs transition-colors flex items-center justify-between gap-2 ${
                      exp.id === activeLab.id
                        ? 'bg-[#0878D1] text-white font-semibold'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800 text-[#172B45] dark:text-slate-200'
                    }`}
                  >
                    <span className="truncate">
                      {exp.number}. {exp.titleVi}
                    </span>
                    <span className={`text-[10px] font-mono shrink-0 ${exp.id === activeLab.id ? 'text-cyan-200' : 'text-slate-400'}`}>
                      L{exp.grade}
                    </span>
                  </button>
                ))}
              </div>
            );
          })}
        </div>
      </div>

      {/* CENTER: 2D Interactive Simulation Stage + Controls + Live Data */}
      <div
        ref={stageRef}
        className="xl:col-span-6 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 md:p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs text-slate-500">
              Thí nghiệm #{activeLab.number} · Vật lý {activeLab.grade} · t ={' '}
              <span className="font-mono font-bold text-[#0878D1] tabular-nums">{simTime.toFixed(2)} s</span>
            </div>
            <h3 className="font-display text-lg font-bold text-[#172B45] dark:text-white">{activeLab.titleVi}</h3>
          </div>
          <button
            type="button"
            aria-label="Yêu thích thí nghiệm"
            onClick={handleToggleFavorite}
            className={`p-2 rounded-lg border ${
              favorites.includes(activeLab.id)
                ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/30 text-amber-500'
                : 'border-slate-200 dark:border-slate-700 text-slate-500'
            }`}
          >
            <Bookmark className="w-4 h-4" />
          </button>
        </div>

        {/* 2D Canvas Viewport */}
        <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-[#0B1628]">
          <canvas
            ref={canvasRef}
            width={760}
            height={400}
            data-testid="lab-2d-canvas"
            className="w-full h-auto block"
          />
        </div>

        {/* Required Lab Action Buttons: START, PAUSE, RESET, STEP, FULLSCREEN */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleStart}
              disabled={isRunning}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0878D1] hover:bg-[#123B64] text-white text-xs font-bold disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5" />
              <span>START</span>
            </button>
            <button
              type="button"
              onClick={handlePause}
              disabled={!isRunning}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold disabled:opacity-50"
            >
              <Pause className="w-3.5 h-3.5" />
              <span>PAUSE</span>
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>RESET</span>
            </button>
            <button
              type="button"
              onClick={handleStep}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold"
            >
              <StepForward className="w-3.5 h-3.5" />
              <span>STEP</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSaveSnapshot}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Save className="w-3.5 h-3.5 text-[#0878D1]" />
              <span>Lưu lần đo</span>
            </button>
            <button
              type="button"
              onClick={handleToggleFullscreen}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              <span>FULLSCREEN</span>
            </button>
          </div>
        </div>

        {/* Live Calculated Metrics Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {liveMetrics.map((m, idx) => (
            <div
              key={idx}
              className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700"
            >
              <div className="text-[11px] text-slate-500">{m.labelVi}</div>
              <div className="font-mono text-sm font-bold text-[#172B45] dark:text-white tabular-nums mt-0.5">
                {m.symbol ? `${m.symbol} = ` : ''}
                {m.value} {m.unit}
              </div>
            </div>
          ))}
        </div>

        {/* Live Observation */}
        <div className="p-3.5 rounded-xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-900 text-xs text-[#123B64] dark:text-sky-200">
          <strong>Nhận xét vật lý:</strong> {liveObservation}
        </div>
      </div>

      {/* RIGHT: Parameter Sliders, Formula, Guide & Post-Lab Quiz */}
      <div className="xl:col-span-3 space-y-4">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-4">
          <h4 className="font-display text-sm font-bold text-[#172B45] dark:text-white">
            Bảng điều khiển thông số
          </h4>
          <div className="space-y-3.5">
            {activeLab.params.map((p) => (
              <div key={p.key}>
                <div className="flex items-center justify-between text-xs mb-1">
                  <label htmlFor={`param-${p.key}`} className="font-medium text-slate-700 dark:text-slate-300">
                    {p.labelVi}
                  </label>
                  <span className="font-mono font-bold text-[#0878D1] dark:text-cyan-400 tabular-nums">
                    {params[p.key] ?? p.defaultValue} {p.unit}
                  </span>
                </div>
                <input
                  id={`param-${p.key}`}
                  type="range"
                  min={p.min}
                  max={p.max}
                  step={p.step}
                  value={params[p.key] ?? p.defaultValue}
                  onChange={(e) => {
                    soundEngine.play('click');
                    setParams({ ...params, [p.key]: Number(e.target.value) });
                  }}
                  className="w-full accent-[#0878D1] cursor-pointer"
                />
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
            <div className="text-xs font-bold text-slate-500 mb-1.5">Công thức chi phối mô phỏng</div>
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 text-center overflow-x-auto text-xs">
              <MathFormula latex={activeLab.formulaLatex} displayMode />
            </div>
            <button
              type="button"
              onClick={() => onNavigate('formulas', { formulaId: activeLab.formulaId })}
              className="mt-2 text-xs font-semibold text-[#0878D1] hover:underline"
            >
              Xem điều kiện áp dụng trong Sổ tay →
            </button>
          </div>
        </div>

        {/* Guide + Post-Lab Quiz */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
          <h4 className="font-display text-sm font-bold text-[#172B45] dark:text-white">Hướng dẫn thí nghiệm</h4>
          <ul className="list-disc pl-4 space-y-1 text-xs text-slate-600 dark:text-slate-300">
            {activeLab.guideVi.map((g, i) => (
              <li key={i}>{g}</li>
            ))}
          </ul>

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
            <div className="text-xs font-bold text-[#123B64] dark:text-sky-300">Câu hỏi kiểm tra sau thí nghiệm</div>
            <p className="text-xs font-medium">{activeLab.quizQuestion.questionVi}</p>
            <div className="space-y-1.5">
              {activeLab.quizQuestion.options.map((opt, idx) => {
                const chosen = quizChoice === idx;
                const correct = idx === activeLab.quizQuestion.correctIndex;
                let cls = 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800';
                if (quizChecked) {
                  if (correct) cls = 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300';
                  else if (chosen) cls = 'border-red-500 bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300';
                } else if (chosen) {
                  cls = 'border-[#0878D1] bg-[#0878D1]/10';
                }
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => !quizChecked && setQuizChoice(idx)}
                    className={`w-full text-left px-2.5 py-1.5 rounded-lg border text-xs ${cls}`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
            {!quizChecked ? (
              <button
                type="button"
                disabled={quizChoice === null}
                onClick={() => {
                  setQuizChecked(true);
                  soundEngine.play(quizChoice === activeLab.quizQuestion.correctIndex ? 'success' : 'error');
                }}
                className="w-full py-1.5 rounded-lg bg-[#0878D1] text-white text-xs font-semibold disabled:opacity-50"
              >
                Kiểm tra
              </button>
            ) : (
              <p className="text-[11px] text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 p-2 rounded-lg">
                {activeLab.quizQuestion.explanationVi}
              </p>
            )}
          </div>

          {/* Saved comparison runs */}
          {historyList.filter((h) => h.experimentId === activeLab.id).length > 0 && (
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
              <div className="text-xs font-bold text-slate-500 mb-1.5">Lịch sử so sánh lần đo gần đây</div>
              <div className="space-y-1 max-h-28 overflow-y-auto">
                {historyList
                  .filter((h) => h.experimentId === activeLab.id)
                  .slice(0, 4)
                  .map((h) => (
                    <div key={h.id} className="text-[11px] font-mono p-1.5 rounded bg-slate-50 dark:bg-slate-800 flex justify-between">
                      <span>{JSON.stringify(h.params)}</span>
                      <span className="text-[#0878D1]">{h.results?.[0]?.value} {h.results?.[0]?.unit}</span>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ==================== DEDICATED 2D PHYSICS CANVAS RENDERER FOR ALL 24 EXPERIMENTS ====================
function drawLabCanvas(
  canvas: HTMLCanvasElement | null,
  lab: LabDefinition,
  p: Record<string, number>,
  t: number
) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const W = canvas.width;
  const H = canvas.height;

  // Blueprint scientific background
  ctx.fillStyle = '#0B1628';
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
  ctx.lineWidth = 1;
  for (let x = 0; x < W; x += 30) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let y = 0; y < H; y += 30) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  const drawArrow = (x1: number, y1: number, x2: number, y2: number, color: string, label?: string) => {
    const angle = Math.atan2(y2 - y1, x2 - x1);
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - 9 * Math.cos(angle - Math.PI / 6), y2 - 9 * Math.sin(angle - Math.PI / 6));
    ctx.lineTo(x2 - 9 * Math.cos(angle + Math.PI / 6), y2 - 9 * Math.sin(angle + Math.PI / 6));
    ctx.closePath();
    ctx.fill();
    if (label) {
      ctx.font = 'bold 12px "JetBrains Mono", monospace';
      ctx.fillText(label, x2 + 6, y2 - 4);
    }
    ctx.restore();
  };

  // Switch cleanly across all 24 experiments
  switch (lab.id) {
    case 'lab_spring_pendulum': {
      const m = p.m || 0.5;
      const k = p.k || 20;
      const A = p.A || 8;
      const omega = Math.sqrt(k / m);
      const xCm = A * Math.cos(omega * t);
      const eqX = 240;
      const blockX = eqX + xCm * 9;
      const trackY = 135;

      // Wall & floor
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(50, 70);
      ctx.lineTo(50, 170);
      ctx.lineTo(440, 170);
      ctx.stroke();

      // Equilibrium dashed line
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = '#38BDF8';
      ctx.beginPath();
      ctx.moveTo(eqX, 85);
      ctx.lineTo(eqX, 185);
      ctx.stroke();
      ctx.setLineDash([]);

      // Helical spring coils
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      const coils = 14;
      const springLen = blockX - 50;
      ctx.moveTo(50, trackY);
      for (let i = 1; i < coils; i++) {
        const sx = 50 + (i / coils) * springLen;
        const sy = trackY + (i % 2 === 0 ? -12 : 12);
        ctx.lineTo(sx, sy);
      }
      ctx.lineTo(blockX, trackY);
      ctx.stroke();

      // Mass block
      ctx.fillStyle = '#0878D1';
      ctx.fillRect(blockX, trackY - 25, 50, 50);
      ctx.strokeStyle = '#38BDF8';
      ctx.strokeRect(blockX, trackY - 25, 50, 50);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 12px monospace';
      ctx.fillText(`${m}kg`, blockX + 8, trackY + 4);

      // Restoring force vector
      if (Math.abs(xCm) > 0.5) {
        const fDir = -Math.sign(xCm);
        drawArrow(blockX + 25, trackY - 35, blockX + 25 + fDir * Math.min(70, Math.abs(xCm) * 5), trackY - 35, '#FFC857', 'F_kv');
      }

      // Live x(t) graph at bottom
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(50, 215, W - 100, 150);
      ctx.beginPath();
      ctx.strokeStyle = '#12B8D5';
      ctx.lineWidth = 2;
      for (let px = 0; px <= W - 100; px += 3) {
        const gt = Math.max(0, t - 4 + (px / (W - 100)) * 4);
        const gx = A * Math.cos(omega * gt);
        const gy = 290 - (gx / 15) * 60;
        if (px === 0) ctx.moveTo(50 + px, gy);
        else ctx.lineTo(50 + px, gy);
      }
      ctx.stroke();
      ctx.fillStyle = '#94A3B8';
      ctx.font = '12px monospace';
      ctx.fillText(`Đồ thị li độ x(t) · T = ${(2 * Math.PI / omega).toFixed(3)} s`, 60, 235);
      break;
    }

    case 'lab_simple_pendulum': {
      const l = p.l || 1.0;
      const g = p.g || 9.8;
      const alpha0 = p.alpha0 || 8;
      const omega = Math.sqrt(g / l);
      const alphaRad = ((alpha0 * Math.PI) / 180) * Math.cos(omega * t);
      const pivotX = 240;
      const pivotY = 55;
      const pxLen = 90 + l * 65;
      const bobX = pivotX + pxLen * Math.sin(alphaRad);
      const bobY = pivotY + pxLen * Math.cos(alphaRad);

      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(pivotX - 70, pivotY);
      ctx.lineTo(pivotX + 70, pivotY);
      ctx.stroke();

      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)';
      ctx.beginPath();
      ctx.moveTo(pivotX, pivotY);
      ctx.lineTo(pivotX, pivotY + pxLen + 20);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pivotX, pivotY);
      ctx.lineTo(bobX, bobY);
      ctx.stroke();

      ctx.fillStyle = '#FFC857';
      ctx.beginPath();
      ctx.arc(bobX, bobY, 16, 0, Math.PI * 2);
      ctx.fill();

      // Right side α(t) graph
      ctx.strokeStyle = '#334155';
      ctx.strokeRect(430, 80, 290, 220);
      ctx.beginPath();
      ctx.strokeStyle = '#12B8D5';
      ctx.lineWidth = 2;
      for (let i = 0; i <= 290; i += 3) {
        const gt = Math.max(0, t - 4 + (i / 290) * 4);
        const ga = alpha0 * Math.cos(omega * gt);
        const gy = 190 - (ga / 30) * 85;
        if (i === 0) ctx.moveTo(430 + i, gy);
        else ctx.lineTo(430 + i, gy);
      }
      ctx.stroke();
      ctx.fillStyle = '#CBD5E1';
      ctx.font = '12px monospace';
      ctx.fillText(`α(t) | T = ${(2 * Math.PI / omega).toFixed(3)}s`, 445, 102);
      break;
    }

    case 'lab_newton_2': {
      const fms = p.mu * p.m * 9.8;
      const a = Math.max(0, p.F - fms) / p.m;
      const x = ((0.5 * a * t * t) % 18) * 32 + 70;
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(40, 250);
      ctx.lineTo(W - 40, 250);
      ctx.stroke();

      ctx.fillStyle = '#0878D1';
      ctx.fillRect(x, 200, 64, 50);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 12px monospace';
      ctx.fillText(`${p.m} kg`, x + 14, 230);

      drawArrow(x + 64, 225, x + 64 + p.F * 2.2, 225, '#12B8D5', `F=${p.F}N`);
      if (fms > 0.1) drawArrow(x, 240, x - Math.min(80, fms * 2.2), 240, '#EF4444', `F_ms`);
      break;
    }

    case 'lab_friction': {
      const rad = (p.alpha * Math.PI) / 180;
      const baseW = 340;
      const h = baseW * Math.tan(rad);
      const x0 = 120;
      const y0 = 330;
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x0 + baseW, y0);
      ctx.lineTo(x0, y0 - Math.min(240, h));
      ctx.closePath();
      ctx.stroke();

      const slideAcc = Math.max(0, 9.8 * (Math.sin(rad) - p.mu * Math.cos(rad)));
      const dist = Math.min(220, 40 + 0.5 * slideAcc * t * t * 18);
      const bx = x0 + dist * Math.cos(rad);
      const by = y0 - Math.min(240, h) + dist * Math.sin(rad);

      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(rad);
      ctx.fillStyle = '#FFC857';
      ctx.fillRect(-20, -32, 40, 32);
      ctx.restore();

      drawArrow(bx, by - 16, bx, by + 45, '#38BDF8', 'P');
      break;
    }

    case 'lab_energy_conservation': {
      const omega = Math.sqrt(p.g / Math.max(1, p.h0));
      const phase = omega * t;
      const normX = -Math.cos(phase);
      const cx = 300;
      const cy = 120;
      const r = 160;
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();

      const theta = Math.PI / 2 + normX * 1.05;
      const bx = cx + r * Math.cos(theta);
      const by = cy + r * Math.sin(theta);
      ctx.fillStyle = '#12B8D5';
      ctx.beginPath();
      ctx.arc(bx, by, 14, 0, Math.PI * 2);
      ctx.fill();

      // Energy bars
      const total = p.m * p.g * p.h0;
      const hNow = p.h0 * 0.5 * (1 + Math.cos(omega * t));
      const wpRatio = hNow / p.h0;
      const wkRatio = 1 - wpRatio;
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(540, 300 - wkRatio * 180, 45, wkRatio * 180);
      ctx.fillStyle = '#FFC857';
      ctx.fillRect(610, 300 - wpRatio * 180, 45, wpRatio * 180);
      ctx.fillStyle = '#fff';
      ctx.font = '12px monospace';
      ctx.fillText('W_đ', 548, 325);
      ctx.fillText('W_t', 618, 325);
      ctx.fillText(`W = ${total.toFixed(0)} J`, 545, 95);
      break;
    }

    case 'lab_momentum':
    case 'lab_collisions': {
      const collideT = 2.0;
      const v1 = p.v1 || 5;
      const m1 = p.m1 || 2;
      const m2 = p.m2 || 3;
      const v2 = p.v2 ?? 0;
      const e = lab.id === 'lab_momentum' ? 0 : (p.e ?? 1);
      const v1p = ((m1 - e * m2) * v1 + m2 * (1 + e) * v2) / (m1 + m2);
      const v2p = ((m2 - e * m1) * v2 + m1 * (1 + e) * v1) / (m1 + m2);

      const dtC = t % 4.5;
      let x1 = 100 + v1 * 30 * dtC;
      let x2 = 340 + v2 * 30 * dtC;
      const hitAt = 340;
      if (dtC > collideT) {
        const after = dtC - collideT;
        const hitX1 = 100 + v1 * 30 * collideT;
        x1 = hitX1 + v1p * 30 * after;
        x2 = hitX1 + 56 + v2p * 30 * after;
      } else {
        x1 = Math.min(hitAt - 56, 120 + (hitAt - 56 - 120) * (dtC / collideT));
        x2 = hitAt;
      }

      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(40, 240);
      ctx.lineTo(W - 40, 240);
      ctx.stroke();

      ctx.fillStyle = '#0878D1';
      ctx.fillRect(x1, 195, 52, 45);
      ctx.fillStyle = '#FFC857';
      ctx.fillRect(x2, 195, 52, 45);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 11px monospace';
      ctx.fillText(`m₁=${m1}`, x1 + 6, 222);
      ctx.fillStyle = '#0F172A';
      ctx.fillText(`m₂=${m2}`, x2 + 6, 222);
      break;
    }

    case 'lab_circular_motion': {
      const cx = W / 2;
      const cy = H / 2;
      const radPx = 45 + p.R * 24;
      const theta = -p.omega * t;
      const bx = cx + radPx * Math.cos(theta);
      const by = cy + radPx * Math.sin(theta);

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, radPx, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#475569';
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(bx, by);
      ctx.stroke();

      ctx.fillStyle = '#12B8D5';
      ctx.beginPath();
      ctx.arc(bx, by, 12, 0, Math.PI * 2);
      ctx.fill();

      // Tangential velocity & Centripetal force
      const vx = bx + Math.sin(theta) * 55;
      const vy = by - Math.cos(theta) * 55;
      drawArrow(bx, by, vx, vy, '#38BDF8', 'v');
      drawArrow(bx, by, bx + (cx - bx) * 0.45, by + (cy - by) * 0.45, '#FFC857', 'F_ht');
      break;
    }

    case 'lab_mech_wave': {
      const lambda = p.v / p.f;
      const k = (2 * Math.PI) / (lambda * 45);
      const omega = 2 * Math.PI * p.f;
      ctx.strokeStyle = '#334155';
      ctx.beginPath();
      ctx.moveTo(40, H / 2);
      ctx.lineTo(W - 40, H / 2);
      ctx.stroke();

      ctx.beginPath();
      ctx.strokeStyle = '#12B8D5';
      ctx.lineWidth = 3;
      for (let x = 40; x <= W - 40; x += 4) {
        const y = H / 2 - p.A * 9 * Math.sin(omega * t - k * (x - 40));
        if (x === 40) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Highlight oscillating particle
      const px = 220;
      const py = H / 2 - p.A * 9 * Math.sin(omega * t - k * (px - 40));
      ctx.fillStyle = '#FFC857';
      ctx.beginPath();
      ctx.arc(px, py, 7, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'lab_wave_interference': {
      const s1x = W / 2 - p.S1S2 * 9;
      const s2x = W / 2 + p.S1S2 * 9;
      const sy = H / 2;
      const lamPx = p.lambda * 18;
      const phase = (t * p.f * lamPx) % lamPx;

      for (let r = phase; r < 420; r += lamPx) {
        ctx.strokeStyle = 'rgba(18, 184, 213, 0.45)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(s1x, sy, r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
        ctx.beginPath();
        ctx.arc(s2x, sy, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = '#FFC857';
      ctx.beginPath();
      ctx.arc(s1x, sy, 6, 0, Math.PI * 2);
      ctx.arc(s2x, sy, 6, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'lab_ohm_law':
    case 'lab_series_parallel':
    case 'lab_capacitor': {
      // Circuit schematic + live V-I or charging curve
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(90, 90, 260, 200);

      // Battery on left
      ctx.fillStyle = '#0B1628';
      ctx.fillRect(75, 160, 30, 50);
      ctx.strokeStyle = '#FFC857';
      ctx.beginPath();
      ctx.moveTo(72, 175);
      ctx.lineTo(108, 175);
      ctx.moveTo(80, 195);
      ctx.lineTo(100, 195);
      ctx.stroke();

      // Resistor / Capacitor box on top
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(180, 72, 80, 36);
      ctx.strokeStyle = '#12B8D5';
      ctx.strokeRect(180, 72, 80, 36);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 12px monospace';
      ctx.fillText(lab.id === 'lab_capacitor' ? `C=${p.C}μF` : `R=${p.R || p.R1}Ω`, 192, 95);

      // Animated current dots
      const speed = 55;
      for (let i = 0; i < 8; i++) {
        const pos = ((t * speed + i * 110) % 920);
        let dx = 90;
        let dy = 90;
        if (pos < 260) {
          dx = 90 + pos;
          dy = 90;
        } else if (pos < 460) {
          dx = 350;
          dy = 90 + (pos - 260);
        } else if (pos < 720) {
          dx = 350 - (pos - 460);
          dy = 290;
        } else {
          dx = 90;
          dy = 290 - (pos - 720);
        }
        ctx.fillStyle = '#FFC857';
        ctx.beginPath();
        ctx.arc(dx, dy, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Graph on right
      ctx.strokeStyle = '#334155';
      ctx.strokeRect(420, 80, 290, 220);
      ctx.beginPath();
      ctx.strokeStyle = '#12B8D5';
      ctx.lineWidth = 2.5;
      for (let x = 0; x <= 290; x += 4) {
        const ratio = x / 290;
        const y =
          lab.id === 'lab_capacitor'
            ? 290 - 180 * (1 - Math.exp(-(ratio * 6)))
            : 290 - ratio * (180 / Math.max(1, (p.R || 10) / 10));
        if (x === 0) ctx.moveTo(420 + x, y);
        else ctx.lineTo(420 + x, y);
      }
      ctx.stroke();
      ctx.fillStyle = '#CBD5E1';
      ctx.font = '12px monospace';
      ctx.fillText(lab.id === 'lab_capacitor' ? 'Đồ thị u_C(t)' : 'Đường đặc trưng I(U)', 435, 102);
      break;
    }

    case 'lab_electric_field': {
      const q1x = W / 2 - p.d * 4;
      const q2x = W / 2 + p.d * 4;
      const qy = H / 2;
      // Field lines radiating from q1 and q2
      for (let a = 0; a < 12; a++) {
        const ang = (a / 12) * Math.PI * 2;
        drawArrow(q1x, qy, q1x + Math.cos(ang) * 70 * (p.q1 >= 0 ? 1 : -1), qy + Math.sin(ang) * 70 * (p.q1 >= 0 ? 1 : -1), 'rgba(56,189,248,0.6)');
      }
      ctx.fillStyle = p.q1 >= 0 ? '#EF4444' : '#3B82F6';
      ctx.beginPath();
      ctx.arc(q1x, qy, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = p.q2 >= 0 ? '#EF4444' : '#3B82F6';
      ctx.beginPath();
      ctx.arc(q2x, qy, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 12px monospace';
      ctx.fillText(`q₁=${p.q1}`, q1x - 20, qy + 34);
      ctx.fillText(`q₂=${p.q2}`, q2x - 20, qy + 34);
      break;
    }

    case 'lab_heat_transfer': {
      const tEq = (p.m1 * p.T1 + p.m2 * p.T2) / (p.m1 + p.m2);
      const factor = 1 - Math.exp(-t * 0.6);
      const t1 = p.T1 - (p.T1 - tEq) * factor;
      const t2 = p.T2 + (tEq - p.T2) * factor;

      // Beakers
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 3;
      ctx.strokeRect(80, 120, 120, 180);
      ctx.strokeRect(240, 120, 120, 180);
      ctx.fillStyle = 'rgba(239, 68, 68, 0.55)';
      ctx.fillRect(82, 170, 116, 128);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
      ctx.fillRect(242, 170, 116, 128);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 13px monospace';
      ctx.fillText(`${t1.toFixed(1)}°C`, 112, 230);
      ctx.fillText(`${t2.toFixed(1)}°C`, 272, 230);

      // Temperature curve
      ctx.strokeStyle = '#334155';
      ctx.strokeRect(420, 90, 290, 210);
      ctx.fillStyle = '#CBD5E1';
      ctx.font = '12px monospace';
      ctx.fillText(`Nhiệt độ cân bằng t_cb = ${tEq.toFixed(1)}°C`, 435, 115);
      break;
    }

    case 'lab_ideal_gas': {
      const pistonX = 90 + (p.V / 40) * 260;
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 4;
      ctx.strokeRect(70, 90, 320, 210);
      ctx.fillStyle = '#475569';
      ctx.fillRect(pistonX, 92, 16, 206);

      // Bouncing gas particles proportional to temperature speed
      const speed = Math.sqrt(p.T / 300) * 80;
      ctx.fillStyle = '#12B8D5';
      for (let i = 0; i < 24; i++) {
        const px = 85 + ((i * 37 + t * speed * ((i % 3) + 1)) % Math.max(25, pistonX - 95));
        const py = 105 + ((i * 53 + t * speed * ((i % 2) + 1)) % 180);
        ctx.beginPath();
        ctx.arc(px, py, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#fff';
      ctx.font = '12px monospace';
      ctx.fillText(`V = ${p.V} lít · T = ${p.T} K`, 430, 140);
      break;
    }

    case 'lab_magnetic_field_wire':
    case 'lab_magnetic_force':
    case 'lab_em_induction':
    case 'lab_transformer': {
      const cx = 240;
      const cy = H / 2;
      if (lab.id === 'lab_magnetic_field_wire') {
        for (let r = 35; r <= 145; r += 28) {
          ctx.strokeStyle = 'rgba(18, 184, 213, 0.65)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = '#FFC857';
        ctx.beginPath();
        ctx.arc(cx, cy, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 12px monospace';
        ctx.fillText(`I = ${p.I} A`, cx + 16, cy + 4);
      } else if (lab.id === 'lab_em_induction') {
        const magX = 150 + Math.sin(2 * Math.PI * p.freq * t) * 75;
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(magX, 175, 50, 40);
        ctx.fillStyle = '#3B82F6';
        ctx.fillRect(magX + 50, 175, 50, 40);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 13px monospace';
        ctx.fillText('S', magX + 18, 200);
        ctx.fillText('N', magX + 68, 200);
        // Coil
        ctx.strokeStyle = '#FFC857';
        ctx.lineWidth = 3;
        for (let i = 0; i < 6; i++) {
          ctx.beginPath();
          ctx.ellipse(390 + i * 16, 195, 10, 55, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else {
        // Magnetic force / Transformer visualization
        ctx.strokeStyle = '#38BDF8';
        for (let y = 100; y <= 300; y += 40) {
          drawArrow(90, y, 360, y, 'rgba(56,189,248,0.45)');
        }
        ctx.strokeStyle = '#FFC857';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(225, 110);
        ctx.lineTo(225, 290);
        ctx.stroke();
        drawArrow(225, 200, 310, 200, '#10B981', 'F_từ / Cảm ứng');
      }
      break;
    }

    case 'lab_convex_lens':
    case 'lab_concave_lens': {
      const isConvex = lab.id === 'lab_convex_lens';
      const f = isConvex ? p.f : -p.fAbs;
      const scale = 4;
      const ox = W / 2;
      const oy = H / 2;

      // Principal axis
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(30, oy);
      ctx.lineTo(W - 30, oy);
      ctx.stroke();

      // Lens symbol
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ox, oy - 130);
      ctx.lineTo(ox, oy + 130);
      ctx.stroke();

      // Object AB
      const objX = ox - p.d * scale;
      const objH = p.h * 8;
      drawArrow(objX, oy, objX, oy - objH, '#FFC857', 'AB');

      // Focal points
      ctx.fillStyle = '#12B8D5';
      ctx.beginPath();
      ctx.arc(ox - Math.abs(f) * scale, oy, 4, 0, Math.PI * 2);
      ctx.arc(ox + Math.abs(f) * scale, oy, 4, 0, Math.PI * 2);
      ctx.fill();

      // Image A'B'
      if (Math.abs(p.d - f) > 0.1) {
        const dp = (p.d * f) / (p.d - f);
        const k = -dp / p.d;
        const imgX = ox + dp * scale;
        const imgY = oy - objH * k;
        drawArrow(imgX, oy, imgX, imgY, dp > 0 ? '#10B981' : '#A78BFA', "A'B'");

        // 2 principal rays
        ctx.strokeStyle = 'rgba(255, 200, 87, 0.75)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(objX, oy - objH);
        ctx.lineTo(ox, oy - objH);
        ctx.lineTo(imgX, imgY);
        ctx.moveTo(objX, oy - objH);
        ctx.lineTo(imgX, imgY);
        ctx.stroke();
      }
      break;
    }

    case 'lab_refraction': {
      const cx = W / 2;
      const cy = H / 2;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.15)';
      ctx.fillRect(0, cy, W, H / 2);

      // Normal line
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = '#94A3B8';
      ctx.beginPath();
      ctx.moveTo(cx, 30);
      ctx.lineTo(cx, H - 30);
      ctx.stroke();
      ctx.setLineDash([]);

      const iRad = (p.iDeg * Math.PI) / 180;
      const ix = cx - 150 * Math.sin(iRad);
      const iy = cy - 150 * Math.cos(iRad);
      drawArrow(ix, iy, cx, cy, '#FFC857', 'Tia tới');

      const sinR = (p.n1 * Math.sin(iRad)) / p.n2;
      if (sinR >= 1) {
        drawArrow(cx, cy, cx + 150 * Math.sin(iRad), cy - 150 * Math.cos(iRad), '#EF4444', 'Phản xạ toàn phần');
      } else {
        const rRad = Math.asin(sinR);
        drawArrow(cx, cy, cx + 150 * Math.sin(rRad), cy + 150 * Math.cos(rRad), '#12B8D5', 'Tia khúc xạ');
      }
      break;
    }

    case 'lab_radioactive_decay': {
      const cols = 20;
      const rows = 10;
      const total = Math.min(200, p.N0);
      const aliveCount = Math.round(total * Math.pow(2, -t / p.T));
      for (let i = 0; i < total; i++) {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const gx = 70 + col * 16;
        const gy = 95 + row * 20;
        const alive = ((i * 73) % total) < aliveCount;
        ctx.fillStyle = alive ? '#12B8D5' : '#334155';
        ctx.beginPath();
        ctx.arc(gx, gy, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      // Decay curve on right
      ctx.strokeStyle = '#334155';
      ctx.strokeRect(430, 80, 290, 220);
      ctx.beginPath();
      ctx.strokeStyle = '#FFC857';
      ctx.lineWidth = 2.5;
      for (let x = 0; x <= 290; x += 4) {
        const gt = (x / 290) * (p.T * 4);
        const frac = Math.pow(2, -gt / p.T);
        const gy = 290 - frac * 180;
        if (x === 0) ctx.moveTo(430 + x, gy);
        else ctx.lineTo(430 + x, gy);
      }
      ctx.stroke();
      ctx.fillStyle = '#CBD5E1';
      ctx.font = '12px monospace';
      ctx.fillText(`Đường cong N(t) = N₀·2^(-t/T)`, 445, 102);
      break;
    }
  }
}
