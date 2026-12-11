import React, { useEffect, useRef, useState } from 'react';
import { FastForward } from 'lucide-react';

interface CinematicIntroProps {
  onComplete: (disableFuture?: boolean) => void;
}

export const CinematicIntro: React.FC<CinematicIntroProps> = ({ onComplete }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'symbols' | 'converge' | 'brand'>('symbols');
  const [dontShowAgain, setDontShowAgain] = useState(false);

  useEffect(() => {
    const t1 = setTimeout(() => setPhase('converge'), 1400);
    const t2 = setTimeout(() => setPhase('brand'), 2400);
    const t3 = setTimeout(() => onComplete(dontShowAgain), 4100);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [onComplete, dontShowAgain]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const particles = Array.from({ length: 48 }, (_, i) => ({
      angle: (i / 48) * Math.PI * 2,
      radius: 110 + (i % 5) * 48,
      speed: 0.4 + (i % 4) * 0.15,
      size: 1.5 + (i % 3) * 0.9,
    }));

    const start = performance.now();
    const render = (now: number) => {
      const elapsed = (now - start) / 1000;
      const w = canvas.width;
      const h = canvas.height;
      const cx = w / 2;
      const cy = h / 2;

      ctx.fillStyle = '#081323';
      ctx.fillRect(0, 0, w, h);

      // Subtle radial glow at center
      const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, Math.min(w, h) * 0.45);
      grad.addColorStop(0, 'rgba(18, 184, 213, 0.22)');
      grad.addColorStop(0.5, 'rgba(8, 120, 209, 0.08)');
      grad.addColorStop(1, 'rgba(8, 19, 35, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // 2D Harmonic sine wave lines
      for (let wIdx = 0; wIdx < 2; wIdx++) {
        ctx.beginPath();
        ctx.strokeStyle = wIdx === 0 ? 'rgba(18, 184, 213, 0.45)' : 'rgba(8, 120, 209, 0.35)';
        ctx.lineWidth = 1.6;
        for (let x = 0; x <= w; x += 12) {
          const amp = Math.max(8, 42 - elapsed * 8) * (wIdx === 0 ? 1 : 0.7);
          const y = cy + Math.sin(x * 0.012 + elapsed * 3.2 + wIdx * 1.4) * amp;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      // Magnetic field elliptical loops
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.18)';
      ctx.lineWidth = 1.2;
      for (let r = 1; r <= 3; r++) {
        ctx.beginPath();
        ctx.ellipse(cx, cy, 90 * r, 42 * r, elapsed * 0.3 * (r % 2 === 0 ? 1 : -1), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      // Light particles converging after 1.4s
      const convergeFactor = elapsed > 1.4 ? Math.max(0.12, 1 - (elapsed - 1.4) * 0.65) : 1;
      for (const p of particles) {
        const a = p.angle + elapsed * p.speed;
        const px = cx + Math.cos(a) * p.radius * convergeFactor;
        const py = cy + Math.sin(a) * p.radius * 0.6 * convergeFactor;
        ctx.beginPath();
        ctx.fillStyle = 'rgba(186, 230, 253, 0.85)';
        ctx.arc(px, py, p.size, 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#081323] text-white overflow-hidden select-none"
      data-testid="cinematic-intro"
    >
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />

      {/* Converging Physics Equations */}
      <div className="relative z-10 flex flex-col items-center justify-center px-6 text-center">
        <div
          className={`flex flex-wrap items-center justify-center gap-6 mb-6 transition-all duration-700 ${
            phase === 'symbols'
              ? 'opacity-100 scale-100'
              : phase === 'converge'
              ? 'opacity-60 scale-75 -translate-y-2'
              : 'opacity-0 scale-50 pointer-events-none h-0 mb-0 overflow-hidden'
          }`}
        >
          <span className="font-mono text-lg md:text-2xl text-cyan-300 tracking-wide">F = m · a</span>
          <span className="font-mono text-lg md:text-2xl text-sky-300 tracking-wide">E = m · c²</span>
          <span className="font-mono text-lg md:text-2xl text-amber-300 tracking-wide">T = 2π√(m/k)</span>
        </div>

        {/* PHYSILEARN Emblem & Wordmark */}
        <div
          className={`flex flex-col items-center transition-all duration-700 ${
            phase === 'symbols' ? 'opacity-20 scale-90' : 'opacity-100 scale-100'
          }`}
        >
          <div className="w-24 h-24 rounded-2xl bg-white/95 p-2 shadow-2xl shadow-cyan-500/25 ring-2 ring-cyan-400/50 mb-5 flex items-center justify-center overflow-hidden">
            <img
              src="/src/assets/images/physilearn_emblem_1796227473560.jpg"
              alt="PHYSILEARN Emblem"
              className="w-full h-full object-contain"
              referrerPolicy="no-referrer"
            />
          </div>
          <h1 className="font-display text-4xl md:text-5xl font-extrabold tracking-tight text-white">
            PHYSILEARN
          </h1>
          <p className="mt-2 text-sm md:text-base font-medium tracking-widest uppercase text-cyan-300">
            Physics Learning Hub
          </p>
          <p className="mt-3 text-xs md:text-sm text-slate-300 max-w-md">
            Learn Physics Smarter · Think Scientifically
          </p>
        </div>
      </div>

      {/* Bottom controls */}
      <div className="absolute bottom-8 inset-x-0 z-20 flex flex-col sm:flex-row items-center justify-center gap-4 px-6">
        <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={dontShowAgain}
            onChange={(e) => setDontShowAgain(e.target.checked)}
            className="rounded border-slate-600 bg-slate-800 text-[#0878D1] focus:ring-[#12B8D5]"
          />
          <span>Không hiển thị lại intro</span>
        </label>

        <button
          type="button"
          onClick={() => onComplete(dontShowAgain)}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-sm font-medium text-white transition-colors whitespace-nowrap"
        >
          <span>Bỏ qua Intro</span>
          <FastForward className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
