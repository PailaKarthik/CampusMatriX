import axios from 'axios'

const axiosClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL?.trim() || '/api',
  // Free-tier hosts cold-start (Render spins down idle services), so allow
  // enough time for the first wake-up before reporting the service as down.
  timeout: 30000,
})

axiosClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token && !config.url?.startsWith('/public/')) config.headers.Authorization = `Bearer ${token}`
  return config
})

axiosClient.interceptors.response.use((response) => {
  if (typeof response.data === 'string' && response.data.trimStart().startsWith('<')) {
    throw new Error('The campus API returned a web page. Check the API address and try again.')
  }
  return response
}, (error) => {
  const url = error.config?.url || ''
  const attemptedLogin = url.startsWith('/auth/login')
  if (error.response?.status === 401 && !attemptedLogin && error.config?.headers?.Authorization) {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    if (/^\/(admin|creator)(\/|$)/.test(window.location.pathname)) window.location.replace('/login')
  }
  if (error.code === 'ECONNABORTED') {
    error.message = 'The campus service took too long to respond. Please try again.'
  } else if (error.code === 'ERR_NETWORK' || [502, 503, 504].includes(error.response?.status)) {
    error.message = 'The campus service is temporarily unavailable. Please try again.'
  }
  return Promise.reject(error)
})

export default axiosClient
