/**
 * Make It Happen: back end for the hangout picker at thefollowthroughproject.com/hang/.
 * It lives in one Google Sheet in Cody's personal Google account.
 *
 * Setup (once): paste this into the Sheet's Extensions > Apps Script, run setup(),
 * then Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone).
 * Pushing this file to GitHub does not deploy it.
 *
 * What it does:
 *  - Friends' picks are saved in the Picks tab, and Cody gets an email with a link
 *    to his private approvals page.
 *  - On that page, Approve puts a 1-hour event on Cody's Google Calendar, titled with
 *    the friend's name, and hides that open time. If the friend left an email, they get
 *    a confirmation with Add to calendar links. Decline only marks the request.
 *  - Only someone with the secret key (made by setup(), sent only to Cody) can see or
 *    approve requests. The public page only ever gets open times and ideas.
 *
 * Tabs (made by setup() if missing):
 *   Open Times  Date | Start | End | For | Show   (For: blank = everyone, or first names; untick Show to hide)
 *   Ideas       Idea | Cost | For | Show         (Cost: blank, $, $$ or $$$)
 *   Settings    Budget | $$                      (ideas that cost more never leave the Sheet)
 *   Picks       one row per request
 *
 * @OnlyCurrentDoc
 */
const TZ = 'America/Los_Angeles';
// The approvals page the notification email links to. Dev for now.
const APPROVE_URL = 'https://thefollowthroughproject.com/hang/dev/approve/';
const EVENT_MINUTES = 60;

const TIMES = { tab: 'Open Times', headers: ['Date', 'Start', 'End', 'For', 'Show'] };
const IDEAS = { tab: 'Ideas', headers: ['Idea', 'Cost', 'For', 'Show'] };
const SETTINGS = { tab: 'Settings', headers: ['Budget', '$$'] };
const PICKS = { tab: 'Picks', headers: ['ID', 'Timestamp', 'Name', 'Email', 'Link', 'First choice', 'Backups', 'Ideas', 'Note', 'Status', 'Approved time', 'Pick codes', 'Event ID'] };
const COL = {}; PICKS.headers.forEach((h, i) => { COL[h] = i + 1; });
const COSTS = ['', '$', '$$', '$$$'];

// Run once from the editor. Makes the tabs and the secret key, and emails Cody his approvals link.
function setup() {
  [TIMES, IDEAS, SETTINGS, PICKS].forEach(open);
  const props = PropertiesService.getScriptProperties();
  let key = props.getProperty('ADMIN_KEY');
  if (!key) {
    key = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '').slice(0, 8);
    props.setProperty('ADMIN_KEY', key);
  }
  CalendarApp.getDefaultCalendar(); // asks for calendar access now, not on the first approval
  MailApp.sendEmail(Session.getEffectiveUser().getEmail(), 'Make It Happen: your approvals link',
    'Keep this email. This link opens your private approvals page:\n\n' + APPROVE_URL + '#' + key +
    '\n\nAnyone with this link can approve requests, so don\'t share it.');
  console.log('Setup done. Your approvals link was emailed to you.');
}

function doGet(e) {
  const p = (e && e.parameter) || {};
  if (!p.windows) return ContentService.createTextOutput('Make It Happen is connected.');
  const who = clean(p['for'], 40).toLowerCase();
  return reply({ ok: true, windows: openTimes(who), ideas: ideas(who) });
}

function doPost(e) {
  const p = (e && e.parameter) || {};
  try {
    if (p.type === 'pick') return reply(savePick(p));
    if (!isAdmin(p.key)) return reply({ ok: false, reason: 'key' });
    if (p.type === 'pending') return reply({ ok: true, requests: requests() });
    if (p.type === 'approve') return reply(decide(p.id, p.pick));
    if (p.type === 'decline') return reply(decide(p.id, ''));
    return reply({ ok: false });
  } catch (err) {
    console.error(err);
    return reply({ ok: false });
  }
}

function savePick(p) {
  const name = clean(p.name, 80), link = clean(p.link, 40), note = clean(p.note, 500);
  const email = clean(p.email, 254);
  const picks = list(p.picks, 4), chosen = list(p.ideas, 20);
  if (!name || !picks.length) return { ok: false };
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, reason: 'email' };
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const who = link.toLowerCase(), byId = timeMap(openTimes(who));
    if (picks.some(id => !byId[id])) return { ok: false, reason: 'taken' };
    const ideaNames = {};
    ideas(who).forEach(i => { ideaNames[i.id] = i.idea; });
    const first = describe(byId[picks[0]]), backups = picks.slice(1).map(id => describe(byId[id])).join('; ');
    const liked = chosen.map(id => ideaNames[id]).filter(Boolean).join(', ');
    const id = Utilities.getUuid().slice(0, 8);
    open(PICKS).appendRow([id, new Date(), asText(name), asText(email), asText(link), first, backups, asText(liked), asText(note), 'New', '', picks.join(','), '']);
    SpreadsheetApp.flush();
    notifyCody(name, first, backups, liked, note);
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

