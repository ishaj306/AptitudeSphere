/**
 * Student Roster Layer for Online Assessment System
 */

/**
 * Retrieves all active students from the Students sheet.
 * Standard student schema: Student ID, Student Name, Class, Active
 * @return {Array<Object>} List of active student objects for client dropdown.
 */
function getStudents() {
  try {
    var rawStudents = readSheetToObjects("Students");
    var activeStudents = [];
    
    for (var i = 0; i < rawStudents.length; i++) {
      var s = rawStudents[i];
      
      // Match active flag flexible representation: true, "TRUE", "true", 1
      var isActiveRaw = s["Active"];
      var isActive = false;
      if (typeof isActiveRaw === "boolean") {
        isActive = isActiveRaw;
      } else if (typeof isActiveRaw === "string") {
        isActive = (isActiveRaw.trim().toUpperCase() === "TRUE" || isActiveRaw.trim() === "1");
      } else if (typeof isActiveRaw === "number") {
        isActive = (isActiveRaw === 1);
      }
      
      // Default to active if Active column missing altogether
      if (isActiveRaw === undefined || isActiveRaw === "") {
        isActive = true;
      }
      
      if (isActive) {
        var studentId = String(s["Student ID"] || s["ID"] || "").trim();
        var studentName = String(s["Student Name"] || s["Name"] || "").trim();
        var studentClass = String(s["Class"] || "").trim();
        
        if (studentId && studentName) {
          activeStudents.push({
            studentId: studentId,
            name: studentName,
            className: studentClass
          });
        }
      }
    }
    
    logEvent("INFO", "STUDENTS", "Retrieved " + activeStudents.length + " active students from roster.");
    return activeStudents;
  } catch (e) {
    logEvent("ERROR", "STUDENTS", "Error in getStudents(): " + e.message);
    throw new Error("Failed to retrieve student roster: " + e.message);
  }
}

/**
 * Validates whether a student ID exists and is currently active.
 * @param {string} studentId - Student ID to validate.
 * @return {Object|null} Student object if valid; null if invalid or inactive.
 */
function validateStudent(studentId) {
  if (!studentId || typeof studentId !== "string") {
    return null;
  }
  
  var cleanId = studentId.trim();
  var students = getStudents();
  
  for (var i = 0; i < students.length; i++) {
    if (students[i].studentId === cleanId) {
      return students[i];
    }
  }
  
  return null;
}
