/**
 * Back end for the hangout picker page. It lives in one Google Sheet.
 * Paste into the Sheet's Extensions > Apps Script, then deploy as a web app
 * (Execute as: Me, Who has access: Anyone). Pushing this file does not deploy it.
 *
 * Tabs (made on first run if missing):
 *   Open Times  Date | Start | End | For | Show
 *               For: blank = everyone, or first names split by commas (dean, josh).
 *               Show: untick to hide a time without deleting it.
 *   Ideas       Idea | Cost | For | Show
 *               Cost: blank (free), $, $$ or $$$. For and Show work as above.
 *   Settings    Budget | $$   (ideas that cost more than this never leave the Sheet)
 *   Picks       what friends send. Only Cody and Claude read this tab.
 *
 * The page only ever gets open times and ideas. Nothing about why a time is busy,
 * no budget amount and no picks are sent out.
 *
 * @OnlyCurrentDoc
 */
const TIMES = { tab: 'Open Times', headers: ['Date', 'Start', 'End', 'For', 'Show'] };
const IDEAS = { tab: 'Ideas', headers: ['Idea', 'Cost', 'For', 'Show'] };
const SETTINGS = { tab: 'Settings', headers: ['Budget', '$$'] };
const PICKS = { tab: 'Picks', headers: ['Timestamp', 'Name', 'Link', 'First choice', 'Backups', 'Ideas', 'Note', 'Status'] };
const COSTS = ['', '$', '$$', '$$$'];

// ?windows=1&for=dean gives the open times and ideas for that link.
function doGet(e) {
  const p = (e && e.parameter) || {};
  if (!p.windows) return ContentService.createTextOutput('The hangout picker is connected.');
  const who = clean(p['for'], 40).toLowerCase();
  return reply({ ok: true, windows: openTimes(who), ideas: ideas(who) });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const p = (e && e.parameter) || {};
    if (p.type !== 'pick') return reply({ ok: false });
    const name = clean(p.name, 80), link = clean(p.link, 40), note = clean(p.note, 500);
    const picks = list(p.picks, 4), chosen = list(p.ideas, 20);
    if (!name || !picks.length) return reply({ ok: false });

    lock.waitLock(10000);
    const who = link.toLowerCase();
    const times = openTimes(who), byId = {};
    times.forEach(w => { byId[w.date + '|' + w.start] = w; });
    if (picks.some(id => !byId[id])) return reply({ ok: false, reason: 'taken' });
    const ideaNames = {};
    ideas(who).forEach(i => { ideaNames[i.id] = i.idea; });

    const label = id => describe(byId[id]);
    const first = label(picks[0]), backups = picks.slice(1).map(label).join('; ');
    const liked = chosen.map(id => ideaNames[id]).filter(Boolean).join(', ');
    open(PICKS).appendRow([new Date(), asText(name), asText(link), first, backups, asText(liked), asText(note), 'New']);
    SpreadsheetApp.flush();
    lock.releaseLock();
    notify(name, first, backups, liked, note);
    return reply({ ok: true });
  } catch (err) {
    console.error(err);
    return reply({ ok: false });
  } finally {
    lock.releaseLock();
  }
}

function openTimes(who) {
  const tz = Session.getScriptTimeZone(), today = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
  return rows(TIMES)
    .filter(r => r[4] !== false && forMe(r[3], who))
    .map(r => ({ date: day(r[0], tz), start: time(r[1], tz), end: time(r[2], tz) }))
    .filter(w => w.date && w.start && w.end && w.date >= today)
    .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start))
    .slice(0, 200);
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

// Blank "For" = everyone. Otherwise only the names listed.
function forMe(value, who) {
  const names = String(value || '').toLowerCase().split(',').map(s => s.trim()).filter(Boolean);
  return !names.length || (!!who && names.indexOf(who) >= 0);
}

function notify(name, first, backups, liked, note) {
  try {
    const to = Session.getEffectiveUser().getEmail();
    MailApp.sendEmail(to, 'Hangout picks from ' + name.replace(/\s+/g, ' '),
      'First choice: ' + first + (backups ? '\nBackups: ' + backups : '') +
      (liked ? '\nIdeas: ' + liked : '') + (note ? '\nNote: ' + note : '') +
      '\n\nNothing is on your calendar yet. Open the Picks tab to see it.');
  } catch (err) {
    console.error(err);
  }
}

// A date cell as yyyy-MM-dd, whether the Sheet stored it as a date or as text.
function day(value, tz) {
  if (value instanceof Date) return Utilities.formatDate(value, tz, 'yyyy-MM-dd');
  const s = String(value).trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return m[1] + '-' + two(m[2]) + '-' + two(m[3]);
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  return m ? m[3] + '-' + two(m[1]) + '-' + two(m[2]) : '';
}

// A time cell as HH:mm (24 hour), from a time value, "6:30 PM" or "18:30".
function time(value, tz) {
  if (value instanceof Date) return Utilities.formatDate(value, tz, 'HH:mm');
  const m = String(value).trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i);
  if (!m) return '';
  let h = Number(m[1]);
  const ap = (m[3] || '').toLowerCase();
  if (ap === 'pm' && h < 12) h += 12;
  if (ap === 'am' && h === 12) h = 0;
  return h < 24 ? two(h) + ':' + (m[2] || '00') : '';
}

function describe(w) {
  const d = new Date(Number(w.date.slice(0, 4)), Number(w.date.slice(5, 7)) - 1, Number(w.date.slice(8, 10)));
  return Utilities.formatDate(d, Session.getScriptTimeZone(), 'EEE, MMM d') + ', ' + clock(w.start) + ' to ' + clock(w.end);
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

// All rows under the header. Settings keeps its first row as data.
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

// A JSON list of short ids sent by the page.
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

// Trims, removes HTML tags and keeps to the length limit.
function clean(value, max) {
  return String(value || '').replace(/<\/?[a-z!][^>]*>/gi, '').trim().slice(0, max);
}

// Keeps typed answers as plain text, so the Sheet never runs one as a formula.
function asText(value) {
  return value ? "'" + value : '';
}

function reply(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}
