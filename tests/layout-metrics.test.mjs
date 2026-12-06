import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const UTIL_DIR = path.join(
  process.env.LUMINASTOCK_TEST_BUILD || path.resolve('.tmp-test-build'),
  'utils'
);

const layoutMetrics = require(path.join(UTIL_DIR, 'layoutMetrics.cjs'));

test('layoutMetrics: desktop 1440x900, HiDPI laptop 1280x680, and compact 680x500 presets', () => {
  const desktop = layoutMetrics.computeWorkspaceLayout({
    viewportWidth: 1440,
    viewportHeight: 900,
    sidebarOpen: true,
    rightPanelOpen: false,
    isChartExpanded: false,
  });
  assert.equal(desktop.isCompactScreen, false);
  assert.equal(desktop.isShortViewport, false);
  assert.equal(desktop.sidebarWidthPx, 276);
  assert.equal(desktop.inlineSidebarVisible, true);
  assert.equal(desktop.sidebarDensity, 'standard');
  assert.equal(desktop.isRightDrawerOverlay, false);

  const laptop = layoutMetrics.computeWorkspaceLayout({
    viewportWidth: 1280,
    viewportHeight: 680,
    sidebarOpen: true,
    rightPanelOpen: true,
    isChartExpanded: false,
  });
  assert.equal(laptop.isCompactScreen, false);
  assert.equal(laptop.isShortViewport, true);
  assert.equal(laptop.sidebarWidthPx, 276);
  assert.equal(laptop.isRightDrawerOverlay, false);
  assert.ok(laptop.effectiveChartWidthPx >= 600);

  const compact = layoutMetrics.computeWorkspaceLayout({
    viewportWidth: 680,
    viewportHeight: 500,
    sidebarOpen: false,
    rightPanelOpen: false,
    isChartExpanded: false,
  });
  assert.equal(compact.isCompactScreen, true);
  assert.equal(compact.isShortViewport, true);
  assert.equal(compact.inlineSidebarVisible, false);
  assert.equal(compact.isRightDrawerOverlay, true);
  assert.equal(compact.mainWidthPx, compact.contentWidth);
});

test('layoutMetrics: adaptive sidebar density and overlay flip when dragged narrow or wide', () => {
  const contentWidth = 1440 - 32; // 1408

  const narrow = layoutMetrics.computeWorkspaceLayout({
    viewportWidth: 1440,
    viewportHeight: 900,
    sidebarOpen: true,
    sidebarRatio: 195 / contentWidth,
    rightPanelOpen: false,
    isChartExpanded: false,
  });
  assert.equal(narrow.sidebarDensity, 'compact');
  assert.ok(narrow.sidebarWidthPx >= layoutMetrics.SIDEBAR_MIN_PX && narrow.sidebarWidthPx < 236);

  const wide = layoutMetrics.computeWorkspaceLayout({
    viewportWidth: 1440,
    viewportHeight: 900,
    sidebarOpen: true,
    sidebarRatio: 420 / contentWidth,
    rightPanelOpen: true,
    isChartExpanded: false,
  });
  assert.equal(wide.sidebarDensity, 'wide');
  assert.ok(wide.sidebarWidthPx >= 410);
  // Wide sidebar at 1440 keeps chart + drawer room or switches drawer cleanly
  assert.equal(wide.sidebarRatioPct + wide.mainRatioPct, 100);

  // On a 1200px viewport, dragging sidebar wide leaves mainWidthPx < 860 so right drawer overlays cleanly
  const laptopWide = layoutMetrics.computeWorkspaceLayout({
    viewportWidth: 1200,
    viewportHeight: 760,
    sidebarOpen: true,
    sidebarRatio: 400 / (1200 - 32),
    rightPanelOpen: true,
    isChartExpanded: false,
  });
  assert.equal(laptopWide.isRightDrawerOverlay, true);
});

test('layoutMetrics: extreme ratio clamping & clampSidebarRatio round-trip integrity', () => {
  const minClamped = layoutMetrics.computeWorkspaceLayout({
    viewportWidth: 1100,
    viewportHeight: 760,
    sidebarOpen: true,
    sidebarRatio: 0.05,
    rightPanelOpen: false,
    isChartExpanded: false,
  });
  assert.equal(minClamped.sidebarWidthPx, layoutMetrics.SIDEBAR_MIN_PX);

  const maxClamped = layoutMetrics.computeWorkspaceLayout({
    viewportWidth: 1100,
    viewportHeight: 760,
    sidebarOpen: true,
    sidebarRatio: 0.9,
    rightPanelOpen: false,
    isChartExpanded: false,
  });
  assert.equal(maxClamped.sidebarWidthPx, maxClamped.maxSidebarPx);
  assert.ok(maxClamped.mainWidthPx >= maxClamped.minMainPx);

  const ratio = layoutMetrics.clampSidebarRatio(360, 1408, 188, 460);
  const resolved = layoutMetrics.computeWorkspaceLayout({
    viewportWidth: 1440,
    viewportHeight: 900,
    sidebarOpen: true,
    sidebarRatio: ratio,
    rightPanelOpen: false,
    isChartExpanded: false,
  });
  assert.ok(Math.abs(resolved.sidebarWidthPx - 360) <= 1);
});
