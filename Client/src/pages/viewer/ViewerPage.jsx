/**
 * Public Viewer Page
 * 
 * Mobile-first public viewer for viewing shared campus maps.
 * Token-based access with Map and Search tabs.
 */

import React, { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import { setBlocks } from '@/features/blocks/blocksSlice'
import { MapCanvas } from '@/components'
import { projectApi, searchApi } from '@/api'

function ViewerPage() {
  const { token } = useParams()
  const dispatch = useDispatch()
  const [project, setProject] = useState(null)
  const [projectBlocks, setProjectBlocks] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [activeTab, setActiveTab] = useState('map') // 'map' or 'search'
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [searching, setSearching] = useState(false)

  // Load project on mount
  useEffect(() => {
    loadProjectData()
  }, [token])

  const loadProjectData = async () => {
    setLoading(true)
    setError('')

    try {
      // Load public project
      const projectRes = await projectApi.getPublicProject(token)
      if (projectRes.success) {
        setProject(projectRes.data)
        dispatch(setBlocks(projectRes.data?.blocks || []))
        setProjectBlocks(projectRes.data?.blocks || [])
      } else {
        setError('Invalid or expired project link')
      }
    } catch (err) {
      setError('Error loading project')
      console.error('Load error:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleSearch = async () => {
    if (!searchQuery.trim()) {
      setSearchResults([])
      return
    }

    setSearching(true)

    try {
      const response = await searchApi.searchByQuery(searchQuery, project?.id)
      if (response.success) {
        setSearchResults(response.data)
      } else {
        setSearchResults([])
      }
    } catch (err) {
      console.error('Search error:', err)
      setSearchResults([])
    } finally {
      setSearching(false)
    }
  }

  // Loading State
  if (loading) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
          <p className="text-gray-400">Loading map...</p>
        </div>
      </div>
    )
  }

  // Error State
  if (error) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center p-4">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-white mb-4">Error</h2>
          <p className="text-red-400 mb-2">{error}</p>
          <p className="text-gray-500 text-sm">This link may have expired or is invalid</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-900 flex flex-col">
      {/* Header - Mobile First */}
      <header className="bg-gray-800 border-b border-gray-700 sticky top-0 z-50">
        <div className="px-4 py-4">
          <h1 className="text-xl md:text-2xl font-bold text-white">{project?.name || 'Campus Map'}</h1>
          <p className="text-gray-400 text-xs md:text-sm">Public Map Viewer</p>
        </div>

        {/* Tab Navigation - Responsive */}
        <div className="flex border-t border-gray-700">
          <button
            onClick={() => setActiveTab('map')}
            className={`flex-1 px-4 py-3 text-sm md:text-base font-medium transition ${
              activeTab === 'map'
                ? 'text-blue-400 border-b-2 border-blue-500 bg-gray-700/30'
                : 'text-gray-400 hover:text-gray-300'
            }`}
          >
            🗺️ Map
          </button>
          <button
            onClick={() => setActiveTab('search')}
            className={`flex-1 px-4 py-3 text-sm md:text-base font-medium transition ${
              activeTab === 'search'
                ? 'text-blue-400 border-b-2 border-blue-500 bg-gray-700/30'
                : 'text-gray-400 hover:text-gray-300'
            }`}
          >
            🔍 Search
          </button>
        </div>
      </header>

      {/* Main Content - Mobile First (flex-col), Desktop (flex-row) */}
      <div className="flex-1 flex flex-col md:flex-row gap-0 overflow-hidden">
        {/* Map Tab - Full width on mobile, left side on desktop */}
        {activeTab === 'map' && (
          <div className="flex-1 flex flex-col overflow-hidden">
            <MapCanvas
              width={project?.canvasWidth || 1024}
              height={project?.canvasHeight || 768}
              showGpsMarker={true}
              readonly={true}
            />
          </div>
        )}

        {/* Search Tab - Full width on mobile, left side on desktop */}
        {activeTab === 'search' && (
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Map behind search (shows on desktop) */}
            <div className="hidden md:flex flex-1 overflow-hidden">
              <MapCanvas
                width={project?.canvasWidth || 1024}
                height={project?.canvasHeight || 768}
                showGpsMarker={true}
                readonly={true}
              />
            </div>
          </div>
        )}

        {/* Search Panel - Stacked on mobile, right sidebar on desktop */}
        {activeTab === 'search' && (
          <div className="w-full md:w-96 bg-gray-800 border-t md:border-t-0 md:border-l border-gray-700 flex flex-col overflow-hidden">
            {/* Search Header */}
            <div className="p-4 bg-gray-700/50 border-b border-gray-700">
              <h2 className="text-lg font-bold text-white mb-3">Search</h2>

              {/* Search Input */}
              <div className="flex gap-2">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                  placeholder="Search rooms, floors..."
                  className="flex-1 px-3 py-2 bg-gray-700 border border-gray-600 rounded text-white text-sm placeholder-gray-500 focus:outline-none focus:border-blue-500"
                />
                <button
                  onClick={handleSearch}
                  disabled={searching}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 text-white rounded font-medium text-sm transition"
                >
                  {searching ? '...' : 'Go'}
                </button>
              </div>
            </div>

            {/* Search Results */}
            <div className="flex-1 overflow-y-auto">
              {searchResults.length > 0 ? (
                <div className="p-4 space-y-3">
                  {searchResults.map((result, idx) => (
                    <div
                      key={idx}
                      className="p-3 bg-gray-700/50 border border-gray-600 rounded-lg cursor-pointer hover:border-blue-500 hover:bg-gray-700 transition"
                    >
                      <p className="text-white font-medium text-sm">{result.name}</p>
                      <p className="text-gray-400 text-xs">
                        {result.type || 'Item'} • {result.floor ? `Floor ${result.floor}` : ''}
                      </p>
                      {result.description && (
                        <p className="text-gray-500 text-xs mt-1">{result.description}</p>
                      )}
                    </div>
                  ))}
                </div>
              ) : searchQuery ? (
                <div className="p-4 text-center text-gray-500 text-sm">No results found</div>
              ) : (
                <div className="p-4 text-center text-gray-600 text-sm">Enter a search term to find rooms and floors</div>
              )}
            </div>

            {/* Search Footer */}
            <div className="p-4 border-t border-gray-700 bg-gray-700/30 text-xs text-gray-500">
              {searchResults.length > 0 && <p>Found {searchResults.length} result{searchResults.length !== 1 ? 's' : ''}</p>}
            </div>
          </div>
        )}

        {/* Search Panel - Always visible on desktop when map tab is active */}
        {activeTab === 'map' && (
          <div className="hidden md:flex w-96 bg-gray-800 border-l border-gray-700 flex-col overflow-hidden">
            {/* Search Header */}
            <div className="p-4 bg-gray-700/50 border-b border-gray-700">
              <h2 className="text-lg font-bold text-white mb-3">Quick Search</h2>

              {/* Search Input */}
              <div className="flex gap-2">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                  placeholder="Find rooms..."
                  className="flex-1 px-3 py-2 bg-gray-700 border border-gray-600 rounded text-white text-sm placeholder-gray-500 focus:outline-none focus:border-blue-500"
                />
                <button
                  onClick={handleSearch}
                  disabled={searching}
                  className="px-3 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 text-white rounded font-medium text-sm transition"
                >
                  {searching ? '...' : '🔍'}
                </button>
              </div>
            </div>

            {/* Quick Search Results */}
            <div className="flex-1 overflow-y-auto">
              {searchResults.length > 0 ? (
                <div className="p-3 space-y-2 text-sm">
                  {searchResults.slice(0, 8).map((result, idx) => (
                    <div
                      key={idx}
                      className="p-2 bg-gray-700/30 border border-gray-600 rounded cursor-pointer hover:border-blue-500 transition"
                    >
                      <p className="text-white font-medium text-xs">{result.name}</p>
                      <p className="text-gray-400 text-xs">{result.type || 'Item'}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-4 text-center text-gray-600 text-xs">Search to find items</div>
              )}
            </div>

            {/* Info */}
            <div className="p-3 border-t border-gray-700 bg-gray-700/30 text-center">
              <p className="text-gray-500 text-xs">Blocks: {projectBlocks.length}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default ViewerPage
