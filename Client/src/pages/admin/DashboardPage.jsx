/**
 * Admin Dashboard Page with Sidebar
 * 
 * Main dashboard layout with:
 * - Left sidebar (260px): Logo, User card, New Project button, Recent projects, Settings
 * - Main content area: Projects grid, search, filters
 * - Create Project modal integration
 */

import React, { useEffect, useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import { setProjectList } from '@/features/project/projectSlice'
import { setUser, setToken } from '@/features/auth/authSlice'
import { projectApi } from '@/api'
import { PrimaryButton, GhostButton, Badge, SidebarRow } from '@/components/ui'
import CreateProjectModal from '@/components/modals/CreateProjectModal'
import PublishModal from '@/components/modals/PublishModal'

function DashboardPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const dispatch = useDispatch()
  
  // Redux state
  const { projectList } = useSelector(state => state.project)
  const { user, token } = useSelector(state => state.auth)
  
  // Local state
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [publishProject, setPublishProject] = useState(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [isAuthChecked, setIsAuthChecked] = useState(false)

  // Load projects on mount
  useEffect(() => {
    console.log('🔄 DashboardPage mounted/updated')
    
    // Check localStorage first (most reliable)
    const storedToken = localStorage.getItem('token')
    const storedUser = localStorage.getItem('user')
    
    console.log('📦 Storage check:', { 
      storedToken: storedToken ? '✓ Found' : '✗ Not found',
      storedUser: storedUser ? '✓ Found' : '✗ Not found',
      reduxToken: token ? '✓ Found' : '✗ Not found'
    })
    
    // If no token in storage or Redux, redirect to login
    if (!storedToken && !token) {
      console.log('❌ No token found, redirecting to login')
      navigate('/login', { replace: true })
      return
    }
    
    // Ensure Redux is synced with localStorage
    if (storedToken && !token) {
      console.log('🔄 Syncing token from localStorage to Redux')
      dispatch(setToken(storedToken))
    }
    
    if (storedUser && !user) {
      try {
        const userData = JSON.parse(storedUser)
        console.log('🔄 Syncing user from localStorage to Redux')
        dispatch(setUser(userData))
      } catch (error) {
        console.error('Failed to parse user:', error)
      }
    }
    
    setIsAuthChecked(true)
    loadProjects()
  }, [])

  const loadProjects = async () => {
    setLoading(true)
    setError('')

    try {
      console.log('📂 Loading projects...')
      const response = await projectApi.getAllProjects()
      console.log('📂 Projects response:', response)
      
      if (response.success) {
        console.log('✅ Projects loaded successfully:', response.data)
        dispatch(setProjectList(response.data))
      } else {
        console.error('❌ Failed to load projects:', response.error)
        setError(response.error || 'Failed to load projects')
      }
    } catch (err) {
      console.error('❌ Error loading projects:', err)
      setError(err.message || 'Error loading projects')
    } finally {
      setLoading(false)
    }
  }

  const handleLogout = async () => {
    // Clear Redux and localStorage on logout
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    navigate('/login')
  }

  const handleEdit = (projectId) => {
    navigate(`/admin/editor/${projectId}`)
  }

  const handleDelete = async (projectId) => {
    if (!confirm('Are you sure you want to delete this project?')) return

    const response = await projectApi.deleteProject(projectId)
    if (response.success) {
      loadProjects()
    } else {
      alert('Failed to delete project: ' + response.error)
    }
  }

  const handleCreateSuccess = () => {
    loadProjects()
  }

  // Filter projects based on search query
  const filteredProjects = projectList.filter(project =>
    project.title.toLowerCase().includes(searchQuery.toLowerCase())
  )

  // Get recent projects (last 6)
  const recentProjects = [...projectList].reverse().slice(0, 6)

  return (
    <div className="flex h-screen bg-page overflow-hidden">
      {/* Sidebar */}
      <aside className={`
        fixed lg:relative lg:translate-x-0 w-60 h-screen bg-surface border-r border-border
        transition-transform duration-300 z-40
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
        flex flex-col
      `}>
        {/* Sidebar Header */}
        <div className="p-4 border-b border-border">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center">
              <span className="text-white font-bold text-sm">CM</span>
            </div>
            <div>
              <h1 className="font-bold text-primary text-sm">Campus Matrix</h1>
              <p className="text-xs text-text-muted">Maps & Projects</p>
            </div>
          </div>
        </div>

        {/* Close button on mobile */}
        <button
          onClick={() => setSidebarOpen(false)}
          className="absolute top-4 right-4 lg:hidden text-text-muted hover:text-primary transition"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        {/* User Card */}
        <div className="p-4 border-b border-border">
          <div className="bg-panel border border-border rounded-lg p-3 space-y-2">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center text-white font-bold text-sm">
                {user?.name?.charAt(0).toUpperCase() || 'U'}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-primary truncate">{user?.name || 'Anonymous'}</p>
                <p className="text-xs text-text-muted truncate">{user?.email || 'user@example.com'}</p>
              </div>
            </div>
            {user?.college && (
              <Badge variant="info" size="sm">
                {user.college}
              </Badge>
            )}
          </div>
        </div>

        {/* New Project Button */}
        <div className="p-4 border-b border-border">
          <PrimaryButton
            onClick={() => setIsCreateModalOpen(true)}
            full
          >
            + New Project
          </PrimaryButton>
        </div>

        {/* Recent Projects */}
        <div className="flex-1 overflow-y-auto border-b border-border">
          <div className="p-4">
            <h3 className="text-xs font-bold text-text-muted uppercase tracking-wide mb-3">
              Recent Projects
            </h3>
            {recentProjects.length > 0 ? (
              <div className="space-y-2">
                {recentProjects.map(project => (
                  <SidebarRow
                    key={project.id}
                    label={project.title}
                    onClick={() => handleEdit(project.id)}
                    active={location.pathname.includes(`/editor/${project.id}`)}
                    icon={
                      <div className="w-4 h-4 bg-gradient-to-br from-blue-500 to-blue-600 rounded text-white flex items-center justify-center text-xs">
                        📋
                      </div>
                    }
                  />
                ))}
              </div>
            ) : (
              <p className="text-xs text-text-muted italic">No recent projects</p>
            )}
          </div>
        </div>

        {/* Sidebar Footer */}
        <div className="border-t border-border p-4 space-y-2">
          <GhostButton
            onClick={handleLogout}
            color="red"
            full
          >
            Logout
          </GhostButton>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col overflow-hidden">
        {/* Mobile Menu Button */}
        <div className="lg:hidden bg-surface border-b border-border px-4 py-3 flex items-center justify-between">
          <button
            onClick={() => setSidebarOpen(true)}
            className="text-primary hover:text-blue-primary transition"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <h1 className="text-lg font-bold text-primary">Projects</h1>
          <div className="w-6" />
        </div>

        {/* Header */}
        <div className="hidden lg:block bg-surface border-b border-border px-8 py-6 shadow-sm">
          <div>
            <h2 className="text-3xl font-bold text-primary">Projects Dashboard</h2>
            <p className="text-sm text-text-muted mt-2">Manage and edit your campus maps</p>
          </div>
        </div>

        {/* Content Scroll Area */}
        <div className="flex-1 overflow-y-auto bg-page">
          <div className="px-6 lg:px-8 py-8 max-w-7xl mx-auto w-full space-y-8">
            {/* Error Message */}
            {error && (
              <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-lg">
                <p className="text-red-400 text-sm">{error}</p>
              </div>
            )}

            {/* Search and Filters */}
            <div className="flex flex-col lg:flex-row gap-4 items-stretch lg:items-center justify-between">
              <div className="relative flex-1 max-w-md">
                <input
                  type="text"
                  placeholder="Search by project name..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full px-4 py-3 bg-surface border border-border rounded-lg text-primary placeholder-text-muted focus:outline-none focus:ring-2 focus:ring-blue-primary transition"
                />
                <svg className="absolute right-3 top-3.5 w-5 h-5 text-text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
              <div className="flex gap-4 items-center flex-wrap lg:flex-nowrap">
                <div className="text-sm font-medium text-text-muted bg-surface border border-border px-4 py-3 rounded-lg whitespace-nowrap">
                  📊 {filteredProjects.length} / {projectList.length}
                </div>
                <PrimaryButton
                  onClick={() => setIsCreateModalOpen(true)}
                  className="whitespace-nowrap"
                >
                  ➕ New Project
                </PrimaryButton>
              </div>
            </div>

            {/* Loading State */}
            {loading && (
              <div className="flex flex-col items-center justify-center py-16">
                <div className="mb-4">
                  <div className="inline-flex items-center justify-center">
                    <div className="animate-spin rounded-full h-14 w-14 border-4 border-surface border-t-blue-primary"></div>
                  </div>
                </div>
                <p className="text-text-muted text-base font-medium">Loading projects...</p>
              </div>
            )}

            {/* Projects Grid */}
            {!loading && filteredProjects && filteredProjects.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredProjects.map(project => (
                  <div
                    key={project.id}
                    className="flex flex-col bg-surface border border-border rounded-xl overflow-hidden hover:border-blue-primary hover:shadow-lg transition-all duration-300 group h-full"
                  >
                    {/* Project Preview */}
                    <div className="relative bg-gradient-to-br from-blue-900/20 to-purple-900/20 h-44 flex items-center justify-center group-hover:from-blue-900/40 group-hover:to-purple-900/40 transition-colors duration-300">
                      <div className="text-center">
                        <div className="text-5xl mb-3">🏢</div>
                        <p className="text-text-muted text-sm font-semibold tracking-wide">
                          {project.canvas_width || '0'}×{project.canvas_height || '0'} px
                        </p>
                      </div>
                    </div>

                    {/* Project Info */}
                    <div className="flex flex-col flex-1 p-6 space-y-4">
                      {/* Title & Description */}
                      <div className="flex-1">
                        <h3 className="text-lg font-bold text-primary line-clamp-2 mb-1 group-hover:text-blue-primary transition">
                          {project.title || 'Untitled Project'}
                        </h3>
                        <p className="text-xs text-text-muted font-medium">
                          ID: {project.id}
                        </p>
                      </div>

                      {/* Date Badge */}
                      {project.created_at && (
                        <div className="flex gap-2">
                          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-500/10 border border-blue-500/20 text-blue-primary text-xs font-medium rounded-full">
                            📅 {new Date(project.created_at).toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              year: '2-digit'
                            })}
                          </span>
                        </div>
                      )}

                      {/* Actions */}
                      <div className="flex gap-2 pt-4 border-t border-border/50">
                        <button
                          onClick={() => handleEdit(project.id)}
                          className="flex-1 px-4 py-2.5 bg-blue-primary hover:bg-blue-600 text-white text-sm font-semibold rounded-lg transition-all duration-200 hover:shadow-md active:scale-95"
                        >
                          ✎ Edit
                        </button>
                        <button
                          onClick={() => setPublishProject(project)}
                          className="flex-1 px-4 py-2.5 bg-green-600 hover:bg-green-700 text-white text-sm font-semibold rounded-lg transition-all duration-200 hover:shadow-md active:scale-95"
                        >
                          📤 Share
                        </button>
                        <button
                          onClick={() => handleDelete(project.id)}
                          className="px-4 py-2.5 bg-red-600/90 hover:bg-red-700 text-white text-sm font-semibold rounded-lg transition-all duration-200 hover:shadow-md active:scale-95"
                          title="Delete project"
                        >
                          🗑
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Empty State - No Search Results */}
            {!loading && searchQuery && filteredProjects.length === 0 && (
              <div className="py-16 px-8 bg-gradient-to-br from-surface to-surface/50 border border-border/50 rounded-xl text-center">
                <div className="text-6xl mb-4">🔍</div>
                <h3 className="text-2xl font-bold text-primary mb-2">No results found</h3>
                <p className="text-text-muted text-base mb-8 max-w-lg mx-auto">
                  Hmm, we couldn't find any projects matching "{searchQuery}". Try adjusting your search.
                </p>
                <button
                  onClick={() => setSearchQuery('')}
                  className="px-6 py-2.5 bg-blue-primary/10 hover:bg-blue-primary/20 text-blue-primary font-semibold rounded-lg transition-all duration-200 border border-blue-primary/30"
                >
                  Clear search
                </button>
              </div>
            )}

            {/* Empty State - No Projects */}
            {!loading && !searchQuery && (!projectList || projectList.length === 0) && (
              <div className="py-16 px-8 bg-gradient-to-br from-blue-900/10 to-purple-900/10 border-2 border-dashed border-border rounded-xl text-center">
                <div className="text-6xl mb-4">📭</div>
                <h3 className="text-2xl font-bold text-primary mb-2">No Projects Yet</h3>
                <p className="text-text-muted text-base mb-8 max-w-lg mx-auto">
                  Start creating your campus maps! Click below to create your first project.
                </p>
                <button
                  onClick={() => setIsCreateModalOpen(true)}
                  className="px-8 py-3 bg-blue-primary hover:bg-blue-600 text-white font-semibold rounded-lg transition-all duration-200 hover:shadow-lg active:scale-95"
                >
                  ➕ Create First Project
                </button>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Create Project Modal */}
      <CreateProjectModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSuccess={handleCreateSuccess}
      />

      {publishProject && (
        <PublishModal
          projectId={publishProject.id}
          projectName={publishProject.title}
          onClose={() => setPublishProject(null)}
        />
      )}

      {/* Modal Overlay Backdrop on Mobile */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/40 lg:hidden z-30"
          onClick={() => setSidebarOpen(false)}
        />
      )}
    </div>
  )
}

export default DashboardPage
