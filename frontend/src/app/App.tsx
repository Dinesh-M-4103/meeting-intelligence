import { RouterProvider } from 'react-router-dom'
import { router } from '@/app/routes'
import { ToastProvider } from '@/components/ui/ToastProvider'

export function App() {
  return (
    <ToastProvider>
      <RouterProvider router={router} />
    </ToastProvider>
  )
}
