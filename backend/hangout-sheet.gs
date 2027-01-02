/**
 * Make It Happen: back end for the hangout picker at thefollowthroughproject.com/hang/.
 * It lives in one Google Sheet in Cody's personal Google account.
 *
 * Setup (once): paste this into the Sheet's Extensions > Apps Script, run setup(),
 * then Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone).
 * After a code change: Deploy > Manage deployments > edit > Version: New version > Deploy.
 * Pushing this file to GitHub does not deploy it.
 *
 * What it does:
 *  - Friends' picks are saved in the Picks tab, and Cody gets an email with a link
 *    to his private approvals page (this web app's address with ?approve=1).
 *  - On that page, Approve puts a 1-hour event on Cody's Google Calendar, titled with
 *    the friend's name, and hides that open time. If the friend left an email, they get
 *    a confirmation with Add to calendar links. Decline only marks the request.
 *  - The approvals page only opens for the Google account that owns this script
 *    (Cody's personal account, signed in). Anyone else is turned away, even with the link.
 *    The public page only ever gets open times and ideas.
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
const EVENT_MINUTES = 60;

const TIMES = { tab: 'Open Times', headers: ['Date', 'Start', 'End', 'For', 'Show'] };
const IDEAS = { tab: 'Ideas', headers: ['Idea', 'Cost', 'For', 'Show'] };
const SETTINGS = { tab: 'Settings', headers: ['Budget', '$$'] };
const PICKS = { tab: 'Picks', headers: ['ID', 'Timestamp', 'Name', 'Email', 'Link', 'First choice', 'Backups', 'Ideas', 'Note', 'Status', 'Approved time', 'Pick codes', 'Event ID'] };
const COL = {}; PICKS.headers.forEach((h, i) => { COL[h] = i + 1; });
const COSTS = ['', '$', '$$', '$$$'];

// Run once from the editor. Makes the tabs and asks for the permissions the app needs.
function setup() {
  [TIMES, IDEAS, SETTINGS, PICKS].forEach(open);
  PropertiesService.getScriptProperties().deleteProperty('ADMIN_KEY'); // the old secret-key link no longer works
  CalendarApp.getDefaultCalendar();
  console.log('Setup done. Signed in as ' + Session.getActiveUser().getEmail());
}

function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.approve) return approvalsPage();
  if (!p.windows) return ContentService.createTextOutput('Make It Happen is connected.');
  const who = clean(p['for'], 40).toLowerCase();
  return reply({ ok: true, windows: openTimes(who), ideas: ideas(who) });
}

function doPost(e) {
  const p = (e && e.parameter) || {};
  try {
    if (p.type === 'pick') return reply(savePick(p));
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
    MailApp.sendEmail(Session.getEffectiveUser().getEmail(), 'Hangout request: ' + name.replace(/\s+/g, ' '),
      'Name: ' + name + '\nFirst choice: ' + first + (backups ? '\nBackups: ' + backups : '') +
      (liked ? '\nIdeas: ' + liked : '') + (note ? '\nNote: ' + note : '') +
      '\n\nApprove or decline (opens only when you\'re signed in to this Google account):\n' + approvalsUrl());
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

// True only when the person using the page is signed in as the account that owns this script.
function isOwner() {
  const me = Session.getEffectiveUser().getEmail(), you = Session.getActiveUser().getEmail();
  return !!me && !!you && me.toLowerCase() === you.toLowerCase();
}

function approvalsUrl() {
  return ScriptApp.getService().getUrl() + '?approve=1';
}

// Called from the approvals page. Each one checks the owner again.
function listRequests() {
  if (!isOwner()) throw new Error('not allowed');
  return requests();
}

function approveRequest(id, pick) {
  if (!isOwner()) throw new Error('not allowed');
  return decide(id, String(pick || ''));
}

function declineRequest(id) {
  if (!isOwner()) throw new Error('not allowed');
  return decide(id, '');
}

function approvalsPage() {
  const html = isOwner() ? APPROVALS_HTML : '<!DOCTYPE html><html><body style="background:#2a231d;color:#ececec;font:18px system-ui;padding:40px;text-align:center"><p>This page is private.</p></body></html>';
  return HtmlService.createHtmlOutput(html).setTitle('Requests').addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

const APPROVALS_HTML = `<!DOCTYPE html>
<html lang="en"><head><base target="_top">
<link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Barlow:wght@400;600;700&display=swap" rel="stylesheet">
<style>
:root{color-scheme:dark;--bg:#2a231d;--earth:#43382c;--card:#3a3028;--terracotta:#8f6a42;--sand:#aba290;--limestone:#ebe7df;--ink:#ececec;--soft:#cfc8bd;--line:rgba(171,162,144,.32)}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.5 Barlow,system-ui,sans-serif}
button{font:inherit;color:inherit;cursor:pointer}
header{background:linear-gradient(rgba(10,8,4,.5),rgba(10,8,4,.62)),url(https://thefollowthroughproject.com/desk.jpg) center top/1400px auto,var(--earth);padding:26px 18px 22px;border-bottom:1px solid var(--line)}
.wrap{max-width:560px;margin:0 auto}
h1{font:400 48px/1 "Bebas Neue",Barlow,sans-serif;letter-spacing:.02em;margin:0;color:var(--limestone)}
header p{margin:6px 0 0;color:var(--soft)}
main{padding:18px 16px 48px}
h2{font:400 26px "Bebas Neue",Barlow,sans-serif;letter-spacing:.02em;margin:22px 0 10px;color:var(--sand)}
.card{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:18px;margin-bottom:14px}
.who{display:flex;justify-content:space-between;align-items:baseline;gap:10px}
.who b{font:400 32px/1 "Bebas Neue",Barlow,sans-serif;letter-spacing:.02em;color:var(--limestone)}
.who small{color:var(--sand);font-size:14px}
.extra{margin:8px 0 0;color:var(--soft);font-size:16px}
.picks{display:grid;gap:8px;margin-top:14px}
.pick{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border-radius:14px;background:var(--earth);border:1px solid var(--line)}
.pick span{font-weight:600;line-height:1.3}
.pick span i{display:block;font-style:normal;font-size:13px;font-weight:700;color:var(--sand)}
.yes{flex:none;min-height:48px;padding:0 18px;border:0;border-radius:999px;background:var(--terracotta);color:var(--limestone);box-shadow:inset 0 0 0 1px var(--sand);font-weight:700}
.no{width:100%;min-height:48px;margin-top:10px;border:1px solid var(--line);border-radius:999px;background:none;color:var(--soft);font-weight:600}
button:disabled{opacity:.5;cursor:default}
.result{margin:12px 0 0;font-weight:700;color:var(--limestone)}
.done{opacity:.75}.done .who b{font-size:24px}
.msg{color:var(--soft);text-align:center;padding:30px 10px}
.err{color:#f2a58a;font-weight:700}
</style></head><body>
<header><div class="wrap"><h1>Requests</h1><p id="sub">Loading...</p></div></header>
<main><div class="wrap" id="list"></div></main>
<script>
(function () {
  var list = document.getElementById('list'), sub = document.getElementById('sub'), busy = false;
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function run(fn, args) {
    return new Promise(function (ok, fail) { var r = google.script.run.withSuccessHandler(ok).withFailureHandler(fail); r[fn].apply(r, args || []); });
  }
  function ago(t) {
    var mins = Math.round((Date.now() - new Date(t)) / 60000);
    if (!t || isNaN(mins)) return '';
    if (mins < 60) return Math.max(mins, 1) + ' min ago';
    if (mins < 1440) return Math.round(mins / 60) + ' hr ago';
    return Math.round(mins / 1440) + ' days ago';
  }
  function render(rs) {
    var pending = rs.filter(function (r) { return r.status === 'New'; }), done = rs.filter(function (r) { return r.status !== 'New'; });
    sub.textContent = pending.length ? pending.length + ' waiting. Tap a time to add it to your calendar.' : 'Nothing waiting right now.';
    var html = pending.map(function (r) {
      var extra = (r.ideas ? '<p class="extra">Ideas: ' + esc(r.ideas) + '</p>' : '') + (r.note ? '<p class="extra">Note: ' + esc(r.note) + '</p>' : '');
      return '<article class="card" data-id="' + esc(r.id) + '"><div class="who"><b>' + esc(r.name) + '</b><small>' + esc(ago(r.at)) + '</small></div>' + extra +
        '<div class="picks">' + r.picks.map(function (p, i) { return '<div class="pick"><span><i>' + (i ? 'Backup' : 'First choice') + '</i>' + esc(p.label) +
        '</span><button class="yes" type="button" data-pick="' + esc(p.code) + '">Approve</button></div>'; }).join('') +
        '</div><button class="no" type="button" data-decline="1">Decline</button><p class="result" role="status"></p></article>';
    }).join('') || '<p class="msg">No new requests. You get an email when someone picks a time.</p>';
    if (done.length) html += '<h2>Recent</h2>' + done.map(function (r) {
      return '<article class="card done"><div class="who"><b>' + esc(r.name) + '</b><small>' + esc(r.status) + '</small></div>' + (r.approved ? '<p class="extra">' + esc(r.approved) + '</p>' : '') + '</article>';
    }).join('');
    list.innerHTML = html;
  }
  function load() {
    run('listRequests').then(render, function () { sub.textContent = ''; list.innerHTML = '<p class="msg err">Could not load requests. Please refresh.</p>'; });
  }
  list.addEventListener('click', function (e) {
    var b = e.target.closest('button'), art = b && b.closest('[data-id]');
    if (!art || busy) return;
    var out = art.querySelector('.result'), approve = b.hasAttribute('data-pick');
    busy = true;
    art.querySelectorAll('button').forEach(function (x) { x.disabled = true; });
    out.className = 'result';
    out.textContent = approve ? 'Adding to your calendar...' : 'Declining...';
    (approve ? run('approveRequest', [art.dataset.id, b.dataset.pick]) : run('declineRequest', [art.dataset.id])).then(function (a) {
      if (!a || !a.ok) throw new Error(a && a.reason || 'failed');
      out.textContent = approve ? 'On your calendar: ' + a.approved + '.' + (a.emailed ? ' They got an email with it.' : '') : 'Declined.';
      setTimeout(load, 2500);
    }).catch(function (err) {
      out.className = 'result err';
      out.textContent = err.message === 'done' ? 'This one was already handled.' : 'That did not go through. Please try again.';
      art.querySelectorAll('button').forEach(function (x) { x.disabled = false; });
    }).then(function () { busy = false; });
  });
  load();
})();
</script></body></html>`;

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
