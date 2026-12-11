/**
 * Question Bank Layer & Randomization Engine
 */

/**
 * Reads all active questions from the Questions sheet.
 * Includes answer keys internally for server-side processing ONLY.
 * @return {Array<Object>} List of full question objects.
 */
function getFullQuestionBank_() {
  try {
    var rawQuestions = readSheetToObjects_("Questions");
    var activeQuestions = [];
    
    for (var i = 0; i < rawQuestions.length; i++) {
      var q = rawQuestions[i];
      
      // Active column handling (default to true if missing/blank)
      var isActiveRaw = q["Active"];
      var isActive = true;
      if (typeof isActiveRaw === "boolean") {
        isActive = isActiveRaw;
      } else if (typeof isActiveRaw === "string" && isActiveRaw.trim() !== "") {
        isActive = (isActiveRaw.trim().toUpperCase() === "TRUE" || isActiveRaw.trim() === "1");
      }
      
      var qId = String(q["ID"] || q["Question ID"] || "").trim();
      var qText = String(q["Question"] || "").trim();
      
      if (isActive && qId && qText) {
        activeQuestions.push({
          id: qId,
          category: String(q["Category"] || "General").trim(),
          difficulty: String(q["Difficulty"] || "Medium").trim(),
          question: qText,
          options: {
            "Option A": String(q["Option A"] || "").trim(),
            "Option B": String(q["Option B"] || "").trim(),
            "Option C": String(q["Option C"] || "").trim(),
            "Option D": String(q["Option D"] || "").trim()
          },
          correctAnswer: String(q["Correct Answer"] || "").trim()
        });
      }
    }
    
    logEvent_("INFO", "QUESTIONS", "Loaded " + activeQuestions.length + " active questions from Question Bank.");
    return activeQuestions;
  } catch (e) {
    logEvent_("ERROR", "QUESTIONS", "Error loading question bank: " + e.message);
    throw new Error("Failed to read questions from Google Sheets: " + e.message);
  }
}

/**
 * Strips correct answers from a question array to create a client-safe payload.
 * @param {Array<Object>} questionArray - Array of question objects with correctAnswer.
 * @return {Array<Object>} Client-safe question array (NO correct answers).
 */
function getClientSafeQuestions_(questionArray) {
  var safeList = [];
  for (var i = 0; i < questionArray.length; i++) {
    var q = questionArray[i];
    safeList.push({
      id: q.id,
      category: q.category,
      difficulty: q.difficulty,
      question: q.question,
      options: {
        "Option A": q.options["Option A"],
        "Option B": q.options["Option B"],
        "Option C": q.options["Option C"],
        "Option D": q.options["Option D"]
      }
    });
  }
  return safeList;
}

/**
 * Performs Fisher-Yates shuffle algorithm on an array in-place.
 * @param {Array<*>} array - Array to shuffle.
 * @return {Array<*>} Shuffled array.
 */
function fisherYatesShuffle_(array) {
  var currentIndex = array.length, randomIndex, temporaryValue;

  while (currentIndex !== 0) {
    randomIndex = Math.floor(Math.random() * currentIndex);
    currentIndex -= 1;

    temporaryValue = array[currentIndex];
    array[currentIndex] = array[randomIndex];
    array[randomIndex] = temporaryValue;
  }

  return array;
}

/**
 * Selects a random, non-repeating subset of questions from the active pool.
 * @param {number} requiredCount - Target number of questions to select (e.g. 20).
 * @return {Object} Object containing selected full questions and client-safe questions.
 */
function selectRandomQuestions_(requiredCount) {
  var fullBank = getFullQuestionBank_();
  
  if (fullBank.length < requiredCount) {
    var errMessage = "Insufficient active questions in bank. Required: " + requiredCount + ", Available: " + fullBank.length + ".";
    logEvent_("ERROR", "QUESTIONS", errMessage);
    throw new Error(errMessage);
  }
  
  // Clone bank to prevent mutating global state
  var pool = fullBank.slice(0);
  fisherYatesShuffle_(pool);
  
  // Select first `requiredCount` questions
  var selectedFullQuestions = pool.slice(0, requiredCount);
  var clientSafeQuestions = getClientSafeQuestions_(selectedFullQuestions);
  
  var selectedIds = [];
  for (var i = 0; i < selectedFullQuestions.length; i++) {
    selectedIds.push(selectedFullQuestions[i].id);
  }
  
  logEvent_("INFO", "QUESTIONS", "Successfully selected " + requiredCount + " randomized questions. Question IDs: " + selectedIds.join(", "));
  
  return {
    fullQuestions: selectedFullQuestions,
    clientSafeQuestions: clientSafeQuestions,
    selectedIds: selectedIds
  };
}
