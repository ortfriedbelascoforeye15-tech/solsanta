import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EASINGS,
  computeStageMetrics,
  wrapVariantIndex,
  clampQuantity,
  evaluateQuadraticBezier,
  computeFlyerControlPoint,
  computeDragFigureTransform,
} from './motionMath';
import { processChromaPixels } from './chromaCutout';

test('all 7 motion easings satisfy boundary conditions [0 -> 0, 1 -> 1]', () => {
  for (const [name, fn] of Object.entries(EASINGS)) {
    assert.ok(Math.abs(fn(0)) < 1e-6, `${name}(0) should be 0`);
    assert.ok(Math.abs(fn(1) - 1) < 1e-6, `${name}(1) should be 1`);
  }
  // land has no overshoot
  assert.ok(EASINGS.land(0.95) <= 1);
  assert.ok(EASINGS.in3s(0.5) > 0 && EASINGS.in3s(0.5) < 0.25);
});

test('computeStageMetrics selects 1440x900 desktop and 390x844 portrait frames accurately', () => {
  const desktop = computeStageMetrics(1440, 900);
  assert.equal(desktop.isPortrait, false);
  assert.equal(desktop.frameWidth, 1440);
  assert.equal(desktop.frameHeight, 900);
  assert.equal(desktop.u, 1);
  assert.equal(desktop.mainCenterX, 737);
  assert.equal(desktop.mainBaselineY, 680);

  const portrait = computeStageMetrics(390, 844);
  assert.equal(portrait.isPortrait, true);
  assert.equal(portrait.frameWidth, 390);
  assert.equal(portrait.frameHeight, 844);
  assert.equal(portrait.u, 1);
  assert.equal(portrait.mainCenterX, 240);
  assert.equal(portrait.mainBaselineY, 600);
});

test('wrapVariantIndex, clampQuantity, drag transform, and flyer Bézier math are exact', () => {
  assert.equal(wrapVariantIndex(0, -1, 3), 2);
  assert.equal(wrapVariantIndex(2, 1, 3), 0);
  assert.equal(clampQuantity(0, 1, 3), 1);
  assert.equal(clampQuantity(8, 1, 3), 3);

  const drag = computeDragFigureTransform(100, 1);
  assert.equal(drag.xUnits, 35);
  assert.ok(Math.abs(drag.rotationDeg - 1.2) < 1e-6);

  const start = { x: 700, y: 400 };
  const end = { x: 1360, y: 48 };
  const ctrl = computeFlyerControlPoint(start, end, 500);
  assert.equal(ctrl.x, 700 + (1360 - 700) * 0.35);
  assert.equal(ctrl.y, 48 - 500 * 0.35);

  const mid = evaluateQuadraticBezier(start, ctrl, end, 0.5);
  assert.ok(mid.x > start.x && mid.x < end.x);
  assert.ok(mid.y < (start.y + end.y) / 2);
});

test('processChromaPixels removes royal-blue border background while preserving crimson subject and bounding box', () => {
  // 5x5 image: border is royal blue (0, 68, 255), center 3x3 is crimson Santa red (190, 30, 42)
  const w = 5;
  const h = 5;
  const buf = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const isCenter = x >= 1 && x <= 3 && y >= 1 && y <= 3;
      if (isCenter) {
        buf[idx] = 190;
        buf[idx + 1] = 30;
        buf[idx + 2] = 42;
        buf[idx + 3] = 255;
      } else {
        buf[idx] = 0;
        buf[idx + 1] = 68;
        buf[idx + 2] = 255;
        buf[idx + 3] = 255;
      }
    }
  }

  const bounds = processChromaPixels(buf, w, h, 'none');
  // Corner pixel must be transparent
  assert.equal(buf[3], 0);
  // Center pixel must remain opaque
  assert.equal(buf[(2 * w + 2) * 4 + 3], 255);
  assert.equal(bounds.minX, 1);
  assert.equal(bounds.maxX, 3);
  assert.equal(bounds.minY, 1);
  assert.equal(bounds.maxY, 3);
});

test('processChromaPixels removes enclosed interior royal-blue pockets while protecting cool white snow pedestal', () => {
  // 5x5: outer border blue, ring of cool-lit white snow (210, 220, 248), single interior blue hole at center (2,2)
  const w = 5;
  const h = 5;
  const buf = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const isBorder = x === 0 || y === 0 || x === 4 || y === 4;
      const isCenterHole = x === 2 && y === 2;
      if (isBorder || isCenterHole) {
        buf[idx] = 0;
        buf[idx + 1] = 68;
        buf[idx + 2] = 255;
        buf[idx + 3] = 255;
      } else {
        // Cool-lit white snow pedestal pixel
        buf[idx] = 210;
        buf[idx + 1] = 220;
        buf[idx + 2] = 248;
        buf[idx + 3] = 255;
      }
    }
  }

  processChromaPixels(buf, w, h, 'none');
  // Interior enclosed blue hole MUST become transparent
  assert.equal(buf[(2 * w + 2) * 4 + 3], 0);
  // White snow pedestal ring MUST remain opaque
  assert.equal(buf[(1 * w + 1) * 4 + 3], 255);
  assert.equal(buf[(3 * w + 3) * 4 + 3], 255);
});
