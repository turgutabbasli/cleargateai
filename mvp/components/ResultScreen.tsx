'use client';

import { useMemo, useState } from 'react';
import { matchDocuments, type ComparisonStatus } from '@/lib/agents/matcher';
import { supplierFindings } from '@/lib/agents/fixer-rules';
import { ACCEPT } from '@/lib/files';
import { calculateFine } from '@/lib/fine';
import { formatNumber, parsePrintedNumber } from '@/lib/numbers';
import { fieldLabel, splitDocPath } from '@/lib/paths';
import { DOC_LABELS, DOC_TYPES, type Concern, type DocType, type DocumentSet, type Finding, type Severity } from '@/lib/schemas';
import { POINTS, RISK_LABELS, calculateRisk, riskLevel, type RiskLevel, type RiskScore } from '@/lib/score';
import AgentCards from './AgentCards';
import type { Result } from './App';
import MessageEditor from './MessageEditor';
import { fileProblem } from './UploadScreen';

const RISK_STYLE: Record<RiskLevel, string> = { low: 'border-teal bg-teal text-bg', medium: 'border-amber text-amber', high: 'border-amber bg-amber text-bg' };
const SEVERITY_STYLE: Record<Severity, string> = { high: 'border-amber bg-amber text-bg', medium: 'border-amber text-amber', low: 'border-line text-muted' };
const SEVERITY_LABEL: Record<Severity, string> = { high: 'High', medium: 'Medium', low: 'Low' };
const COMPARISON: Record<ComparisonStatus, { label: string; style: string }> = {
  match: { label: 'Match', style: 'text-teal' }, mismatch: { label: 'Mismatch', style: 'text-amber' }, not_compared: { label: 'Not compared', style: 'text-muted' },
};

interface Props {
  result: Result;
  demo: boolean;
  goodsValue: string;
  onGoodsValue: (v: string) => void;
  onCorrect: (type: DocType, file: File | 'sample') => void;
  onReset: () => void;
}

