/**
 * Core Quiz Engine: Scoring, Answer Evaluation, and Submission Processing
 * Authoritative Server-Side Evaluation Engine
 */

/**
 * Handles the complete submission process for a test attempt with LockService safety.
 * 
 * @param {string} sessionId - Active Session ID.
 * @param {string} studentId - Student ID making submission.
 * @param {Object} answers - Map of { questionId: selectedOptionKey } e.g. { "Q001": "Option A" }
 * @param {string} submissionReason - NORMAL, TIME_EXPIRED, or MAX_VIOLATIONS
 * @return {Object} Standardized response containing evaluation result.
 */
function submitTest(sessionId, studentId, answers, submissionReason) {
  var lock = LockService.getScriptLock();
  try {
    // Acquire lock for up to 10 seconds to handle concurrent double-clicks or auto-submits
    lock.waitLock(10000);
    
    logEvent("INFO", "SUBMIT", "Submission attempt received for Session '" + sessionId + "', Student '" + studentId + "', Reason: " + submissionReason);
    
    // 1. Validate Parameters
    if (!sessionId || !studentId) {
      return createErrorResponse("INVALID_PARAMETERS", "Missing Session ID or Student ID.");
    }
    
    answers = answers || {};
    submissionReason = submissionReason || "NORMAL";
    
    // 2. Validate Session State
    var sessionValidation = validateSession(sessionId);
    var session = sessionValidation.session;
    
    // Strict duplicate submission check
    if (sessionValidation.reason === "ALREADY_SUBMITTED") {
      logEvent("WARN", "SUBMIT", "Rejected duplicate submission for Session '" + sessionId + "'.");
      return createErrorResponse("ALREADY_SUBMITTED", "This test session has already been completed and submitted.");
    }
    
    if (!session) {
      logEvent("WARN", "SUBMIT", "Session not found: '" + sessionId + "'.");
      return createErrorResponse("SESSION_NOT_FOUND", "Test session does not exist or has expired.");
    }
    
    // Validate Student Match
    if (session.studentId !== studentId) {
      logEvent("ERROR", "SUBMIT", "Student ID mismatch. Session student: '" + session.studentId + "', Payload student: '" + studentId + "'.");
      return createErrorResponse("STUDENT_MISMATCH", "Submission student ID does not match session records.");
    }
    
    // 3. Load Question Bank & Settings
    var fullBank = getFullQuestionBank();
    var settings = getSettings();
    var marksPerQuestion = Number(settings["Marks Per Question"] || 1);
    var negativeMarking = Number(settings["Negative Marking"] || 0);
    var durationMins = Number(settings["Test Duration (minutes)"] || 20);
    
    // Server time validation: if elapsed time exceeds duration + 60s, force TIME_EXPIRED status
    var startTime = new Date(session.startTime).getTime();
    var serverEndTime = new Date().toISOString();
    var endTime = new Date(serverEndTime).getTime();
    var elapsedMs = endTime - startTime;
    var maxAllowedMs = (durationMins * 60 * 1000) + 60000;
    
    if (elapsedMs > maxAllowedMs && submissionReason === "NORMAL") {
      logEvent("WARN", "SUBMIT", "Submission arrived past duration limit (" + Math.round(elapsedMs/1000) + "s). Status changed to TIME_EXPIRED.");
      submissionReason = "TIME_EXPIRED";
    }
    
    // Index full question bank by Question ID
    var questionMap = {};
    for (var i = 0; i < fullBank.length; i++) {
      questionMap[fullBank[i].id] = fullBank[i];
    }
    
    // 4. Evaluate Answers ONLY against assigned question set (Ignore arbitrary question IDs)
    var assignedIds = session.selectedQuestionIds || [];
    var totalQuestions = assignedIds.length;
    var rawScore = 0;
    var correctCount = 0;
    var wrongCount = 0;
    var unansweredCount = 0;
    var review = []; // Per-question breakdown returned to the applicant after submission.

    for (var j = 0; j < assignedIds.length; j++) {
      var qId = assignedIds[j];
      var qObj = questionMap[qId];
      var userSelection = answers[qId];

      if (!qObj) {
        logEvent("WARN", "SUBMIT", "Assigned Question ID '" + qId + "' not found in question bank during evaluation.");
        continue;
      }

      var isUnanswered = (userSelection === undefined || userSelection === null || userSelection === "");
      var isCorrect = false;

      if (isUnanswered) {
        unansweredCount++;
      } else {
        // Compare user selection against correct answer
        isCorrect = checkAnswerCorrectness(userSelection, qObj.correctAnswer, qObj.options);
        if (isCorrect) {
          rawScore += marksPerQuestion;
          correctCount++;
        } else {
          rawScore -= negativeMarking;
          wrongCount++;
        }
      }

      // Build a client-facing review row. Safe to expose answer key now: the test is submitted.
      var correctKey = resolveCorrectOptionKey(qObj.correctAnswer, qObj.options);
      review.push({
        questionNumber: j + 1,
        questionId: qId,
        category: qObj.category,
        question: qObj.question,
        options: qObj.options,
        yourAnswerKey: isUnanswered ? "" : String(userSelection),
        yourAnswerText: isUnanswered ? "" : (qObj.options[userSelection] || String(userSelection)),
        correctAnswerKey: correctKey,
        correctAnswerText: qObj.options[correctKey] || String(qObj.correctAnswer),
        isCorrect: isCorrect,
        isUnanswered: isUnanswered
      });
    }
    
    // Prevent negative score
    if (rawScore < 0) rawScore = 0;
    
    var maxMarks = totalQuestions * marksPerQuestion;
    var percentage = maxMarks > 0 ? Math.round((rawScore / maxMarks) * 100 * 100) / 100 : 0;
    
    // Determine submission status
    var statusText = (submissionReason === "TIME_EXPIRED" || submissionReason === "TIMEOUT") ? "Auto Submitted" : 
                     (submissionReason === "MAX_VIOLATIONS" || submissionReason === "VIOLATIONS" ? "Auto Submitted" : "Submitted");
                     
    // Get Student Display Name
    var studentObj = validateStudent(studentId);
    var studentName = studentObj ? studentObj.name : studentId;
    
    // 5. Build Result Record
    var resultRecord = {
      timestamp: serverEndTime,
      sessionId: sessionId,
      studentId: studentId,
      studentName: studentName,
      score: rawScore,
      total: maxMarks,
      percentage: percentage,
      startTime: session.startTime,
      endTime: serverEndTime,
      warnings: session.warningCount || 0,
      status: statusText,
      submissionReason: submissionReason,
      correctCount: correctCount,
      wrongCount: wrongCount,
      unansweredCount: unansweredCount
    };
    
    // 6. Save Result to Responses Sheet
    saveResponseRecord(resultRecord);
    
    // 7. Update Session Record Status in Test Sessions Sheet & Cache
    updateSessionStatus(sessionId, statusText, serverEndTime, rawScore, percentage, session.warningCount || 0, submissionReason);
    
    logEvent("INFO", "SUBMIT", "Successfully processed submission for Session '" + sessionId + "'. Final Score: " + rawScore + "/" + maxMarks + " (" + percentage + "%).");
    
    return createSuccessResponse({
      sessionId: sessionId,
      studentId: studentId,
      studentName: studentName,
      score: rawScore,
      total: maxMarks,
      percentage: percentage,
      status: statusText,
      submissionReason: submissionReason,
      startTime: session.startTime,
      endTime: serverEndTime,
      correctCount: correctCount,
      wrongCount: wrongCount,
      unansweredCount: unansweredCount,
      review: review
    });
  } catch (e) {
    logEvent("ERROR", "SUBMIT", "Error during submitTest: " + e.message);
    return createErrorResponse("SUBMIT_FAILED", "An error occurred while evaluating your test: " + e.message);
  } finally {
    lock.releaseLock();
  }
}

