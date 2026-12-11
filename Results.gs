/**
 * Result Storage Layer for Online Assessment System
 */

var RESPONSES_HEADERS = [
  "Timestamp",
  "Student ID",
  "Student Name",
  "Score",
  "Total",
  "Percentage",
  "Start Time",
  "End Time",
  "Warnings",
  "Status",
  "Session ID",
  "Submission Reason"
];

/**
 * Ensures the Responses sheet exists with correct headers.
 * @return {GoogleAppsScript.Spreadsheet.Sheet} Responses sheet.
 */
function ensureResponsesSheet_() {
  return getSheetByNameOrCreate_("Responses", RESPONSES_HEADERS);
}

/**
 * Saves a completed test evaluation record into the Responses sheet.
 * Guarantees 1 Session ID = 1 Final Result Row (Blocks duplicate appends).
 * @param {Object} record - Complete evaluation record.
 */
function saveResponseRecord_(record) {
  try {
    var sheet = ensureResponsesSheet_();
    var cleanSessionId = String(record.sessionId).trim();
    
    // Check if row already exists for this Session ID
    var lastRow = sheet.getLastRow();
    if (lastRow > 1) {
      var existingData = sheet.getRange(2, 11, lastRow - 1, 1).getValues(); // Column 11 = Session ID
      for (var i = 0; i < existingData.length; i++) {
        if (String(existingData[i][0]).trim() === cleanSessionId) {
          logEvent_("WARN", "RESULTS", "Duplicate result append prevented for Session ID '" + cleanSessionId + "'.");
          return true; // Already saved, exit safely
        }
      }
    }
    
    var timestampStr = new Date().toISOString();
    var row = [
      timestampStr,
      record.studentId,
      record.studentName || "",
      record.score,
      record.total,
      record.percentage + "%",
      record.startTime,
      record.endTime || timestampStr,
      record.warnings || 0,
      record.status || "Submitted",
      cleanSessionId,
      record.submissionReason || "NORMAL"
    ];
    
    sheet.appendRow(row);
    logEvent_("INFO", "RESULTS", "Successfully saved evaluation record for Session '" + cleanSessionId + "', Student '" + record.studentId + "', Score: " + record.score + "/" + record.total);
    return true;
  } catch (e) {
    logEvent_("ERROR", "RESULTS", "Failed to save response record: " + e.message);
    throw new Error("Database write error while saving quiz result: " + e.message);
  }
}
