import React from 'react';
import { FaFileImport, FaGithub, FaPalette, FaGlobe, FaInfoCircle, FaTimes, FaFileAlt, FaLeaf, FaCog, FaHeart, FaSave } from 'react-icons/fa';
import { GrDocumentText } from 'react-icons/gr';
import { BsFileEarmarkLockFill } from "react-icons/bs";
import { useLanguage } from '../i18n/LanguageContext';
import useEscapeKey from '../utils/useEscapeKey';
import './fileModal.css';

type Props = {
    onNewFile: () => void;
    onOpenMarkdown: () => void;
    onOpenTxt: () => void;
    onOpenEncrypted: () => void;
    onSave?: () => void;
    onSaveAs?: () => void;
    onFeatures?: () => void;
    onSupport: () => void;
    onDonate?: () => void;
    onBuyCoffee?: () => void;
    onSelectTheme: () => void;
    onSelectLanguage: () => void;
    onAPI: () => void;
    onAbout: () => void;
    onClose: () => void;
};

export default function FileModal({
    onNewFile,
    onOpenMarkdown,
    onOpenTxt,
    onOpenEncrypted,
    onSave,
    onSaveAs,
    onSupport,
    onDonate,
    onSelectTheme,
    onSelectLanguage,
    onAPI,
    onAbout,
    onClose
}: Props) {
    const { t } = useLanguage();
    useEscapeKey(onClose);

    const renderTile = (
        icon: React.ReactNode,
        titleKey: string,
        descKey: string,
        onClick: () => void,
        customClass?: string
    ) => {
        return (
            <button
                className={`file-tile ${customClass || ''}`}
                onClick={() => {
                    onClick();
                    onClose();
                }}
            >
                <div className="file-tile-icon">
                    {icon}
                </div>
                <div className="file-tile-title">{t(titleKey)}</div>
                <div className="file-tile-desc">{t(descKey)}</div>
            </button>
        );
    };

    const handleDonate = async () => {
        if (onDonate) {
            onDonate();
            return;
        }
        const url = 'https://buy.stripe.com/fZufZh9FKcedfaKakXdZ606';
        const isTauri = typeof window !== 'undefined' &&
            ((window as any).__TAURI__ || (window as any).__TAURI_INTERNALS__ ||
                typeof (window as any).__TAURI_INVOKE__ === 'function');

        if (isTauri) {
            try {
                const { open } = await import('@tauri-apps/plugin-shell');
                await open(url);
            } catch (e) {
                console.error('Tauri shell open failed:', e);
                window.open(url, '_blank');
            }
        } else {
            window.open(url, '_blank');
        }
    };

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="modal-content file-modal" onClick={(e) => e.stopPropagation()}>
                <h2>
                    <FaFileImport /> {t('menu.file')}
                </h2>
                <p className="file-modal-subtitle">{t('menu.file_operations_settings')}</p>

                {/* File Operations */}
                <div className="file-tiles-section">
                    <div className="file-tiles-section-title">{t('menu.open_save')}</div>
                    <div className="file-tiles-grid file-operations-grid">
                        {renderTile(<GrDocumentText />, 'menu.new_file', 'menu.new_file_desc', onNewFile)}
                        {renderTile(<FaFileImport />, 'menu.open_markdown', 'menu.open_markdown_desc', onOpenMarkdown)}
                        {renderTile(<FaFileAlt />, 'menu.open_txt', 'menu.open_txt_desc', onOpenTxt)}
                        {renderTile(<BsFileEarmarkLockFill />, 'menu.open_encrypted', 'menu.open_encrypted_desc', onOpenEncrypted)}
                        {onSave && renderTile(<FaSave />, 'menu.save', 'menu.save_desc', onSave)}
                        {onSaveAs && renderTile(<FaSave />, 'menu.save_as', 'menu.save_as_desc', onSaveAs)}
                    </div>
                </div>

                {/* Settings & Info */}
                <div className="file-tiles-section">
                    <div className="file-tiles-section-title">{t('menu.settings_app')}</div>
                    <div className="file-tiles-grid">
                        {renderTile(<FaPalette />, 'menu.select_theme', 'menu.choose_theme', onSelectTheme)}
                        {renderTile(<FaGlobe />, 'menu.select_language', 'menu.choose_language', onSelectLanguage)}
                        {renderTile(<FaCog />, 'APIConfig', 'about.api_hosting', onAPI)}
                        {renderTile(<FaHeart />, 'menu.donate', 'menu.donate_desc', handleDonate, 'donate-tile')}
                    </div>
                </div>

                {/* Support */}
                <div className="file-tiles-section">
                    <div className="file-tiles-section-title">{t('menu.community_support')}</div>
                    <div className="file-tiles-grid">
                        {renderTile(<FaInfoCircle />, 'menu.about', 'menu.version_info', onAbout)}
                        {renderTile(<FaGithub />, 'menu.support', 'menu.support_desc', onSupport)}
                        {renderTile(<FaGlobe />, 'menu.website', 'menu.website_desc', async () => {
                            const url = 'https://easysmartapps.co.uk';
                            const isTauri = typeof window !== 'undefined' &&
                                ((window as any).__TAURI__ || (window as any).__TAURI_INTERNALS__ ||
                                    typeof (window as any).__TAURI_INVOKE__ === 'function');

                            if (isTauri) {
                                try {
                                    const { open } = await import('@tauri-apps/plugin-shell');
                                    await open(url);
                                } catch (e) {
                                    console.error('Tauri shell open failed:', e);
                                    window.open(url, '_blank');
                                }
                            } else {
                                window.open(url, '_blank');
                            }
                        })}
                        {renderTile(<FaLeaf />, 'menu.climate', 'about.premium_features_li6', async () => {
                            const url = 'https://climate.stripe.com/cVP4Y7';
                            const isTauri = typeof window !== 'undefined' &&
                                ((window as any).__TAURI__ || (window as any).__TAURI_INTERNALS__ ||
                                    typeof (window as any).__TAURI_INVOKE__ === 'function');

                            if (isTauri) {
                                try {
                                    const { open } = await import('@tauri-apps/plugin-shell');
                                    await open(url);
                                } catch (e) {
                                    console.error('Tauri shell open failed:', e);
                                    window.open(url, '_blank');
                                }
                            } else {
                                window.open(url, '_blank');
                            }
                        })}
                    </div>
                </div>

                <div className="modal-actions">
                    <button className="modal-button cancel-button" onClick={onClose}>
                        <FaTimes /> {t('actions.close')}
                    </button>
                </div>
            </div>
        </div>
    );
}
