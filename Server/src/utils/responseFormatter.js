/**
 * Response Formatter Utility
 * Standardizes API response format
 */

/**
 * Format API response
 * @param {boolean} success - Whether the operation was successful
 * @param {string} message - Response message
 * @param {any} data - Response data (optional)
 * @returns {object} Formatted response object
 */
const formatResponse = (success, message, data = null) => {
  const response = {
    success,
    message,
  };

  if (data !== null && data !== undefined) {
    response.data = data;
  }

  return response;
};

/**
 * Format paginated response
 * @param {boolean} success - Whether the operation was successful
 * @param {string} message - Response message
 * @param {array} items - Array of items
 * @param {number} page - Current page
 * @param {number} limit - Items per page
 * @param {number} total - Total items count
 * @returns {object} Formatted paginated response
 */
const formatPaginatedResponse = (success, message, items, page, limit, total) => {
  return {
    success,
    message,
    data: {
      items,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit),
      },
    },
  };
};

/**
 * Format error response
 * @param {string} message - Error message
 * @param {string} code - Error code (optional)
 * @param {any} details - Additional error details (optional)
 * @returns {object} Formatted error response
 */
const formatErrorResponse = (message, code = null, details = null) => {
  const response = {
    success: false,
    message,
  };

  if (code) {
    response.code = code;
  }

  if (details) {
    response.details = details;
  }

  return response;
};

/**
 * Format list response
 * @param {boolean} success - Whether the operation was successful
 * @param {string} message - Response message
 * @param {array} items - Array of items
 * @param {number} count - Total count
 * @returns {object} Formatted list response
 */
const formatListResponse = (success, message, items, count = null) => {
  const response = {
    success,
    message,
    data: {
      items,
    },
  };

  if (count !== null) {
    response.data.count = count;
  }

  return response;
};

/**
 * Format single item response
 * @param {boolean} success - Whether the operation was successful
 * @param {string} message - Response message
 * @param {object} item - Single item/object
 * @returns {object} Formatted single item response
 */
const formatItemResponse = (success, message, item) => {
  return {
    success,
    message,
    data: item,
  };
};

module.exports = {
  formatResponse,
  formatPaginatedResponse,
  formatErrorResponse,
  formatListResponse,
  formatItemResponse,
};
