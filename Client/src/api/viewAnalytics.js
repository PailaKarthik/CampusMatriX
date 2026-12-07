import axiosClient from './axiosClient'

const visitorKey = 'campus-matrix-visitor'
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
let visitorId

function createId() {
  if (crypto.randomUUID) return crypto.randomUUID()
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-')
}

export function trackView(token, roomId = null) {
  if (!globalThis.crypto?.getRandomValues || navigator.globalPrivacyControl) return
  if (!visitorId) {
    visitorId = createId()
    try {
      const saved = localStorage.getItem(visitorKey)
      if (saved && uuid.test(saved)) visitorId = saved
      else localStorage.setItem(visitorKey, visitorId)
    } catch {
      // A session can still be counted when persistent browser storage is unavailable.
    }
  }
  const eventId = createId()
  const endpoint = `/public/${encodeURIComponent(token)}/views`
  axiosClient.post(endpoint, { eventId, visitorId, roomId }).catch(() => {
    // A reporting failure must leave the public map usable.
  })
}
