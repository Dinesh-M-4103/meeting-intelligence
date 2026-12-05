import { createBrowserRouter } from 'react-router-dom'
import { AskPage } from '@/pages/AskPage'
import { HomePage } from '@/pages/HomePage'
import { MeetingPage } from '@/pages/MeetingPage'
import { NotFoundPage } from '@/pages/NotFoundPage'

export const router = createBrowserRouter([
  { path: '/', element: <HomePage /> },
  { path: '/ask', element: <AskPage /> },
  { path: '/meetings/:id', element: <MeetingPage /> },
  { path: '*', element: <NotFoundPage /> },
])
