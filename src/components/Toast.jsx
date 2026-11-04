import { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertTriangle, Info } from 'lucide-react';

const Ctx = createContext(() => {});

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const toast = useCallback((message, tone = 'ok') => {
    const id = Math.random();
    setToasts((t) => [...t, { id, message, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);
  const icon = { ok: CheckCircle2, bad: AlertTriangle, info: Info };
  const color = { ok: 'text-ok', bad: 'text-bad', info: 'text-ai' };
  return (
    <Ctx.Provider value={toast}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex flex-col gap-2">
        {toasts.map((t) => {
          const Icon = icon[t.tone] || Info;
          return (
            <div key={t.id} role="status" className="toast-in card pointer-events-auto flex items-center gap-2.5 px-4 py-3 text-sm shadow-2xl shadow-black/50">
              <Icon className={`h-4 w-4 ${color[t.tone]}`} />
              <span className="text-slate-100">{t.message}</span>
            </div>
          );
        })}
      </div>
    </Ctx.Provider>
  );
}

export const useToast = () => useContext(Ctx);
