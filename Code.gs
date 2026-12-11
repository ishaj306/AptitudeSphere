/**
 * Main Controller & Web App Entry Point for Online Assessment System
 */

/**
 * Serves the HTML web page on HTTP GET request.
 * @param {Object} e - HTTP event object.
 * @return {GoogleAppsScript.HTML.HtmlOutput} HTML output object.
 */
function doGet(e) {
  var page = (e && e.parameter && e.parameter.page) ? String(e.parameter.page).toLowerCase() : "";

  if (page === "admin") {
    logEvent_("INFO", "ROUTER", "Serving Admin.html for admin web request.");
    return HtmlService.createHtmlOutputFromFile("Admin")
      .setTitle("Assessment Admin Portal")
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
      .addMetaTag("viewport", "width=device-width, initial-scale=1.0");
  }

  logEvent_("INFO", "ROUTER", "Serving Index.html for student web request.");
  return HtmlService.createHtmlOutputFromFile("Index")
    .setTitle("Online Dynamic Assessment System")
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag("viewport", "width=device-width, initial-scale=1.0");
}

/**
 * Backend API: Retrieves active student roster for client dropdown.
 * @return {Object} Standardized API response containing student array.
 */
function apiGetStudents() {
  try {
    var students = getStudents_();
    return createSuccessResponse_(students);
  } catch (e) {
    logEvent_("ERROR", "API", "apiGetStudents failed: " + e.message);
    return createErrorResponse_("FETCH_STUDENTS_FAILED", e.message);
  }
}

/**
 * Backend API: Retrieves system settings configuration.
 * @return {Object} Standardized API response containing configuration map.
 */
function apiGetSettings() {
  try {
    var settings = getSettings_();
    return createSuccessResponse_(settings);
  } catch (e) {
    logEvent_("ERROR", "API", "apiGetSettings failed: " + e.message);
    return createErrorResponse_("FETCH_SETTINGS_FAILED", e.message);
  }
}

/**
 * Backend API: Orchestrates the test start process.
 * 1. Validates student eligibility
 * 2. Checks question bank & reads settings
 * 3. Shuffles & selects configured number of questions (server-side)
 * 4. Generates unique Session ID & records server start time
 * 5. Returns client-safe question payload (NO correct answers!)
 * 
 * @param {string} studentId - Target Student ID.
 * @return {Object} Standardized API response containing test session & questions.
 */
function startTest(studentId) {
  try {
    logEvent_("INFO", "TEST_FLOW", "startTest requested for Student ID: " + studentId);
    
    // 1. Validate Student
    var student = validateStudent_(studentId);
    if (!student) {
      logEvent_("WARN", "TEST_FLOW", "Rejected invalid/inactive student ID: " + studentId);
      return createErrorResponse_("INVALID_STUDENT", "Selected student is invalid, non-existent, or inactive.");
    }
    
    // 2. Load Settings
    var settings = getSettings_();
    var requiredQuestionCount = Number(settings["Total Questions"] || 20);
    var durationMinutes = Number(settings["Test Duration (minutes)"] || 20);
    var maxWarnings = Number(settings["Max Warnings"] || 3);
    
    // 3. Randomize & Select Questions (Server-side)
    var questionSelection = selectRandomQuestions_(requiredQuestionCount);
    
    // 4. Create Session Record
    var session = createSessionRecord_(student.studentId, questionSelection.selectedIds);
    
    // 5. Construct Client Payload (CLIENT-SAFE QUESTIONS ONLY)
    var clientPayload = {
      sessionId: session.sessionId,
      studentId: student.studentId,
      studentName: student.name,
      className: student.className,
      questions: questionSelection.clientSafeQuestions,
      totalQuestions: questionSelection.clientSafeQuestions.length,
      durationMinutes: durationMinutes,
      maxWarnings: maxWarnings,
      startTime: session.startTime
    };
    
    logEvent_("INFO", "TEST_FLOW", "startTest successful. Session ID: " + session.sessionId + ", Questions: " + clientPayload.totalQuestions);
    return createSuccessResponse_(clientPayload);
  } catch (e) {
    logEvent_("ERROR", "TEST_FLOW", "startTest failed: " + e.message);
    return createErrorResponse_("START_TEST_FAILED", e.message);
  }
}

/**
 * Backend API: Submits answers for server evaluation and persistence.
 * Wrapper for submitTest_ in Quiz.gs.
 */
function apiSubmitTest(sessionId, studentId, answers, submissionReason) {
  return submitTest_(sessionId, studentId, answers, submissionReason);
}

/**
 * Backend API: Records a browser-level visibility violation.
 * Wrapper for recordViolationRecord_ in Sessions.gs.
 */
function apiRecordViolation(sessionId) {
  return recordViolationRecord_(sessionId);
}

/**
 * Backend API: Validates an existing session status.
 * @param {string} sessionId - Session ID string.
 * @return {Object} Standardized API response containing session validation report.
 */
function apiValidateSession(sessionId) {
  try {
    var report = validateSession_(sessionId);
    return createSuccessResponse_(report);
  } catch (e) {
    logEvent_("ERROR", "API", "apiValidateSession failed: " + e.message);
    return createErrorResponse_("VALIDATION_FAILED", e.message);
  }
}

/**
 * Backend API: Retrieves batched Admin Dashboard data. Requires a valid admin key.
 * Wrapper for getAdminDashboardData_ in Admin.gs.
 */
function apiGetAdminDashboard(adminKey) {
  try {
    requireAdmin_(adminKey);
  } catch (e) {
    return createErrorResponse_("UNAUTHORIZED", e.message);
  }
  return getAdminDashboardData_();
}

/**
 * Backend API: Saves updated settings from Admin Panel. Requires a valid admin key.
 * Wrapper for saveAdminSettings_ in Admin.gs.
 */
function apiSaveSettings(newSettings, adminKey) {
  try {
    requireAdmin_(adminKey);
  } catch (e) {
    return createErrorResponse_("UNAUTHORIZED", e.message);
  }
  return saveAdminSettings_(newSettings);
}
