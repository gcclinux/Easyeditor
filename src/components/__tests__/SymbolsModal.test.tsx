import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import SymbolsModal from '../SymbolsModal';

jest.mock('../../i18n/LanguageContext', () => ({
  useLanguage: () => ({ t: (key: string) => key }),
}));

describe('SymbolsModal shortcodes', () => {
  it.each([':rocket:', ':sparkles:', ':tada:'])('inserts %s and closes the dialog', (code) => {
    const onInsertSymbol = jest.fn();
    const onClose = jest.fn();
    render(<SymbolsModal onInsertSymbol={onInsertSymbol} onClose={onClose} />);

    fireEvent.click(screen.getByRole('button', { name: code }));

    expect(onInsertSymbol).toHaveBeenCalledWith(code);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('keeps existing symbol insertion unchanged', () => {
    const onInsertSymbol = jest.fn();
    const onClose = jest.fn();
    render(<SymbolsModal onInsertSymbol={onInsertSymbol} onClose={onClose} />);

    fireEvent.click(screen.getByText('∞'));

    expect(onInsertSymbol).toHaveBeenCalledWith('∞');
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
