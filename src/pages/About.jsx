import { Search, Brain, Zap, ShieldCheck, Store, Languages, Plug, Users, GraduationCap } from 'lucide-react';
import { PageHeader } from '../components/ui.jsx';
import { useConfig } from '../components/ConfigContext.jsx';

const DER = [
  { icon: Search, title: 'Detect', text: 'An AI vision model reads each document. Plain code then compares quantity, gross weight (2% tolerance), value, origin and the certificate stamp, and lists every mismatch.' },
  { icon: Brain, title: 'Explain', text: 'An AI model turns the comparison into 2–3 plain sentences: why each mismatch matters for clearance, in language an importer understands.' },
  { icon: Zap, title: 'Recommend', text: 'It suggests one action — Clear, Ask importer to fix documents, or Hold for inspection. The officer always makes the final decision.' },
];

const TEAM = [
  { name: 'Adam Hasanov', role: 'CEO' },
  { name: 'Tariyel Jabrailov', role: 'COO' },
  { name: 'Turgut Abbasli', role: 'CTO' },
  { name: 'Ravan Guliyev', role: 'CPO' },
];

const initials = (n) => n.split(' ').map((p) => p[0]).join('');

export default function About() {
  const { config, error } = useConfig();
  const steps = [
    { step: 'Document reading', model: config?.steps.extract, what: 'Reads each uploaded page image and returns the 9 extraction fields as JSON (retried once if the JSON is invalid).' },
    { step: 'Explanation', model: config?.steps.explain, what: 'Writes DETECT / EXPLAIN / RECOMMEND from the rule engine’s comparison result.' },
    { step: 'Fix-request message', model: config?.steps.fixMessage, what: 'Drafts the editable message to the importer listing what to correct.' },
  ];

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <PageHeader title="About ClearGateAI" />

      <div className="card p-6">
        <div className="flex items-start gap-4">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-ok/10"><ShieldCheck className="h-6 w-6 text-ok" /></div>
          <div>
            <h2 className="text-lg font-semibold text-white">A decision-support layer for customs and importers</h2>
            <p className="mt-2 leading-relaxed text-slate-400">
              ClearGateAI checks a shipment’s trade documents <em>before</em> the cargo arrives. It doesn’t replace customs portals or the
              officer — it reads the commercial invoice, packing list and certificate of origin, flags inconsistencies between them, and
              explains what to fix, so problems are solved on paper instead of at the border.
            </p>
          </div>
        </div>
      </div>

      <h2 className="mt-12 text-xl font-bold text-white">Detect → Explain → Recommend</h2>
      <div className="mt-4 grid gap-4 md:grid-cols-3">
        {DER.map(({ icon: Icon, title, text }) => (
          <div key={title} className="card p-6">
            <Icon className="h-6 w-6 text-ai" />
            <h3 className="mt-3 font-semibold text-white">{title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">{text}</p>
          </div>
        ))}
      </div>

      <h2 className="mt-12 text-xl font-bold text-white">{config?.provider || 'AI'} inside</h2>
      <p className="mt-1 text-sm text-slate-400">
        Every AI step uses {config ? `${config.provider} via ${config.apiHost}` : 'the configured AI API'}. Model names below come from the server configuration.
        Comparison and risk scoring are plain code, not AI.
      </p>
      <div className="card mt-4 overflow-x-auto">
        <table className="w-full min-w-[560px] text-sm">
          <thead>
            <tr className="border-b border-line text-left text-xs uppercase tracking-wider text-slate-500">
              <th className="px-4 py-3 font-semibold">Step</th>
              <th className="px-4 py-3 font-semibold">Model used</th>
              <th className="px-4 py-3 font-semibold">What it does</th>
            </tr>
          </thead>
          <tbody>
            {steps.map((s) => (
              <tr key={s.step} className="border-b border-line/60 last:border-0">
                <td className="px-4 py-3 font-medium text-white">{s.step}</td>
                <td className="px-4 py-3 font-mono text-xs text-blue-300">{s.model || (error ? 'unavailable (server not reachable)' : 'loading…')}</td>
                <td className="px-4 py-3 text-slate-400">{s.what}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="mt-12 text-xl font-bold text-white">Who it’s for</h2>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div className="card p-6">
          <Users className="h-6 w-6 text-ai" />
          <h3 className="mt-3 font-semibold text-white">Customs officers</h3>
          <p className="mt-2 text-sm text-slate-400">Faster document checks: mismatches are surfaced and scored, so attention goes to the shipments that need it.</p>
        </div>
        <div className="card p-6">
          <Store className="h-6 w-6 text-ok" />
          <h3 className="mt-3 font-semibold text-white">Importers & SMEs</h3>
          <p className="mt-2 text-sm text-slate-400">Fix paperwork mistakes early, before they turn into held cargo and storage or demurrage fees.</p>
        </div>
      </div>

      <h2 className="mt-12 text-xl font-bold text-white">Next steps <span className="ml-2 rounded-full border border-line px-2.5 py-0.5 align-middle text-xs font-semibold text-slate-400">Future work — not built yet</span></h2>
      <ul className="mt-4 grid gap-3 md:grid-cols-3">
        {[
          { icon: Languages, t: 'Arabic and Azerbaijani documents' },
          { icon: Plug, t: 'Connecting to government customs portals via API' },
          { icon: Store, t: 'Supplier history' },
        ].map(({ icon: Icon, t }) => (
          <li key={t} className="card flex items-center gap-3 border-dashed p-4 text-sm text-slate-300"><Icon className="h-5 w-5 shrink-0 text-slate-500" /> {t}</li>
        ))}
      </ul>

      <h2 className="mt-12 text-xl font-bold text-white">Team</h2>
      <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4">
        {TEAM.map((m) => (
          <div key={m.name} className="card p-5 text-center">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-gradient-to-br from-ai/40 to-ok/40 text-lg font-bold text-white">{initials(m.name)}</div>
            <p className="mt-3 font-semibold text-white">{m.name}</p>
            <p className="text-sm text-slate-400">{m.role}</p>
          </div>
        ))}
      </div>
      <div className="card mt-4 flex items-center gap-4 p-5">
        <GraduationCap className="h-7 w-7 shrink-0 text-warn" />
        <div>
          <p className="font-semibold text-white">Artoghrul Qayibov</p>
          <p className="text-sm text-slate-400">Academic advisor · Baku Engineering University</p>
        </div>
      </div>
    </div>
  );
}
