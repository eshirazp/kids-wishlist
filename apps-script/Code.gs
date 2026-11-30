/**
 * Leon & Marcus wishlist claims.
 *
 * Paste this whole file into the Apps Script editor opened from the
 * Google Sheet (Extensions > Apps Script). It will not work as a
 * standalone script.
 *
 * Sheet tab: Claims
 * Columns: itemId | name | claimedAt
 *
 * doGet returns { "item-id": "Name", ... }.
 * doPost expects a text/plain JSON body:
 *   { "action": "claim" | "unclaim", "itemId": "...", "name": "..." }
 * and returns { "ok": true } or { "ok": false, "error": "..." }.
 *
 * Deploy: Deploy > New deployment > Web app
 *   Execute as: Me
 *   Who has access: Anyone
 * After you edit this file: Deploy > Manage deployments > pencil >
 * Version: New version > Deploy. The URL stays the same.
 */

var SHEET_NAME = "Claims";
var LOCK_WAIT_MS = 15000;
var NAME_LIMIT = 80;
var ID_LIMIT = 120;

function doGet() {
  try {
    return json_(readClaims_());
  } catch (err) {
    return json_({ error: message_(err) });
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(LOCK_WAIT_MS);
  } catch (err) {
    return json_({ ok: false, error: "Please try again in a moment." });
  }

  try {
    var body = parseBody_(e);
    var action = String(body.action || "")
      .trim()
      .toLowerCase();
    var itemId = String(body.itemId || "").trim();
    var name = cleanName_(body.name);

    if (action !== "claim" && action !== "unclaim") {
      return json_({ ok: false, error: "Unknown action." });
    }
    if (!itemId) {
      return json_({ ok: false, error: "Missing item." });
    }
    if (itemId.length > ID_LIMIT) {
      return json_({ ok: false, error: "That item id is too long." });
    }
    if (!name) {
      return json_({ ok: false, error: "Please enter your name." });
    }
    if (name.length > NAME_LIMIT) {
      return json_({
        ok: false,
        error: "That name is a bit long. Please use a shorter one.",
      });
    }

    var sheet = getSheet_();
    var existing = findClaim_(sheet, itemId);

    if (action === "claim") {
      if (existing) {
        return json_({ ok: false, error: "Someone just claimed this" });
      }
      appendClaim_(sheet, itemId, name);
      return json_({ ok: true });
    }

    if (!existing) {
      return json_({ ok: true });
    }
    if (!sameName_(existing.name, name)) {
      return json_({
        ok: false,
        error:
          "Only the person who claimed this can undo it. Enter the same name they used.",
      });
    }
    deleteItem_(sheet, itemId);
    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, error: message_(err) });
  } finally {
    lock.releaseLock();
  }
}

function parseBody_(e) {
  var raw = e && e.postData && e.postData.contents ? e.postData.contents : "";
  if (!raw) return {};
  try {
    var parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") return parsed;
  } catch (ignore) {}
  return {};
}

function getSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error(
      "This script has to live in the Google Sheet. Use Extensions > Apps Script from the sheet, then deploy again."
    );
  }
  var sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) sheet = ss.insertSheet(SHEET_NAME);
  ensureHeader_(sheet);
  return sheet;
}

function ensureHeader_(sheet) {
  var header = sheet.getRange(1, 1, 1, 3).getValues()[0];
  var blank = !String(header[0] || "").trim();
  var wrong =
    String(header[0]) !== "itemId" ||
    String(header[1]) !== "name" ||
    String(header[2]) !== "claimedAt";
  if (!blank && !(wrong && sheet.getLastRow() === 1)) return;

  sheet.getRange(1, 1, 1, 3).setValues([["itemId", "name", "claimedAt"]]);
  sheet.getRange(1, 1, 1, 3).setFontWeight("bold");
  sheet.setFrozenRows(1);
  sheet.getRange("A:B").setNumberFormat("@");
  sheet.getRange("C:C").setNumberFormat("yyyy-mm-dd hh:mm");
  sheet.setColumnWidth(1, 220);
  sheet.setColumnWidth(2, 180);
  sheet.setColumnWidth(3, 160);
}

function readClaims_() {
  var sheet = getSheet_();
  var last = sheet.getLastRow();
  var claims = {};
  if (last < 2) return claims;
  var rows = sheet.getRange(2, 1, last - 1, 2).getValues();
  for (var i = 0; i < rows.length; i++) {
    var itemId = String(rows[i][0] || "").trim();
    var name = cleanName_(rows[i][1]);
    if (!itemId || !name || claims[itemId]) continue;
    claims[itemId] = name;
  }
  return claims;
}

function findClaim_(sheet, itemId) {
  var last = sheet.getLastRow();
  if (last < 2) return null;
  var rows = sheet.getRange(2, 1, last - 1, 2).getValues();
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][0] || "").trim() === itemId) {
      return { row: i + 2, name: String(rows[i][1] || "") };
    }
  }
  return null;
}

function appendClaim_(sheet, itemId, name) {
  var row = Math.max(sheet.getLastRow(), 1) + 1;
  sheet.getRange(row, 1, 1, 2).setNumberFormat("@");
  sheet.getRange(row, 1, 1, 3).setValues([[itemId, name, new Date()]]);
}

function deleteItem_(sheet, itemId) {
  var last = sheet.getLastRow();
  if (last < 2) return;
  var ids = sheet.getRange(2, 1, last - 1, 1).getValues();
  for (var i = ids.length - 1; i >= 0; i--) {
    if (String(ids[i][0] || "").trim() === itemId) sheet.deleteRow(i + 2);
  }
}

function cleanName_(value) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim();
}

function sameName_(a, b) {
  return cleanName_(a).toLowerCase() === cleanName_(b).toLowerCase();
}

function message_(err) {
  if (err && err.message) return String(err.message);
  return String(err);
}

function json_(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON
  );
}
