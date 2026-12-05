import { useMemo, type ReactNode } from 'react'
import { Toast } from '@/components/ui/Toast'
import { ToastContext } from '@/components/ui/useToast'
import { useToastQueue } from '@/components/ui/useToastQueue'

type ToastProviderProps = { children: ReactNode }

export function ToastProvider({ children }: ToastProviderProps) {
  const { toasts, showToast, dismiss } = useToastQueue()
  const value = useMemo(() => ({ showToast }), [showToast])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        role="region"
        aria-label="Notifications"
        className="fixed inset-x-4 bottom-4 z-50 flex flex-col gap-2 sm:left-auto sm:w-96"
      >
        {toasts.map((toast) => (
          <Toast key={toast.id} toast={toast} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  )
}