export default function ResultScreen({ result, demo, goodsValue, onGoodsValue, onCorrect, onReset }: Props) {
  const { documents, concerns, steps, notices } = result.output;
  // The Matcher and the score always run here, on live and on saved data.
  const matched = useMemo(() => matchDocuments(documents), [documents]);
  const risk = calculateRisk(matched.findings);
  const hasHigh = risk.counts.high > 0;

  return (
    <div className="space-y-12">
      <section>
        {result.saved && (
          <p className="mb-5 inline-block rounded-md border border-amber px-3 py-1.5 font-semibold text-amber">
            Saved result{result.saved.partly ? ' (partly): only the replaced document was read live' : ''}
            {result.saved.origin === 'hand-written' ? ', written by hand' : `, recorded ${new Date(result.saved.recordedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 tabIndex={-1} className="text-3xl sm:text-4xl">{result.name}</h1>
          <p className={`rounded-lg border px-4 py-2 font-head text-xl font-bold ${RISK_STYLE[risk.level]}`}>{RISK_LABELS[risk.level]}: {risk.score} of 100</p>
        </div>
        {result.previousScore !== null && <BeforeAfter before={result.previousScore} after={risk.score} />}
        <ScoreDetails risk={risk} />
        {[...notices, ...matched.checks].map((n) => <p key={n} className="mt-4 rounded-xl border border-amber p-4">{n}</p>)}
      </section>

      <section aria-labelledby="findings">
        <h2 id="findings" className="text-2xl">{matched.findings.length ? 'What does not agree' : 'No problems found'}</h2>
        {!matched.findings.length && <p className="mt-3 text-lg">The values that appear in more than one document agree. Please still read the documents before shipping.</p>}
        <ul className="mt-5 space-y-4">{matched.findings.map((f) => <FindingCard key={f.id} finding={f} />)}</ul>
      </section>

      {hasHigh && <FineBox findings={matched.findings} goodsValue={goodsValue} onGoodsValue={onGoodsValue} />}

      {concerns.length > 0 && <Concerns concerns={concerns} documents={documents} />}

      {supplierFindings(matched.findings).length > 0 && (
        <MessageEditor findings={matched.findings} initial={result.messages} invoiceNumber={documents.invoice?.documentNumber.value ?? null} />
      )}

      <section aria-labelledby="comparison">
        <h2 id="comparison" className="text-2xl">All compared values</h2>
        <div className="mt-5 overflow-x-auto rounded-xl border border-line" role="region" aria-labelledby="comparison" tabIndex={0}>
          <table className="w-full min-w-[46rem] border-collapse text-left">
            <thead className="bg-panel">
              <tr>
                <th scope="col" className="px-4 py-3">Field</th>
                {DOC_TYPES.map((d) => <th key={d} scope="col" className="px-4 py-3">{DOC_LABELS[d]}</th>)}
                <th scope="col" className="px-4 py-3">Result</th>
              </tr>
            </thead>
            <tbody>
              {matched.comparison.map((r) => (
                <tr key={r.field} className="border-t border-line align-top">
                  <th scope="row" className="px-4 py-3 font-semibold">{r.label}</th>
                  {DOC_TYPES.map((d) => <td key={d} className="break-words px-4 py-3">{r.cells[d] ?? <span className="text-muted">{documents[d] ? 'Not stated' : 'No document'}</span>}</td>)}
                  <td className="px-4 py-3"><span className={`font-semibold ${COMPARISON[r.status].style}`}>{COMPARISON[r.status].label}</span>{r.note && <span className="block text-muted">{r.note}</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <Correction result={result} demo={demo} onCorrect={onCorrect} />

      <details className="rounded-xl border border-line p-5">
        <summary className="font-head text-xl font-semibold">How the agents worked{result.saved && !result.saved.partly ? ' (saved steps)' : ''}</summary>
        <div className="mt-5"><AgentCards steps={steps} finished /></div>
      </details>

      <button type="button" className="btn-plain" onClick={onReset}>Check another shipment</button>
    </div>
  );
}

function BeforeAfter({ before, after }: { before: number; after: number }) {
  const cell = (label: string, score: number) => (
    <div className="flex-1 p-5">
      <p className="text-muted">{label}</p>
      <p className="font-head text-3xl font-bold">{score}</p>
      <p className={score >= 15 ? 'text-amber' : 'text-teal'}>{RISK_LABELS[riskLevel(score)]}</p>
    </div>
  );
  return (
    <div className="mt-6 flex divide-x divide-line rounded-xl border border-line bg-panel" role="group" aria-label="Risk score before and after the correction">
      {cell('Before the correction', before)}
      {cell('After the correction', after)}
    </div>
  );
}

function ScoreDetails({ risk }: { risk: RiskScore }) {
  const parts = (['high', 'medium', 'low'] as const).filter((s) => risk.counts[s]).map((s) => `${risk.counts[s]} ${s} x ${POINTS[s]}`);
  return (
    <p className="mt-4 text-muted">
      {parts.length ? `How the score is calculated: ${parts.join(' + ')} = ${risk.rawPoints} points${risk.rawPoints > risk.score ? `, limited to ${risk.score}` : ''}.` : 'The score is 0 because the fixed rules found no problems.'}{' '}
      Fixed rules calculate the score, not AI.
    </p>
  );
}

function FindingCard({ finding: f }: { finding: Finding }) {
  return (
    <li className="panel">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h3 className="text-xl">{f.title}</h3>
        <span className={`rounded-md border px-2.5 py-0.5 font-semibold ${SEVERITY_STYLE[f.severity]}`}>{SEVERITY_LABEL[f.severity]}</span>
      </div>
      <p className="mt-2 text-muted">{f.explanation}</p>
      <dl className="mt-5 grid gap-3 sm:auto-cols-fr sm:grid-flow-col">
        {f.values.map((v, i) => (
          <div key={i} className="rounded-lg border border-line bg-bg p-4">
            <dt className="text-muted">{DOC_LABELS[v.document]}</dt>
            <dd className="mt-1 break-words font-head text-2xl font-semibold">{v.value}</dd>
            {v.sourceText && <dd className="mt-2 break-words text-muted">In the document: <q>{v.sourceText}</q></dd>}
          </div>
        ))}
      </dl>
    </li>
  );
}

function FineBox({ findings, goodsValue, onGoodsValue }: { findings: Finding[]; goodsValue: string; onGoodsValue: (v: string) => void }) {
  const amount = goodsValue.trim() ? (parsePrintedNumber(goodsValue)?.value ?? null) : null;
  const fine = calculateFine(amount, findings);
  return (
    <section aria-labelledby="fine" className="panel">
      <h2 id="fine" className="text-2xl">Possible fine</h2>
      <div className="mt-4 grid gap-6 md:grid-cols-2">
        <div>
          <label htmlFor="fine-value" className="mb-2 block font-semibold">Goods value in AZN</label>
          <input id="fine-value" inputMode="decimal" autoComplete="off" className="field" placeholder="For example 20,000" value={goodsValue} onChange={(e) => onGoodsValue(e.target.value)} />
          {goodsValue.trim() !== '' && amount === null && <p className="mt-2 text-amber">Please enter a number.</p>}
        </div>
        <div aria-live="polite">
          {fine?.kind === 'range' && <p className="font-head text-3xl font-bold text-amber">{formatNumber(fine.min)} to {formatNumber(fine.max)} AZN</p>}
          {fine?.kind === 'specialist' && <p className="text-xl font-semibold text-amber">A stricter procedure may apply. Ask a customs specialist.</p>}
          {fine === null && <p className="text-muted">Enter the value of the goods to see an estimate.</p>}
        </div>
      </div>
      {fine?.kind === 'range' && <p className="mt-4 text-muted">Possible fine if the mistake reaches the customs declaration (Code of Administrative Offences, Art. 482.2). This is an estimate, not legal advice.</p>}
    </section>
  );
}

function Concerns({ concerns, documents }: { concerns: Concern[]; documents: DocumentSet }) {
  return (
    <section aria-labelledby="concerns">
      <h2 id="concerns" className="text-2xl">An inspector may ask</h2>
      <p className="mt-2 text-muted">These questions come from AI. They do not change the risk score.</p>
      <ul className="mt-5 space-y-4">
        {concerns.map((c) => {
          const at = splitDocPath(c.field, documents);
          return (
            <li key={`${c.field}${c.title}`} className="rounded-xl border border-line p-5">
              <h3 className="text-xl">{c.title}</h3>
              <p className="mt-1">{c.reason}</p>
              {at && <p className="mt-2 text-muted">About the {fieldLabel(at.path)} on the {DOC_LABELS[at.document].toLowerCase()}. Importance: {c.severity}.</p>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Correction({ result, demo, onCorrect }: Pick<Props, 'result' | 'demo' | 'onCorrect'>) {
  const [type, setType] = useState<DocType>('packing');
  const [error, setError] = useState<string | null>(null);
  const showSample = result.sampleId === 'a' && result.previousScore === null;
  return (
    <section aria-labelledby="correct" className="panel">
      <h2 id="correct" className="text-2xl">Did the supplier send a corrected document?</h2>
      <p className="mt-2 text-muted">Replace one document and check again. You will see the old and the new risk score together.</p>
      <div className="mt-5 flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="replace" className="mb-2 block font-semibold">Document to replace</label>
          <select id="replace" className="field" value={type} onChange={(e) => setType(e.target.value as DocType)}>
            {DOC_TYPES.map((d) => <option key={d} value={d}>{DOC_LABELS[d]}</option>)}
          </select>
        </div>
        <label className="btn-main has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-amber">
          <input type="file" accept={ACCEPT} className="sr-only" aria-label="Upload corrected document"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              const problem = fileProblem(file);
              setError(problem);
              if (!problem) onCorrect(type, file);
            }} />
          Upload corrected document
        </label>
        {showSample && <button type="button" className="btn-plain" onClick={() => onCorrect('packing', 'sample')}>{demo ? 'Show' : 'Use'} the corrected example packing list</button>}
      </div>
      {error && <p role="alert" className="mt-4 text-amber">{error}</p>}
    </section>
  );
}
