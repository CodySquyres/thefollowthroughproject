{
  // Cody's private approvals page. The key comes from the link in his email (after the #)
  // and is kept on this device, so the page works again without the link.
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const list = $('list');
  let KEY = '', SHEET = '', busy = false;

  const fromHash = location.hash.slice(1);
  try {
    if (/^[a-f0-9]{40}$/.test(fromHash)) { localStorage.setItem('mih-key', fromHash); history.replaceState(null, '', location.pathname); }
    KEY = localStorage.getItem('mih-key') || '';
  } catch { KEY = /^[a-f0-9]{40}$/.test(fromHash) ? fromHash : ''; }

  async function call(params) {
    const body = new URLSearchParams({ key: KEY, ...params });
    const answer = await (await fetch(SHEET, { method: 'POST', body })).json();
    if (!answer.ok) throw new Error(answer.reason || 'failed');
    return answer;
  }

  function ago(isoTime) {
    const mins = Math.round((Date.now() - new Date(isoTime)) / 60000);
    if (!isoTime || isNaN(mins)) return '';
    if (mins < 60) return `${Math.max(mins, 1)} min ago`;
    if (mins < 1440) return `${Math.round(mins / 60)} hr ago`;
    return `${Math.round(mins / 1440)} days ago`;
  }

  function render(requests) {
    const pending = requests.filter(r => r.status === 'New'), done = requests.filter(r => r.status !== 'New');
    $('sub').textContent = pending.length ? `${pending.length} waiting. Tap a time to add it to your calendar.` : 'Nothing waiting right now.';
    const extra = r => [r.ideas && `Ideas: ${esc(r.ideas)}`, r.note && `Note: ${esc(r.note)}`].filter(Boolean).map(t => `<p class="extra">${t}</p>`).join('');
    const card = r => `<article class="card" data-id="${esc(r.id)}">
      <div class="who"><b>${esc(r.name)}</b><small>${esc(ago(r.at))}</small></div>${extra(r)}
      <div class="picks">${r.picks.map((p, i) => `<div class="pick"><span><i>${i ? 'Backup' : 'First choice'}</i>${esc(p.label)}</span>
        <button class="yes" type="button" data-pick="${esc(p.code)}">Approve</button></div>`).join('')}</div>
      <button class="no" type="button" data-decline>Decline</button>
      <p class="result" role="status"></p></article>`;
    const old = r => `<article class="card done"><div class="who"><b>${esc(r.name)}</b><small>${r.status === 'Approved' ? 'Approved' : 'Declined'}</small></div>
      ${r.approved ? `<p class="extra">${esc(r.approved)}</p>` : ''}</article>`;
    list.innerHTML = (pending.length ? pending.map(card).join('') : '<p class="msg">No new requests. You\'ll get an email when someone picks a time.</p>') +
      (done.length ? `<h2>Recent</h2>${done.map(old).join('')}` : '');
  }

  list.addEventListener('click', async e => {
    const b = e.target.closest('button');
    const art = b && b.closest('[data-id]');
    if (!art || busy) return;
    const out = art.querySelector('.result'), approve = b.hasAttribute('data-pick');
    busy = true;
    art.querySelectorAll('button').forEach(x => { x.disabled = true; });
    out.className = 'result';
    out.textContent = approve ? 'Adding to your calendar...' : 'Declining...';
    try {
      const a = await call(approve ? { type: 'approve', id: art.dataset.id, pick: b.dataset.pick } : { type: 'decline', id: art.dataset.id });
      out.textContent = approve ? `On your calendar: ${a.approved}.${a.emailed ? ' They got an email with it.' : ''}` : 'Declined.';
      setTimeout(load, 2500);
    } catch (err) {
      out.className = 'result err';
      out.textContent = err.message === 'done' ? 'This one was already handled.' : "That didn't go through. Please try again.";
      art.querySelectorAll('button').forEach(x => { x.disabled = false; });
    } finally {
      busy = false;
    }
  });

  async function load() {
    try {
      const answer = await call({ type: 'pending' });
      render(answer.requests || []);
    } catch (err) {
      list.innerHTML = err.message === 'key'
        ? '<p class="msg err">This link has expired. Open the newest link from your email.</p>'
        : '<p class="msg err">Couldn\'t load requests. Please refresh.</p>';
    }
  }

  (async () => {
    try {
      const data = await (await fetch('../times.json', { cache: 'no-store' })).json();
      if (/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(data.sheet || '')) SHEET = data.sheet;
    } catch {}
    if (!SHEET) { list.innerHTML = '<p class="msg">Approvals aren\'t connected yet.</p>'; return; }
    if (!KEY) { list.innerHTML = '<p class="msg">Open this page from the link in your email.</p>'; return; }
    load();
  })();
}
