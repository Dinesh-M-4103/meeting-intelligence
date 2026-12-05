import { RouterProvider } from 'react-router-dom'
import { router } from '@/app/routes'
import { ToastProvider } from '@/components/ui/ToastProvider'
import { ChatProvider } from '@/features/chat/ChatProvider'
import { MeetingsProvider } from '@/features/meetings/MeetingsProvider'

export function App() {
  return (
    <ToastProvider>
      <MeetingsProvider>
        <ChatProvider>
          <RouterProvider router={router} />
        </ChatProvider>
      </MeetingsProvider>
    </ToastProvider>
  )
}
