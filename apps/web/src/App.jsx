import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import HomePage from './pages/HomePage'
import ChatWidget from './components/ChatWidget'
import VisitorWidget from './components/VisitorWidget'
import SkipLink from './components/SkipLink'
import NotFound from './components/NotFound'
import ErrorBoundary from './components/ErrorBoundary'
import CommandPalette from './components/CommandPalette'
import FocusMode from './components/FocusMode'
import './polish.css'
import './themes.css'
import './hero.css'
import './focus.css'
import './analytics.css'
import './styles/surfaces.css'

const AnalyticsPage = lazy(() => import('./pages/AnalyticsPage'))
const CaseStudyDetailPage = lazy(() => import('./pages/CaseStudyDetailPage'))
const ArchitecturePage = lazy(() => import('./pages/ArchitecturePage'))
const CareerPage = lazy(() => import('./pages/CareerPage'))
const TodoListPage = lazy(() => import('./pages/TodoListPage'))

const fallback = <div className="va-route-fallback" aria-busy="true" />
const lz = (el) => <Suspense fallback={fallback}>{el}</Suspense>

function App() {
  return (
    <BrowserRouter>
      <ErrorBoundary>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/case-studies/:slug" element={lz(<CaseStudyDetailPage />)} />
        <Route path="/architecture" element={lz(<ArchitecturePage />)} />
        <Route path="/career" element={lz(<CareerPage />)} />
        <Route path="/analytics" element={lz(<AnalyticsPage />)} />
        <Route path="/aakashtodolist" element={lz(<TodoListPage />)} />
        <Route path="*" element={<NotFound />} />
      </Routes>
      </ErrorBoundary>
      <SkipLink />
      <FocusMode />
      <ChatWidget />
      <CommandPalette />
      <VisitorWidget />
    </BrowserRouter>
  )
}
export default App