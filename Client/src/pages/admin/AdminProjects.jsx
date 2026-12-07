import { useState } from 'react'
import { Link } from 'react-router-dom'
import Dialog from '@/components/modals/Dialog'
import { Icon } from '@/components/layout/Brand'
import AdminCampusLayout from './AdminCampusLayout'
import AdminPageHeading from './AdminPageHeading'
import useAdminResource from './useAdminResource'
import { EmptyState, ErrorState } from './AdminStates'

const date = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: 'Asia/Kolkata' })

export default function AdminProjects() {
  const [input, setInput] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState(null)
  const params = new URLSearchParams({ page, search })
  const { data, loading, error, reload } = useAdminResource(`/admin/projects?${params}`)

  const clearSearch = () => { setInput(''); setSearch(''); setPage(1) }

  return <main className="admin-page admin-projects">
    <AdminPageHeading
      title="Campus projects"
      icon="map"
      description="Inspect campus layouts and see who maintains each map."
    >
      <form className="admin-filters" onSubmit={(event) => { event.preventDefault(); setSearch(input.trim()); setPage(1) }}>
        <label style={{ flex: '1 1 220px' }}>Find a project
          <span className="admin-search-wrap">
            <Icon name="search" size={16} />
            <input type="search" maxLength={255} value={input} placeholder="Campus, university or creator" onChange={(event) => setInput(event.target.value)} />
          </span>
        </label>
        <button className="cm-button cm-button-primary" type="submit"><Icon name="search" size={16} />Search</button>
        {search && <button className="cm-button" type="button" onClick={clearSearch}>Clear</button>}
      </form>
    </AdminPageHeading>

    {loading && <div className="admin-skeleton-wrap" role="status" aria-label="Loading campus projects">
      <div className="admin-skeleton-list" aria-hidden="true">
        {Array.from({ length: 6 }, (_, index) => <span key={index} />)}
      </div>
    </div>}
    {error && <ErrorState title="Could not load projects" message={error} onRetry={reload} />}

    {data && <section className="admin-panel admin-inventory" aria-label="Project inventory">
      <div className="admin-panel-head">
        <h2>{data.total} {data.total === 1 ? 'project' : 'projects'}</h2>
        <span className="admin-count">Page {page} - {data.page_size} per page</span>
      </div>
      {!data.items.length
        ? search
          ? <EmptyState icon="search" tone="search" title="No matching projects" hint={`Nothing matches "${search}". Try a different campus, university or creator.`} action={<button className="cm-button" type="button" onClick={clearSearch}>Clear search</button>} />
          : page > 1
            ? <EmptyState icon="map" title="Nothing on this page" hint={`Page ${page} is empty. Go back to see earlier projects.`} action={<button className="cm-button" type="button" onClick={() => setPage(page - 1)}>Previous page</button>} />
            : <EmptyState icon="map" title="No campus projects yet" hint="Projects appear here once creators publish a campus map." />
        : <div className="admin-scroll">
          <table className="admin-table">
            <thead><tr><th scope="col">Project</th><th scope="col">Status</th><th scope="col" data-number>Places</th><th scope="col" data-number>Rooms</th><th scope="col">Live</th><th scope="col">Actions</th></tr></thead>
            <tbody>
              {data.items.map((project) => <tr key={project.id}>
                <th scope="row"><span className="admin-project-name"><span className="admin-project-icon" aria-hidden="true"><Icon name="map" size={17} /></span><span className="admin-project-text">{project.title}{project.university && <small>{project.university}</small>}{project.creator_name && <small>By {project.creator_name}</small>}</span></span></th>
                <td><span className="admin-badge" data-status={project.is_published ? 'published' : undefined}>{project.is_published ? 'Published' : 'Unpublished'}</span></td>
                <td data-number>{project.places}</td>
                <td data-number>{project.rooms}</td>
                <td>{project.published_at ? <small>Live {date.format(new Date(project.published_at))}</small> : <small>—</small>}</td>
                <td><span className="admin-inventory-actions">
                  <button type="button" className="cm-button" aria-haspopup="dialog" onClick={() => setSelected(project)}><Icon name="external" size={14} />Inspect</button>
                  {project.is_published && <Link className="cm-button" to={`/admin/analytics/${project.id}`}>Analytics</Link>}
                </span></td>
              </tr>)}
            </tbody>
          </table>
        </div>}
      {(page > 1 || data.total > data.page_size) && <nav className="admin-pager" aria-label="Project pages">
        <button className="cm-button" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
        <span>Page {page}</span><button className="cm-button" disabled={page * data.page_size >= data.total} onClick={() => setPage(page + 1)}>Next</button>
      </nav>}
    </section>}
    {selected && <Dialog title={selected.title} className="admin-layout-dialog" onClose={() => setSelected(null)}>
      <div className="admin-dialog-body"><AdminCampusLayout id={selected.id} /></div>
    </Dialog>}
  </main>
}
