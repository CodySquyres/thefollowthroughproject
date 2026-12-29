/**
 * Saves sign-ups from thefollowthroughproject.com into this Google Sheet.
 * Paste into the Sheet's Extensions > Apps Script, then deploy as a web app
 * (Execute as: Me, Who has access: Anyone).
 *
 * @OnlyCurrentDoc
 */
const TAB = 'Sign-ups';
const HEADERS = ['Timestamp', 'First name', 'Email', 'Goal'];

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const p = (e && e.parameter) || {};
    const name = clean(p.name, 80);
    const email = clean(p.email, 254);
    const goal = clean(p.goal, 300);
    if (!name || !/^[^\s@]+@[^\s@]+$/.test(email)) return reply({ ok: false });

    lock.waitLock(10000);
    const book = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = book.getSheetByName(TAB);
    if (!sheet) {
      sheet = book.insertSheet(TAB, 0);
      sheet.appendRow(HEADERS);
      sheet.setFrozenRows(1);
    }
    sheet.appendRow([new Date(), name, email, goal].map(asText));
    SpreadsheetApp.flush();
    return reply({ ok: true });
  } catch (err) {
    console.error(err);
    return reply({ ok: false });
  } finally {
    lock.releaseLock();
  }
}

// Open the web app link in a browser to check that it is connected.
function doGet() {
  return ContentService.createTextOutput('The sign-up form is connected.');
}

function clean(value, max) {
  return String(value || '').trim().slice(0, max);
}

// Keeps typed answers as plain text, so the Sheet never runs one as a formula.
function asText(value) {
  return typeof value === 'string' && /^[=+\-@']/.test(value) ? "'" + value : value;
}

function reply(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}
