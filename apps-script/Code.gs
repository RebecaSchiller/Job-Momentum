/**
 * Job Momentum - Apps Script backend
 * Plain Speaking Communications
 *
 * Container-bound to the user's own Google Sheet. All requests are GET.
 * Long text (job description, notes) arrives in small pieces through the
 * "cell" action, because a GET URL cannot carry a full job description.
 *
 * Schema rule: add future columns at the END of HEADERS. Never insert.
 */

var SHEET_NAME = "Jobs";

var HEADERS = [
  "ID",                       // A
  "Company",                  // B
  "Job Title",                // C
  "Status",                   // D
  "Date Applied",             // E
  "Apply Link",               // F
  "Hiring Manager",           // G
  "Hiring Manager LinkedIn",  // H
  "Connect With",             // I
  "Job Description",          // J
  "Notes",                    // K
  "Added At"                  // L
];

// Keep in sync with STATUSES in index.html
var STATUSES = [
  "Researching",
  "Applied",
  "Screening",
  "Interviewing",
  "Offer",
  "Rejected",
  "Withdrawn"
];

var MAX_CELL = 45000; // Google Sheets allows 50,000 characters per cell

function doGet(e) {
  return handleAction((e && e.parameter) ? e.parameter : {});
}

function handleAction(p) {
  var out;
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    switch (p.action) {
      case "init":   out = initSheet_(); break;
      case "read":   out = readRows_(); break;
      case "append": out = appendRow_(p); break;
      case "write":  out = writeRow_(p); break;
      case "cell":   out = writeCell_(p); break;
      case "delete": out = deleteRow_(p); break;
      default:       out = { error: "Unknown action" };
    }
  } catch (err) {
    out = { error: String(err && err.message ? err.message : err) };
  } finally {
    try { lock.releaseLock(); } catch (ignore) {}
  }
  return ContentService
    .createTextOutput(JSON.stringify(out))
    .setMimeType(ContentService.MimeType.JSON);
}

/* ---------- helpers ---------- */

function getSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAME);
  if (sheet) return sheet;

  // Fresh spreadsheet with one empty default tab: rename it instead of adding a second tab.
  var sheets = ss.getSheets();
  if (sheets.length === 1 && sheets[0].getLastRow() === 0) {
    sheets[0].setName(SHEET_NAME);
    return sheets[0];
  }
  return ss.insertSheet(SHEET_NAME);
}

function toText_(v) {
  if (v === null || v === undefined) return "";
  if (Object.prototype.toString.call(v) === "[object Date]") {
    var tz = SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone();
    return Utilities.formatDate(v, tz, "yyyy-MM-dd");
  }
  return String(v);
}

function clean_(v) {
  var s = toText_(v);
  return s.length > MAX_CELL ? s.substring(0, MAX_CELL) : s;
}

function checkRow_(sheet, p) {
  var row = parseInt(p.row, 10);
  if (!row || row < 2 || row > sheet.getLastRow()) {
    throw new Error("Row not found. Reload the app.");
  }
  var id = toText_(sheet.getRange(row, 1).getValue());
  if (!p.id || id !== String(p.id)) {
    throw new Error("The sheet changed since it was loaded. Reload the app.");
  }
  return row;
}

/* ---------- actions ---------- */

function initSheet_() {
  var sheet = getSheet_();
  var n = HEADERS.length;

  if (sheet.getLastRow() === 0 || toText_(sheet.getRange(1, 1).getValue()) === "") {
    sheet.getRange(1, 1, 1, n).setValues([HEADERS]).setFontWeight("bold");
    sheet.setFrozenRows(1);
  }

  // Plain text everywhere, so a job description that starts with "=" or "+"
  // is stored as text and dates are never converted.
  var maxRows = sheet.getMaxRows();
  if (sheet.getMaxColumns() < n) {
    sheet.insertColumnsAfter(sheet.getMaxColumns(), n - sheet.getMaxColumns());
  }
  sheet.getRange(1, 1, maxRows, n).setNumberFormat("@");

  // Status dropdown inside the sheet itself
  if (maxRows > 1) {
    var rule = SpreadsheetApp.newDataValidation()
      .requireValueInList(STATUSES, true)
      .setAllowInvalid(true)
      .build();
    sheet.getRange(2, 4, maxRows - 1, 1).setDataValidation(rule);
  }

  return { ok: true, headers: HEADERS, statuses: STATUSES };
}

function readRows_() {
  var sheet = getSheet_();
  var lastRow = sheet.getLastRow();
  if (lastRow === 0) return { rows: [] };
  var values = sheet.getRange(1, 1, lastRow, HEADERS.length).getValues();
  var rows = values.map(function (r) { return r.map(toText_); });
  return { rows: rows };
}

function appendRow_(p) {
  var sheet = getSheet_();
  var row = JSON.parse(p.row);
  if (!Array.isArray(row)) throw new Error("Bad row");
  var out = [];
  for (var i = 0; i < HEADERS.length; i++) out.push(clean_(row[i]));
  if (!out[0]) throw new Error("Missing ID");

  var target = Math.max(sheet.getLastRow(), 1) + 1;
  sheet.getRange(target, 1, 1, HEADERS.length).setNumberFormat("@").setValues([out]);
  return { success: true, row: target };
}

// vals is a JSON array the same length as HEADERS. null means "leave this cell alone".
function writeRow_(p) {
  var sheet = getSheet_();
  var row = checkRow_(sheet, p);
  var vals = JSON.parse(p.vals);
  if (!Array.isArray(vals)) throw new Error("Bad values");
  for (var i = 1; i < HEADERS.length; i++) { // never touch the ID column
    if (vals[i] === null || vals[i] === undefined) continue;
    sheet.getRange(row, i + 1).setNumberFormat("@").setValue(clean_(vals[i]));
  }
  return { success: true };
}

// Writes one cell. With append=1 the text is added to the end of what is already there.
function writeCell_(p) {
  var sheet = getSheet_();
  var row = checkRow_(sheet, p);
  var col = parseInt(p.col, 10);
  if (!col || col < 2 || col > HEADERS.length) throw new Error("Bad column");
  var cell = sheet.getRange(row, col).setNumberFormat("@");
  var next = clean_(p.value);
  if (p.append === "1") {
    next = clean_(toText_(cell.getValue()) + next);
  }
  cell.setValue(next);
  return { success: true };
}

function deleteRow_(p) {
  var sheet = getSheet_();
  var row = checkRow_(sheet, p);
  sheet.deleteRow(row);
  return { success: true };
}
