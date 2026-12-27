import type { AgentStep } from '@/lib/schemas';
import AgentCards from './AgentCards';

interface Props {
  name: string;
  steps: AgentStep[];
  error: string | null;
  slow: boolean;
  backLabel: string;
  onRetry: () => void;
  onBack: () => void;
  onSaved: (() => void) | null;
}

export default function WorkingScreen({ name, steps, error, slow, backLabel, onRetry, onBack, onSaved }: Props) {
  const current = steps.findLast((s) => s.status === 'working');
  return (
    <section className="space-y-6">
      <div>
        <h1 tabIndex={-1} className="text-3xl sm:text-4xl">{error ? 'The check stopped' : `Checking ${name}`}</h1>
        <p aria-live="polite" className="mt-3 text-lg text-muted">{error ? 'Nothing was changed. You can try again.' : current ? `${current.agent}: ${current.summary}` : 'Sending the documents'}</p>
      </div>
      <AgentCards steps={steps} finished={error !== null} />
      {error && <p role="alert" className="rounded-xl border border-amber p-5 text-lg text-amber">{error}</p>}
      {slow && !error && <p role="status" className="rounded-xl border border-line p-5">This is taking longer than usual. The check is still running.</p>}
      <div className="flex flex-wrap gap-3">
        {error && <button type="button" className="btn-main" onClick={onRetry}>Try again</button>}
        {(error || slow) && onSaved && <button type="button" className={error ? 'btn-plain' : 'btn-main'} onClick={onSaved}>Show saved result</button>}
        <button type="button" className="btn-plain" onClick={onBack}>{error ? backLabel : 'Cancel'}</button>
      </div>
    </section>
  );
}
