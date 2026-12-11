/**
 * Admin & Management Layer for Online Assessment System
 * Batch-retrieves live data from Google Sheets for the Admin Dashboard.
 */

/**
 * Retrieves comprehensive administrative metrics, student statuses, result logs,
 * question bank status, and settings in a single batched backend call.
 * 
 * @return {Object} Standardized API response containing admin data.
 */
function getAdminDashboardData_() {
  try {
    logEvent_("INFO", "ADMIN", "Fetching batched admin dashboard data...");
    
    // 1. Fetch Students
    var students = getStudents_();
    var totalStudents = students.length;
    var studentMap = {};
    for (var s = 0; s < students.length; s++) {
      studentMap[students[s].studentId] = {
        studentId: students[s].studentId,
        name: students[s].name,
        className: students[s].className,
        status: "PENDING", // PENDING, IN_PROGRESS, COMPLETED
        sessionId: "-",
        score: "-",
        percentage: "-",
        warnings: 0,
        submissionReason: "-",
        startTime: "-"
      };
    }
    
    // 2. Fetch Completed Results from Responses sheet
    var rawResponses = readSheetToObjects_("Responses");
    var completedResults = [];
    var totalScoreSum = 0;
    var autoSubmittedCount = 0;
    var timeExpiredCount = 0;
    var totalWarningsCount = 0;
    var completedStudentIds = {};
    
    for (var r = 0; r < rawResponses.length; r++) {
      var row = rawResponses[r];
      var sId = String(row["Student ID"] || "").trim();
      var scoreVal = Number(row["Score"] || 0);
      var totalVal = Number(row["Total"] || 20);
      var pctVal = String(row["Percentage"] || "0%").replace("%", "").trim();
      var warningsVal = Number(row["Warnings"] || 0);
      var statusVal = String(row["Status"] || "Submitted").trim();
      var reasonVal = String(row["Submission Reason"] || row["Status"] || "NORMAL").trim();
      
      var resItem = {
        timestamp: String(row["Timestamp"] || "").trim(),
        studentId: sId,
        studentName: String(row["Student Name"] || sId).trim(),
        score: scoreVal,
        total: totalVal,
        percentage: Number(pctVal) || 0,
        startTime: String(row["Start Time"] || "").trim(),
        endTime: String(row["End Time"] || "").trim(),
        warnings: warningsVal,
        status: statusVal,
        submissionReason: reasonVal,
        sessionId: String(row["Session ID"] || "").trim()
      };
      
      completedResults.push(resItem);
      completedStudentIds[sId] = true;
      totalScoreSum += resItem.percentage;
      totalWarningsCount += warningsVal;
      
      if (statusVal === "Auto Submitted" || reasonVal === "MAX_VIOLATIONS") {
        autoSubmittedCount++;
      }
      if (reasonVal === "TIME_EXPIRED" || statusVal === "TIME_EXPIRED") {
        timeExpiredCount++;
      }
      
      // Update student map status
      if (studentMap[sId]) {
        studentMap[sId].status = statusVal.toUpperCase() === "AUTO SUBMITTED" ? "AUTO_SUBMITTED" : "COMPLETED";
        studentMap[sId].sessionId = resItem.sessionId;
        studentMap[sId].score = scoreVal + " / " + totalVal;
        studentMap[sId].percentage = resItem.percentage + "%";
        studentMap[sId].warnings = warningsVal;
        studentMap[sId].submissionReason = reasonVal;
        studentMap[sId].startTime = resItem.startTime;
      }
    }
    
    // 3. Fetch Active Sessions to identify IN_PROGRESS students
    var rawSessions = readSheetToObjects_("Test Sessions");
    var inProgressCount = 0;
    for (var ss = 0; ss < rawSessions.length; ss++) {
      var sess = rawSessions[ss];
      var sessStudentId = String(sess["Student ID"] || "").trim();
      var sessStatus = String(sess["Status"] || "").trim();
      
      if (sessStatus === "IN_PROGRESS" && !completedStudentIds[sessStudentId]) {
        inProgressCount++;
        if (studentMap[sessStudentId]) {
          studentMap[sessStudentId].status = "IN_PROGRESS";
          studentMap[sessStudentId].sessionId = String(sess["Session ID"] || "").trim();
          studentMap[sessStudentId].warnings = Number(sess["Warning Count"] || 0);
          studentMap[sessStudentId].startTime = String(sess["Start Time"] || "").trim();
        }
      }
    }
    
    var completedCount = completedResults.length;
    var pendingCount = Math.max(0, totalStudents - completedCount);
    var avgScorePercentage = completedCount > 0 ? Math.round((totalScoreSum / completedCount) * 10) / 10 : 0;
    var completionRate = totalStudents > 0 ? Math.round((completedCount / totalStudents) * 1000) / 10 : 0;
    
    // 4. Fetch Question Bank Status
    var fullBank = getFullQuestionBank_();
    var totalQuestionsInBank = fullBank.length;
    
    // 5. Fetch Settings
    var settings = getSettings_();
    var requiredQuestionsPerTest = Number(settings["Total Questions"] || 20);
    var isBankValid = (totalQuestionsInBank >= requiredQuestionsPerTest);
    
    // 6. Build Student Status Roster Array
    var studentStatusList = [];
    for (var idKey in studentMap) {
      studentStatusList.push(studentMap[idKey]);
    }
    
    var dashboardPayload = {
      metrics: {
        totalStudents: totalStudents,
        started: completedCount + inProgressCount,
        completed: completedCount,
        inProgress: inProgressCount,
        pending: pendingCount,
        avgScorePercentage: avgScorePercentage,
        completionRate: completionRate,
        totalWarnings: totalWarningsCount,
        autoSubmitted: autoSubmittedCount,
        timeExpired: timeExpiredCount
      },
      results: completedResults,
      studentStatusList: studentStatusList,
      questionBankStatus: {
        totalQuestions: totalQuestionsInBank,
        requiredPerTest: requiredQuestionsPerTest,
        isValid: isBankValid
      },
      settings: settings
    };
    
    logEvent_("INFO", "ADMIN", "Successfully generated Admin Dashboard payload.");
    return createSuccessResponse_(dashboardPayload);
  } catch (e) {
    logEvent_("ERROR", "ADMIN", "getAdminDashboardData_ failed: " + e.message);
    return createErrorResponse_("ADMIN_DASHBOARD_FAILED", e.message);
  }
}

