import { isTauriEnvironment } from './environment';

export type AspectRatio = '1:1' | '16:9';

export interface StudioSizePreset {
  id: string;
  width: number;
  height: number;
  ratio: AspectRatio;
  labelKey: string;
  fallbackLabel: string;
}

export interface WindowMetrics {
  width: number;
  height: number;
  monitorWidth?: number;
  monitorHeight?: number;
}

export interface StudioScreenshotResult {
  status: 'saved' | 'cancelled';
  width: number;
  height: number;
  filePath?: string;
}

export const MIN_WINDOW_WIDTH = 640;
export const MAX_WINDOW_WIDTH = 7680;

export const STUDIO_SIZE_PRESETS: StudioSizePreset[] = [
  {
    id: 'square-1080',
    width: 1080,
    height: 1080,
    ratio: '1:1',
    labelKey: 'studio.preset_square',
    fallbackLabel: 'Square',
  },
  {
    id: 'hd-720',
    width: 1280,
    height: 720,
    ratio: '16:9',
    labelKey: 'studio.preset_hd',
    fallbackLabel: 'HD (720p)',
  },
  {
    id: 'fhd-1080',
    width: 1920,
    height: 1080,
    ratio: '16:9',
    labelKey: 'studio.preset_fhd',
    fallbackLabel: 'Full HD (1080p)',
  },
  {
    id: 'qhd-1440',
    width: 2560,
    height: 1440,
    ratio: '16:9',
    labelKey: 'studio.preset_qhd',
    fallbackLabel: 'QHD (1440p)',
  },
];

export function calculateHeightForRatio(width: number, ratio: AspectRatio): number {
  if (!Number.isFinite(width) || width <= 0) {
    return 0;
  }
  return ratio === '1:1' ? Math.round(width) : Math.round((width * 9) / 16);
}

export function isValidWindowWidth(width: number): boolean {
  return Number.isFinite(width) && width >= MIN_WINDOW_WIDTH && width <= MAX_WINDOW_WIDTH;
}

export async function getCurrentWindowMetrics(): Promise<WindowMetrics | null> {
  if (!isTauriEnvironment()) {
    return null;
  }

  try {
    const { getCurrentWindow, currentMonitor } = await import('@tauri-apps/api/window');
    const appWindow = getCurrentWindow();
    const [innerSize, monitor] = await Promise.all([
      appWindow.innerSize(),
      currentMonitor().catch(() => null),
    ]);

    return {
      width: Math.round(innerSize.width),
      height: Math.round(innerSize.height),
      monitorWidth: monitor ? Math.round(monitor.size.width) : undefined,
      monitorHeight: monitor ? Math.round(monitor.size.height) : undefined,
    };
  } catch (error) {
    console.warn('Unable to read current window metrics:', error);
    return null;
  }
}

export async function resizeAndCenterWindow(
  width: number,
  height: number
): Promise<{ width: number; height: number }> {
  if (!isTauriEnvironment()) {
    throw new Error('Window resizing is only supported in the desktop application.');
  }

  const targetWidth = Math.round(width);
  const targetHeight = Math.round(height);

  if (!isValidWindowWidth(targetWidth) || targetHeight <= 0) {
    throw new Error(`Invalid window size: ${targetWidth}x${targetHeight}`);
  }

  const { getCurrentWindow } = await import('@tauri-apps/api/window');
  const { PhysicalSize } = await import('@tauri-apps/api/dpi');
  const appWindow = getCurrentWindow();

  try {
    if (await appWindow.isFullscreen()) {
      await appWindow.setFullscreen(false);
    }
  } catch {
    // Ignore if fullscreen query/exit is unsupported on this platform
  }

  try {
    if (await appWindow.isMaximized()) {
      await appWindow.unmaximize();
    }
  } catch {
    // Ignore if maximize query/unmaximize is unsupported on this platform
  }

  await appWindow.setSize(new PhysicalSize(targetWidth, targetHeight));

  try {
    await appWindow.center();
  } catch {
    // Some window managers (e.g. Wayland) ignore programmatic positioning
  }

  return { width: targetWidth, height: targetHeight };
}

const dataURLToUint8Array = (dataURL: string): Uint8Array => {
  const base64String = dataURL.split(',')[1];
  const binaryString = atob(base64String);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
};

const waitNextFrames = (): Promise<void> =>
  new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => resolve());
    });
  });

export async function captureStudioScreenshot(): Promise<StudioScreenshotResult> {
  // Wait two frames so any closing modal finishes unmounting before snapshot
  await waitNextFrames();

  const target =
    document.querySelector<HTMLElement>('.container') || document.body;
  const computedBg =
    window.getComputedStyle(document.documentElement).backgroundColor ||
    window.getComputedStyle(document.body).backgroundColor ||
    '#1e1e1e';

  const scale = window.devicePixelRatio || 1;
  const html2canvas = (await import('html2canvas')).default;

  const canvas = await html2canvas(target, {
    useCORS: true,
    allowTaint: true,
    backgroundColor: computedBg === 'rgba(0, 0, 0, 0)' ? '#1e1e1e' : computedBg,
    scale,
    logging: false,
    width: target.clientWidth,
    height: target.clientHeight,
    windowWidth: target.clientWidth,
    windowHeight: target.clientHeight,
    ignoreElements: (element) =>
      element.hasAttribute('data-html2canvas-ignore') ||
      element.classList.contains('toast-container'),
  });

  const pixelWidth = Math.round(canvas.width);
  const pixelHeight = Math.round(canvas.height);
  const defaultFileName = `easyeditor-studio-${pixelWidth}x${pixelHeight}.png`;
  const dataUrl = canvas.toDataURL('image/png');

  if (isTauriEnvironment()) {
    const { save } = await import('@tauri-apps/plugin-dialog');
    const { writeFile } = await import('@tauri-apps/plugin-fs');

    const filePath = await save({
      defaultPath: defaultFileName,
      filters: [{ name: 'PNG Image', extensions: ['png'] }],
    });

    if (!filePath) {
      return { status: 'cancelled', width: pixelWidth, height: pixelHeight };
    }

    await writeFile(filePath, dataURLToUint8Array(dataUrl));
    return { status: 'saved', width: pixelWidth, height: pixelHeight, filePath };
  }

  const link = document.createElement('a');
  link.download = defaultFileName;
  link.href = dataUrl;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  return { status: 'saved', width: pixelWidth, height: pixelHeight };
}
