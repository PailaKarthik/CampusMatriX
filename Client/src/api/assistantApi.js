import axiosClient from './axiosClient'

let statusCache = null

/** Whether the server has the assistant key configured (cached per page load). */
export function assistantStatus() {
  if (!statusCache) {
    statusCache = axiosClient.get('/assistant/status')
      .then(({ data }) => data?.success === true && data?.data?.enabled === true)
      .catch(() => false)
  }
  return statusCache
}

/** Ask about a campus (share-token scoped). Long timeout — the model can take a while. */
export async function askAssistant(token, question, day, time) {
  try {
    const { data } = await axiosClient.post('/assistant/ask', { token, question, day, time }, { timeout: 30000 })
    if (!data?.success) throw new Error(data?.message || 'The assistant is unavailable right now')
    return { answer: data.data?.answer || '', target: data.data?.target || null }
  } catch (error) {
    throw new Error(error.response?.data?.message || error.message || 'The assistant is unavailable right now')
  }
}
