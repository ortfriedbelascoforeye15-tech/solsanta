export type EasingFn = (t: number) => number;

export const EASINGS = {
  out3: (t: number): number => 1 - Math.pow(1 - t, 3),
  out4: (t: number): number => 1 - Math.pow(1 - t, 4),
  in2: (t: number): number => t * t,
  io3: (t: number): number =>
    t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
  land: (t: number): number =>
    0.55 * Math.sin((t * Math.PI) / 2) + 0.45 * (1 - Math.pow(1 - t, 3)),
  io2: (t: number): number =>
    t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2,
  in3s: (t: number): number => 1.6 * Math.pow(t, 3) - 0.6 * Math.pow(t, 4),
} as const;

export interface StageMetrics {
  isPortrait: boolean;
  isShortLandscape: boolean;
  frameWidth: number;
  frameHeight: number;
  u: number;
  frameTopUnits: number;
  mainCenterX: number;
  mainBaselineY: number;
  sidekickCenterX: number;
  sidekickBaselineY: number;
}

export function computeStageMetrics(vw: number, vh: number): StageMetrics {
  const safeW = Math.max(1, vw);
  const safeH = Math.max(1, vh);
  const isPortrait = safeH > safeW && safeW <= 1100;
  const isShortLandscape = !isPortrait && safeH <= 500;

  const frameWidth = isPortrait ? 390 : 1440;
  const frameHeight = isPortrait ? 844 : 900;
  const u = Math.min(safeW / frameWidth, safeH / frameHeight);

  const frameTopPx = isPortrait ? 0 : Math.max(0, (safeH - frameHeight * u) / 2);
  const frameTopUnits = frameTopPx / u;

  return {
    isPortrait,
    isShortLandscape,
    frameWidth,
    frameHeight,
    u,
    frameTopUnits,
    mainCenterX: isPortrait ? 240 : 737,
    mainBaselineY: isPortrait ? 600 : 680,
    sidekickCenterX: isPortrait ? 112 : 478,
    sidekickBaselineY: isPortrait ? 550 : 578,
  };
}

export function wrapVariantIndex(current: number, delta: number, count: number): number {
  if (count <= 0) return 0;
  return (((current + delta) % count) + count) % count;
}

export function clampQuantity(value: number, min = 1, max = 3): number {
  return Math.max(min, Math.min(max, Math.round(value)));
}

export interface Point2D {
  x: number;
  y: number;
}

export function evaluateQuadraticBezier(
  start: Point2D,
  control: Point2D,
  end: Point2D,
  t: number
): Point2D {
  const inv = 1 - t;
  return {
    x: inv * inv * start.x + 2 * inv * t * control.x + t * t * end.x,
    y: inv * inv * start.y + 2 * inv * t * control.y + t * t * end.y,
  };
}

export function computeFlyerControlPoint(
  start: Point2D,
  end: Point2D,
  figureHeight: number
): Point2D {
  return {
    x: start.x + (end.x - start.x) * 0.35,
    y: Math.min(start.y, end.y) - figureHeight * 0.35,
  };
}

export function computeDragFigureTransform(dxPx: number, u: number): {
  xUnits: number;
  rotationDeg: number;
} {
  const safeU = Math.max(0.01, u);
  const dxUnits = dxPx / safeU;
  return {
    xUnits: dxUnits * 0.35,
    rotationDeg: dxUnits * 0.012,
  };
}

export interface ActiveTween {
  start: number;
  duration: number;
  ease: EasingFn;
  onUpdate: (eased: number, raw: number) => void;
  resolve: () => void;
}

export class TweenEngine {
  private active = new Set<ActiveTween>();
  private rafId: number | null = null;
  private destroyed = false;

  public tween(
    duration: number,
    onUpdate: (eased: number, raw: number) => void,
    ease: EasingFn = EASINGS.out3
  ): Promise<void> {
    if (this.destroyed || duration <= 0) {
      onUpdate(1, 1);
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      const entry: ActiveTween = {
        start: performance.now(),
        duration,
        ease,
        onUpdate,
        resolve,
      };
      this.active.add(entry);
      this.ensureLoop();
    });
  }

  public wait(ms: number): Promise<void> {
    return new Promise((resolve) => {
      window.setTimeout(resolve, ms);
    });
  }

  public cancelAll(): void {
    for (const t of this.active) {
      t.resolve();
    }
    this.active.clear();
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public destroy(): void {
    this.destroyed = true;
    this.cancelAll();
  }

  private ensureLoop(): void {
    if (this.rafId !== null) return;
    const step = (now: number) => {
      this.rafId = null;
      if (this.destroyed) return;
      const done: ActiveTween[] = [];
      for (const item of this.active) {
        const raw = Math.min(1, Math.max(0, (now - item.start) / item.duration));
        const eased = item.ease(raw);
        item.onUpdate(eased, raw);
        if (raw >= 1) {
          done.push(item);
        }
      }
      for (const item of done) {
        this.active.delete(item);
        item.resolve();
      }
      if (this.active.size > 0) {
        this.rafId = requestAnimationFrame(step);
      }
    };
    this.rafId = requestAnimationFrame(step);
  }
}
