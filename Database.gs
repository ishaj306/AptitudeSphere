/**
 * Database / Google Sheets Data Access Utilities
 */

/**
 * Gets a sheet by name from the active spreadsheet, or creates it with headers if it does not exist.
 * @param {string} sheetName - Name of tab.
 * @param {Array<string>} headers - Header columns if creating new tab.
 * @return {GoogleAppsScript.Spreadsheet.Sheet} Sheet instance.
 */
function getSheetByNameOrCreate_(sheetName, headers) {
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName(sheetName);
  
  if (!sheet) {
    logEvent_("INFO", "DATABASE", "Sheet '" + sheetName + "' not found. Creating new tab.");
    sheet = ss.insertSheet(sheetName);
    if (headers && headers.length > 0) {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
      sheet.getRange(1, 1, 1, headers.length).setFontWeight("bold");
    }
  } else if (headers && headers.length > 0 && sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight("bold");
  }
  
  return sheet;
}

/**
 * Reads all rows from a sheet and converts them to an array of JavaScript objects keyed by header name.
 * @param {string} sheetName - Target sheet tab name.
 * @return {Array<Object>} Array of row objects.
 */
function readSheetToObjects_(sheetName) {
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName(sheetName);
  
  if (!sheet) {
    logEvent_("WARN", "DATABASE", "Attempted to read non-existent sheet '" + sheetName + "'.");
    return [];
  }
  
  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();
  
  if (lastRow < 2 || lastCol < 1) {
    return []; // No data rows present
  }
  
  var data = sheet.getRange(1, 1, lastRow, lastCol).getValues();
  var headers = data[0];
  var results = [];
  
  for (var i = 1; i < data.length; i++) {
    var row = data[i];
    var isEmptyRow = true;
    var rowObj = {};
    
    for (var j = 0; j < headers.length; j++) {
      var header = String(headers[j]).trim();
      var val = row[j];
      if (val !== "" && val !== null && val !== undefined) {
        isEmptyRow = false;
      }
      rowObj[header] = val;
    }
    
    if (!isEmptyRow) {
      rowObj._rowIndex = i + 1; // Preserve 1-indexed row number in Google Sheet
      results.push(rowObj);
    }
  }
  
  return results;
}

/**
 * Appends a single row array to the specified sheet safely.
 * @param {string} sheetName - Target sheet tab name.
 * @param {Array<*>} rowData - Array of cell values to append.
 */
function appendRowToSheet_(sheetName, rowData) {
  var sheet = getSheetByNameOrCreate_(sheetName);
  sheet.appendRow(rowData);
  logEvent_("INFO", "DATABASE", "Appended row to sheet '" + sheetName + "'.");
}