// Pending requests first, then the last 10 decided ones, for the approvals page.
function requests() {
  const rows = open(PICKS).getDataRange().getValues().slice(1);
  const out = rows.map(r => ({
    id: String(r[COL.ID - 1]), at: r[COL.Timestamp - 1] instanceof Date ? r[COL.Timestamp - 1].toISOString() : '',
    name: String(r[COL.Name - 1]), note: String(r[COL.Note - 1]), ideas: String(r[COL.Ideas - 1]),
    email: !!String(r[COL.Email - 1]).trim(), status: String(r[COL.Status - 1]), approved: String(r[COL['Approved time'] - 1]),
    picks: String(r[COL['Pick codes'] - 1]).split(',').filter(Boolean).map(code => ({ code: code, label: describeCode(code) }))
  })).filter(r => r.id);
  const pending = out.filter(r => r.status === 'New');
  const done = out.filter(r => r.status !== 'New').reverse().slice(0, 10);
  return pending.concat(done);
}

// pick = a code like 2027-01-09|14:00 to approve, or '' to decline.
function decide(id, pick) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = open(PICKS), rows = sheet.getDataRange().getValues();
    const i = rows.findIndex((r, n) => n > 0 && String(r[COL.ID - 1]) === String(id));
    if (i < 1) return { ok: false, reason: 'missing' };
    const row = rows[i], rowNum = i + 1;
    if (row[COL.Status - 1] !== 'New') return { ok: false, reason: 'done' };
    if (!pick) {
      sheet.getRange(rowNum, COL.Status).setValue('Declined');
      return { ok: true, status: 'Declined' };
    }
    const codes = String(row[COL['Pick codes'] - 1]).split(',');
    if (codes.indexOf(pick) < 0) return { ok: false };
    const [date, start] = pick.split('|');
    const begin = Utilities.parseDate(date + ' ' + start, TZ, 'yyyy-MM-dd HH:mm');
    const end = new Date(begin.getTime() + EVENT_MINUTES * 60000);
    const name = String(row[COL.Name - 1]);
    const details = [row[COL.Ideas - 1] ? 'Ideas: ' + row[COL.Ideas - 1] : '', row[COL.Note - 1] ? 'Note: ' + row[COL.Note - 1] : ''].filter(Boolean).join('\n');
    const event = CalendarApp.getDefaultCalendar().createEvent(name, begin, end, { description: details });
    const label = describeCode(pick);
    sheet.getRange(rowNum, COL.Status).setValue('Approved');
    sheet.getRange(rowNum, COL['Approved time']).setValue(label);
    sheet.getRange(rowNum, COL['Event ID']).setValue(event.getId());
    hideTime(date, start);
    SpreadsheetApp.flush();
    const email = String(row[COL.Email - 1]).trim();
    if (email) confirmFriend(email, name, begin, end, label);
    return { ok: true, status: 'Approved', approved: label, emailed: !!email };
  } finally {
    lock.releaseLock();
  }
}

function notifyCody(name, first, backups, liked, note) {
  try {
    const key = PropertiesService.getScriptProperties().getProperty('ADMIN_KEY') || '';
    MailApp.sendEmail(Session.getEffectiveUser().getEmail(), 'Hangout request: ' + name.replace(/\s+/g, ' '),
      'Name: ' + name + '\nFirst choice: ' + first + (backups ? '\nBackups: ' + backups : '') +
      (liked ? '\nIdeas: ' + liked : '') + (note ? '\nNote: ' + note : '') +
      '\n\nApprove or decline:\n' + APPROVE_URL + '#' + key);
  } catch (err) {
    console.error(err);
  }
}

// Short confirmation to the friend, with Google Calendar and .ics (Apple, Outlook) options.
function confirmFriend(email, name, begin, end, label) {
  try {
    const stamp = d => Utilities.formatDate(d, 'UTC', "yyyyMMdd'T'HHmmss'Z'");
    const title = 'Hang with Cody';
    const google = 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(title) +
      '&dates=' + stamp(begin) + '/' + stamp(end);
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Make It Happen//EN', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
      'UID:' + Utilities.getUuid() + '@makeithappen', 'DTSTAMP:' + stamp(new Date()), 'DTSTART:' + stamp(begin), 'DTEND:' + stamp(end),
      'SUMMARY:' + title, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    const first = name.split(' ')[0];
    MailApp.sendEmail({
      to: email,
      subject: "You're on for " + label,
      body: 'Hey ' + first + ', we\'re on for ' + label + '.\n\nAdd it to Google Calendar:\n' + google +
        '\n\nOn Apple or Outlook, open the attached file to add it.\n\nSee you then,\nCody',
      name: 'Cody',
      attachments: [Utilities.newBlob(ics, 'text/calendar', 'hang-with-cody.ics')]
    });
  } catch (err) {
    console.error(err);
  }
}