/**
 * Normalizes whatever is stored in the "Correct Answer" column into a canonical
 * option key ("Option A".."Option D") so the review can show the matching text.
 * Accepts "Option A", "A", or the full answer text.
 * @return {string} Canonical option key, or the raw correctAnswer if no match.
 */
function resolveCorrectOptionKey(correctAnswer, optionsMap) {
  if (!correctAnswer) return "";
  var raw = String(correctAnswer).trim();
  var upper = raw.toUpperCase();
  var keys = ["Option A", "Option B", "Option C", "Option D"];

  // Direct key match ("Option A")
  for (var i = 0; i < keys.length; i++) {
    if (upper === keys[i].toUpperCase()) return keys[i];
  }
  // Letter shorthand ("A" -> "Option A")
  for (var j = 0; j < keys.length; j++) {
    if (upper === "OPTION " + keys[j].slice(-1) || upper === keys[j].slice(-1)) return keys[j];
  }
  // Full-text match against an option value
  if (optionsMap) {
    for (var k = 0; k < keys.length; k++) {
      var val = optionsMap[keys[k]];
      if (val && String(val).trim().toUpperCase() === upper) return keys[k];
    }
  }
  return raw;
}

/**
 * Helper function to match student choice against answer key robustly.
 */
function checkAnswerCorrectness(userChoice, correctAnswer, optionsMap) {
  if (!userChoice || !correctAnswer) return false;
  
  var cleanUser = String(userChoice).trim().toUpperCase();
  var cleanCorrect = String(correctAnswer).trim().toUpperCase();
  
  // Direct key match (e.g. "OPTION A" === "OPTION A")
  if (cleanUser === cleanCorrect) return true;
  
  // Letter shorthand match (e.g. userChoice = "Option A", correctAnswer = "A")
  if (cleanUser === "OPTION " + cleanCorrect || cleanCorrect === "OPTION " + cleanUser) return true;
  
  // Text content match (e.g. userChoice = "Option A", correctAnswer = text of Option A)
  if (optionsMap) {
    var userOptionText = optionsMap[userChoice] ? String(optionsMap[userChoice]).trim().toUpperCase() : "";
    var correctOptionText = optionsMap[correctAnswer] ? String(optionsMap[correctAnswer]).trim().toUpperCase() : cleanCorrect;
    
    if (userOptionText && userOptionText === correctOptionText) return true;
    if (userOptionText && userOptionText === cleanCorrect) return true;
  }
  
  return false;
}