/**
 * Admin action: Saves updated settings to the Settings sheet tab.
 * @param {Object} newSettings - Object map of updated settings.
 * @return {Object} Standardized API response.
 */
function saveAdminSettings_(newSettings) {
  try {
    if (!newSettings || typeof newSettings !== "object") {
      return createErrorResponse_("INVALID_SETTINGS", "Invalid settings payload.");
    }
    
    // Validate bounds
    var totalQ = Number(newSettings["Total Questions"]);
    var duration = Number(newSettings["Test Duration (minutes)"]);
    var warnings = Number(newSettings["Max Warnings"]);
    var marks = Number(newSettings["Marks Per Question"]);
    var neg = Number(newSettings["Negative Marking"]);
    
    if (isNaN(totalQ) || totalQ <= 0) return createErrorResponse_("INVALID_TOTAL_QUESTIONS", "Total Questions must be a positive number.");
    if (isNaN(duration) || duration <= 0) return createErrorResponse_("INVALID_DURATION", "Test Duration must be a positive number.");
    if (isNaN(warnings) || warnings < 0) return createErrorResponse_("INVALID_WARNINGS", "Max Warnings must be 0 or greater.");
    if (isNaN(marks) || marks <= 0) return createErrorResponse_("INVALID_MARKS", "Marks Per Question must be a positive number.");
    if (isNaN(neg) || neg < 0) return createErrorResponse_("INVALID_NEGATIVE_MARKING", "Negative Marking cannot be negative.");
    
    var ss = getSpreadsheet_();
    var sheet = getSheetByNameOrCreate_("Settings", ["Setting Name", "Value", "Description"]);
    
    var data = sheet.getDataRange().getValues();
    var updatedKeys = {};
    
    for (var i = 1; i < data.length; i++) {
      var key = String(data[i][0]).trim();
      if (newSettings.hasOwnProperty(key)) {
        sheet.getRange(i + 1, 2).setValue(newSettings[key]);
        updatedKeys[key] = true;
      }
    }
    
    // Append any missing keys
    for (var reqKey in newSettings) {
      if (!updatedKeys[reqKey] && newSettings.hasOwnProperty(reqKey)) {
        sheet.appendRow([reqKey, newSettings[reqKey], "Configured via Admin Panel"]);
      }
    }
    
    logEvent_("INFO", "ADMIN", "Admin successfully updated settings configuration.");
    return createSuccessResponse_({ message: "Settings saved successfully." });
  } catch (e) {
    logEvent_("ERROR", "ADMIN", "saveAdminSettings_ failed: " + e.message);
    return createErrorResponse_("SAVE_SETTINGS_FAILED", e.message);
  }
}
