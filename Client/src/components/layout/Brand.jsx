import { Link } from 'react-router-dom'

export function Icon({ name, size = 20, className }) {
  const paths = {
    map: 'm3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Zm6-3v15m6-12v15',
    laptop: 'M5 17V6a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v11M2 17h20l-1 2H3l-1-2Z',
    search: 'M21 21l-4.5-4.5m2.5-5.5a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z',
    arrow: 'M5 12h14m-7-7 7 7-7 7',
    external: 'M6 18 18 6M8 6h10v10',
    pin: 'M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Zm-5 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
    building: 'M3 21h18M6 21V6l12-3v18M10 8v1m4-2v1m-4 4v1m4-2v1m-4 4v1m4-2v1',
    plus: 'M12 5v14M5 12h14',
    minus: 'M5 12h14',
    locate: 'M12 2v4m0 12v4M2 12h4m12 0h4m-3 0a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z',
    reset: 'M4 10V4h6m-6 6 4-4a8 8 0 1 1-2 11',
    signOut: 'M10 17l5-5-5-5m5 5H3m10-8h7v16h-7',
    trash: 'M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5',
    check: 'm5 12 4 4L19 6',
    chart: 'M3 3v18h18M8 16v-3m5 3V9m5 7V5',
    people: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-4m-6-7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm4-4a4 4 0 0 1 0 8',
    eye: 'M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Zm13 0a3 3 0 1 0-6 0 3 3 0 0 0 6 0Z',
    room: 'M3 21h18M6 21V4h12v17M14 12h.01',
    copy: 'M9 9h11v11H9zM5 15V4h11',
    undo: 'M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',
    redo: 'm15 14 5-5-5-5M20 9H10a6 6 0 0 0 0 12h3',
  }

  return (
    <svg aria-hidden="true" className={className} width={size} height={size} viewBox="0 0 24 24"
      fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name]} />
    </svg>
  )
}

export default function Brand({ to = '/' }) {
  return (
    <Link to={to} className="cm-brand">
      <span className="cm-brand-mark"><Icon name="map" size={20} /></span>
      <span>Campus Matrix</span>
    </Link>
  )
}
