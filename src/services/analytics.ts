/**
 * EasyObservability — Lightweight anonymous usage analytics
 *
 * Writes anonymous, aggregate-friendly events to Firebase Realtime Database.
 * Events include a Firebase anonymous account ID for access control.
 *
 * All tracking is gated behind:
 *   1. Feature flag (ANALYTICS in config/features.ts)
 *   2. User consent (localStorage opt-in)
 *
 * Usage:
 *   import { initAnalytics, trackFeature, trackError } from './services/analytics';
 *   initAnalytics();  // call once on app load
 *   trackFeature('easyai', 'use', { agent: 'Gemini' });
 *   trackError('cloud', 'OAuth token expired');
 */

import { ref, push, set, child } from 'firebase/database';
import { database, ensureFirebaseUser } from './firebase';
import { isFeatureEnabled } from '../config/features';
import { isTauriEnvironment } from '../utils/environment';
import { getRunningVersion } from '../utils/version';


// ─── Types ───────────────────────────────────────────────────────────────────

export type FeatureCategory =
  | 'easyai'
  | 'easyteam'
  | 'easynotes'
  | 'git'
  | 'cloud_sync'
  | 'export'
  | 'import'
  | 'diagram'
  | 'template'
  | 'theme'
  | 'formatting'
  | 'table'
  | 'extra'
  | 'file'
  | 'undo'
  | 'redo'
  | 'task'
  | 'insert'
  | 'image'
  | 'footnote'
  | 'symbol'
  | 'icon'
  | 'settings'
  | 'support';

export type FeatureAction = 'open' | 'use' | 'close' | 'error' | 'click';

export type ErrorCategory =
  | 'ai'
  | 'cloud'
  | 'git'
  | 'export'
  | 'import'
  | 'license'
  | 'general';

interface SessionRecord {
  owner: string;
  timestamp: number;
  platform: 'web' | 'tauri';
  os: string;
  tier: 'free' | 'premium' | 'premiumPlus';
  version: string;
  duration?: number;
}

interface FeatureRecord {
  owner: string;
  timestamp: number;
  feature: FeatureCategory;
  action: FeatureAction;
  meta?: Record<string, string | number | boolean>;
}

interface ErrorRecord {
  owner: string;
  timestamp: number;
  category: ErrorCategory;
  message: string;
  platform: 'web' | 'tauri';
}

// ─── State ───────────────────────────────────────────────────────────────────

const CONSENT_KEY = 'easyeditor-analytics-consent-v2';
const PREVIOUS_CONSENT_KEY = 'easyeditor-analytics-consent';
let sessionStartTime: number | null = null;
let sessionRef: ReturnType<typeof ref> | null = null;
let initialized = false;

// ─── Consent ─────────────────────────────────────────────────────────────────

/**
 * Check if the user has opted in to analytics.
 * Defaults to false (opt-in model) — no data is collected until the user
 * explicitly enables analytics via the consent prompt or settings.
 */
export function hasAnalyticsConsent(): boolean {
  return localStorage.getItem(CONSENT_KEY) === 'true';
}

/**
 * Check if the user has already been asked about analytics consent.
 */
export function hasBeenAskedConsent(): boolean {
  return localStorage.getItem(CONSENT_KEY) !== null || localStorage.getItem(PREVIOUS_CONSENT_KEY) === 'false';
}

/**
 * Set the user's analytics consent preference.
 */
export function setAnalyticsConsent(enabled: boolean): void {
  localStorage.setItem(CONSENT_KEY, enabled ? 'true' : 'false');
  if (enabled && !initialized) {
    initAnalytics();
  }
}

// ─── Guard ───────────────────────────────────────────────────────────────────

/**
 * Returns true only if both the feature flag and user consent are active.
 */
