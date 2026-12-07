import { Component, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { Provider, useSelector } from 'react-redux'
import store from './app/store'
import { adminRoutes, creatorRoutes, publicRoutes, notFoundRoute } from './routes'
import AdminWorkspace from './pages/admin/AdminWorkspace'
import CreatorWorkspace from './pages/creator/CreatorWorkspace'
import DesktopAuthoring from './pages/creator/DesktopAuthoring'

function LegacyWorkspace() {
  const { pathname, search } = useLocation()
  const role = useSelector((state) => state.auth.user?.role)
  const creatorPath = pathname === '/admin/dashboard' ? '/creator/projects' : pathname.replace('/admin/', '/creator/')
  return <Navigate to={role === 'admin' ? '/admin/projects' : creatorPath + search} replace />
}

class AppErrorBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main className="cm-error-screen">
        <h1>This page could not load</h1>
        <p>Reload the page or return to the campus directory.</p>
        <div>
          <button className="cm-button cm-button-primary" onClick={() => window.location.reload()}>Reload page</button>
          <a className="cm-button" href="/">Campus directory</a>
        </div>
      </main>
    )
  }
}

export default function App() {
  const NotFound = notFoundRoute.element
  return (
    <Provider store={store}>
      <BrowserRouter>
        <AppErrorBoundary>
          <Suspense fallback={<div className="cm-loading loader-wave" role="status" aria-label="Loading page"><strong>Loading Campus Matrix</strong></div>}>
            <Routes>
              {publicRoutes.map(({ path, element: Page }) => <Route key={path} path={path} element={<Page />} />)}
              <Route path="/admin/dashboard" element={<LegacyWorkspace />} />
              <Route path="/admin/editor/:projectId" element={<LegacyWorkspace />} />
              <Route path="/admin/floor/:blockId" element={<LegacyWorkspace />} />
              <Route element={<AdminWorkspace />}>
                <Route path="/admin" element={<Navigate to="/admin/analytics" replace />} />
                {adminRoutes.map(({ path, element: Page }) => <Route key={path} path={path} element={<Page />} />)}
              </Route>
              <Route element={<CreatorWorkspace />}>
                <Route path="/creator" element={<Navigate to="/creator/projects" replace />} />
                {creatorRoutes.map(({ path, element: Page }) => (
                  <Route key={path} path={path} element={<DesktopAuthoring key={path}><Page /></DesktopAuthoring>} />
                ))}
              </Route>
              <Route path={notFoundRoute.path} element={<NotFound />} />
            </Routes>
          </Suspense>
        </AppErrorBoundary>
      </BrowserRouter>
    </Provider>
  )
}
