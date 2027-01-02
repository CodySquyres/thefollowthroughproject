{
  // The Google Apps Script web app that holds the open times and saves picks is set as "sheet" in times.json.
  // Without it, open times and ideas come from times.json, and friends copy their picks to text Cody.
  let SHEET_URL = '';
  const MAX_PICKS = 4;

  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const fromIso = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const DAYS = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

  function clock(t) {
    let [h, m] = t.split(':').map(Number);
    const ap = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return m ? `${h}:${pad(m)} ${ap}` : `${h} ${ap}`;
  }
  const range = w => `${clock(w.start)} to ${clock(w.end)}`;
  const dayLabel = s => { const d = fromIso(s); return `${DAYS[d.getDay()]}, ${MONTHS[d.getMonth()].slice(0, 3)} ${d.getDate()}`; };
  const full = w => `${dayLabel(w.date)}, ${range(w)}`;

  // First name from a link like .../#andrew
  const linkName = (() => {
    const raw = decodeURIComponent(location.hash.slice(1)).replace(/[-_]+/g, ' ').trim();
    return /^[a-z][a-z .']{0,39}$/i.test(raw) ? raw.replace(/\b[a-z]/g, c => c.toUpperCase()) : '';
  })();

  // Sample times for the preview only.
  function sampleTimes() {
    const out = [], t = new Date();
    for (let i = 2; i <= 30; i++) {
      const d = new Date(t.getFullYear(), t.getMonth(), t.getDate() + i), wd = d.getDay();
      if (wd === 2 || wd === 4) out.push({ date: iso(d), start: '18:30', end: '21:30' });
      if (wd === 3 && i % 2) out.push({ date: iso(d), start: '12:00', end: '14:00' });
      if (wd === 5 && i > 10) out.push({ date: iso(d), start: '19:00', end: '22:00' });
      if (wd === 6 && i > 14 && i < 22) out.push({ date: iso(d), start: '10:00', end: '13:00' });
    }
    return out;
  }

  // Sample ideas for the preview only. Live ideas come from the Sheet, already cut to Cody's budget.
  // "mine" = picked for the friend in the link.
  function sampleIdeas() {
    const all = [
      { id: 'pool', idea: 'Play pool', cost: '$' },
      { id: 'pizza', idea: 'Grab pizza', cost: '$' },
      { id: 'hike', idea: 'Easy hike', cost: '' },
      { id: 'coffee', idea: 'Coffee and catch up', cost: '$' },
      { id: 'tacos', idea: 'Taco spot', cost: '$' },
      { id: 'movie', idea: 'Movie night', cost: '$$' }
    ];
    return all;
  }

  let windows = [], byDay = {}, ideas = [], state = { picks: [], ideas: [], day: '', month: '', name: linkName, note: '' };
  let sending = false;

  const idOf = w => `${w.date}|${w.start}`;
  const win = id => windows.find(w => idOf(w) === id);

  function save() {}

  function load(list) {
    const today = iso(new Date());
    windows = list.filter(w => w.date >= today).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
    byDay = {};
    windows.forEach(w => (byDay[w.date] ||= []).push(w));
    state.picks = state.picks.filter(win);
    if (!windows.length) {
      $('hint').textContent = "No open times right now. Text Cody and he'll find one.";
      $('month').textContent = MONTHS[new Date().getMonth()];
      return;
    }
    if (!state.month) state.month = windows[0].date.slice(0, 7);
    render();
  }

  function renderIdeas() {
    const chip = i => `<button type="button" class="chip${state.ideas.includes(i.id) ? ' on' : ''}" data-idea="${esc(i.id)}" aria-pressed="${state.ideas.includes(i.id)}">${esc(i.idea)}${i.cost ? `<span class="c">${esc(i.cost)}</span>` : ''}</button>`;
    const mine = ideas.filter(i => i.mine), rest = ideas.filter(i => !i.mine);
    $('ideaList').innerHTML =
      (mine.length ? `<h3>Picked for you${linkName ? ', ' + esc(linkName) : ''}</h3><div class="chips">${mine.map(chip).join('')}</div>` : '') +
      (rest.length ? `<h3>${mine.length ? 'Also down for' : 'Lately'}</h3><div class="chips">${rest.map(chip).join('')}</div>` : '');
  }

  function render() {
    const [y, m] = state.month.split('-').map(Number);
    $('month').innerHTML = `${MONTHS[m - 1]} <small>${y}</small>`;
    const months = [...new Set(windows.map(w => w.date.slice(0, 7)))];
    $('prev').disabled = state.month <= months[0];
    $('next').disabled = state.month >= months[months.length - 1];

    const first = new Date(y, m - 1, 1), count = new Date(y, m, 0).getDate();
    const picked = new Set(state.picks.map(p => p.split('|')[0]));
    const todayKey = iso(new Date());
    let cells = DAYS.map(d => `<div class="dow">${d}</div>`).join('');
    cells += '<div></div>'.repeat(first.getDay());
    for (let d = 1; d <= count; d++) {
      const key = `${state.month}-${pad(d)}`, open = !!byDay[key];
      const cls = ['day', open && 'open', key === state.day && 'sel', picked.has(key) && 'has', key === todayKey && 'today'].filter(Boolean).join(' ');
      cells += `<button type="button" class="${cls}" data-day="${key}" ${open ? '' : 'disabled'} aria-label="${esc(dayLabel(key))}${open ? ', open' : ''}"><span>${d}</span></button>`;
    }
    $('grid').innerHTML = cells;

    const list = byDay[state.day];
    $('hint').textContent = list ? '' : 'Tap a highlighted day to see open times.';
    $('hint').hidden = !!list;
    $('slots').innerHTML = list ? `<h3>${esc(dayLabel(state.day))}</h3>` + list.map(w => {
      const id = idOf(w), n = state.picks.indexOf(id);
      const tag = n === 0 ? 'First choice' : `Backup ${n}`;
      return `<button type="button" class="slot${n < 0 ? '' : ' on'}" data-id="${esc(id)}" aria-pressed="${n >= 0}"><span>${esc(range(w))}</span><span class="tag">${n < 0 ? '' : tag}<i aria-hidden="true">${n < 0 ? '+' : '&#10003;'}</i></span></button>`;
    }).join('') : '';

    $('empty').hidden = state.picks.length > 0;
    $('list').innerHTML = state.picks.map((id, i) => {
      const w = win(id);
      return `<li><span class="w"><span class="n">${i ? `Backup ${i}` : 'First choice'}</span>${esc(full(w))}</span>` +
        (i ? `<button type="button" data-top="${esc(id)}">Make first</button>` : '') +
        `<button type="button" data-drop="${esc(id)}" aria-label="Remove ${esc(full(w))}">&#10005;</button></li>`;
    }).join('');
    $('send').disabled = !state.picks.length || sending;
  }

  function toggle(id) {
    const n = state.picks.indexOf(id);
    if (n >= 0) state.picks.splice(n, 1);
    else if (state.picks.length >= MAX_PICKS) { $('err').textContent = `You can pick up to ${MAX_PICKS}. Remove one to add another.`; return; }
    else state.picks.push(id);
    $('err').textContent = '';
    save(); render();
  }

  $('grid').addEventListener('click', e => {
    const b = e.target.closest('[data-day]');
    if (!b || b.disabled) return;
    state.day = b.dataset.day; save(); render();
    $('slots').querySelector('.slot')?.focus({ preventScroll: true });
  });
  $('slots').addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (b) toggle(b.dataset.id); });
  $('list').addEventListener('click', e => {
    const top = e.target.closest('[data-top]'), drop = e.target.closest('[data-drop]');
    if (top) { state.picks = [top.dataset.top, ...state.picks.filter(p => p !== top.dataset.top)]; save(); render(); }
    if (drop) toggle(drop.dataset.drop);
  });
  const step = k => {
    const [y, m] = state.month.split('-').map(Number), d = new Date(y, m - 1 + k, 1);
    state.month = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; state.day = ''; save(); render();
  };
  $('prev').addEventListener('click', () => step(-1));
  $('next').addEventListener('click', () => step(1));
  $('name').addEventListener('input', e => { state.name = e.target.value; save(); });
  $('note').addEventListener('input', e => { state.note = e.target.value; save(); });

  $('form').addEventListener('submit', e => {
    e.preventDefault();
    if (sending) return;
    if (!state.picks.length) return ($('err').textContent = 'Pick at least one time first.');
    if (!$('name').value.trim()) { $('err').textContent = 'Please add your name.'; return $('name').focus(); }
    const mail = $('email');
    if (mail.value.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail.value.trim())) { $('err').textContent = 'Please check your email, or leave it blank.'; return mail.focus(); }
    $('err').textContent = '';
    if (!ideas.length) return send([]);
    renderIdeas();
    $('err2').textContent = '';
    $('ideas').showModal();
  });
  $('ideaList').addEventListener('click', e => {
    const b = e.target.closest('[data-idea]');
    if (!b) return;
    const id = b.dataset.idea, n = state.ideas.indexOf(id);
    n >= 0 ? state.ideas.splice(n, 1) : state.ideas.push(id);
    save(); renderIdeas();
  });
  $('sendIdeas').addEventListener('click', () => send(state.ideas));
  $('skipIdeas').addEventListener('click', () => send([]));
  $('ideas').addEventListener('click', e => { if (e.target === $('ideas') && !sending) $('ideas').close(); });

  async function send(chosen) {
    if (sending) return;
    const name = $('name').value.trim(), note = $('note').value.trim(), email = $('email').value.trim();
    const names = chosen.map(id => ideas.find(i => i.id === id)).filter(Boolean).map(i => i.idea);
    sending = $('send').disabled = $('sendIdeas').disabled = $('skipIdeas').disabled = true;
    $('sendIdeas').textContent = 'Sending...';
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 30000);
    try {
      const online = !!SHEET_URL && !sample;
      if (online) {
        const body = new URLSearchParams({ type: 'pick', name, email, note, link: linkName, picks: JSON.stringify(state.picks), ideas: JSON.stringify(chosen) });
        const answer = await (await fetch(SHEET_URL, { method: 'POST', body, signal: stop.signal })).json();
        if (!answer.ok) throw new Error(answer.reason || 'not saved');
      }
      $('thanks').textContent = `Got it, ${name.split(' ')[0]}!`;
      $('sent').innerHTML = state.picks.map((id, i) => `<li>${i ? 'Backup' : '<b>First choice</b>'}: ${esc(full(win(id)))}</li>`).join('');
      $('sentIdeas').hidden = !names.length;
      $('sentIdeas').textContent = names.length ? `Ideas: ${names.join(', ')}` : '';
      if ($('ideas').open) $('ideas').close();
      $('doneMsg').textContent = email ? "Cody will confirm a time, and you'll get an email with it." : 'Cody will text you to lock in a time.';
      $('doneMsg').hidden = !online;
      $('copyBox').hidden = online;
      copyText = `Hey Cody, it's ${name}. My picks:\n` + state.picks.map((id, i) => `${i ? 'Backup' : 'First choice'}: ${full(win(id))}`).join('\n') +
        (names.length ? `\nIdeas: ${names.join(', ')}` : '') + (note ? `\nNote: ${note}` : '');
      $('pickArea').hidden = true;
      $('done').hidden = false;
      $('done').focus();
      state = { picks: [], ideas: [], day: '', month: state.month, name: linkName, note: '' };
      save();
    } catch (err) {
      if ($('ideas').open) $('ideas').close();
      if (err.message === 'email') { $('err').textContent = 'Please check your email, or leave it blank.'; return; }
      $('err').textContent = err.message === 'taken'
        ? 'One of those times just filled up. Please pick again.'
        : "That didn't go through. Please try again.";
      if (err.message === 'taken') start(state);
    } finally {
      clearTimeout(timer);
      sending = $('sendIdeas').disabled = $('skipIdeas').disabled = false;
      $('sendIdeas').textContent = 'Send my picks';
      render();
    }
  }

  let sample = false, copyText = '';
  $('copy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(copyText);
      $('copy').textContent = 'Copied. Now paste it in a text to Cody.';
    } catch {
      $('copyMsg').textContent = 'Copying is blocked here. Take a screenshot of this and text it to Cody.';
    }
  });

  // Open times and ideas come from the Sheet when it's connected, otherwise from times.json beside this page.
  function fromFile(data) {
    const who = linkName.toLowerCase();
    const forMe = f => { const n = String(f || '').toLowerCase().split(',').map(x => x.trim()).filter(Boolean); return !n.length || n.includes(who); };
    const w = (data.windows || []).filter(x => x && x.date && x.start && x.end && forMe(x.for)).map(x => ({ date: x.date, start: x.start, end: x.end }));
    const i = (data.ideas || []).filter(x => x && x.idea && forMe(x.for)).map(x => ({ id: String(x.idea).toLowerCase().replace(/[^a-z0-9]+/g, '-'), idea: x.idea, cost: x.cost || '', mine: !!x.for }));
    i.sort((a, b) => b.mine - a.mine);
    return { w, i };
  }

  async function start(saved) {
    state = { ...state, ...(saved || {}) };
    if (linkName) $('hi').textContent = `Hey ${linkName}, let's find a time.`;
    $('name').value = state.name || '';
    $('note').value = state.note || '';
    let data = null;
    try { data = await (await fetch('times.json', { cache: 'no-store' })).json(); } catch {}
    if (data && /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(data.sheet || '')) SHEET_URL = data.sheet;
    if (!SHEET_URL) {
      if (!data || data.sample) { sample = true; ideas = sampleIdeas(); return load(sampleTimes()); }
      const { w, i } = fromFile(data);
      ideas = i;
      return load(w);
    }
    try {
      const url = `${SHEET_URL}?windows=1${linkName ? '&for=' + encodeURIComponent(linkName.toLowerCase()) : ''}`;
      const answer = await (await fetch(url)).json();
      if (!answer.ok) throw new Error();
      ideas = Array.isArray(answer.ideas) ? answer.ideas : [];
      state.ideas = state.ideas.filter(id => ideas.some(i => i.id === id));
      load(answer.windows || []);
    } catch {
      $('hint').textContent = "Couldn't load open times. Please refresh, or just text Cody.";
    }
  }

  // Secret dev menu: tap the mug 5 times. Mobile view shows the page at phone width (remembered on this device).
  let taps = 0, tapTimer;
  const setPhone = on => { document.documentElement.classList.toggle('phone', on); $('phoneView').checked = on; try { localStorage.setItem('mih-phone', on ? '1' : ''); } catch {} };
  try { if (localStorage.getItem('mih-phone')) setPhone(true); } catch {}
  $('mug').addEventListener('click', () => {
    taps++; clearTimeout(tapTimer); tapTimer = setTimeout(() => { taps = 0; }, 1500);
    if (taps >= 5) { taps = 0; $('devmenu').hidden = false; }
  });
  $('phoneView').addEventListener('change', e => setPhone(e.target.checked));
  $('devClose').addEventListener('click', () => { $('devmenu').hidden = true; });

  start();
}