function isAnalyticsActive(): boolean {
  return isFeatureEnabled('ANALYTICS') && hasAnalyticsConsent();
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function getPlatform(): 'web' | 'tauri' {
  return isTauriEnvironment() ? 'tauri' : 'web';
}

function getTier(): 'free' | 'premium' | 'premiumPlus' {
  return 'free';
}

/**
 * Detect the operating system from navigator.userAgent.
 * Returns a short string like: "Windows 10", "macOS", "Linux Ubuntu", "Linux", "Android", "iOS", "ChromeOS"
 */
function getOS(): string {
  const ua = navigator.userAgent;

  // Windows
  if (/Windows/.test(ua)) {
    const match = ua.match(/Windows NT (\d+\.\d+)/);
    if (match) {
      const ntVersion = match[1];
      const versionMap: Record<string, string> = {
        '10.0': 'Windows 10+',
        '6.3': 'Windows 8.1',
        '6.2': 'Windows 8',
        '6.1': 'Windows 7',
      };
      return versionMap[ntVersion] || `Windows NT ${ntVersion}`;
    }
    return 'Windows';
  }

  // macOS / iOS
  if (/Macintosh|Mac OS X/.test(ua)) {
    const match = ua.match(/Mac OS X (\d+[._]\d+[._]?\d*)/);
    if (match) {
      return `macOS ${match[1].replace(/_/g, '.')}`;
    }
    return 'macOS';
  }
  if (/iPhone|iPad|iPod/.test(ua)) {
    return 'iOS';
  }

  // Chrome OS
  if (/CrOS/.test(ua)) {
    return 'ChromeOS';
  }

  // Android
  if (/Android/.test(ua)) {
    const match = ua.match(/Android ([\d.]+)/);
    return match ? `Android ${match[1]}` : 'Android';
  }

  // Linux — try to detect distro from userAgent hints
  if (/Linux/.test(ua)) {
    // Some browsers expose distro info in UA
    if (/Ubuntu/.test(ua)) return 'Linux Ubuntu';
    if (/Fedora/.test(ua)) return 'Linux Fedora';
    if (/Debian/.test(ua)) return 'Linux Debian';
    if (/SUSE/.test(ua)) return 'Linux SUSE';
    if (/Arch/.test(ua)) return 'Linux Arch';
    if (/Mint/.test(ua)) return 'Linux Mint';

    // Try navigator.userAgentData for more detail (Chromium 90+)
    try {
      const uaData = (navigator as any).userAgentData;
      if (uaData?.platform) {
        return `Linux (${uaData.platform})`;
      }
    } catch {
      // ignore
    }

    return 'Linux';
  }

  // FreeBSD / OpenBSD
  if (/FreeBSD/.test(ua)) return 'FreeBSD';
  if (/OpenBSD/.test(ua)) return 'OpenBSD';

  return 'Unknown';
}

// ─── Session Tracking ────────────────────────────────────────────────────────

/**
 * Initialize analytics — call once on app startup.
 * Records a session start and sets up beforeunload to write duration.
 */
export async function initAnalytics(): Promise<void> {
  if (!isAnalyticsActive()) return;
  if (initialized) return;

  initialized = true;
  sessionStartTime = Date.now();

  try {
    const owner = await ensureFirebaseUser();
    const version = await getRunningVersion();
    if (!isAnalyticsActive()) {
      initialized = false;
      return;
    }
    const session: SessionRecord = {
      owner,
      timestamp: sessionStartTime,
      platform: getPlatform(),
      os: getOS(),
      tier: getTier(),
      version,
    };
    const sessionsRef = ref(database, 'analytics/sessions');
    const newSessionRef = push(sessionsRef);
    await set(newSessionRef, session);
    sessionRef = newSessionRef;
  } catch (err) {
    initialized = false;
    console.warn('[Analytics] Failed to write session start:', err);
    return;
  }

  // Write duration on page unload
  window.addEventListener('beforeunload', writeDuration);
  // Also handle visibilitychange for mobile browsers that don't fire beforeunload
  document.addEventListener('visibilitychange', handleVisibilityChange);
}

function handleVisibilityChange(): void {
  if (document.visibilityState === 'hidden') {
    writeDuration();
  }
}

function writeDuration(): void {
  if (!isAnalyticsActive() || !sessionRef || !sessionStartTime) return;

  const duration = Date.now() - sessionStartTime;

  set(child(sessionRef, 'duration'), duration).catch(err => {
    console.warn('[Analytics] Failed to write session duration:', err);
  });
}

// ─── Feature Tracking ────────────────────────────────────────────────────────

/**
 * Track a feature usage event.
 *
 * @param feature - The feature category (e.g., 'easyai', 'git', 'export')
 * @param action - What happened (e.g., 'open', 'use', 'error')
 * @param meta - Optional metadata (e.g., { agent: 'Gemini', provider: 'gdrive' })
 */
export function trackFeature(
  feature: FeatureCategory,
  action: FeatureAction,
  meta?: Record<string, string | number | boolean>
): void {
  if (!isAnalyticsActive()) return;

  ensureFirebaseUser().then(owner => {
    if (!isAnalyticsActive()) return;
    const record: FeatureRecord = { owner, timestamp: Date.now(), feature, action };
    if (meta && Object.keys(meta).length > 0) record.meta = meta;
    const featuresRef = ref(database, 'analytics/features');
    const newRef = push(featuresRef);
    return set(newRef, record);
  }).catch(err => console.warn('[Analytics] Failed to write feature event:', err));
}

// ─── Error Tracking ──────────────────────────────────────────────────────────

/**
 * Track an error event.
 *
 * @param category - Error source category (e.g., 'ai', 'cloud', 'git')
 * @param message - Brief error description (no PII, no stack traces)
 */
export function trackError(category: ErrorCategory, message: string): void {
  if (!isAnalyticsActive()) return;

  // Truncate message to prevent accidental data leaks in long error strings
  const safeMessage = message.slice(0, 200);

  ensureFirebaseUser().then(owner => {
    if (!isAnalyticsActive()) return;
    const record: ErrorRecord = {
      owner, timestamp: Date.now(), category, message: safeMessage, platform: getPlatform(),
    };
    const errorsRef = ref(database, 'analytics/errors');
    const newRef = push(errorsRef);
    return set(newRef, record);
  }).catch(err => console.warn('[Analytics] Failed to write error event:', err));
}
