/**
 * Configuration & Spreadsheet Access Layer for Online Assessment System
 */

var SPREADSHEET_NAME = "Online Quiz System";

/**
 * Returns the target Google Spreadsheet instance.
 */
function getSpreadsheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (ss) {
    return ss;
  }
  
  var props = PropertiesService.getScriptProperties();
  var sheetId = props.getProperty("SPREADSHEET_ID");
  if (sheetId) {
    try {
      return SpreadsheetApp.openById(sheetId);
    } catch (e) {
      logEvent_("WARN", "CONFIG", "Failed to open spreadsheet by ScriptProperty ID: " + e.message);
    }
  }
  
  var files = DriveApp.getFilesByName(SPREADSHEET_NAME);
  if (files.hasNext()) {
    var file = files.next();
    return SpreadsheetApp.openById(file.getId());
  }
  
  throw new Error("Target Google Spreadsheet '" + SPREADSHEET_NAME + "' not found. Please bind this script to a Google Sheet or set SPREADSHEET_ID in ScriptProperties.");
}

/**
 * Default settings configuration.
 */
var DEFAULT_SETTINGS = {
  "Total Questions": 20,
  "Question Bank": 100,
  "Test Duration (minutes)": 20,
  "Max Warnings": 3,
  "Marks Per Question": 1,
  "Negative Marking": 0
};

/**
 * Reads settings dynamically from the Settings sheet and performs pre-flight validation.
 * @return {Object} Key-value map of validated configuration settings.
 */
function getSettings_() {
  try {
    var ss = getSpreadsheet_();
    var sheet = ss.getSheetByName("Settings");
    
    if (!sheet) {
      logEvent_("WARN", "CONFIG", "Settings sheet missing. Returning default configuration.");
      return DEFAULT_SETTINGS;
    }
    
    var data = sheet.getDataRange().getValues();
    if (data.length < 2) {
      logEvent_("WARN", "CONFIG", "Settings sheet empty. Returning default configuration.");
      return DEFAULT_SETTINGS;
    }
    
    var settingsMap = {};
    for (var i = 1; i < data.length; i++) {
      var key = String(data[i][0]).trim();
      var val = data[i][1];
      if (key) {
        if (!isNaN(val) && val !== "" && val !== null) {
          val = Number(val);
        }
        settingsMap[key] = val;
      }
    }
    
    // Ensure all required keys exist
    var requiredKeys = ["Total Questions", "Test Duration (minutes)", "Max Warnings", "Marks Per Question"];
    for (var j = 0; j < requiredKeys.length; j++) {
      var reqKey = requiredKeys[j];
      if (settingsMap[reqKey] === undefined || settingsMap[reqKey] === null || isNaN(settingsMap[reqKey])) {
        logEvent_("WARN", "CONFIG", "Missing or invalid setting '" + reqKey + "'. Using default value: " + DEFAULT_SETTINGS[reqKey]);
        settingsMap[reqKey] = DEFAULT_SETTINGS[reqKey];
      }
    }
    
    // Pre-flight sanity validation
    if (settingsMap["Total Questions"] <= 0) settingsMap["Total Questions"] = 20;
    if (settingsMap["Test Duration (minutes)"] <= 0) settingsMap["Test Duration (minutes)"] = 20;
    if (settingsMap["Max Warnings"] < 0) settingsMap["Max Warnings"] = 3;
    if (settingsMap["Marks Per Question"] < 0) settingsMap["Marks Per Question"] = 1;
    
    return settingsMap;
  } catch (e) {
    logEvent_("ERROR", "CONFIG", "Error reading Settings sheet: " + e.message);
    throw new Error("Failed to load settings configuration: " + e.message);
  }
}
