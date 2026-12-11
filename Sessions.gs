/**
 * Session Lifecycle & Validation Layer
 * Authoritative State Machine: IN_PROGRESS -> SUBMITTED | AUTO_SUBMITTED | TIME_EXPIRED
 */

/**
 * Creates and persists a new test session with script concurrency locking.
 * @param {string} studentId - Validated Student ID.
 * @param {Array<string>} selectedQuestionIds - List of assigned 20 question IDs.
 * @return {Object} Persistent session object.
 */
function createSessionRecord_(studentId, selectedQuestionIds) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(5000); // 5s timeout for concurrent session starts
    
    var sessionId = generateSessionId_();
    var startTimeISO = new Date().toISOString();
    var questionIdsStr = selectedQuestionIds.join(",");
    
    var sessionObj = {
      sessionId: sessionId,
      studentId: studentId,
      startTime: startTimeISO,
      selectedQuestionIds: selectedQuestionIds,
      status: "IN_PROGRESS",
      warningCount: 0,
      submissionReason: null,
      endTime: null,
      score: null,
      percentage: null
    };
    
    // Persist session to "Test Sessions" sheet tab
    try {
      var headers = ["Session ID", "Student ID", "Start Time", "Selected Question IDs", "Status", "Warning Count", "Submission Reason", "End Time", "Score", "Percentage"];
      var sheet = getSheetByNameOrCreate_("Test Sessions", headers);
      
      sheet.appendRow([
        sessionId,
        studentId,
        startTimeISO,
        questionIdsStr,
        "IN_PROGRESS",
        0,
        "",
        "",
        "",
        ""
      ]);
      
      logEvent_("INFO", "SESSIONS", "Created new session record '" + sessionId + "' for student '" + studentId + "'.");
    } catch (e) {
      logEvent_("WARN", "SESSIONS", "Failed to persist session to sheet: " + e.message + ". Falling back to Cache.");
    }
    
    // Cache for 2 hours (7200 seconds)
    try {
      var cache = CacheService.getScriptCache();
      cache.put("SESSION_" + sessionId, JSON.stringify(sessionObj), 7200);
    } catch (e) {
      logEvent_("WARN", "SESSIONS", "Failed to cache session: " + e.message);
    }
    
    return sessionObj;
  } catch (e) {
    logEvent_("ERROR", "SESSIONS", "Error creating session record: " + e.message);
    throw new Error("Unable to initialize test session due to backend concurrency lock. Please try again.");
  } finally {
    lock.releaseLock();
  }
}

/**
 * Retrieves a session object by Session ID (Cache first, then Sheet fallback).
 * @param {string} sessionId - Session ID string.
 * @return {Object|null} Session object or null.
 */
function getSessionRecord_(sessionId) {
  if (!sessionId) return null;
  
  var cleanId = String(sessionId).trim();
  
  // 1. Try CacheService
  try {
    var cache = CacheService.getScriptCache();
    var cachedJson = cache.get("SESSION_" + cleanId);
    if (cachedJson) {
      return JSON.parse(cachedJson);
    }
  } catch (e) {
    logEvent_("WARN", "SESSIONS", "Cache lookup error: " + e.message);
  }
  
  // 2. Sheet Fallback
  try {
    var sessions = readSheetToObjects_("Test Sessions");
    for (var i = 0; i < sessions.length; i++) {
      var s = sessions[i];
      var sId = String(s["Session ID"] || "").trim();
      if (sId === cleanId) {
        var questionIds = String(s["Selected Question IDs"] || "").split(",");
        return {
          sessionId: sId,
          studentId: String(s["Student ID"] || "").trim(),
          startTime: String(s["Start Time"] || "").trim(),
          selectedQuestionIds: questionIds,
          status: String(s["Status"] || "IN_PROGRESS").trim(),
          warningCount: Number(s["Warning Count"] || 0),
          submissionReason: String(s["Submission Reason"] || "").trim(),
          endTime: String(s["End Time"] || "").trim(),
          score: s["Score"] !== "" && s["Score"] !== null ? Number(s["Score"]) : null,
          percentage: s["Percentage"] !== "" && s["Percentage"] !== null ? Number(s["Percentage"]) : null,
          _rowIndex: s._rowIndex
        };
      }
    }
  } catch (e) {
    logEvent_("ERROR", "SESSIONS", "Sheet session lookup error: " + e.message);
  }
  
  return null;
}

/**
 * Updates an existing session with lock safety. Rejects invalid state regressions.
 */
