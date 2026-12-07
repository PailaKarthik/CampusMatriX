import { useEffect, useState } from 'react'
import axiosClient from '@/api/axiosClient'

export default function useAdminResource(path) {
  const [response, setResponse] = useState(null)
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    if (!path) return
    const controller = new AbortController()
    axiosClient.get(path, { signal: controller.signal }).then(({ data }) => {
      if (!controller.signal.aborted) setResponse({ path, revision, data: data.data })
    }).catch((error) => {
      if (!controller.signal.aborted) setResponse({ path, revision, error: error.response?.data?.message || error.message })
    })
    return () => controller.abort()
  }, [path, revision])

  const current = response?.path === path && response?.revision === revision ? response : null
  return { data: current?.data, error: current?.error, loading: Boolean(path && !current), reload: () => setRevision((value) => value + 1) }
}
