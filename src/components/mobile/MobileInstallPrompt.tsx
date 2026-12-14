import React, { useEffect, useState } from 'react';
import { FaDownload, FaTimes, FaShareSquare } from 'react-icons/fa';

const INSTALLED_KEY = 'easyeditor_pwa_installed';
const DISMISSED_KEY = 'easyeditor_pwa_prompt_dismissed';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function isRunningStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (window.navigator as any).standalone === true
  );
}

function isIOSSafari(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIOS = /iPad|iPhone|iPod/.test(ua) && !(window as any).MSStream;
  const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
  return isIOS && isSafari;
}

export const MobileInstallPrompt: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showPrompt, setShowPrompt] = useState(false);
  const [iosMode, setIosMode] = useState(false);

  useEffect(() => {
    // Never show if already running as installed app or previously installed/dismissed
    if (isRunningStandalone()) {
      try {
        localStorage.setItem(INSTALLED_KEY, 'true');
      } catch {
        // ignore
      }
      return;
    }

    try {
      if (
        localStorage.getItem(INSTALLED_KEY) === 'true' ||
        localStorage.getItem(DISMISSED_KEY) === 'true'
      ) {
        return;
      }
    } catch {
      // ignore
    }

    let cancelled = false;

    const checkRelatedApps = async (): Promise<boolean> => {
      try {
        const nav = navigator as any;
        if (typeof nav.getInstalledRelatedApps === 'function') {
          const apps = await nav.getInstalledRelatedApps();
          if (Array.isArray(apps) && apps.length > 0) {
            localStorage.setItem(INSTALLED_KEY, 'true');
            return true;
          }
        }
      } catch {
        // ignore
      }
      return false;
    };

    const handleBeforeInstallPrompt = async (e: Event) => {
      e.preventDefault();
      if (await checkRelatedApps() || cancelled) return;
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setIosMode(false);
      setShowPrompt(true);
    };

    const handleAppInstalled = () => {
      try {
        localStorage.setItem(INSTALLED_KEY, 'true');
      } catch {
        // ignore
      }
      setDeferredPrompt(null);
      setShowPrompt(false);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    // Fallback for iOS Safari (no beforeinstallprompt event)
    if (isIOSSafari()) {
      checkRelatedApps().then((installed) => {
        if (!installed && !cancelled) {
          setIosMode(true);
          setShowPrompt(true);
        }
      });
    }

    return () => {
      cancelled = true;
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleDismiss = () => {
    try {
      localStorage.setItem(DISMISSED_KEY, 'true');
    } catch {
      // ignore
    }
    setShowPrompt(false);
  };

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      try {
        localStorage.setItem(INSTALLED_KEY, 'true');
      } catch {
        // ignore
      }
    } else {
      try {
        localStorage.setItem(DISMISSED_KEY, 'true');
      } catch {
        // ignore
      }
    }
    setDeferredPrompt(null);
    setShowPrompt(false);
  };

  if (!showPrompt) return null;

  return (
    <div className="mobile-install-banner" role="dialog" aria-label="Install EasyEditor">
      <div className="mobile-install-info">
        <img src="/128x128.png" alt="EasyEditor" className="mobile-install-icon" />
        <div className="mobile-install-text">
          <strong>Install EasyEditor</strong>
          {iosMode ? (
            <span>
              Tap <FaShareSquare style={{ verticalAlign: 'middle', margin: '0 2px' }} /> Share, then{' '}
              <strong>Add to Home Screen</strong>
            </span>
          ) : (
            <span>Install locally for a full-screen app experience.</span>
          )}
        </div>
      </div>
      <div className="mobile-install-actions">
        {!iosMode && (
          <button type="button" className="mobile-install-btn" onClick={handleInstallClick}>
            <FaDownload /> Install
          </button>
        )}
        <button
          type="button"
          className="mobile-install-close"
          onClick={handleDismiss}
          aria-label="Dismiss install prompt"
          title="Not now"
        >
          <FaTimes />
        </button>
      </div>
    </div>
  );
};
