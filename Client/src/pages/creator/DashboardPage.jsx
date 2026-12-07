import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import { deleteProject, setProjectList } from '@/features/project/projectSlice'
import { projectApi } from '@/api'
import { Icon } from '@/components/layout/Brand'
import CreateProjectModal from '@/components/modals/CreateProjectModal'
import { DashboardSkeleton } from '@/components/creator/CreatorLoading'

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })

export default function DashboardPage() {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const projects = useSelector((state) => state.project.projectList)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [actionError, setActionError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const [creating, setCreating] = useState(false)
  const [deleting, setDeleting] = useState(null)
  // Two-tap delete: window.confirm silently fails on some mobile webviews,
  // so arm on first tap, delete on second, auto-disarm after 4s.
  const [armDelete, setArmDelete] = useState(null)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setLoadError('')
    projectApi.getAllProjects(controller.signal).then((result) => {
      if (controller.signal.aborted) return
      if (result.success) dispatch(setProjectList(result.data))
      else setLoadError(result.error || 'Could not load campus projects.')
      setLoading(false)
    })
    return () => controller.abort()
  }, [attempt, dispatch])

  async function remove(project) {
    if (deleting) return
    if (armDelete !== project.id) {
      setArmDelete(project.id)
      setTimeout(() => setArmDelete((armed) => (armed === project.id ? null : armed)), 4000)
      return
    }
    setArmDelete(null)
    setDeleting(project.id)
    setActionError('')
    const result = await projectApi.deleteProject(project.id)
    if (result.success) dispatch(deleteProject(project.id))
    else setActionError(result.error || 'Could not delete the project.')
    setDeleting(null)
  }

  const search = query.trim().toLowerCase()
  const publishedCount = projects.filter((project) => project.public_token).length
  const filtered = projects.filter((project) => {
    const matchesStatus = filter === 'all' || Boolean(project.public_token) === (filter === 'published')
    return matchesStatus && [project.title, project.university].some((value) => value?.toLowerCase().includes(search))
  })

  return (
    <main className="cm-dashboard">
      <div className="cm-dashboard-inner">
        <header className="cm-dashboard-hero cm-enter">
          <div className="cm-dash-copy">
            <p className="cm-dash-kicker">Creator studio</p>
            <h1>Campus <span>projects.</span></h1>
            <p className="cm-dash-sub">Start a site plan, finish its interiors, and share a map visitors can open on any device.</p>
          </div>
          <button className="cm-button cm-button-primary" onClick={() => setCreating(true)}><Icon name="plus" size={18} /> New project</button>
        </header>
        <section className="grid gap-4 cm-enter" aria-labelledby="projects-heading">
          <div className="cm-dashboard-toolbar">
            <div>
              <h2 id="projects-heading" className="sr-only">Your maps</h2>
              <nav className="studio-filters" aria-label="Project status">
                {[['all', 'All maps', projects.length], ['draft', 'Drafts', projects.length - publishedCount], ['published', 'Published', publishedCount]].map(([id, label, count]) => (
                  <button className="cm-button" key={id} type="button" aria-pressed={filter === id}
                    onClick={() => setFilter(id)}>{label} <span>{count}</span></button>
                ))}
              </nav>
            </div>
            <label className="cm-dashboard-search">
              <span className="sr-only">Search projects</span>
              <input className="cm-input" type="search" placeholder="Search projects" value={query} onChange={(event) => setQuery(event.target.value)} />
            </label>
          </div>
          {actionError && <p className="cm-notice" role="alert">{actionError}</p>}
          {loading && <DashboardSkeleton />}
          {loadError && <div className="cm-dashboard-state" role="alert">
            <p>{loadError}</p>
            <button className="cm-button" onClick={() => setAttempt((value) => value + 1)}>Try again</button>
          </div>}
          {!loading && !loadError && (filtered.length > 0 ? (
            <div className="cm-dashboard-grid">
              {filtered.map((project, index) => {
                const created = new Date(project.created_at)
                return (
                  <article className="cm-project" key={project.id} style={{ '--i': index }}>
                    <div className="cm-project-preview">
                      <span><Icon name="map" size={28} /></span>
                      <small className="studio-project-state" data-published={Boolean(project.public_token)}>{project.public_token ? 'Published' : 'Draft'}</small>
                    </div>
                    <div className="cm-project-body">
                      <h3>{project.title}</h3>
                      {project.university && <p>{project.university}</p>}
                      {project.created_at && Number.isFinite(created.getTime()) && <p>Created {dateFormat.format(created)}</p>}
                    </div>
                    <div className="cm-project-actions">
                      <Link className="cm-button cm-button-primary" to={`/creator/editor/${project.id}`}>{project.public_token ? 'Edit map' : 'Continue setup'} <Icon name="arrow" size={15} /></Link>
                      {project.public_token && <Link className="cm-button" to={`/view/${encodeURIComponent(project.public_token)}`}>View live</Link>}
                      <button className="cm-button cm-icon-button" aria-label={armDelete === project.id ? `Confirm delete ${project.title}` : `Delete ${project.title}`} title={armDelete === project.id ? 'Tap again to confirm delete' : `Delete ${project.title}`} disabled={deleting !== null}
                        data-armed={armDelete === project.id || undefined}
                        onClick={() => remove(project)}><Icon name="trash" size={17} /></button>
                    </div>
                  </article>
                )
              })}
            </div>
          ) : (
            <div className="cm-dashboard-state">
              <Icon name={search ? 'search' : 'map'} size={24} />
              <h3>{search || filter !== 'all' ? 'No matching projects' : 'No campus maps yet'}</h3>
              {!search && filter === 'all' && <p>Your first draft opens directly in the campus editor with steps for the boundary, sites, and interiors.</p>}
              <button className="cm-button" onClick={() => {
                if (search || filter !== 'all') { setFilter('all'); setQuery('') } else setCreating(true)
              }}>
                {search || filter !== 'all' ? 'Reset filters' : 'Create a campus map'}
              </button>
            </div>
          ))}
        </section>
      </div>
      {creating && <CreateProjectModal isOpen onClose={() => setCreating(false)}
        onSuccess={(project) => navigate(`/creator/editor/${project.id}`)} />}
    </main>
  )
}
