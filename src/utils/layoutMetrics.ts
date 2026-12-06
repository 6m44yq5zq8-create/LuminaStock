export const SIDEBAR_MIN_PX = 188;
export const SIDEBAR_MAX_PX = 460;
export const SPLITTER_WIDTH_PX = 10;
export const INLINE_SIDEBAR_BREAKPOINT = 900;
export const SHORT_VIEWPORT_HEIGHT = 680;

export type SidebarDensity = 'compact' | 'standard' | 'wide';
export type ChartDensity = 'compact' | 'medium' | 'spacious';

export interface WorkspaceLayoutParams {
  viewportWidth: number;
  viewportHeight: number;
  sidebarOpen: boolean;
  sidebarRatio?: number;
  rightPanelOpen: boolean;
  isChartExpanded: boolean;
}

export interface WorkspaceLayoutMetrics {
  outerPaddingX: number;
  contentWidth: number;
  isCompactScreen: boolean;
  isShortViewport: boolean;
  minSidebarPx: number;
  minMainPx: number;
  maxSidebarPx: number;
  defaultSidebarPx: number;
  sidebarWidthPx: number;
  inlineSidebarVisible: boolean;
  mainWidthPx: number;
  isRightDrawerOverlay: boolean;
  rightDrawerWidthPx: number;
  effectiveChartWidthPx: number;
  sidebarDensity: SidebarDensity;
  chartDensity: ChartDensity;
  sidebarRatioPct: number;
  mainRatioPct: number;
}

function clampNum(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function clampSidebarRatio(
  pixelWidth: number,
  contentWidth: number,
  minPx: number,
  maxPx: number
): number {
  const safeContent = Math.max(1, contentWidth);
  const clampedPx = clampNum(pixelWidth, minPx, Math.max(minPx, maxPx));
  return Number((clampedPx / safeContent).toFixed(4));
}

export function computeWorkspaceLayout(
  params: WorkspaceLayoutParams
): WorkspaceLayoutMetrics {
  const viewportWidth = Math.max(360, params.viewportWidth);
  const viewportHeight = Math.max(320, params.viewportHeight);
  const outerPaddingX = viewportWidth >= 640 ? 32 : 24;
  const contentWidth = Math.max(320, viewportWidth - outerPaddingX);

  const isCompactScreen = viewportWidth < INLINE_SIDEBAR_BREAKPOINT;
  const isShortViewport = viewportHeight <= SHORT_VIEWPORT_HEIGHT;

  const minSidebarPx = SIDEBAR_MIN_PX;
  const minMainPx = viewportWidth >= 1240 ? 520 : viewportWidth >= 1000 ? 440 : 390;
  const maxSidebarPx = Math.max(
    minSidebarPx,
    Math.min(
      SIDEBAR_MAX_PX,
      Math.floor(contentWidth * 0.44),
      contentWidth - minMainPx - SPLITTER_WIDTH_PX
    )
  );

  const defaultSidebarPx =
    viewportWidth >= 1480 ? 304 : viewportWidth >= 1200 ? 276 : 236;

  const rawSidebarPx =
    typeof params.sidebarRatio === 'number' && Number.isFinite(params.sidebarRatio)
      ? Math.round(contentWidth * params.sidebarRatio)
      : defaultSidebarPx;

  const sidebarWidthPx = clampNum(rawSidebarPx, minSidebarPx, maxSidebarPx);
  const inlineSidebarVisible = !params.isChartExpanded && !isCompactScreen && params.sidebarOpen;

  const mainWidthPx = Math.max(
    300,
    contentWidth - (inlineSidebarVisible ? sidebarWidthPx + SPLITTER_WIDTH_PX : 0)
  );

  const isRightDrawerOverlay = mainWidthPx < 860;
  const rightDrawerWidthPx = isRightDrawerOverlay
    ? Math.min(316, Math.round(mainWidthPx * 0.9))
    : clampNum(Math.round(mainWidthPx * 0.28), 276, 330);

  const effectiveChartWidthPx =
    params.rightPanelOpen && !isRightDrawerOverlay && !params.isChartExpanded
      ? Math.max(300, mainWidthPx - rightDrawerWidthPx - 12)
      : mainWidthPx;

  const sidebarDensity: SidebarDensity =
    sidebarWidthPx < 236 ? 'compact' : sidebarWidthPx >= 340 ? 'wide' : 'standard';

  const chartDensity: ChartDensity =
    effectiveChartWidthPx < 620
      ? 'compact'
      : effectiveChartWidthPx >= 1020
      ? 'spacious'
      : 'medium';

  const sidebarRatioPct = Math.round((sidebarWidthPx / Math.max(1, contentWidth)) * 100);
  const mainRatioPct = 100 - sidebarRatioPct;

  return {
    outerPaddingX,
    contentWidth,
    isCompactScreen,
    isShortViewport,
    minSidebarPx,
    minMainPx,
    maxSidebarPx,
    defaultSidebarPx,
    sidebarWidthPx,
    inlineSidebarVisible,
    mainWidthPx,
    isRightDrawerOverlay,
    rightDrawerWidthPx,
    effectiveChartWidthPx,
    sidebarDensity,
    chartDensity,
    sidebarRatioPct,
    mainRatioPct,
  };
}
