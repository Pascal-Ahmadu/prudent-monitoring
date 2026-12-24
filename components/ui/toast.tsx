'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { CheckCircleIcon, ExclamationCircleIcon, InformationCircleIcon, XMarkIcon } from '@heroicons/react/20/solid';

export type ToastTone = 'success' | 'error' | 'info';

export interface ToastInput {
  title: string;
  description?: string;
  tone?: ToastTone;
  /** Milliseconds before auto-dismiss; 0 keeps it until closed. Default 5000. */
  duration?: number;
}

interface Toast extends Required<Pick<ToastInput, 'title' | 'tone' | 'duration'>> {
  id: number;
  description?: string;
}

const ToastContext = createContext<{ toast: (input: ToastInput) => void } | null>(null);

const ICON: Record<ToastTone, typeof CheckCircleIcon> = { success: CheckCircleIcon, error: ExclamationCircleIcon, info: InformationCircleIcon };
const ICON_TONE: Record<ToastTone, string> = { success: 'text-emerald-600', error: 'text-red-600', info: 'text-brand-600' };

/**
 * Toasts for things that went right (and small informational notes). They
 * stack bottom-right, auto-dismiss, pause while hovered and can be closed.
 * Failures do not use toasts: those open an error modal so they are read.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);
  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const toast = useCallback((input: ToastInput) => {
    const id = nextId.current++;
    setToasts((t) => [...t.slice(-3), { id, title: input.title, description: input.description, tone: input.tone ?? 'success', duration: input.duration ?? 5000 }]);
  }, []);
  const value = useMemo(() => ({ toast }), [toast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div aria-live="polite" aria-atomic="false" className="pointer-events-none fixed inset-x-4 bottom-4 z-[70] flex flex-col items-end gap-2 sm:inset-x-auto sm:right-6 sm:bottom-6">
        {toasts.map((t) => (
          <ToastCard key={t.id} toast={t} onClose={() => dismiss(t.id)} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

function ToastCard({ toast, onClose }: { toast: Toast; onClose: () => void }) {
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (toast.duration === 0 || paused) return;
    const t = setTimeout(onClose, toast.duration);
    return () => clearTimeout(t);
  }, [toast.duration, paused, onClose]);
  const Icon = ICON[toast.tone];
  return (
    <div
      role="status"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="pointer-events-auto flex w-full max-w-[400px] items-start gap-3 rounded-lg border border-neutral-200 bg-white p-4 shadow-lg animate-[toast-in_200ms_ease-out]"
    >
      <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${ICON_TONE[toast.tone]}`} aria-hidden />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="text-sm font-semibold text-neutral-900">{toast.title}</p>
        {toast.description ? <p className="text-sm text-neutral-600">{toast.description}</p> : null}
      </div>
      <button type="button" aria-label="Dismiss" onClick={onClose} className="grid h-6 w-6 shrink-0 place-items-center rounded text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700">
        <XMarkIcon className="h-4 w-4" aria-hidden />
      </button>
    </div>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx.toast;
}
