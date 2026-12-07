import { useEffect, useState, useSyncExternalStore } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '@/components/layout/Brand'

const editorDevice = window.matchMedia('(min-width: 960px) and (pointer: fine)')
const getDeviceMatch = () => editorDevice.matches

function subscribeToDevice(callback) {
  editorDevice.addEventListener('change', callback)
  return () => editorDevice.removeEventListener('change', callback)
}

export default function DesktopAuthoring({ children }) {
  const canEdit = useSyncExternalStore(subscribeToDevice, getDeviceMatch)
  const [opened, setOpened] = useState(canEdit)

  useEffect(() => {
    if (canEdit) setOpened(true)
  }, [canEdit])

  return (
    <>
      {!canEdit && <main className="cm-device-message cm-enter">
        <span className="cm-device-icon"><Icon name="laptop" size={28} /></span>
        <h1>Open the workspace on a laptop or desktop</h1>
        <p>Creating and editing campus maps requires a wide browser window and a mouse or trackpad. You can browse published campuses, floors, and rooms on this device.</p>
        <Link className="cm-button cm-button-primary" to="/">Browse campus maps <Icon name="arrow" size={17} /></Link>
      </main>}
      {(canEdit || opened) && <div hidden={!canEdit} inert={!canEdit}>{children}</div>}
    </>
  )
}
