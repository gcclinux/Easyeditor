import React, { useEffect, useRef, useState } from 'react';
import {
  FaBars,
  FaTimes,
  FaUndo,
  FaRedo,
  FaEdit,
  FaBookOpen,
  FaFileImport,
  FaStickyNote,
  FaRobot,
  FaUsers,
  FaCodeBranch,
  FaDownload,
  FaHeart,
  FaImage,
  FaTable,
  FaSync,
} from 'react-icons/fa';
import { GoTasklist } from 'react-icons/go';
import { CgFormatText } from 'react-icons/cg';
import { MdOutlineInsertChartOutlined, MdAutoAwesome } from 'react-icons/md';
import { GrDocumentText } from 'react-icons/gr';
import { SiMermaid } from 'react-icons/si';
import { AiOutlineLayout } from 'react-icons/ai';
import { VscSymbolKeyword } from 'react-icons/vsc';
import { MobileInstallPrompt } from './MobileInstallPrompt';
import './MobileLayout.css';

export interface MobileLayoutProps {
  t: (key: string, fallback?: string) => string;
  documentTitle: string;
  isReadMode: boolean;
  onSetEditMode: () => void;
  onSetReadMode: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  isGitRepo: boolean;
  showEasyNotes: boolean;
  showEasyAI: boolean;
  showEasyTeam: boolean;
  easyNotesEnabled: boolean;
  easyTeamEnabled: boolean;
  onOpenFile: () => void;
  onToggleEasyNotes: () => void;
  onToggleEasyAI: () => void;
  onToggleEasyTeam: () => void;
  onOpenGit: () => void;
  onOpenExports: () => void;
  onOpenSupport: () => void;
  // Formatting bar actions
  onOpenTasks: () => void;
  onOpenFormatting: () => void;
  onOpenInsert: () => void;
  onOpenImages: () => void;
  onOpenTables: () => void;
  onOpenFootnotes: () => void;
  onOpenExtra: () => void;
  onOpenTemplates: () => void;
  onOpenMermaid: () => void;
  onOpenUML: () => void;
  onOpenSymbols: () => void;
  onOpenIcons: () => void;
  hasOpenOverlay?: boolean;
  onCloseTopOverlay?: () => void;
  children: React.ReactNode;
}

/**
 * Dedicated mobile shell for phones & touch web devices.
 * Provides a compact single-row header, Edit/Read toggle, full-screen canvas,
 * horizontally scrollable bottom formatting bar, and slide-over App Drawer.
 */
