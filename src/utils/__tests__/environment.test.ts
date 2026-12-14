import { isMobileDevice } from '../environment';

describe('isMobileDevice', () => {
  const originalInnerWidth = window.innerWidth;
  const originalMatchMedia = window.matchMedia;

  afterEach(() => {
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: originalInnerWidth,
    });
    window.matchMedia = originalMatchMedia;
    delete (window as any).__TAURI__;
    delete (window as any).__TAURI_INTERNALS__;
  });

  it('returns false in Tauri desktop environment even on narrow viewport', () => {
    (window as any).__TAURI_INTERNALS__ = {};
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 390 });
    expect(isMobileDevice()).toBe(false);
  });

  it('returns true on web when viewport width is <= 768px', () => {
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 390 });
    expect(isMobileDevice()).toBe(true);
  });

  it('returns false on desktop web when viewport width is > 1024px', () => {
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 1440 });
    window.matchMedia = jest.fn().mockReturnValue({ matches: false }) as any;
    expect(isMobileDevice()).toBe(false);
  });

  it('clears any legacy desktop override so mobile devices stay in mobile UI', () => {
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 390 });
    window.localStorage.setItem('easyeditor_ui_mode_override', 'desktop');
    expect(isMobileDevice()).toBe(true);
    expect(window.localStorage.getItem('easyeditor_ui_mode_override')).toBeNull();
  });
});
