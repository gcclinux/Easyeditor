import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import FormattingModal from '../FormattingModal';
import { insertHtmlFormatting, type HtmlFormattingTag } from '../../insertMarkdown';
import en from '../../i18n/locales/en.json';

jest.mock('../../i18n/LanguageContext', () => ({
  useLanguage: () => ({
    t: (key: string) => {
      const [section, name] = key.split('.');
      if (section === 'format') return en.format[name as keyof typeof en.format];
      return key;
    },
  }),
}));

const examples: [HtmlFormattingTag, string, string][] = [
  ['mark', 'Highlight', '<mark>marked</mark>'],
  ['kbd', 'Keyboard', '<kbd>Ctrl</kbd>'],
  ['sub', 'Subscript', 'H<sub>2</sub>O'],
  ['sup', 'Superscript', 'x<sup>2</sup>'],
  ['u', 'Underline', '<u>underlined</u>'],
  ['small', 'Small text', '<small>fine print</small>'],
  ['abbr', 'Abbreviation', '<abbr title="HyperText Markup Language">HTML</abbr>'],
];

describe('HTML formatting', () => {
  it.each(examples)('inserts the %s example at the cursor', (tag, _label, example) => {
    const textarea = document.createElement('textarea');
    textarea.value = 'before after';
    textarea.setSelectionRange(7, 7);
    const setContent = jest.fn();
    const cursor = { current: 0 };

    insertHtmlFormatting({ current: textarea }, textarea.value, setContent, cursor, tag);

    expect(setContent).toHaveBeenCalledWith(`before ${example}after`);
    expect(cursor.current).toBe(7 + example.length);
  });

  it.each(examples)('wraps selected text in %s tags', (tag) => {
    const textarea = document.createElement('textarea');
    textarea.value = 'before text after';
    textarea.setSelectionRange(7, 11);
    const setContent = jest.fn();
    const cursor = { current: 0 };

    insertHtmlFormatting({ current: textarea }, textarea.value, setContent, cursor, tag);

    const wrapped = tag === 'abbr'
      ? '<abbr title="Full meaning">text</abbr>'
      : `<${tag}>text</${tag}>`;
    expect(setContent).toHaveBeenCalledWith(`before ${wrapped} after`);
    expect(cursor.current).toBe(7 + wrapped.length);
  });

  it.each(examples)('shows the %s example and invokes the corresponding action', (tag, label, example) => {
    const onHtmlFormatting = jest.fn();
    const onClose = jest.fn();
    const noop = () => {};
    render(
      <FormattingModal
        onCodeLine={noop}
        onCodeBlock={noop}
        onBold={noop}
        onItalic={noop}
        onStrike={noop}
        onNewLine={noop}
        onClearText={noop}
        onHtmlFormatting={onHtmlFormatting}
        onClose={onClose}
      />
    );

    expect(screen.getByText(example)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: new RegExp(label) }));
    expect(onHtmlFormatting).toHaveBeenCalledWith(tag);
    expect(onClose).toHaveBeenCalled();
  });
});
