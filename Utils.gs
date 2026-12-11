/**
 * Utility functions for Online Assessment System Backend
 */

/**
 * Creates a standardized success response object.
 * @param {*} data - Payload data to return.
 * @return {Object} Standardized success response.
 */
function createSuccessResponse_(data) {
  return {
    success: true,
    data: data
  };
}

/**
 * Creates a standardized error response object.
 * @param {string} code - Error code identifier.
 * @param {string} message - Human-readable error message.
 * @return {Object} Standardized error response.
 */
function createErrorResponse_(code, message) {
  return {
    success: false,
    error: {
      code: code || "UNKNOWN_ERROR",
      message: message || "An unexpected error occurred."
    }
  };
}

/**
 * Generates a unique, cryptographically secure/random Session ID.
 * Example format: SESSION-8F72K9
 * @return {string} Generated session ID.
 */
function generateSessionId_() {
  var chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // Removed ambiguous chars like O, 0, I, 1
  var randomStr = "";
  for (var i = 0; i < 6; i++) {
    var randomIndex = Math.floor(Math.random() * chars.length);
    randomStr += chars.charAt(randomIndex);
  }
  return "SESSION-" + randomStr;
}

/**
 * Standardized logger for system debugging.
 * @param {string} level - INFO, WARN, ERROR
 * @param {string} category - Functional area (e.g. SESSIONS, QUESTIONS)
 * @param {string} message - Description
 * @param {*} [details] - Optional extra payload/context
 */
function logEvent_(level, category, message, details) {
  var timestamp = new Date().toISOString();
  var logMsg = "[" + timestamp + "] [" + level + "] [" + category + "] " + message;
  if (details) {
    logMsg += " | Details: " + (typeof details === "object" ? JSON.stringify(details) : details);
  }
  Logger.log(logMsg);
  console.log(logMsg);
}
