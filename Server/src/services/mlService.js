/**
 * ML Service
 * Communicates with external ML service for RAG-based campus search
 */

const axios = require('axios');
const { config } = require('../config/env');

// ML Service configuration
const ML_SERVICE_URL = config.ML_SERVICE_URL;
const ML_SERVICE_TIMEOUT = config.ML_SERVICE_TIMEOUT;

/**
 * Query the ML service for campus-related questions
 * @param {string} query - The user's question
 * @param {number} projectId - The project ID for context
 * @returns {Promise<Object>} - Response from ML service with answer
 */
const queryML = async (query, projectId) => {
  if (!query || typeof query !== 'string' || query.trim().length === 0) {
    throw new Error('Query is required and must be a non-empty string');
  }

  if (!projectId || !Number.isInteger(projectId)) {
    throw new Error('Valid projectId is required');
  }

  try {
    const response = await axios.post(
      `${ML_SERVICE_URL}/rag`,
      {
        query: query.trim(),
        projectId: projectId,
      },
      {
        timeout: ML_SERVICE_TIMEOUT,
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
      }
    );

    // Validate response structure
    if (!response.data) {
      throw new Error('Empty response from ML service');
    }

    return {
      success: true,
      answer: response.data.answer || response.data.response || '',
      context: response.data.context || null,
      confidence: response.data.confidence || null,
      sources: response.data.sources || [],
      raw: response.data,
    };
  } catch (error) {
    console.error('ML Service error:', {
      query,
      projectId,
      url: `${ML_SERVICE_URL}/rag`,
      error: error.message,
      code: error.code,
      status: error.response?.status,
    });

    // Check if error is due to ML service being unavailable
    if (error.code === 'ECONNREFUSED' || error.code === 'ENOTFOUND') {
      throw new Error('ML service is currently unavailable. Please try again later.');
    }

    if (error.code === 'ECONNABORTED') {
      throw new Error('ML service request timed out. Please try with a simpler query.');
    }

    // Re-throw with more context
    throw new Error(
      error.response?.data?.message || 
      error.message || 
      'Failed to process query with ML service'
    );
  }
};

/**
 * Health check for ML service
 * @returns {Promise<boolean>} - True if ML service is healthy, false otherwise
 */
const healthCheck = async () => {
  try {
    const response = await axios.get(
      `${ML_SERVICE_URL}/health`,
      { timeout: 5000 }
    );
    return response.status === 200;
  } catch (error) {
    console.warn('ML service health check failed:', error.message);
    return false;
  }
};

/**
 * Batch query the ML service for multiple queries
 * @param {Array<{query: string, projectId: number}>} queries - Array of queries
 * @returns {Promise<Array>} - Array of responses from ML service
 */
const batchQuery = async (queries) => {
  if (!Array.isArray(queries) || queries.length === 0) {
    throw new Error('Queries must be a non-empty array');
  }

  // Validate all queries
  for (const q of queries) {
    if (!q.query || !Number.isInteger(q.projectId)) {
      throw new Error('Each query must have a valid query string and projectId');
    }
  }

  try {
    // Make requests in parallel with Promise.all
    const results = await Promise.allSettled(
      queries.map(q => queryML(q.query, q.projectId))
    );

    return results.map((result, index) => ({
      query: queries[index].query,
      projectId: queries[index].projectId,
      status: result.status,
      data: result.status === 'fulfilled' ? result.value : { error: result.reason.message },
    }));
  } catch (error) {
    console.error('Batch query error:', error);
    throw new Error('Failed to process batch queries');
  }
};

module.exports = {
  queryML,
  healthCheck,
  batchQuery,
};
