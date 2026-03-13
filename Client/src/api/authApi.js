import axiosClient from './axiosClient'

/**
 * Authentication API
 * Handles user login, registration, and token management
 */
const authApi = {
  /**
   * Login user with email and password
   * @param {Object} credentials - { email, password }
   * @returns {Promise} { success, data: { user, token }, message }
   */
  login: async (credentials) => {
    try {
      console.log('🔐 [AUTH API] Logging in with:', credentials.email)
      const response = await axiosClient.post('/auth/login', credentials)
      console.log('🔐 [AUTH API] Response:', response.data)
      
      // Token and user are in response.data.data (nested due to formatResponse)
      if (response.data.success && response.data.data) {
        const { token, user } = response.data.data
        console.log('🔐 [AUTH API] Token found, storing in localStorage')
        localStorage.setItem('token', token)
        localStorage.setItem('user', JSON.stringify(user))
      }
      return {
        success: response.data.success,
        data: response.data.data,
        message: response.data.message,
      }
    } catch (error) {
      console.error('🔐 [AUTH API] Login error:', error)
      return {
        success: false,
        error: error.response?.data?.message || error.message,
        status: error.response?.status,
      }
    }
  },

  /**
   * Register new user
   * @param {Object} userData - { email, password, name }
   * @returns {Promise} { success, data: { user, token }, message }
   */
  register: async (userData) => {
    try {
      console.log('📝 [AUTH API] Registering user:', userData.email)
      const response = await axiosClient.post('/auth/register', userData)
      console.log('📝 [AUTH API] Response:', response.data)
      
      // Token and user are in response.data.data (nested due to formatResponse)
      if (response.data.success && response.data.data) {
        const { token, user } = response.data.data
        console.log('📝 [AUTH API] Token found, storing in localStorage')
        localStorage.setItem('token', token)
        localStorage.setItem('user', JSON.stringify(user))
      }
      return {
        success: response.data.success,
        data: response.data.data,
        message: response.data.message,
      }
    } catch (error) {
      console.error('📝 [AUTH API] Register error:', error)
      return {
        success: false,
        error: error.response?.data?.message || error.message,
        status: error.response?.status,
      }
    }
  },

  /**
   * Logout user
   * @returns {Promise} { success, message }
   */
  logout: async () => {
    try {
      await axiosClient.post('/auth/logout')
      localStorage.removeItem('token')
      localStorage.removeItem('user')
      return {
        success: true,
        message: 'Logout successful',
      }
    } catch (error) {
      return {
        success: false,
        error: error.message,
      }
    }
  },

  /**
   * Refresh authentication token
   * @returns {Promise} { success, data: { token }, message }
   */
  refreshToken: async () => {
    try {
      console.log('🔄 [AUTH API] Refreshing token')
      const response = await axiosClient.post('/auth/refresh')
      
      // Token is in response.data.data (nested due to formatResponse)
      if (response.data.success && response.data.data?.token) {
        console.log('🔄 [AUTH API] New token received, storing')
        localStorage.setItem('token', response.data.data.token)
      }
      return {
        success: response.data.success,
        data: response.data.data,
        message: response.data.message,
      }
    } catch (error) {
      console.error('🔄 [AUTH API] Refresh error:', error)
      return {
        success: false,
        error: error.response?.data?.message || error.message,
        status: error.response?.status,
      }
    }
  },

  /**
   * Get current user info
   * @returns {Promise} { success, data: { user }, message }
   */
  getCurrentUser: async () => {
    try {
      const response = await axiosClient.get('/auth/me')
      return {
        success: true,
        data: response.data,
        message: 'User info retrieved',
      }
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || error.message,
        status: error.response?.status,
      }
    }
  },
}

export default authApi
