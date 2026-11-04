import { useConfig } from './ConfigContext.jsx';

export default function Footer() {
  const { config } = useConfig();
  return (
    <footer className="border-t border-line">
      <div className="mx-auto max-w-7xl px-4 py-8 text-center text-sm leading-relaxed text-slate-500 sm:px-6">
        Team: Adam Hasanov, Tariyel Jabrailov, Turgut Abbasli, Ravan Guliyev · Baku Engineering University · Powered by {config?.provider || 'AI'}
        API ({config?.model || 'model not loaded — is the server running?'})
      </div>
    </footer>
  );
}
