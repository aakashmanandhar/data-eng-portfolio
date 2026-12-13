import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import HomePage from './pages/HomePage'
import CaseStudyDetailPage from './pages/CaseStudyDetailPage'
import ArchitecturePage from './pages/ArchitecturePage'
import CareerPage from './pages/CareerPage'
import TodoListPage from './pages/TodoListPage'
import ChatWidget from './components/ChatWidget'
import VisitorWidget from './components/VisitorWidget'
import CommandPalette from './components/CommandPalette'
import FocusMode from './components/FocusMode'
import './polish.css'
import './themes.css'
import './hero.css'
import './focus.css'
import './analytics.css'

const AnalyticsPage = lazy(() => import('./pages/AnalyticsPage'))

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/case-studies/:slug" element={<CaseStudyDetailPage />} />
        <Route path="/architecture" element={<ArchitecturePage />} />
        <Route path="/career" element={<CareerPage />} />
        <Route path="/analytics" element={<Suspense fallback={<div className="va-route-fallback" aria-busy="true" />}><AnalyticsPage /></Suspense>} />
        <Route path="/aakashtodolist" element={<TodoListPage />} />
      </Routes>
      <FocusMode />
      <ChatWidget />
      <CommandPalette />
      <VisitorWidget />
    </BrowserRouter>
  )
}
export default App