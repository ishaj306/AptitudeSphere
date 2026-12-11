/**
 * Excel (.xlsx) Import / Export Layer  (Admin only)
 *
 * Import : admin uploads an .xlsx of Questions or Students; the file is converted
 *          to a temporary Google Sheet (Drive advanced service), read, and written
 *          into the matching workbook tab.
 * Export : results are written to a temporary spreadsheet, exported as real .xlsx
 *          bytes, and returned to the browser as base64 for download.
 *
 * REQUIRES (one-time setup in the Apps Script editor):
 *   - Enable the advanced "Drive API" service (Services + -> Drive API -> Add).
 *   - The appsscript.json in this project already declares the service + scopes.
 */

var IMPORT_SCHEMAS = {
  "Questions": ["ID", "Category", "Difficulty", "Question", "Option A", "Option B", "Option C", "Option D", "Correct Answer", "Active"],
  "Students": ["Student ID", "Student Name", "Class", "Active"]
};

/**
 * Backend API: exports all result records as a downloadable .xlsx file.
 * @param {string} adminKey - Admin key.
 * @return {Object} Standardized response with { fileName, mimeType, base64 }.
 */
function apiExportResultsXlsx(adminKey) {
  var tempId = null;
  try {
    requireAdmin_(adminKey);

    var rows = readSheetToObjects_("Responses");
    var headers = RESPONSES_HEADERS.slice(0);
    if (headers.indexOf("Submission Reason") === -1) {
      headers = headers.concat(["Submission Reason"]);
    }

    var matrix = [headers];
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      var line = [];
      for (var h = 0; h < headers.length; h++) {
        var key = headers[h];
        line.push(r[key] !== undefined && r[key] !== null ? r[key] : "");
      }
      matrix.push(line);
    }

    var stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd_HHmm");
    var temp = SpreadsheetApp.create("Quiz Results Export " + stamp);
    tempId = temp.getId();
    var sheet = temp.getSheets()[0];
    sheet.setName("Results");
    sheet.getRange(1, 1, matrix.length, headers.length).setValues(matrix);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight("bold");
    SpreadsheetApp.flush();

    var url = "https://docs.google.com/spreadsheets/d/" + tempId + "/export?format=xlsx";
    var response = UrlFetchApp.fetch(url, {
      headers: { "Authorization": "Bearer " + ScriptApp.getOAuthToken() },
      muteHttpExceptions: true
    });

    if (response.getResponseCode() !== 200) {
      throw new Error("Export request failed (HTTP " + response.getResponseCode() + ").");
    }

    var base64 = Utilities.base64Encode(response.getBlob().getBytes());
    logEvent_("INFO", "EXCEL", "Exported " + rows.length + " result rows to xlsx.");

    return createSuccessResponse_({
      fileName: "quiz-results-" + stamp + ".xlsx",
      mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      base64: base64
    });
  } catch (e) {
    logEvent_("ERROR", "EXCEL", "apiExportResultsXlsx failed: " + e.message);
    return createErrorResponse_("EXPORT_FAILED", e.message);
  } finally {
    if (tempId) {
      try { DriveApp.getFileById(tempId).setTrashed(true); } catch (ignore) {}
    }
  }
}

/**
 * Backend API: imports an uploaded .xlsx into the Questions or Students tab.
 * The target tab's existing data rows are REPLACED with the uploaded rows.
 *
 * @param {string} base64 - Base64-encoded .xlsx file bytes.
 * @param {string} targetType - "Questions" or "Students".
 * @param {string} adminKey - Admin key.
 * @return {Object} Standardized response with { imported, targetType }.
 */
function apiImportExcel(base64, targetType, adminKey) {
  var tempFileId = null;
  try {
    requireAdmin_(adminKey);

    var schema = IMPORT_SCHEMAS[targetType];
    if (!schema) {
      return createErrorResponse_("INVALID_TARGET", "Import target must be 'Questions' or 'Students'.");
    }
    if (!base64) {
      return createErrorResponse_("NO_FILE", "No file data received.");
    }

    // 1. Decode upload and convert xlsx -> temporary Google Sheet via Drive API.
    var bytes = Utilities.base64Decode(base64);
    var blob = Utilities.newBlob(bytes, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "import.xlsx");

    var inserted = Drive.Files.insert(
      { title: "temp_import_" + Date.now(), mimeType: MimeType.GOOGLE_SHEETS },
      blob,
      { convert: true }
    );
    tempFileId = inserted.id;

    // 2. Read the first sheet of the converted file.
    var src = SpreadsheetApp.openById(tempFileId);
    var srcSheet = src.getSheets()[0];
    var values = srcSheet.getDataRange().getValues();
    if (values.length < 2) {
      return createErrorResponse_("EMPTY_FILE", "The uploaded file has no data rows.");
    }

    // 3. Map uploaded headers to the canonical schema (case-insensitive).
    var uploadedHeaders = values[0].map(function (h) { return String(h).trim(); });
    var headerIndex = {};
    for (var c = 0; c < uploadedHeaders.length; c++) {
      headerIndex[uploadedHeaders[c].toUpperCase()] = c;
    }

    var missing = [];
    var colMap = {};
    for (var s = 0; s < schema.length; s++) {
      var col = schema[s];
      var idx = headerIndex[col.toUpperCase()];
      if (idx === undefined) {
        // "Active" is optional and defaults to TRUE.
        if (col === "Active") { colMap[col] = -1; continue; }
        missing.push(col);
      } else {
        colMap[col] = idx;
      }
    }
    if (missing.length > 0) {
      return createErrorResponse_("MISSING_COLUMNS", "Uploaded file is missing required columns: " + missing.join(", "));
    }

    // 4. Build canonical rows.
    var outRows = [];
    for (var r = 1; r < values.length; r++) {
      var row = values[r];
      var isEmpty = row.every(function (v) { return v === "" || v === null; });
      if (isEmpty) continue;

      var outRow = [];
      for (var f = 0; f < schema.length; f++) {
        var field = schema[f];
        var srcIdx = colMap[field];
        if (srcIdx === -1) {
          outRow.push(true); // default Active
        } else {
          outRow.push(row[srcIdx]);
        }
      }
      outRows.push(outRow);
    }

    if (outRows.length === 0) {
      return createErrorResponse_("EMPTY_FILE", "No non-empty data rows found in the upload.");
    }

    // 5. Replace the target tab contents (header + fresh rows).
    var target = getSheetByNameOrCreate_(targetType, schema);
    var lastRow = target.getLastRow();
    if (lastRow > 1) {
      target.getRange(2, 1, lastRow - 1, target.getLastColumn()).clearContent();
    }
    target.getRange(1, 1, 1, schema.length).setValues([schema]).setFontWeight("bold");
    target.getRange(2, 1, outRows.length, schema.length).setValues(outRows);
    SpreadsheetApp.flush();

    logEvent_("INFO", "EXCEL", "Imported " + outRows.length + " rows into '" + targetType + "' from xlsx.");
    return createSuccessResponse_({ imported: outRows.length, targetType: targetType });
  } catch (e) {
    logEvent_("ERROR", "EXCEL", "apiImportExcel failed: " + e.message);
    var msg = e.message || String(e);
    if (msg.indexOf("Drive is not defined") !== -1) {
      msg = "The advanced Drive API service is not enabled. In the Apps Script editor, add the 'Drive API' service, then retry.";
    }
    return createErrorResponse_("IMPORT_FAILED", msg);
  } finally {
    if (tempFileId) {
      try { DriveApp.getFileById(tempFileId).setTrashed(true); } catch (ignore) {}
    }
  }
}
