import { create } from 'zustand';
import { window as nw } from '@neutralinojs/lib';

const STORAGE_KEY = 'devbox.ui.v1';

export const ZOOM_OPTIONS = [90, 100, 110, 125] as const;
export type ZoomPercent = (typeof ZOOM_OPTIONS)[number];

interface UiState {
  zoom: ZoomPercent;
  alwaysOnTop: boolean;
  setZoom: (zoom: ZoomPercent) => void;
  toggleAlwaysOnTop: () => void;
  setAlwaysOnTop: (value: boolean) => void;
}

function isZoom(value: unknown): value is ZoomPercent {
  return typeof value === 'number' && (ZOOM_OPTIONS as readonly number[]).includes(value);
}

function readSettings(): { zoom: ZoomPercent; alwaysOnTop: boolean } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const data = JSON.parse(raw) as { zoom?: unknown; alwaysOnTop?: unknown };
      return {
        zoom: isZoom(data.zoom) ? data.zoom : 100,
        alwaysOnTop: data.alwaysOnTop === true,
      };
    }
  } catch {
    /* ignore */
  }
  return { zoom: 100, alwaysOnTop: false };
}

function writeSettings(state: { zoom: ZoomPercent; alwaysOnTop: boolean }): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* ignore */
  }
}

/** CSS zoom 会同时缩放布局，100% 时清掉内联样式，避免影响正常渲染。 */
function applyZoom(zoom: number): void {
  document.documentElement.style.zoom = zoom === 100 ? '' : String(zoom / 100);
}

/** 只有真正的桌面窗口能置顶，浏览器里调用会失败，静默跳过即可。 */
export function applyAlwaysOnTop(value: boolean, retries = 8): void {
  if (typeof window.NL_APPID !== 'string') return;
  try {
    void nw.setAlwaysOnTop(value).catch(() => retryAlwaysOnTop(value, retries));
  } catch {
    retryAlwaysOnTop(value, retries);
  }
}

/** 启动时 init() 可能还没完成，稍微等一会儿再重试。 */
function retryAlwaysOnTop(value: boolean, retries: number): void {
  if (retries <= 0) return;
  window.setTimeout(() => applyAlwaysOnTop(value, retries - 1), 150);
}

const initial = readSettings();
applyZoom(initial.zoom);

export const useUiStore = create<UiState>((set, get) => ({
  zoom: initial.zoom,
  alwaysOnTop: initial.alwaysOnTop,
  setZoom: (zoom) => {
    applyZoom(zoom);
    writeSettings({ zoom, alwaysOnTop: get().alwaysOnTop });
    set({ zoom });
  },
  setAlwaysOnTop: (alwaysOnTop) => {
    writeSettings({ zoom: get().zoom, alwaysOnTop });
    set({ alwaysOnTop });
    applyAlwaysOnTop(alwaysOnTop);
  },
  toggleAlwaysOnTop: () => {
    get().setAlwaysOnTop(!get().alwaysOnTop);
  },
}));

/** 当前界面的缩放倍数，给固定定位的浮层换算坐标用。 */
export function uiScale(): number {
  const raw = getComputedStyle(document.documentElement).zoom;
  const value = Number(raw);
  return Number.isFinite(value) && value > 0 ? value : 1;
}
