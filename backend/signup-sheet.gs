/**
 * Saves sign-ups and wall messages from thefollowthroughproject.com into this Google Sheet.
 * Paste into the Sheet's Extensions > Apps Script, then deploy as a web app
 * (Execute as: Me, Who has access: Anyone).
 *
 * Only the fields named below are read. Anything else sent to it is ignored.
 * A wall message shows on the site only after its Approved box is ticked.
 *
 * @OnlyCurrentDoc
 */
const SIGNUPS = { tab: 'Sign-ups', headers: ['Timestamp', 'First name', 'Email', 'Goal'] };
const MESSAGES = { tab: 'Messages', headers: ['Timestamp', 'Message', 'First name', 'Approved'] };

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const p = (e && e.parameter) || {};
    const name = clean(p.name, 80);

    if (p.type === 'message') {
      const message = clean(p.message, 280);
      if (!message) return reply({ ok: false });
      lock.waitLock(10000);
      const sheet = open(MESSAGES);
      sheet.appendRow([new Date(), asText(message), asText(name)]);
      sheet.getRange(sheet.getLastRow(), 4).insertCheckboxes();
    } else if (!p.type || p.type === 'signup') {
      const email = clean(p.email, 254);
      if (!name || !/^[^\s@]+@[^\s@]+$/.test(email)) return reply({ ok: false });
      lock.waitLock(10000);
      open(SIGNUPS).appendRow([new Date(), asText(name), asText(email), asText(clean(p.goal, 300))]);
    } else {
      return reply({ ok: false });
    }
    SpreadsheetApp.flush();
    return reply({ ok: true });
  } catch (err) {
    console.error(err);
    return reply({ ok: false });
  } finally {
    lock.releaseLock();
  }
}

// ?messages=1 gives the approved wall messages, newest first. Sign-ups are never sent out.
function doGet(e) {
  if (!e || !e.parameter || !e.parameter.messages) {
    return ContentService.createTextOutput('The sign-up form is connected.');
  }
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(MESSAGES.tab);
  const rows = sheet ? sheet.getDataRange().getValues().slice(1) : [];
  const messages = rows
    .filter(row => row[1] !== '' && row[3] === true)
    .reverse()
    .slice(0, 500)
    .map(row => ({ message: String(row[1]), name: String(row[2]) }));
  return reply({ ok: true, messages: messages });
}

function open(kind) {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = book.getSheetByName(kind.tab);
  if (!sheet) {
    sheet = book.insertSheet(kind.tab);
    sheet.appendRow(kind.headers);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

// Trims, removes HTML tags and keeps to the length limit.
function clean(value, max) {
  return String(value || '').replace(/<\/?[a-z!][^>]*>/gi, '').trim().slice(0, max);
}

// Keeps typed answers as plain text, so the Sheet never runs one as a formula or turns it into a date.
function asText(value) {
  return value ? "'" + value : '';
}

function reply(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}
