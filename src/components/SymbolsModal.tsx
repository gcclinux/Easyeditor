
import { FaTimes } from 'react-icons/fa';
import { VscSymbolKeyword } from "react-icons/vsc";
import { useLanguage } from '../i18n/LanguageContext';
import useEscapeKey from '../utils/useEscapeKey';
import './symbolsModal.css';

type Props = {
    onInsertSymbol: (symbol: string) => void;
    onClose: () => void;
};

const SYMBOLS = [
    '∆', '∇', '∑', '√', '∞', '№', '∠', '⋀', '⋁', '∴',
    '∵', '∶', '∷', '∸', '∹', '⊢', '⊣', '⊤', '⊥', '©',
    '←', '↑', '→', '↓', '↔', '↕', '↖', '↗', '↘', '↙',
    '⇄', '⇅', '⇆', '⇈', '⇉', '⇊', '⇐', '⇑', '⇒', '⇓'
];

const SHORTCODES = [
    { code: ':rocket:', emoji: '🚀' },
    { code: ':sparkles:', emoji: '✨' },
    { code: ':tada:', emoji: '🎉' },
    { code: ':fire:', emoji: '🔥' },
    { code: ':star:', emoji: '⭐' },
    { code: ':bulb:', emoji: '💡' },
    { code: ':heart:', emoji: '❤️' },
    { code: ':bug:', emoji: '🐛' },
    { code: ':eyes:', emoji: '👀' },
    { code: ':wave:', emoji: '👋' },
];

export default function SymbolsModal({
    onInsertSymbol,
    onClose
}: Props) {
    const { t } = useLanguage();
    useEscapeKey(onClose);

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="modal-content symbols-modal" onClick={(e) => e.stopPropagation()}>
                <h2>
                    <VscSymbolKeyword /> Symbols
                </h2>

                <div className="symbols-tiles-grid">
                    {SYMBOLS.map((symbol, index) => (
                        <div
                            key={index}
                            className="symbols-tile"
                            onClick={() => {
                                onInsertSymbol(symbol);
                                onClose();
                            }}
                        >
                            <span className="symbols-tile-content">{symbol}</span>
                        </div>
                    ))}
                </div>

                <h3 className="symbols-section-title">{t('symbols.shortcodes')}</h3>
                <div className="symbols-tiles-grid">
                    {SHORTCODES.map(({ code, emoji }) => (
                        <button
                            key={code}
                            type="button"
                            className="symbols-tile symbols-shortcode-tile"
                            title={code}
                            aria-label={code}
                            onClick={() => {
                                onInsertSymbol(code);
                                onClose();
                            }}
                        >
                            <span className="symbols-tile-content" aria-hidden="true">{emoji}</span>
                            <span className="symbols-shortcode-label" aria-hidden="true">{code}</span>
                        </button>
                    ))}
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