export const MobileLayout: React.FC<MobileLayoutProps> = ({
  t,
  documentTitle,
  isReadMode,
  onSetEditMode,
  onSetReadMode,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  isGitRepo,
  showEasyNotes,
  showEasyAI,
  showEasyTeam,
  easyNotesEnabled,
  easyTeamEnabled,
  onOpenFile,
  onToggleEasyNotes,
  onToggleEasyAI,
  onToggleEasyTeam,
  onOpenGit,
  onOpenExports,
  onOpenSupport,
  onOpenTasks,
  onOpenFormatting,
  onOpenInsert,
  onOpenImages,
  onOpenTables,
  onOpenFootnotes,
  onOpenExtra,
  onOpenTemplates,
  onOpenMermaid,
  onOpenUML,
  onOpenSymbols,
  onOpenIcons,
  hasOpenOverlay = false,
  onCloseTopOverlay,
  children,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawerOpenRef = useRef(drawerOpen);
  const hasOpenOverlayRef = useRef(hasOpenOverlay);
  const onCloseTopOverlayRef = useRef(onCloseTopOverlay);

  drawerOpenRef.current = drawerOpen;
  hasOpenOverlayRef.current = hasOpenOverlay;
  onCloseTopOverlayRef.current = onCloseTopOverlay;

  // Mark document.body so createPortal modals (APIModal, AboutModal, etc.) also receive mobile styles
  useEffect(() => {
    document.body.classList.add('mobile-ui');
    return () => {
      document.body.classList.remove('mobile-ui');
    };
  }, []);

  // Guard Android hardware/system Back button:
  // 1. Close open drawer, side panel, or modal if one is open.
  // 2. Otherwise keep the user on the main screen instead of closing the app.
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const pushGuard = () => {
      try {
        if (!window.history.state?.easyeditorGuard) {
          window.history.pushState({ easyeditorGuard: true }, '');
        }
      } catch {
        // Ignore history errors
      }
    };

    pushGuard();

    const handlePopState = () => {
      if (drawerOpenRef.current) {
        setDrawerOpen(false);
      } else if (hasOpenOverlayRef.current && onCloseTopOverlayRef.current) {
        onCloseTopOverlayRef.current();
      }
      // Re-arm sentinel so subsequent Back presses also stay inside the app
      try {
        window.history.pushState({ easyeditorGuard: true }, '');
      } catch {
        // Ignore history errors
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  const closeAndRun = (fn: () => void) => {
    setDrawerOpen(false);
    fn();
  };

  const handleHardRefresh = async () => {
    setDrawerOpen(false);
    try {
      if ('caches' in window) {
        const keys = await window.caches.keys();
        await Promise.all(keys.map((k) => window.caches.delete(k)));
      }
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.update()));
      }
    } catch {
      // Ignore cache/SW cleanup errors
    }
    const base = window.location.pathname || '/';
    window.location.replace(`${base}?_r=${Date.now()}`);
  };

  return (
    <div className="mobile-shell">
      {/* Compact Top Bar */}
      <header className="mobile-topbar">
        <div className="mobile-topbar-left">
          <button
            type="button"
            className="mobile-icon-btn"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open menu"
            title="Menu"
          >
            <FaBars />
          </button>
          <span className="mobile-doc-title" title={documentTitle}>
            {documentTitle}
          </span>
          {isGitRepo && <span className="mobile-git-dot" title="Git repository active" />}
        </div>

        <div className="mobile-topbar-right">
          <button
            type="button"
            className="mobile-icon-btn"
            onClick={onUndo}
            disabled={!canUndo}
            aria-label={t('menu.undo', 'Undo')}
            title={t('menu.undo', 'Undo')}
          >
            <FaUndo />
          </button>
          <button
            type="button"
            className="mobile-icon-btn"
            onClick={onRedo}
            disabled={!canRedo}
            aria-label={t('menu.redo', 'Redo')}
            title={t('menu.redo', 'Redo')}
          >
            <FaRedo />
          </button>

          <div className="mobile-mode-toggle" role="tablist" aria-label="View mode">
            <button
              type="button"
              role="tab"
              aria-selected={!isReadMode}
              className={`mobile-mode-btn${!isReadMode ? ' active' : ''}`}
              onClick={onSetEditMode}
            >
              <FaEdit />
              <span>{t('menu.view_edit_short', 'Edit')}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isReadMode}
              className={`mobile-mode-btn${isReadMode ? ' active' : ''}`}
              onClick={onSetReadMode}
            >
              <FaBookOpen />
              <span>{t('menu.view_read_short', 'Read')}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Editor / Read Canvas + Modals/Sidebars */}
      <main className="mobile-canvas">{children}</main>

      {/* Mobile-Only PWA Install Popup */}
      <MobileInstallPrompt />

      {/* Scrollable Bottom Formatting Bar (Edit Mode Only) */}
      {!isReadMode && (
        <nav className="mobile-format-bar" aria-label="Formatting tools">
          <button type="button" className="mobile-format-btn" onMouseDown={(e) => { e.preventDefault(); onOpenTasks(); }}>
            <GoTasklist /> {t('menu.tasks', 'Tasks')}
          </button>
          <button type="button" className="mobile-format-btn" onMouseDown={(e) => { e.preventDefault(); onOpenFormatting(); }}>
            <CgFormatText /> {t('toolbar.formatting', 'Formatting')}
          </button>
          <button type="button" className="mobile-format-btn" onMouseDown={(e) => { e.preventDefault(); onOpenInsert(); }}>
            <MdOutlineInsertChartOutlined /> {t('toolbar.insert', 'Insert')}
          </button>
          <button type="button" className="mobile-format-btn" onMouseDown={(e) => { e.preventDefault(); onOpenImages(); }}>
            <FaImage /> {t('toolbar.images', 'Images')}
          </button>
          <button type="button" className="mobile-format-btn" onMouseDown={(e) => { e.preventDefault(); onOpenTables(); }}>
            <FaTable /> {t('toolbar.tables', 'Tables')}
          </button>
          <button type="button" className="mobile-format-btn" onMouseDown={(e) => { e.preventDefault(); onOpenFootnotes(); }}>
            <FaStickyNote /> {t('toolbar.footnotes', 'Footnotes')}
          </button>
          <button type="button" className="mobile-format-btn" onMouseDown={(e) => { e.preventDefault(); onOpenExtra(); }}>
            <MdAutoAwesome /> {t('toolbar.auto', 'Extra')}
          </button>
          <button type="button" className="mobile-format-btn" onMouseDown={(e) => { e.preventDefault(); onOpenTemplates(); }}>
            <GrDocumentText /> {t('menu.templates', 'Templates')}
          </button>
          <button type="button" className="mobile-format-btn" onMouseDown={(e) => { e.preventDefault(); onOpenMermaid(); }}>
            <SiMermaid /> Mermaid
          </button>
          <button type="button" className="mobile-format-btn" onMouseDown={(e) => { e.preventDefault(); onOpenUML(); }}>
            <AiOutlineLayout /> UML
          </button>
          <button type="button" className="mobile-format-btn" onMouseDown={(e) => { e.preventDefault(); onOpenSymbols(); }}>
            <VscSymbolKeyword /> Symbols
          </button>
          <button type="button" className="mobile-format-btn" onMouseDown={(e) => { e.preventDefault(); onOpenIcons(); }}>
            <FaImage /> Icons
          </button>
        </nav>
      )}

      {/* Slide-Over App Drawer */}
      {drawerOpen && (
        <div
          className="mobile-drawer-overlay"
          onClick={() => setDrawerOpen(false)}
          role="presentation"
        >
          <aside
            className="mobile-drawer"
            onClick={(e) => e.stopPropagation()}
            aria-label="App navigation"
          >
            <div className="mobile-drawer-header">
              <span className="mobile-drawer-title">EasyEditor</span>
              <button
                type="button"
                className="mobile-icon-btn"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close menu"
              >
                <FaTimes />
              </button>
            </div>

            <div className="mobile-drawer-list">
              <button type="button" className="mobile-drawer-item" onClick={() => closeAndRun(onOpenFile)}>
                <FaFileImport /> <span>{t('menu.file', 'File')}</span>
              </button>
              {easyNotesEnabled && (
                <button
                  type="button"
                  className={`mobile-drawer-item${showEasyNotes ? ' active' : ''}`}
                  onClick={() => closeAndRun(onToggleEasyNotes)}
                >
                  <FaStickyNote /> <span>EasyNotes</span>
                </button>
              )}
              <button
                type="button"
                className={`mobile-drawer-item${showEasyAI ? ' active' : ''}`}
                onClick={() => closeAndRun(onToggleEasyAI)}
              >
                <FaRobot /> <span>EasyAI</span>
              </button>
              {easyTeamEnabled && (
                <button
                  type="button"
                  className={`mobile-drawer-item${showEasyTeam ? ' active' : ''}`}
                  onClick={() => closeAndRun(onToggleEasyTeam)}
                >
                  <FaUsers /> <span>EasyTeam</span>
                </button>
              )}
              <button type="button" className="mobile-drawer-item" onClick={() => closeAndRun(onOpenGit)}>
                <FaCodeBranch /> <span>EasyGit</span>
              </button>
              <button type="button" className="mobile-drawer-item" onClick={() => closeAndRun(onOpenExports)}>
                <FaDownload /> <span>{t('menu.exports', 'Exports')}</span>
              </button>

              <div className="mobile-drawer-divider" />

              <button type="button" className="mobile-drawer-item support" onClick={() => closeAndRun(onOpenSupport)}>
                <FaHeart /> <span>{t('menu.support', 'Support')}</span>
              </button>
            </div>

            <div className="mobile-drawer-footer">
              <button
                type="button"
                className="mobile-drawer-item"
                onClick={handleHardRefresh}
              >
                <FaSync /> <span>Refresh</span>
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};
