import { Suspense, useEffect } from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { Provider, useDispatch } from 'react-redux'
import store from './app/store'
import { setToken, setUser } from './features/auth/authSlice'
import allRoutes from './routes'

function AppContent() {
  const dispatch = useDispatch()

  // Initialize auth from localStorage on app startup
  useEffect(() => {
    const token = localStorage.getItem('token')
    const userStr = localStorage.getItem('user')
    
    if (token) {
      dispatch(setToken(token))
    }
    
    if (userStr) {
      try {
        const user = JSON.parse(userStr)
        dispatch(setUser(user))
      } catch (error) {
        console.error('Failed to parse user from localStorage:', error)
      }
    }
  }, [dispatch])

  return (
    <Router>
      <Suspense
        fallback={
          <div className="min-h-screen bg-gray-900 flex items-center justify-center">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
              <p className="text-gray-400">Loading...</p>
            </div>
          </div>
        }
      >
        <Routes>
          {/* Route to login if accessing root */}
          <Route path="/" element={<Navigate to="/login" replace />} />

          {/* Dynamic routes from configuration */}
          {allRoutes.map((route) => {
            const Element = route.element
            return (
              <Route
                key={route.path}
                path={route.path}
                element={Element ? <Element /> : <div>Loading...</div>}
              />
            )
          })}
        </Routes>
      </Suspense>
    </Router>
  )
}

function App() {
  return (
    <Provider store={store}>
      <AppContent />
    </Provider>
  )
}

export default App
