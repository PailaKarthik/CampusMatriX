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

/** Ask about a campus (share-token scoped). Long timeout + one auto-retry: the
 *  first tap often wakes a sleeping free-tier server (cold start eats the
 *  first attempt's budget), so a timeout is retried once — the retry usually
 *  lands on a warm server and succeeds. */
export async function askAssistant(token, question, day, time, retried = false) {
  try {
    const { data } = await axiosClient.post('/assistant/ask', { token, question, day, time }, { timeout: 60000 })
    if (!data?.success) throw new Error(data?.message || 'The assistant is unavailable right now')
    return { answer: data.data?.answer || '', target: data.data?.target || null }
  } catch (error) {
    if (error.code === 'ECONNABORTED' && !retried) {
      return askAssistant(token, question, day, time, true)
    }
    throw new Error(error.response?.data?.message || error.message || 'The assistant is unavailable right now')
  }
}
