/**
 * Route Configuration
 * 
 * Defines all routes for the application:
 * - /login, /register - Authentication pages
 * - /admin/dashboard - Admin dashboard
 * - /admin/editor/:projectId - Admin map editor
 * - /view/:token - Public map viewer (mobile-first)
 */

import { lazy } from 'react'

// Lazy load pages for better performance
const LoginPage = lazy(() => import('../pages/auth/LoginPage'))
const RegisterPage = lazy(() => import('../pages/auth/RegisterPage'))
const DashboardPage = lazy(() => import('../pages/admin/DashboardPage'))
const EditorPage = lazy(() => import('../pages/admin/EditorPage'))
const FloorEditor = lazy(() => import('../pages/admin/FloorEditor'))
const ViewerPage = lazy(() => import('../pages/viewer/ViewerPage'))
const NotFoundPage = lazy(() => import('../pages/NotFoundPage'))

/**
 * Public routes (no authentication required)
 */
export const publicRoutes = [
  {
    path: '/login',
    element: LoginPage,
    label: 'Login',
  },
  {
    path: '/register',
    element: RegisterPage,
    label: 'Register',
  },
  {
    path: '/view/:token',
    element: ViewerPage,
    label: 'Viewer',
  },
]

/**
 * Admin routes (authentication required)
 */
export const adminRoutes = [
  {
    path: '/admin/dashboard',
    element: DashboardPage,
    label: 'Dashboard',
  },
  {
    path: '/admin/editor/:projectId',
    element: EditorPage,
    label: 'Editor',
  },
  {
    path: '/admin/floor/:blockId',
    element: FloorEditor,
    label: 'Floor Editor',
  },
]

/**
 * All routes combined
 */
export const allRoutes = [
  ...publicRoutes,
  ...adminRoutes,
  {
    path: '*',
    element: NotFoundPage,
    label: '404',
  },
]

/**
 * Navigation menus
 */
export const authNavigation = [
  { label: 'Login', path: '/login' },
  { label: 'Register', path: '/register' },
]

export const adminNavigation = [
  { label: 'Dashboard', path: '/admin/dashboard' },
  { label: 'Projects', path: '/admin/dashboard' },
]

export default allRoutes
