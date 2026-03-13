import axios from 'axios'

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api'

console.log('🔗 API Base URL:', API_BASE_URL)

const axiosClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Add request interceptor for auth token
axiosClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
    console.log('📤 Request to:', config.url, '| Token attached: ✓')
  } else {
    console.log('📤 Request to:', config.url, '| Token attached: ✗')
  }
  return config
})

// Add response interceptor for error handling
axiosClient.interceptors.response.use(
  (response) => {
    console.log('✅ Response from:', response.config.url, '| Status:', response.status)
    return response
  },
  (error) => {
    console.error('❌ Error from:', error.config?.url, '| Status:', error.response?.status)
    
    if (error.response?.status === 401) {
      console.warn('⚠️  Unauthorized (401) - Token may be expired or invalid')
      // Handle unauthorized access
      localStorage.removeItem('token')
      localStorage.removeItem('user')
      window.location.href = '/login'
    }
    return Promise.reject(error)
  }
)

export default axiosClient
