import { useEffect, useState } from 'react';
import { isMobileDevice, isTauriEnvironment } from './environment';

/**
 * Reactive hook that detects whether the web app is opened on a mobile device.
 * Always returns `false` inside Tauri desktop builds.
 */
export function useIsMobile(breakpointPx = 768) {
  const [isMobile, setIsMobile] = useState<boolean>(() => isMobileDevice(breakpointPx));

  useEffect(() => {
    if (isTauriEnvironment()) {
      setIsMobile(false);
      return;
    }

    const update = () => setIsMobile(isMobileDevice(breakpointPx));
    update();

    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, [breakpointPx]);

  return { isMobile };
}
