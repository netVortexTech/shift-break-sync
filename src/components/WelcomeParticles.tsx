import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

/**
 * Brand-coloured particle burst + short greeting shown when someone enters the site.
 * Plays once per browser session per area ("site" for employees, "admin" for supervisors),
 * never blocks clicks, and is skipped for people who prefer reduced motion.
 */

type Area = 'site' | 'admin';

const COLORS = ['#99E401', '#B6F23C', '#497A00', '#FFFFFF', '#26292E', '#E53935'];
const DURATION_MS = 2600;

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rot: number;
  vr: number;
  shape: 0 | 1 | 2;
};

function prefersReducedMotion() {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

function markShown(key: string) {
  try {
    if (sessionStorage.getItem(key)) return false;
    sessionStorage.setItem(key, '1');
  } catch {
    // storage unavailable (private mode etc.) — still show it once for this page view
  }
  return true;
}

export function WelcomeParticles({ area }: { area: Area }) {
  const [runId, setRunId] = useState<number | null>(null);

  useEffect(() => {
    if (prefersReducedMotion()) return;
    if (!markShown(`bp-welcome-${area}`)) return;
    setRunId(Date.now());
  }, [area]);

  return (
    <AnimatePresence>
      {runId !== null && <ParticleBurst key={runId} area={area} onDone={() => setRunId(null)} />}
    </AnimatePresence>
  );
}

function ParticleBurst({ area, onDone }: { area: Area; onDone: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.scale(dpr, dpr);

    const small = w < 640;
    const particles: Particle[] = [];
    const make = (x: number, y: number, angle: number, speed: number, i: number) => ({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: 5 + Math.random() * 6,
      color: COLORS[i % COLORS.length],
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.3,
      shape: (i % 3) as 0 | 1 | 2,
    });

    // Centre burst
    const centre = small ? 70 : 120;
    for (let i = 0; i < centre; i++) {
      particles.push(make(w / 2, h * 0.4, Math.random() * Math.PI * 2, 4 + Math.random() * 9, i));
    }
    // Two side "cannons" from the bottom corners
    const side = small ? 30 : 55;
    for (let i = 0; i < side; i++) {
      particles.push(make(-10, h * 0.95, -Math.PI / 3 + (Math.random() - 0.5) * 0.6, 12 + Math.random() * 10, i));
      particles.push(make(w + 10, h * 0.95, (-2 * Math.PI) / 3 + (Math.random() - 0.5) * 0.6, 12 + Math.random() * 10, i + 1));
    }

    let raf = 0;
    const start = performance.now();
    let last = start;

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 16.67, 3);
      last = now;
      const t = (now - start) / DURATION_MS;
      const alpha = t < 0.55 ? 1 : Math.max(0, 1 - (t - 0.55) / 0.45);

      ctx.clearRect(0, 0, w, h);
      for (const p of particles) {
        p.vx *= 0.985;
        p.vy = p.vy * 0.985 + 0.28 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        if (p.shape === 0) {
          ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
        } else if (p.shape === 1) {
          ctx.rect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        } else {
          ctx.moveTo(0, -p.size / 2);
          ctx.lineTo(p.size / 2, 0);
          ctx.lineTo(0, p.size / 2);
          ctx.lineTo(-p.size / 2, 0);
          ctx.closePath();
        }
        ctx.fill();
        if (p.color === '#FFFFFF') {
          ctx.strokeStyle = 'rgba(38, 41, 46, 0.35)';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
        ctx.restore();
      }

      if (t < 1) raf = requestAnimationFrame(tick);
      else doneRef.current();
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <motion.div
      className="fixed inset-0 z-[100] pointer-events-none"
      aria-hidden="true"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
    >
      <canvas ref={canvasRef} className="absolute inset-0" />
      <div className="absolute inset-x-0 top-[34%] flex justify-center px-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.85, y: 12 }}
          animate={{ opacity: [0, 1, 1, 0], scale: [0.85, 1, 1, 0.97], y: [12, 0, 0, -8] }}
          transition={{ duration: 2.3, times: [0, 0.18, 0.78, 1], ease: 'easeOut' }}
          className="flex items-center gap-3 rounded-2xl bg-header text-header-foreground px-5 py-3 shadow-2xl ring-2 ring-primary/60"
        >
          <img src="/betpawa-logo.svg" alt="" className="w-11 h-11 shrink-0" />
          <div>
            <p className="font-heading font-bold leading-tight">
              {area === 'admin' ? 'Welcome back, Supervisor' : 'Welcome to Lunch Break Scheduler'}
            </p>
            <p className="text-xs text-header-foreground/70">
              {area === 'admin' ? 'Your dashboard is ready' : 'Book your lunch break in a few taps'}
            </p>
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}
