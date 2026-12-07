import { lazy } from 'react'

const LoginPage = lazy(() => import('../pages/auth/LoginPage'))
const RegisterPage = lazy(() => import('../pages/auth/RegisterPage'))
const ViewerPage = lazy(() => import('../pages/viewer/ViewerPage'))
const CreatorProjects = lazy(() => import('../pages/creator/DashboardPage'))
const EditorPage = lazy(() => import('../pages/creator/EditorPage'))
const FloorEditor = lazy(() => import('../pages/creator/FloorEditor'))
const AnalyticsPage = lazy(() => import('../pages/admin/AnalyticsPage'))
const AdminProjects = lazy(() => import('../pages/admin/AdminProjects'))
const CreatorApprovals = lazy(() => import('../pages/admin/CreatorApprovals'))

export const publicRoutes = [
  { path: '/', element: ViewerPage },
  { path: '/view/:token', element: ViewerPage },
  { path: '/login', element: LoginPage },
  { path: '/register', element: RegisterPage },
]

export const creatorRoutes = [
  { path: '/creator/projects', element: CreatorProjects },
  { path: '/creator/editor/:projectId', element: EditorPage },
  { path: '/creator/floor/:blockId', element: FloorEditor },
]

export const adminRoutes = [
  { path: '/admin/analytics', element: AnalyticsPage, label: 'Analytics', icon: 'chart' },
  { path: '/admin/analytics/:campusId', element: AnalyticsPage },
  { path: '/admin/projects', element: AdminProjects, label: 'Projects', icon: 'map' },
  { path: '/admin/approvals', element: CreatorApprovals, label: 'Creator requests', icon: 'people' },
]

export const notFoundRoute = { path: '*', element: lazy(() => import('../pages/NotFoundPage')) }
