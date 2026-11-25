import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import StudioModal from '../StudioModal';
import {
  calculateHeightForRatio,
  isValidWindowWidth,
  STUDIO_SIZE_PRESETS,
} from '../../utils/studio';
import en from '../../i18n/locales/en.json';
import de from '../../i18n/locales/de.json';
import es from '../../i18n/locales/es.json';
import nl from '../../i18n/locales/nl.json';
import pl from '../../i18n/locales/pl.json';
import ptBr from '../../i18n/locales/pt-br.json';

jest.mock('../../i18n/LanguageContext', () => ({
  useLanguage: () => ({
    t: (key: string, fallback?: string) => fallback || key,
    language: 'en',
    setLanguage: jest.fn(),
  }),
}));

jest.mock('../studioModal.css', () => ({}));

const mockIsTauriEnvironment = jest.fn(() => true);
jest.mock('../../utils/environment', () => ({
  isTauriEnvironment: () => mockIsTauriEnvironment(),
}));

const mockResizeAndCenterWindow = jest.fn(async (w: number, h: number) => ({ width: w, height: h }));
const mockGetCurrentWindowMetrics = jest.fn(async () => ({
  width: 1850,
  height: 900,
  monitorWidth: 2560,
  monitorHeight: 1440,
}));

jest.mock('../../utils/studio', () => {
  const actual = jest.requireActual('../../utils/studio');
  return {
    ...actual,
    resizeAndCenterWindow: (w: number, h: number) => mockResizeAndCenterWindow(w, h),
    getCurrentWindowMetrics: () => mockGetCurrentWindowMetrics(),
  };
});

describe('studio utilities', () => {
  it('calculates height correctly for 1:1 and 16:9 aspect ratios', () => {
    expect(calculateHeightForRatio(1080, '1:1')).toBe(1080);
    expect(calculateHeightForRatio(1280, '16:9')).toBe(720);
    expect(calculateHeightForRatio(1920, '16:9')).toBe(1080);
    expect(calculateHeightForRatio(2560, '16:9')).toBe(1440);
  });

  it('validates window width bounds', () => {
    expect(isValidWindowWidth(640)).toBe(true);
    expect(isValidWindowWidth(1280)).toBe(true);
    expect(isValidWindowWidth(7680)).toBe(true);
    expect(isValidWindowWidth(639)).toBe(false);
    expect(isValidWindowWidth(7681)).toBe(false);
    expect(isValidWindowWidth(NaN)).toBe(false);
  });

  it('exposes the 4 requested presets', () => {
    expect(STUDIO_SIZE_PRESETS.map((p) => `${p.width}x${p.height}`)).toEqual([
      '1080x1080',
      '1280x720',
      '1920x1080',
      '2560x1440',
    ]);
  });
});

