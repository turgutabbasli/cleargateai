import { AGENTS, type AgentName, type AgentStep } from '@/lib/schemas';

const JOB: Record<AgentName, string> = {
  Reader: 'Reads the documents',
  Matcher: 'Compares the values with fixed rules',
  Challenger: 'Asks what an inspector may ask',
  Fixer: 'Drafts the message to the supplier',
};
const STATUS = { waiting: 'Waiting', working: 'Working', done: 'Done', failed: 'Failed', skipped: 'Not needed' } as const;
const STYLE: Record<keyof typeof STATUS, string> = {
  waiting: 'border-line text-muted', skipped: 'border-line text-muted', working: 'border-teal text-teal', done: 'border-teal bg-teal text-bg', failed: 'border-amber text-amber',
};
export const seconds = (ms: number): string => (ms < 100 ? 'under 0.1 s' : `${(ms / 1000).toFixed(1)} s`);

/** Shows only steps that really happened. */
export default function AgentCards({ steps, finished = false }: { steps: AgentStep[]; finished?: boolean }) {
  return (
    <ol className="grid gap-4 md:grid-cols-2">
      {AGENTS.map((agent) => {
        const own = steps.filter((s) => s.agent === agent);
        const last = own.at(-1);
        const status = last?.status ?? (finished ? 'skipped' : 'waiting');
        return (
          <li key={agent} className={`rounded-xl border bg-panel p-5 ${status === 'working' ? 'border-teal' : 'border-line'}`}>
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-xl">{agent}</h3>
              <span className={`rounded-md border px-2.5 py-0.5 font-semibold ${STYLE[status]}`}>{STATUS[status]}</span>
            </div>
            <p className="text-muted">{JOB[agent]}</p>
            {own.map((s) => (
              <p key={s.id} className="mt-3">{s.summary}{s.durationMs !== null && <span className="whitespace-nowrap text-muted"> ({seconds(s.durationMs)})</span>}</p>
            ))}
          </li>
        );
      })}
    </ol>
  );
}
