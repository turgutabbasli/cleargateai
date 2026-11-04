import { ShieldCheck } from 'lucide-react';

export default function Logo() {
  return (
    <span className="flex items-center gap-2">
      <span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-ok/90 to-ai/90">
        <ShieldCheck className="h-5 w-5 text-white" />
      </span>
      <span className="text-lg font-extrabold tracking-tight text-white">
        ClearGate<span className="text-ok">AI</span>
      </span>
    </span>
  );
}
