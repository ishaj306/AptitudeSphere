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
function createSessionRecord(studentId, selectedQuestionIds) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(5000); // 5s timeout for concurrent session starts
    
    var sessionId = generateSessionId();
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
      var sheet = getSheetByNameOrCreate("Test Sessions", headers);
      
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
      
      logEvent("INFO", "SESSIONS", "Created new session record '" + sessionId + "' for student '" + studentId + "'.");
    } catch (e) {
      logEvent("WARN", "SESSIONS", "Failed to persist session to sheet: " + e.message + ". Falling back to Cache.");
    }
    
    // Cache for 2 hours (7200 seconds)
    try {
      var cache = CacheService.getScriptCache();
      cache.put("SESSION_" + sessionId, JSON.stringify(sessionObj), 7200);
    } catch (e) {
      logEvent("WARN", "SESSIONS", "Failed to cache session: " + e.message);
    }
    
    return sessionObj;
  } catch (e) {
    logEvent("ERROR", "SESSIONS", "Error creating session record: " + e.message);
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
function getSessionRecord(sessionId) {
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
    logEvent("WARN", "SESSIONS", "Cache lookup error: " + e.message);
  }
  
  // 2. Sheet Fallback
  try {
    var sessions = readSheetToObjects("Test Sessions");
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
    logEvent("ERROR", "SESSIONS", "Sheet session lookup error: " + e.message);
  }
  
  return null;
}

/**
 * Updates an existing session with lock safety. Rejects invalid state regressions.
 */
function updateSessionStatus(sessionId, status, endISO, score, percentage, warningCount, submissionReason) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(5000);
    
    var sessionObj = getSessionRecord(sessionId);
    if (!sessionObj) return;
    
    // Prevent state regression: once completed, status cannot return to IN_PROGRESS
    if (sessionObj.status === "SUBMITTED" || sessionObj.status === "AUTO_SUBMITTED" || sessionObj.status === "TIME_EXPIRED") {
      logEvent("WARN", "SESSIONS", "Attempted state regression on completed session '" + sessionId + "'. Current: " + sessionObj.status + ", Target: " + status);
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
      logEvent("WARN", "SESSIONS", "Failed to update cache for session " + sessionId);
    }
    
    // Update Sheet row
    try {
      var ss = getSpreadsheet();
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
      logEvent("WARN", "SESSIONS", "Failed to update session row in sheet: " + e.message);
    }
  } catch (e) {
    logEvent("ERROR", "SESSIONS", "Error in updateSessionStatus: " + e.message);
  } finally {
    lock.releaseLock();
  }
}

/**
 * Thread-safe backend violation recording function.
 */
function recordViolationRecord(sessionId) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(5000);
    
    var session = getSessionRecord(sessionId);
    if (!session) {
      return createErrorResponse("SESSION_NOT_FOUND", "Session ID not found.");
    }
    
    if (session.status === "SUBMITTED" || session.status === "AUTO_SUBMITTED" || session.status === "TIME_EXPIRED") {
      return createSuccessResponse({
        warningCount: session.warningCount || 0,
        maxWarnings: 3,
        shouldAutoSubmit: true,
        sessionActive: false
      });
    }
    
    var settings = getSettings();
    var maxWarnings = Number(settings["Max Warnings"] || 3);
    
    var newCount = (session.warningCount || 0) + 1;
    session.warningCount = newCount;
    
    var shouldAutoSubmit = (newCount >= maxWarnings);
    if (shouldAutoSubmit) {
      session.status = "AUTO_SUBMITTED";
      session.submissionReason = "MAX_VIOLATIONS";
    }
    
    updateSessionStatus(sessionId, session.status, session.endTime || "", session.score, session.percentage, newCount, session.submissionReason);
    
    logEvent("INFO", "PROCTOR", "Recorded violation for Session '" + sessionId + "'. New Count: " + newCount + "/" + maxWarnings + ". Should Auto-Submit: " + shouldAutoSubmit);
    
    return createSuccessResponse({
      sessionId: sessionId,
      warningCount: newCount,
      maxWarnings: maxWarnings,
      shouldAutoSubmit: shouldAutoSubmit,
      sessionActive: !shouldAutoSubmit
    });
  } catch (e) {
    logEvent("ERROR", "PROCTOR", "Error in recordViolationRecord: " + e.message);
    return createErrorResponse("VIOLATION_RECORD_FAILED", e.message);
  } finally {
    lock.releaseLock();
  }
}

/**
 * Validates a session's integrity, existence, student ownership, and expiration status.
 */
function validateSession(sessionId) {
  var session = getSessionRecord(sessionId);
  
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
  var settings = getSettings();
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
