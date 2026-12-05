import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import FileModal from '../FileModal';
import en from '../../i18n/locales/en.json';

jest.mock('../../i18n/LanguageContext', () => ({
  useLanguage: () => ({
    t: (key: string) => {
      const [section, name] = key.split('.');
      return section === 'menu' ? en.menu[name as keyof typeof en.menu] : key;
    },
  }),
}));

describe('FileModal save actions', () => {
  const noop = () => {};
  const props = {
    onNewFile: noop,
    onOpenMarkdown: noop,
    onOpenTxt: noop,
    onOpenEncrypted: noop,
    onSupport: noop,
    onSelectTheme: noop,
    onSelectLanguage: noop,
    onAPI: noop,
    onAbout: noop,
  };

  it.each([
    ['Save', 'onSave'],
    ['Save As', 'onSaveAs'],
  ] as const)('calls %s and closes the modal', (label, action) => {
    const onSave = jest.fn();
    const onSaveAs = jest.fn();
    const onClose = jest.fn();
    render(<FileModal {...props} onSave={onSave} onSaveAs={onSaveAs} onClose={onClose} />);

    fireEvent.click(screen.getByText(label));

    expect(action === 'onSave' ? onSave : onSaveAs).toHaveBeenCalledTimes(1);
    expect(action === 'onSave' ? onSaveAs : onSave).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('omits save actions when their callbacks are not provided', () => {
    render(<FileModal {...props} onClose={noop} />);

    expect(screen.queryByText('Save')).not.toBeInTheDocument();
    expect(screen.queryByText('Save As')).not.toBeInTheDocument();
  });
});
