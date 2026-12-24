/** The button that copies the problem report, for a player whose game misbehaves to paste into a chat. */
import { useState } from 'react';

import { report } from '../game/report';
import { m } from '../i18n';

const select = (el: HTMLTextAreaElement) => {
  el.focus();
  el.select();
};

export function ProblemReport() {
  const [copied, setCopied] = useState(false);
  /** The report itself, once the browser has refused to copy it. */
  const [text, setText] = useState('');
  const copy = async () => {
    const made = report();
    try {
      await navigator.clipboard.writeText(made);
      setCopied(true);
      setText('');
    } catch {
      setCopied(false);
      setText(made);
    }
  };
  return (
    <div>
      <button
        type="button"
        data-cuelume-tap
        className="plate plain text-lg [&:hover]:border-enamel"
        onClick={() => {
          void copy();
        }}
      >
        {m.report_copy()}
      </button>
      <output className="mt-2 block text-base font-semibold">
        {copied ? m.report_copied() : text ? m.report_select() : m.report_about()}
      </output>
      {text && (
        <textarea
          key={text}
          ref={select}
          readOnly
          rows={5}
          aria-label={m.report_copy()}
          value={text}
          className="mt-2 block w-full rounded-[3px] border-[3px] border-soot bg-white p-2 text-sm text-soot select-text"
        />
      )}
    </div>
  );
}
