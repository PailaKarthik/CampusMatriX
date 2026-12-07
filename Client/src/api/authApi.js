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
      const response = await axiosClient.post('/auth/login', credentials)
      
      // Token and user are in response.data.data (nested due to formatResponse)
      if (response.data.success && response.data.data) {
        const { token, user } = response.data.data
        localStorage.setItem('token', token)
        localStorage.setItem('user', JSON.stringify(user))
      }
      return {
        success: response.data.success,
        data: response.data.data,
        message: response.data.message,
      }
    } catch (error) {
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
      const response = await axiosClient.post('/auth/register', userData)
      
      // Token and user are in response.data.data (nested due to formatResponse)
      if (response.data.success && response.data.data) {
        const { token, user } = response.data.data
        localStorage.setItem('token', token)
        localStorage.setItem('user', JSON.stringify(user))
      }
      return {
        success: response.data.success,
        data: response.data.data,
        message: response.data.message,
      }
    } catch (error) {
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
      return {
        success: true,
        message: 'Logout successful',
      }
    } catch (error) {
      return {
        success: false,
        error: error.message,
      }
    } finally {
      localStorage.removeItem('token')
      localStorage.removeItem('user')
    }
  },

  /**
   * Refresh authentication token
   * @returns {Promise} { success, data: { token }, message }
   */
  refreshToken: async () => {
    try {
      const response = await axiosClient.post('/auth/refresh')
      
      // Token is in response.data.data (nested due to formatResponse)
      if (response.data.success && response.data.data?.token) {
        localStorage.setItem('token', response.data.data.token)
      }
      return {
        success: response.data.success,
        data: response.data.data,
        message: response.data.message,
      }
    } catch (error) {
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
      const response = await axiosClient.get('/auth/profile')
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
