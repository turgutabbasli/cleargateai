'use client';

import { useState } from 'react';
import { requestMessage } from '@/lib/client';
import { LANGUAGES, LANGUAGE_LABELS, languageSchema, type Finding, type Language, type SupplierMessage } from '@/lib/schemas';

const MAX_MAILTO = 1900; // longer links do not open in some email programs

interface Props {
  findings: Finding[];
  initial: Partial<Record<Language, SupplierMessage>>;
  invoiceNumber: string | null;
}

export default function MessageEditor({ findings, initial, invoiceNumber }: Props) {
  const [language, setLanguage] = useState<Language>('en');
  const [messages, setMessages] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const message = messages[language];

  const write = async (lang: Language): Promise<void> => {
    setBusy(true);
    setError(null);
    try {
      const m = await requestMessage(findings, lang, invoiceNumber);
      setMessages((old) => ({ ...old, [lang]: m }));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The message could not be written.');
    } finally {
      setBusy(false);
    }
  };
  const changeLanguage = (lang: Language): void => {
    setLanguage(lang); setStatus(null); setError(null);
    if (!messages[lang]) void write(lang);
  };
  const edit = (part: Partial<SupplierMessage>): void => {
    if (!message) return;
    setStatus(null);
    setMessages((old) => ({ ...old, [language]: { ...message, ...part } }));
  };
  const copy = async (text: string): Promise<boolean> => {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Older browsers and pages without permission: copy through a hidden text box.
      const box = document.createElement('textarea');
      box.value = text;
      box.style.position = 'fixed';
      box.style.opacity = '0';
      document.body.append(box);
      const focused = document.activeElement;
      box.select();
      const ok = document.execCommand('copy');
      box.remove();
      if (focused instanceof HTMLElement) focused.focus();
      return ok;
    }
  };
  const approveAndCopy = async (): Promise<void> => {
    if (!message) return;
    const ok = await copy(`${message.subject}\n\n${message.body}`);
    setStatus(ok ? 'Approved and copied. Nothing was sent.' : 'The browser did not allow copying. Please select the text and copy it.');
  };
  const approveAndOpen = async (): Promise<void> => {
    if (!message) return;
    const subject = `mailto:?subject=${encodeURIComponent(message.subject)}`;
    const full = `${subject}&body=${encodeURIComponent(message.body.replace(/\r?\n/g, '\r\n'))}`;
    if (full.length <= MAX_MAILTO) {
      setStatus('Approved. Your email program opens with the message. Nothing was sent.');
      window.location.href = full;
      return;
    }
    const ok = await copy(message.body);
    setStatus(ok ? 'Approved. The text is too long for an email link, so it was copied. Paste it into the email.' : 'The text is too long for an email link. Please copy it into the email yourself.');
    window.location.href = subject;
  };

  return (
    <section aria-labelledby="message" className="panel">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="message" className="text-2xl">Message to the supplier</h2>
          <p className="mt-2 text-muted">A draft written by AI. Read it and change it if you like. Nothing is sent automatically.</p>
        </div>
        <div>
          <label htmlFor="language" className="mb-2 block font-semibold">Language</label>
          <select id="language" className="field" value={language} disabled={busy} onChange={(e) => changeLanguage(languageSchema.parse(e.target.value))}>
            {LANGUAGES.map((l) => <option key={l} value={l}>{LANGUAGE_LABELS[l]}</option>)}
          </select>
        </div>
      </div>
      {busy && <p role="status" className="mt-6">The Fixer is writing the message in {LANGUAGE_LABELS[language]}.</p>}
      {!busy && message && (
        <div className="mt-6 space-y-4" lang={language}>
          <div>
            <label htmlFor="subject" lang="en" className="mb-2 block font-semibold">Subject</label>
            <input id="subject" className="field" value={message.subject} maxLength={200} onChange={(e) => edit({ subject: e.target.value })} />
          </div>
          <div>
            <label htmlFor="body" lang="en" className="mb-2 block font-semibold">Text</label>
            <textarea id="body" rows={13} className="field resize-y leading-relaxed" value={message.body} maxLength={4000} onChange={(e) => edit({ body: e.target.value })} />
          </div>
        </div>
      )}
      {error && <p role="alert" className="mt-6 text-amber">{error}</p>}
      <div className="mt-6 flex flex-wrap gap-3">
        {!busy && !message && <button type="button" className="btn-main" onClick={() => void write(language)}>Write the message</button>}
        {message && !busy && (
          <>
            <button type="button" className="btn-main" disabled={!message.body.trim()} onClick={() => void approveAndCopy()}>Approve and copy</button>
            <button type="button" className="btn-plain" disabled={!message.body.trim()} onClick={() => void approveAndOpen()}>Approve and open in email</button>
          </>
        )}
      </div>
      <p role="status" className="mt-4 min-h-6 text-teal">{status}</p>
    </section>
  );
}
