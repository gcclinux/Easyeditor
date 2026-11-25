import React, { useState, useEffect } from 'react';
import {
  FaVideo,
  FaTimes,
  FaCheck,
  FaExpandArrowsAlt,
  FaCamera,
  FaEyeSlash,
  FaEye,
  FaInfoCircle,
} from 'react-icons/fa';
import { useLanguage } from '../i18n/LanguageContext';
import useEscapeKey from '../utils/useEscapeKey';
import { isTauriEnvironment } from '../utils/environment';
import {
  AspectRatio,
  STUDIO_SIZE_PRESETS,
  MIN_WINDOW_WIDTH,
  MAX_WINDOW_WIDTH,
  WindowMetrics,
  calculateHeightForRatio,
  isValidWindowWidth,
  getCurrentWindowMetrics,
  resizeAndCenterWindow,
} from '../utils/studio';
import './studioModal.css';

interface StudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  cleanStudioView: boolean;
  onToggleCleanStudioView: () => void;
  onCaptureScreenshot: () => void;
  onNotify?: (message: string, type: 'success' | 'error' | 'info' | 'warning') => void;
}

export default function StudioModal({
  isOpen,
  onClose,
  cleanStudioView,
  onToggleCleanStudioView,
  onCaptureScreenshot,
  onNotify,
}: StudioModalProps) {
  const { t } = useLanguage();
  useEscapeKey(onClose, isOpen);

  const isDesktop = isTauriEnvironment();
  const [widthInput, setWidthInput] = useState<string>('1280');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('16:9');
  const [metrics, setMetrics] = useState<WindowMetrics | null>(null);
  const [isApplying, setIsApplying] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    let cancelled = false;
    if (isDesktop) {
      getCurrentWindowMetrics().then((result) => {
        if (!cancelled && result) {
          setMetrics(result);
        }
      });
    }

    return () => {
      cancelled = true;
    };
  }, [isOpen, isDesktop]);

  if (!isOpen) {
    return null;
  }

  const parsedWidth = Number.parseInt(widthInput.trim(), 10);
  const isValid = isValidWindowWidth(parsedWidth);
  const computedHeight = isValid ? calculateHeightForRatio(parsedWidth, aspectRatio) : 0;

  const formatResizeToast = (width: number, height: number) => {
    const template = t('studio.toast_resized', 'Window resized to {{width}}×{{height}}');
    return template
      .replace('{{width}}', String(width))
      .replace('{{height}}', String(height));
  };

  const applyWindowSize = async (width: number, height: number) => {
    if (!isDesktop || isApplying) {
      return;
    }

    setIsApplying(true);
    try {
      const result = await resizeAndCenterWindow(width, height);
      setMetrics((prev) => ({
        ...prev,
        width: result.width,
        height: result.height,
      }));
      onNotify?.(formatResizeToast(result.width, result.height), 'success');
    } catch (error) {
      console.error('Failed to resize window:', error);
      onNotify?.(t('studio.toast_error', 'Failed to resize window'), 'error');
    } finally {
      setIsApplying(false);
    }
  };

  const handlePresetClick = (width: number, ratio: AspectRatio) => {
    setWidthInput(String(width));
    setAspectRatio(ratio);
  };

  const handleRatioSelect = (ratio: AspectRatio) => {
    setAspectRatio(ratio);
  };

  const handleApply = () => {
    if (!isValid || !isDesktop) {
      return;
    }
    void applyWindowSize(parsedWidth, computedHeight);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && isValid && isDesktop) {
      e.preventDefault();
      handleApply();
    }
  };

  const exceedsMonitor = (w: number, h: number) => {
    if (!metrics?.monitorWidth || !metrics?.monitorHeight) {
      return false;
    }
    return w > metrics.monitorWidth || h > metrics.monitorHeight;
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-content auto-modal studio-modal"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="studio-modal-title"
      >
        <div className="studio-header">
          <h2 id="studio-modal-title">
            <FaVideo /> {t('studio.title', 'Studio')}
          </h2>
          {metrics && (
            <span className="studio-current-badge">
              {t('studio.current_size', 'Current')}: {metrics.width} × {metrics.height} px
            </span>
          )}
        </div>

        <p className="auto-modal-subtitle">
          {t('studio.subtitle', 'Set window dimensions, clean view, or capture a PNG screenshot')}
        </p>

        {!isDesktop && (
          <div className="studio-desktop-notice" role="status">
            <FaInfoCircle />
            <span>
              {t(
                'studio.desktop_only',
                'Window resizing is only available in the EasyEditor desktop app. Screenshot and Clean View work everywhere.'
              )}
            </span>
          </div>
        )}

        <div className="auto-tiles-section studio-section">
          <div className="auto-tiles-section-title">
            {t('studio.presets_section', 'Window Size Presets')}
          </div>
          <div className="auto-tiles-grid">
            {STUDIO_SIZE_PRESETS.map((preset) => {
              const isLargerThanScreen = exceedsMonitor(preset.width, preset.height);
              const isSelected =
                isValid && parsedWidth === preset.width && aspectRatio === preset.ratio;
              return (
                <button
                  key={preset.id}
                  type="button"
                  className={`auto-tile studio-preset${isSelected ? ' active' : ''}${isLargerThanScreen ? ' exceeds-screen' : ''}`}
                  aria-pressed={isSelected}
                  disabled={!isDesktop || isApplying}
                  onClick={() => handlePresetClick(preset.width, preset.ratio)}
                >
                  <div className="auto-tile-icon">
                    <FaExpandArrowsAlt />
                  </div>
                  <div className="auto-tile-title">
                    {preset.width} × {preset.height}
                  </div>
                  <div className="auto-tile-desc">
                    {preset.ratio} · {t(preset.labelKey, preset.fallbackLabel)}
                  </div>
                  {isLargerThanScreen && (
                    <span className="studio-screen-tag">
                      {t('studio.exceeds_screen', 'Exceeds screen')}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="studio-custom-section">
          <div className="auto-tiles-section-title">
            {t('studio.custom_section', 'Custom Size')}
          </div>

          <div className="studio-custom-row">
            <div className="studio-field">
              <label htmlFor="studio-width-input">
                {t('studio.width_label', 'Width (px)')}
              </label>
              <input
                id="studio-width-input"
                type="number"
                inputMode="numeric"
                min={MIN_WINDOW_WIDTH}
                max={MAX_WINDOW_WIDTH}
                step={10}
                value={widthInput}
                onChange={(e) => setWidthInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={t('studio.width_placeholder', 'e.g. 1280')}
                disabled={!isDesktop || isApplying}
              />
            </div>

            <div className="studio-field">
              <label>{t('studio.aspect_ratio_label', 'Aspect Ratio')}</label>
              <div
                className="studio-ratio-group"
                role="group"
                aria-label={t('studio.aspect_ratio_label', 'Aspect Ratio')}
              >
                {(['1:1', '16:9'] as AspectRatio[]).map((ratio) => (
                  <button
                    key={ratio}
                    type="button"
                    className={`studio-ratio-btn${aspectRatio === ratio ? ' active' : ''}`}
                    aria-pressed={aspectRatio === ratio}
                    disabled={!isDesktop || isApplying}
                    onClick={() => handleRatioSelect(ratio)}
                  >
                    {ratio}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="studio-preview-row">
            {isValid ? (
              <span className="studio-preview-value">
                {t('studio.calculated_size', 'Resulting Size')}:{' '}
                <strong>
                  {parsedWidth} × {computedHeight} px
                </strong>
              </span>
            ) : (
              <span className="studio-validation-error">
                {t('studio.invalid_width', 'Enter a width between 640 and 7680 px.')}
              </span>
            )}
          </div>
        </div>

        <div className="studio-tools-section">
          <div className="auto-tiles-section-title">
            {t('studio.tools_section', 'Capture & View')}
          </div>
          <div className="studio-tools-grid">
            <button
              type="button"
              className="auto-tile studio-tool-tile"
              disabled={isApplying}
              onClick={() => {
                onClose();
                onCaptureScreenshot();
              }}
            >
              <div className="auto-tile-icon">
                <FaCamera />
              </div>
              <div className="auto-tile-title">
                {t('studio.screenshot_btn', 'Take Screenshot (PNG)')}
              </div>
              <div className="auto-tile-desc">
                {t('studio.screenshot_desc', 'Capture current EasyEditor window')}
              </div>
            </button>

            <button
              type="button"
              className={`auto-tile studio-tool-tile${cleanStudioView ? ' studio-tool-active' : ''}`}
              aria-pressed={cleanStudioView}
              disabled={isApplying}
              onClick={() => {
                onToggleCleanStudioView();
                onClose();
              }}
            >
              <div className="auto-tile-icon">
                {cleanStudioView ? <FaEye /> : <FaEyeSlash />}
              </div>
              <div className="auto-tile-title">
                {cleanStudioView
                  ? t('studio.exit_clean_view', 'Exit Clean View')
                  : t('studio.clean_view_btn', 'Clean Studio View')}
              </div>
              <div className="auto-tile-desc">
                {cleanStudioView
                  ? t('studio.exit_clean_view_desc', 'Restore top and bottom toolbars')
                  : t('studio.clean_view_desc', 'Hide toolbars for clean capture')}
              </div>
            </button>
          </div>
        </div>

        <div className="modal-actions studio-actions">
          <button
            type="button"
            className="modal-button cancel-button"
            onClick={onClose}
          >
            <FaTimes /> {t('actions.close', 'Close')}
          </button>
          <button
            type="button"
            className="modal-button studio-apply-btn"
            disabled={!isDesktop || !isValid || isApplying}
            onClick={handleApply}
          >
            <FaCheck /> {t('studio.apply', 'Apply')}
          </button>
        </div>
      </div>
    </div>
  );
}