function isAdmin(given) {
  const key = PropertiesService.getScriptProperties().getProperty('ADMIN_KEY') || '';
  given = String(given || '');
  if (!key || given.length !== key.length) return false;
  let diff = 0;
  for (let i = 0; i < key.length; i++) diff |= key.charCodeAt(i) ^ given.charCodeAt(i);
  return diff === 0;
}

function openTimes(who) {
  const today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  return rows(TIMES)
    .filter(r => r[4] !== false && forMe(r[3], who))
    .map(r => ({ date: day(r[0]), start: time(r[1]), end: time(r[2]) }))
    .filter(w => w.date && w.start && w.end && w.date >= today)
    .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start))
    .slice(0, 200);
}

// Unticks Show on the open time that was just approved, so nobody else can pick it.
function hideTime(date, start) {
  const sheet = open(TIMES), values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (day(values[i][0]) === date && time(values[i][1]) === start) {
      sheet.getRange(i + 1, 5).insertCheckboxes().setValue(false);
    }
  }
}

function ideas(who) {
  const budget = COSTS.indexOf(String(setting('Budget') || '$$$').trim());
  const max = budget < 0 ? 3 : budget;
  return rows(IDEAS)
    .filter(r => String(r[0]).trim() && r[3] !== false && forMe(r[2], who))
    .filter(r => Math.max(0, COSTS.indexOf(String(r[1]).trim())) <= max)
    .map(r => {
      const idea = clean(r[0], 60), names = String(r[2] || '').trim();
      return { id: slug(idea), idea: idea, cost: COSTS.indexOf(String(r[1]).trim()) > 0 ? String(r[1]).trim() : '', mine: !!names && !!who };
    })
    .sort((a, b) => Number(b.mine) - Number(a.mine))
    .slice(0, 30);
}

function forMe(value, who) {
  const names = String(value || '').toLowerCase().split(',').map(s => s.trim()).filter(Boolean);
  return !names.length || (!!who && names.indexOf(who) >= 0);
}

function timeMap(times) {
  const byId = {};
  times.forEach(w => { byId[w.date + '|' + w.start] = w; });
  return byId;
}

function day(value) {
  if (value instanceof Date) return Utilities.formatDate(value, TZ, 'yyyy-MM-dd');
  const s = String(value).trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return m[1] + '-' + two(m[2]) + '-' + two(m[3]);
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  return m ? m[3] + '-' + two(m[1]) + '-' + two(m[2]) : '';
}

function time(value) {
  if (value instanceof Date) return Utilities.formatDate(value, TZ, 'HH:mm');
  const m = String(value).trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i);
  if (!m) return '';
  let h = Number(m[1]);
  const ap = (m[3] || '').toLowerCase();
  if (ap === 'pm' && h < 12) h += 12;
  if (ap === 'am' && h === 12) h = 0;
  return h < 24 ? two(h) + ':' + (m[2] || '00') : '';
}

function describe(w) {
  return describeCode(w.date + '|' + w.start) + ' to ' + clock(w.end);
}

// "Sat, Jan 9, 2 PM" from "2027-01-09|14:00"
function describeCode(code) {
  const [date, start] = String(code).split('|');
  if (!date || !start) return String(code);
  const d = Utilities.parseDate(date + ' 12:00', TZ, 'yyyy-MM-dd HH:mm');
  return Utilities.formatDate(d, TZ, 'EEE, MMM d') + ', ' + clock(start);
}

function clock(t) {
  let h = Number(t.slice(0, 2));
  const m = t.slice(3), ap = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return m === '00' ? h + ' ' + ap : h + ':' + m + ' ' + ap;
}

function setting(key) {
  const found = rows(SETTINGS, true).filter(r => String(r[0]).trim().toLowerCase() === key.toLowerCase())[0];
  return found ? found[1] : '';
}

function rows(kind, keepFirst) {
  const values = open(kind).getDataRange().getValues();
  return keepFirst ? values : values.slice(1);
}

function open(kind) {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = book.getSheetByName(kind.tab);
  if (!sheet) {
    sheet = book.insertSheet(kind.tab);
    sheet.appendRow(kind.headers);
    if (kind !== SETTINGS) sheet.setFrozenRows(1);
  }
  return sheet;
}

function list(value, max) {
  try {
    const items = JSON.parse(value || '[]');
    return Array.isArray(items) ? items.map(i => clean(i, 60)).filter(Boolean).slice(0, max) : [];
  } catch (err) {
    return [];
  }
}

function slug(text) {
  return String(text).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
}

function two(n) {
  return ('0' + n).slice(-2);
}

function clean(value, max) {
  return String(value || '').replace(/<\/?[a-z!][^>]*>/gi, '').trim().slice(0, max);
}

function asText(value) {
  return value ? "'" + value : '';
}

function reply(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}
