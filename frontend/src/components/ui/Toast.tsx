import { AlertCircle, CheckCircle2, Info, X, type LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import type { ToastMessage, ToastVariant } from '@/components/ui/useToast'

type ToastProps = { toast: ToastMessage; onDismiss: (id: number) => void }

const ICONS: Record<ToastVariant, { icon: LucideIcon; color: string }> = {
  info: { icon: Info, color: 'text-zinc-500 dark:text-zinc-400' },
  success: { icon: CheckCircle2, color: 'text-emerald-600 dark:text-emerald-400' },
  error: { icon: AlertCircle, color: 'text-rose-600 dark:text-rose-400' },
}

export function Toast({ toast, onDismiss }: ToastProps) {
  const { icon: Icon, color } = ICONS[toast.variant]
  return (
    <div
      role={toast.variant === 'error' ? 'alert' : 'status'}
      className="flex items-start gap-3 rounded-md border border-zinc-200 bg-white p-3 text-sm text-zinc-900 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
    >
      <Icon size={16} aria-hidden="true" className={`mt-1 shrink-0 ${color}`} />
      <p className="flex-1">{toast.message}</p>
      <Button variant="ghost" size="sm" aria-label="Dismiss notification" onClick={() => onDismiss(toast.id)} className="-m-1 px-2">
        <X size={16} aria-hidden="true" />
      </Button>
    </div>
  )
}
