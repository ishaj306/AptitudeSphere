/**
 * Admin Authentication Layer
 *
 * The admin dashboard is served as a separate page (?page=admin) so students
 * taking the test never see it. Because that URL is still guessable, every
 * admin backend call must also present a valid admin key. The key is stored in
 * Script Properties (Project Settings -> Script Properties -> ADMIN_KEY) and is
 * never shipped to the student page.
 */

/**
 * Returns the configured admin key from Script Properties, or "" if none is set.
 * There is deliberately NO built-in fallback key: a default published in this
 * repository would let anyone open the admin dashboard. Until ADMIN_KEY is set,
 * every admin call is rejected (fail closed).
 * @return {string} Admin key, or "" when not configured.
 */
function getAdminKey_() {
  try {
    var props = PropertiesService.getScriptProperties();
    var key = props.getProperty("ADMIN_KEY");
    if (key && String(key).trim() !== "") {
      return String(key).trim();
    }
  } catch (e) {
    logEvent_("WARN", "AUTH", "Could not read ADMIN_KEY from Script Properties: " + e.message);
  }
  logEvent_("WARN", "AUTH", "ADMIN_KEY is not set in Script Properties; admin access is disabled.");
  return "";
}

/**
 * Constant-time-ish comparison of a supplied key against the configured admin key.
 * @param {string} suppliedKey - Key sent from the admin client.
 * @return {boolean} True if the key is valid.
 */
function isValidAdminKey_(suppliedKey) {
  if (!suppliedKey) return false;
  var expected = getAdminKey_();
  if (!expected) return false; // Not configured: fail closed.
  var a = String(suppliedKey);
  var b = String(expected);
  if (a.length !== b.length) return false;
  var diff = 0;
  for (var i = 0; i < a.length; i++) {
    diff |= (a.charCodeAt(i) ^ b.charCodeAt(i));
  }
  return diff === 0;
}

/**
 * Throws if the supplied admin key is invalid. Use at the top of every
 * privileged admin backend function.
 * @param {string} suppliedKey - Key sent from the admin client.
 */
function requireAdmin_(suppliedKey) {
  if (!isValidAdminKey_(suppliedKey)) {
    logEvent_("WARN", "AUTH", "Rejected admin call with invalid key.");
    throw new Error("UNAUTHORIZED: Invalid or missing admin key.");
  }
}

/**
 * Backend API: verifies an admin key without returning any data.
 * Used by the admin login screen.
 * @param {string} adminKey - Key entered by the admin.
 * @return {Object} Standardized API response.
 */
function apiVerifyAdmin(adminKey) {
  if (isValidAdminKey_(adminKey)) {
    return createSuccessResponse_({ authorized: true });
  }
  if (!getAdminKey_()) {
    return createErrorResponse_("ADMIN_NOT_CONFIGURED", "Admin access is disabled until ADMIN_KEY is set in Script Properties.");
  }
  return createErrorResponse_("UNAUTHORIZED", "Incorrect admin key.");
}
