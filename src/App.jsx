import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { MotionConfig } from 'motion/react'
import Home from './pages/Home'
import FamilyLayout from './pages/FamilyLayout'
import TreePage from './pages/TreePage'
import EventsPage from './pages/EventsPage'
import StatsPage from './pages/StatsPage'
import AdminPage from './admin/AdminPage'
import UpdatePrompt from './components/UpdatePrompt'
import { PhotoViewerHost } from './components/PhotoViewer'
import { ToastHost } from './components/Toast'

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/f/:code" element={<FamilyLayout />}>
            <Route index element={<TreePage />} />
            <Route path="anniversaires" element={<EventsPage />} />
            <Route path="stats" element={<StatsPage />} />
          </Route>
          <Route path="/admin" element={<AdminPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <ToastHost />
        <PhotoViewerHost />
        <UpdatePrompt />
      </BrowserRouter>
    </MotionConfig>
  )
}
