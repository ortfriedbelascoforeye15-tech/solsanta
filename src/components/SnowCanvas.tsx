import { useEffect, useRef } from 'react';

interface Snowflake {
  x: number;
  y: number;
  r: number;
  speedY: number;
  driftX: number;
  phase: number;
  phaseSpeed: number;
  opacity: number;
}

interface SnowCanvasProps {
  reducedMotion: boolean;
  paused?: boolean;
}

export function SnowCanvas({ reducedMotion, paused = false }: SnowCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;

    const flakes: Snowflake[] = [];
    const flakeCount = width < 768 ? 32 : 56;

    const createFlake = (randomY: boolean): Snowflake => {
      const depth = Math.random();
      return {
        x: Math.random() * width,
        y: randomY ? Math.random() * height : -10,
        r: 1.2 + depth * 2.6,
        speedY: 0.7 + depth * 1.9,
        driftX: (Math.random() - 0.5) * 0.65,
        phase: Math.random() * Math.PI * 2,
        phaseSpeed: 0.016 + Math.random() * 0.025,
        opacity: 0.24 + depth * 0.48,
      };
    };

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width;
      canvas.height = height;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    };

    resize();
    for (let i = 0; i < flakeCount; i++) {
      flakes.push(createFlake(true));
    }

    const drawFrame = (animate: boolean) => {
      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        if (animate) {
          f.phase += f.phaseSpeed;
          f.y += f.speedY;
          f.x += f.driftX + Math.sin(f.phase) * 0.55;
          if (f.y > height + 10) {
            f.y = -10;
            f.x = Math.random() * width;
          }
          if (f.x < -10) f.x = width + 10;
          if (f.x > width + 10) f.x = -10;
        }

        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 252, 250, ${f.opacity.toFixed(3)})`;
        ctx.fill();
      }
    };

    drawFrame(false);

    if (reducedMotion) {
      window.addEventListener('resize', resize);
      return () => window.removeEventListener('resize', resize);
    }

    // Smooth ~30fps snowfall to keep main thread & software compositors responsive
    let rafId = 0;
    let lastTime = 0;
    const loop = (now: number) => {
      rafId = requestAnimationFrame(loop);
      if (pausedRef.current) return;
      if (now - lastTime < 33) return;
      lastTime = now;
      drawFrame(true);
    };
    rafId = requestAnimationFrame(loop);
    window.addEventListener('resize', resize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      data-testid="snow-canvas"
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none"
      style={{ zIndex: 2 }}
    />
  );
}
