import { X } from 'lucide-react'
import { useToast } from '@/context/ToastContext'
import { cn } from '@/lib/cn'

export function ToastViewport() {
  const { toasts, dismissToast } = useToast()

  if (!toasts.length) return null

  return (
    <div className="pointer-events-none fixed right-4 top-4 z-[100] flex w-full max-w-sm flex-col gap-2">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={cn(
            'pointer-events-auto rounded-xl border px-4 py-3 shadow-soft-lg',
            toast.tone === 'success' && 'border-emerald-200 bg-emerald-50 text-emerald-900',
            toast.tone === 'error' && 'border-rose-200 bg-rose-50 text-rose-900',
            toast.tone === 'info' && 'border-slate-200 bg-white text-slate-900',
          )}
        >
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm font-medium">{toast.message}</p>
            <button onClick={() => dismissToast(toast.id)} className="text-slate-500 hover:text-slate-700">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      ))}
    </div>
  )
}
