import axiosClient from './axiosClient'

let statusCache = null

/** Whether the server has object storage configured (cached per page load). */
export function storageEnabled() {
  if (!statusCache) {
    statusCache = axiosClient.get('/storage/status')
      .then(({ data }) => data?.success === true && data?.data?.enabled === true)
      .catch(() => false)
  }
  return statusCache
}

/**
 * Upload a photo file straight to object storage via a presigned PUT.
 * Resolves to the public https URL to save as the room's photo_url.
 */
export async function uploadPhoto(file) {
  const { data } = await axiosClient.post('/storage/sign', {
    filename: file.name,
    contentType: file.type,
    size: file.size,
  })
  if (!data?.success) throw new Error(data?.message || 'Could not prepare the photo upload')
  const { uploadUrl, fileUrl } = data.data || {}
  if (!uploadUrl || !fileUrl) throw new Error('Could not prepare the photo upload')
  const put = await fetch(uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': file.type },
    body: file,
  })
  if (!put.ok) throw new Error('Photo upload was rejected by storage — check the bucket CORS rule')
  return fileUrl
}