describe('StudioModal component', () => {
  const defaultProps = {
    isOpen: true,
    onClose: jest.fn(),
    cleanStudioView: false,
    onToggleCleanStudioView: jest.fn(),
    onCaptureScreenshot: jest.fn(),
    onNotify: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockIsTauriEnvironment.mockReturnValue(true);
  });

  it('renders nothing when closed', () => {
    const { container } = render(<StudioModal {...defaultProps} isOpen={false} />);
    expect(container.firstChild).toBeNull();
  });

  it('selects a preset without resizing until Apply is clicked, and keeps modal open', async () => {
    render(<StudioModal {...defaultProps} />);

    expect(screen.getByText('1080 × 1080')).toBeInTheDocument();
    expect(screen.getByText('1280 × 720')).toBeInTheDocument();
    expect(screen.getByText('1920 × 1080')).toBeInTheDocument();
    expect(screen.getByText('2560 × 1440')).toBeInTheDocument();

    const presetBtn = screen.getByText('1920 × 1080').closest('button')!;
    fireEvent.click(presetBtn);

    expect(presetBtn).toHaveAttribute('aria-pressed', 'true');
    expect(mockResizeAndCenterWindow).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /Apply/i }));

    await waitFor(() => {
      expect(mockResizeAndCenterWindow).toHaveBeenCalledWith(1920, 1080);
      expect(defaultProps.onNotify).toHaveBeenCalledWith('Window resized to 1920×1080', 'success');
    });
    expect(defaultProps.onClose).not.toHaveBeenCalled();
  });

  it('updates resulting size when switching aspect ratio and only resizes on Apply', async () => {
    render(<StudioModal {...defaultProps} />);

    const input = screen.getByLabelText('Width (px)');
    fireEvent.change(input, { target: { value: '1000' } });
    fireEvent.click(screen.getByRole('button', { name: '1:1' }));

    expect(screen.getByText('1000 × 1000 px')).toBeInTheDocument();
    expect(mockResizeAndCenterWindow).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /Apply/i }));

    await waitFor(() => {
      expect(mockResizeAndCenterWindow).toHaveBeenCalledWith(1000, 1000);
    });
    expect(defaultProps.onClose).not.toHaveBeenCalled();
  });

  it('applies custom width and 16:9 ratio when Apply is clicked', async () => {
    render(<StudioModal {...defaultProps} />);

    const input = screen.getByLabelText('Width (px)');
    fireEvent.change(input, { target: { value: '1600' } });
    expect(screen.getByText('1600 × 900 px')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Apply/i }));

    await waitFor(() => {
      expect(mockResizeAndCenterWindow).toHaveBeenCalledWith(1600, 900);
    });
    expect(defaultProps.onClose).not.toHaveBeenCalled();
  });

  it('triggers screenshot capture and closes modal', async () => {
    render(<StudioModal {...defaultProps} />);
    await waitFor(() => expect(mockGetCurrentWindowMetrics).toHaveBeenCalled());

    fireEvent.click(screen.getByText('Take Screenshot (PNG)').closest('button')!);

    expect(defaultProps.onClose).toHaveBeenCalledTimes(1);
    expect(defaultProps.onCaptureScreenshot).toHaveBeenCalledTimes(1);
  });

  it('toggles Clean Studio View and reflects active label', async () => {
    const { rerender } = render(<StudioModal {...defaultProps} cleanStudioView={false} />);
    await waitFor(() => expect(mockGetCurrentWindowMetrics).toHaveBeenCalled());

    fireEvent.click(screen.getByText('Clean Studio View').closest('button')!);
    expect(defaultProps.onToggleCleanStudioView).toHaveBeenCalledTimes(1);
    expect(defaultProps.onClose).toHaveBeenCalledTimes(1);

    rerender(<StudioModal {...defaultProps} cleanStudioView={true} />);
    expect(screen.getByText('Exit Clean View')).toBeInTheDocument();
  });

  it('disables resize controls in web environment while keeping Screenshot and Clean View enabled', () => {
    mockIsTauriEnvironment.mockReturnValue(false);
    render(<StudioModal {...defaultProps} />);

    expect(
      screen.getByText(
        'Window resizing is only available in the EasyEditor desktop app. Screenshot and Clean View work everywhere.'
      )
    ).toBeInTheDocument();
    expect(screen.getByText('1280 × 720').closest('button')).toBeDisabled();
    expect(screen.getByRole('button', { name: /Apply/i })).toBeDisabled();
    expect(screen.getByText('Take Screenshot (PNG)').closest('button')).toBeEnabled();
    expect(screen.getByText('Clean Studio View').closest('button')).toBeEnabled();
  });
});

describe('Studio locale completeness', () => {
  const locales: Record<string, any> = { en, de, es, nl, pl, 'pt-br': ptBr };
  const requiredStudioKeys = [
    'title',
    'subtitle',
    'current_size',
    'presets_section',
    'preset_square',
    'preset_hd',
    'preset_fhd',
    'preset_qhd',
    'exceeds_screen',
    'custom_section',
    'width_label',
    'width_placeholder',
    'aspect_ratio_label',
    'calculated_size',
    'apply',
    'desktop_only',
    'invalid_width',
    'tools_section',
    'screenshot_btn',
    'screenshot_short',
    'screenshot_desc',
    'clean_view_btn',
    'clean_view_desc',
    'exit_clean_view',
    'exit_clean_view_desc',
    'toast_resized',
    'toast_error',
    'toast_screenshot_saved',
    'toast_screenshot_error',
  ];

  it('contains all studio and auto_generate.studio keys across all 6 locales', () => {
    for (const bundle of Object.values(locales)) {
      expect(typeof bundle.auto_generate?.studio).toBe('string');
      expect(bundle.auto_generate.studio.length).toBeGreaterThan(0);
      expect(typeof bundle.auto_generate?.studio_desc).toBe('string');
      expect(bundle.auto_generate.studio_desc.length).toBeGreaterThan(0);

      for (const key of requiredStudioKeys) {
        expect(typeof bundle.studio?.[key]).toBe('string');
        expect(bundle.studio[key].length).toBeGreaterThan(0);
      }
    }
  });
});