function updateSessionStatus_(sessionId, status, endISO, score, percentage, warningCount, submissionReason) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(5000);
    
    var sessionObj = getSessionRecord_(sessionId);
    if (!sessionObj) return;
    
    // Prevent state regression: once completed, status cannot return to IN_PROGRESS
    if (sessionObj.status === "SUBMITTED" || sessionObj.status === "AUTO_SUBMITTED" || sessionObj.status === "TIME_EXPIRED") {
      logEvent_("WARN", "SESSIONS", "Attempted state regression on completed session '" + sessionId + "'. Current: " + sessionObj.status + ", Target: " + status);
      return;
    }
    
    sessionObj.status = status;
    sessionObj.endTime = endISO;
    sessionObj.score = score;
    sessionObj.percentage = percentage;
    sessionObj.warningCount = warningCount !== undefined ? warningCount : (sessionObj.warningCount || 0);
    sessionObj.submissionReason = submissionReason || "";
    
    // Update CacheService
    try {
      var cache = CacheService.getScriptCache();
      cache.put("SESSION_" + sessionId, JSON.stringify(sessionObj), 7200);
    } catch (e) {
      logEvent_("WARN", "SESSIONS", "Failed to update cache for session " + sessionId);
    }
    
    // Update Sheet row
    try {
      var ss = getSpreadsheet_();
      var sheet = ss.getSheetByName("Test Sessions");
      if (sheet) {
        var data = sheet.getDataRange().getValues();
        for (var i = 1; i < data.length; i++) {
          if (String(data[i][0]).trim() === sessionId.trim()) {
            sheet.getRange(i + 1, 5).setValue(status); // Status
            sheet.getRange(i + 1, 6).setValue(sessionObj.warningCount); // Warning Count
            sheet.getRange(i + 1, 7).setValue(submissionReason || ""); // Reason
            sheet.getRange(i + 1, 8).setValue(endISO); // End Time
            sheet.getRange(i + 1, 9).setValue(score); // Score
            sheet.getRange(i + 1, 10).setValue(percentage + "%"); // Percentage
            break;
          }
        }
      }
    } catch (e) {
      logEvent_("WARN", "SESSIONS", "Failed to update session row in sheet: " + e.message);
    }
  } catch (e) {
    logEvent_("ERROR", "SESSIONS", "Error in updateSessionStatus_: " + e.message);
  } finally {
    lock.releaseLock();
  }
}

/**
 * Thread-safe backend violation recording function.
 */
function recordViolationRecord_(sessionId) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(5000);
    
    var session = getSessionRecord_(sessionId);
    if (!session) {
      return createErrorResponse_("SESSION_NOT_FOUND", "Session ID not found.");
    }
    
    if (session.status === "SUBMITTED" || session.status === "AUTO_SUBMITTED" || session.status === "TIME_EXPIRED") {
      return createSuccessResponse_({
        warningCount: session.warningCount || 0,
        maxWarnings: 3,
        shouldAutoSubmit: true,
        sessionActive: false
      });
    }
    
    var settings = getSettings_();
    var maxWarnings = Number(settings["Max Warnings"] || 3);
    
    var newCount = (session.warningCount || 0) + 1;
    session.warningCount = newCount;
    
    // Only count the warning here. The session is finalized by submitTest_,
    // which the client calls next with reason MAX_VIOLATIONS (and which forces
    // that reason itself once the limit is reached). Marking the session
    // AUTO_SUBMITTED here made that final submission fail with
    // ALREADY_SUBMITTED, so the student's result was never recorded.
    var shouldAutoSubmit = (newCount >= maxWarnings);
    
    updateSessionStatus_(sessionId, session.status, session.endTime || "", session.score, session.percentage, newCount, session.submissionReason);
    
    logEvent_("INFO", "PROCTOR", "Recorded violation for Session '" + sessionId + "'. New Count: " + newCount + "/" + maxWarnings + ". Should Auto-Submit: " + shouldAutoSubmit);
    
    return createSuccessResponse_({
      sessionId: sessionId,
      warningCount: newCount,
      maxWarnings: maxWarnings,
      shouldAutoSubmit: shouldAutoSubmit,
      sessionActive: !shouldAutoSubmit
    });
  } catch (e) {
    logEvent_("ERROR", "PROCTOR", "Error in recordViolationRecord_: " + e.message);
    return createErrorResponse_("VIOLATION_RECORD_FAILED", e.message);
  } finally {
    lock.releaseLock();
  }
}

/**
 * Validates a session's integrity, existence, student ownership, and expiration status.
 */
function validateSession_(sessionId) {
  var session = getSessionRecord_(sessionId);
  
  if (!session) {
    return {
      isValid: false,
      reason: "SESSION_NOT_FOUND",
      message: "Session ID '" + sessionId + "' does not exist."
    };
  }
  
  if (session.status === "SUBMITTED" || session.status === "AUTO_SUBMITTED" || session.status === "TIME_EXPIRED") {
    return {
      isValid: false,
      reason: "ALREADY_SUBMITTED",
      message: "This test session has already been completed and submitted.",
      session: session
    };
  }
  
  // Time limit validation against server start time
  var settings = getSettings_();
  var durationMins = Number(settings["Test Duration (minutes)"] || 20);
  var allowedMs = (durationMins * 60 * 1000) + 60000; // 60s grace period for latency
  
  var startTime = new Date(session.startTime).getTime();
  var currentTime = new Date().getTime();
  var elapsedMs = currentTime - startTime;
  
  if (elapsedMs > allowedMs) {
    return {
      isValid: false,
      reason: "TIME_EXPIRED",
      message: "The allowed test time limit (" + durationMins + " minutes) has expired.",
      session: session,
      elapsedMs: elapsedMs
    };
  }
  
  return {
    isValid: true,
    reason: "ACTIVE",
    message: "Session is active and valid.",
    session: session,
    remainingMs: allowedMs - elapsedMs
  };
}
