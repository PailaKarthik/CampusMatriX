import { useEffect, useState } from 'react'
import { GhostButton, Input, PrimaryButton } from '@/components/ui'
import timetableApi from '@/api/timetableApi'

const blankMember = { name: '', title: '', department: '' }

/** Staff-room faculty roster: several faculty per room, searchable by name/title. */
export default function FacultyEditor({ roomId, roomName, department }) {
  const [members, setMembers] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')

  useEffect(() => {
    let active = true
    setMembers(null); setError(''); setStatus('')
    timetableApi.facultyByRoom(roomId).then((res) => {
      if (!active) return
      if (!res.success) { setError(res.error || 'Could not load faculty'); setMembers([]); return }
      setMembers((res.data || []).map((m) => ({
        name: m.name || '', title: m.title || '', department: m.department || department || '',
      })))
    })
    return () => { active = false }
  }, [roomId, department])

  function setRow(index, patch) {
    setMembers((current) => current.map((row, i) => (i === index ? { ...row, ...patch } : row)))
  }

  async function save() {
    const cleaned = (members || []).map((m) => ({
      name: String(m.name || '').trim().slice(0, 255),
      title: String(m.title || '').trim().slice(0, 255) || null,
      department: String(m.department || department || '').trim().slice(0, 100) || null,
    })).filter((m) => m.name)
    if (!cleaned.length) { setError('Add at least one faculty name — empty rows are ignored'); return }
    setBusy(true); setError(''); setStatus('')
    const res = await timetableApi.saveFaculty(roomId, cleaned)
    setBusy(false)
    if (!res.success) { setError(res.error || 'Could not save faculty'); return }
    setMembers((res.data || []).map((m) => ({ name: m.name || '', title: m.title || '', department: m.department || '' })))
    setStatus(`Saved ${cleaned.length} ${cleaned.length === 1 ? 'member' : 'members'} for ${roomName || 'this staff room'}`)
  }

  return (
    <section className="author-fields" aria-label="Staff room faculty">
      <h2 className="text-lg">Faculty in this staff room</h2>
      {error && <p role="alert" className="text-red-300 tt-note">{error}</p>}
      {status && <p role="status" className="text-emerald-300 tt-note">{status}</p>}
      {members === null && <p role="status" className="tt-note">Loading faculty…</p>}
      {members !== null && members.length === 0 && (
        <p className="author-subtitle tt-note">No faculty listed yet — add the staff who sit here so students can search a faculty name and land on this room.</p>
      )}
      {(members || []).map((row, index) => (
        <div key={index} className="tt-faculty-row">
          <Input label={`Faculty ${index + 1} name *`} maxLength={255} value={row.name}
            onChange={(e) => setRow(index, { name: e.target.value })} placeholder="Dr. A. Sharma" />
          <div className="author-field-pair">
            <Input label="Title / cabin" maxLength={255} value={row.title}
              onChange={(e) => setRow(index, { title: e.target.value })} placeholder="HOD · Professor · Cabin 3" />
            <Input label="Department" maxLength={100} value={row.department}
              onChange={(e) => setRow(index, { department: e.target.value })} placeholder={department || 'CSE'} />
          </div>
          <GhostButton size="sm" color="red" disabled={busy}
            onClick={() => setMembers((current) => current.filter((_, i) => i !== index))}>Remove</GhostButton>
        </div>
      ))}
      {members !== null && (
        <div className="tt-actions">
          <GhostButton size="sm" disabled={busy} onClick={() => setMembers((current) => [...current, { ...blankMember, department: department || '' }])}>Add faculty</GhostButton>
          <PrimaryButton size="sm" disabled={busy || !members.length} onClick={save}>{busy ? 'Saving…' : 'Save faculty'}</PrimaryButton>
        </div>
      )}
    </section>
  )
}
