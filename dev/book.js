{
  // Placeholder listings. Swap these for real ones: [name, what they do].
  const CHAPTERS = [
    ['Mental Health', [['Example Counseling Co.', 'One-on-one talks, in person or online'], ['Placeholder Support Group', 'A weekly circle, Tuesday evenings'], ['The Sample Mind Studio', 'Short guided breathing sessions'], ['Dummy Journal Club', 'Write a page, share it if you like'], ['Test Therapy Collective', 'Help finding the right person to talk to']],
      '<path d="M22 54V45c-6-3-10-9-10-17C12 16 21 8 32 8s19 8 19 18l5 9h-6v7c0 3-2 5-5 5h-5v7"/><path d="M32 27c0-3 5-3 5 1s-6 6-9 3-2-11 5-11 11 5 10 11"/>'],
    ['Fitness', [['Example Barbell Club', 'Beginner lifting, small groups'], ['Placeholder Run Crew', 'Easy miles on Saturday mornings'], ['The Sample Yoga Room', 'Slow stretching for stiff people'], ['Dummy Boxing Gym', 'Pads, bags and basics'], ['Test Trail Walkers', 'Sunday hikes at a talking pace']],
      '<path d="M14 22v20M8 27v10M50 22v20M56 27v10M20 18v28M44 18v28M20 32h24"/>'],
    ['Faith', [['Example Community Church', 'Sunday gatherings, all welcome'], ['Placeholder Prayer Circle', 'Meets quietly before work'], ['The Sample Study Table', 'Read a chapter, talk it over'], ['Dummy Service Team', 'Hands-on help around town'], ['Test Quiet Retreats', 'A weekend away to listen']],
      '<path d="M24 30h16v24H24zM16 54h32M32 30v-6"/><path d="M32 6c5 6 7 9 7 12a7 7 0 0 1-14 0c0-3 2-6 7-12z"/><path d="M24 37c4 0 4 5 7 5"/>'],
    ['Money', [['Example Budget Coaching', 'Build a simple monthly plan'], ['Placeholder Credit Union', 'Savings and small loans'], ['The Sample Tax Desk', 'Help at tax time'], ['Dummy Debt Workshop', 'Pay it down step by step'], ['Test Savings Circle', 'Save together, check in monthly']],
      '<ellipse cx="32" cy="18" rx="17" ry="7"/><path d="M15 18v10c0 4 8 7 17 7s17-3 17-7V18M15 28v10c0 4 8 7 17 7s17-3 17-7V28M15 38v8c0 4 8 7 17 7s17-3 17-7v-8"/>'],
    ['Career', [['Example Resume Shop', 'A second pair of eyes on yours'], ['Placeholder Mentor Match', 'Meet someone a few steps ahead'], ['The Sample Skills Lab', 'Evening classes, new tools'], ['Dummy Interview Practice', 'Mock interviews and feedback'], ['Test Makers Network', 'For people starting something']],
      '<circle cx="32" cy="32" r="23"/><path d="M41 23l-5 13-13 5 5-13zM32 9v5M32 50v5M9 32h5M50 32h5"/>'],
  ];
  const LAST = CHAPTERS.length + 1; // page 0 is the cover, 1 the contents, then one page per chapter
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const $ = id => document.getElementById(id);
  const stage = $('stage'), book = $('book'), right = $('right'), left = $('left'), board = $('board');
  const say = $('bookStatus');

  const make = (tag, cls, text) => { const el = document.createElement(tag); if (cls) el.className = cls; if (text) el.textContent = text; return el; };
  const art = i => {
    const box = make('div', 'art');
    box.innerHTML = `<svg viewBox="0 0 64 64" aria-hidden="true">${CHAPTERS[i][2]}</svg>`;
    return box;
  };

  // What is printed on a right-hand page.
  const front = n => {
    if (n === 0) {
      const el = make('div', 'face cover');
      const open = make('button', 'coverbtn');
      const seal = make('img'); seal.src = '../seal-phoenix.png'; seal.alt = '';
      open.append(seal, make('b', '', 'Resources'), make('small', '', 'The Follow Through Project'));
      open.setAttribute('aria-label', 'Open the resources book');
      open.dataset.go = 1;
      el.append(open);
      return el;
    }
    const el = make('div', 'face paper');
    if (n === 1) {
      el.append(make('h2', '', 'Contents'));
      const list = make('ol', 'toc');
      CHAPTERS.forEach(([name], i) => {
        const row = make('li'), b = make('button');
        b.append(make('span', '', name), make('i'), make('em', '', String(i + 1)));
        b.dataset.go = i + 2;
        row.append(b); list.append(row);
      });
      el.append(list, make('p', 'foot', 'Tap one, or swipe to turn the page'));
    } else if (CHAPTERS[n - 2]) {
      const [name, items] = CHAPTERS[n - 2];
      const top = make('div', 'chap');
      top.append(make('h2', '', name), art(n - 2));
      const list = make('ul', 'list');
      items.forEach(([who, what]) => { const row = make('li'); row.append(make('b', '', who), make('span', '', what)); list.append(row); });
      el.append(top, list, make('p', 'foot', String(n - 1)));
    } else el.classList.add('ruled');
    return el;
  };
  // What is printed on the left-hand page facing page n. Phones only see it as a page turns over.
  const back = n => {
    const el = make('div', 'face paper verso');
    if (n === 1) { el.classList.add('inside'); el.append(make('p', 'motto', 'This book belongs to anyone who needs it.')); }
    else if (CHAPTERS[n - 2]) el.append(art(n - 2), make('p', 'motto', CHAPTERS[n - 2][0]));
    else el.classList.add('ruled');
    return el;
  };

  let page = 0, pw = 0, ph = 0, spread = false, busy = false, shutting = false, frame = 0, last = 0;
  const sheets = []; // pages in the air, lowest number first

  const measure = () => {
    const w = stage.clientWidth, h = stage.clientHeight;
    spread = w >= 860 && h >= 440 && w > h * 1.1;
    // Small enough to leave desk, cover and the facing page in view, so it reads as a book.
    if (spread) { ph = Math.min(h * .8, 820, (w - 160) / 2 / .78); pw = ph * .78; }
    else if (h < 440) { ph = h - 28; pw = w * .78; }
    else { pw = Math.min(Math.max(w * .76, 264), 600, (h - 48) / 1.42); ph = pw * 1.42; }
    pw = Math.floor(pw); ph = Math.floor(ph);
    const wide = pw > ph * 1.15;
    book.style.width = pw + 'px';
    book.style.height = ph + 'px';
    book.style.setProperty('--pw', pw + 'px');
    book.style.setProperty('--u', (wide ? Math.min(pw / 62, ph / 28) : Math.min(pw / 35, ph / 46)) + 'px');
    book.classList.toggle('wide', wide);
    book.classList.toggle('spread', spread);
  };

  // The two pages lying flat, worked out from what is in the air above them.
  const settle = () => {
    const r = sheets.length ? sheets[sheets.length - 1].under : page;
    const l = sheets.length ? sheets[0].over : page;
    if (right.dataset.n !== String(r)) { right.dataset.n = r; right.replaceChildren(front(r)); }
    if (left.dataset.n !== String(l)) { left.dataset.n = l; left.replaceChildren(...(l > 0 ? [back(l)] : [])); }
    left.hidden = l < 1;
    board.hidden = r < 1;
    right.inert = busy;
    $('toContents').disabled = page === 1 || busy;
    $('prev').disabled = page === 0 || busy;
    $('next').disabled = page === LAST || busy;
    $('close').textContent = page === 0 ? 'Open book' : 'Close book';
    $('close').disabled = busy;
  };
  const slide = () => {
    const cover = sheets.find(s => s.stiff);
    const shut = cover ? 1 - Math.min(1, Math.max(0, cover.p)) : page === 0 ? 1 : 0;
    book.style.transform = `translate3d(${spread ? pw / 2 * (1 - shut) : 0}px, 0, 0)`;
  };

  // A page is a row of narrow strips. Each one is on its own spring, looser toward the outer edge, so the page bends.
  const lift = (n, over, under, a, b, p, order) => {
    const stiff = n === 0, count = stiff ? 1 : busy ? 8 : 14;
    const el = make('div', 'sheet' + (stiff ? ' stiff' : ''));
    el.inert = true;
    el.setAttribute('aria-hidden', 'true');
    const w = pw / count, strips = [];
    for (let i = 0; i < count; i++) {
      const strip = make('div', 'strip');
      strip.style.width = w + 'px';
      const side = (face, cls, x) => {
        const cut = make('div', 'cut ' + cls), roll = make('div', 'roll');
        roll.style.transform = `translateX(${-x}px)`;
        roll.append(i ? face.cloneNode(true) : face);
        const s1 = make('div', 'shade in'), s2 = make('div', 'shade out');
        cut.append(roll, s1, s2);
        strip.append(cut);
        return [s1, s2];
      };
      const f = side(a, 'f', i * w), k = side(b, 'k', pw - (i + 1) * w);
      el.append(strip);
      strips.push({ el: strip, f, k, a: Math.PI * p, v: 0 });
    }
    book.append(el);
    const sheet = { n, over, under, el, strips, w, stiff, p, v: 0, to: p, order, held: false, age: 0, wait: 0 };
    sheets.push(sheet);
    sheets.sort((x, y) => x.order - y.order);
    return sheet;
  };

  const shape = (p, s) => Math.PI * p + Math.sin(Math.PI * p) * 2.5 * (s - .42) * (1 - 1.5 * p);
  const draw = s => {
    let x = 0, z = 0;
    const lay = Math.min(1, Math.max(0, s.p));
    const base = .6 + ((40 - s.order) * (1 - lay) + s.order * lay) * .12;
    s.strips.forEach((t, i) => {
      t.el.style.transform = `translate3d(${x.toFixed(2)}px,0,${(z + base).toFixed(2)}px) rotateY(${(-t.a).toFixed(4)}rad)`;
      x += s.w * Math.cos(t.a); z += s.w * Math.sin(t.a);
      // Light comes from the upper left: a page tilting away from it darkens, evenly from strip to strip.
      const next = s.strips[i + 1] || t, prev = s.strips[i - 1] || t;
      const dark = a => Math.max(0, Math.sin(a)) * .24, edge = [(prev.a + t.a) / 2, (t.a + next.a) / 2].map(dark);
      t.f[0].style.opacity = edge[0]; t.f[1].style.opacity = edge[1];
      t.k[0].style.opacity = edge[1] * .7; t.k[1].style.opacity = edge[0] * .7;
    });
  };
  const move = (s, dt) => {
    s.age += dt;
    if (s.age < s.wait) return false;
    if (s.held) s.p += (s.to - s.p) * Math.min(1, dt * 26);
    else {
      const k = s.stiff ? 26 : busy ? 78 : 46;
      s.v += ((s.to - s.p) * k - s.v * 2 * Math.sqrt(k) * .92) * dt;
      s.p = Math.min(1, Math.max(0, s.p + s.v * dt));
    }
    let z = 0, still = !s.held && Math.abs(s.to - s.p) < .004 && Math.abs(s.v) < .05;
    s.strips.forEach((t, i) => {
      if (s.stiff) { t.a = Math.PI * s.p; return; }
      const at = (i + .5) / s.strips.length, w = 27 - 15 * at, goal = shape(s.p, at);
      t.v += ((goal - t.a) * w * w - t.v * 2 * w * .5) * dt;
      t.a += t.v * dt;
      // The book is solid: a strip that would dip below it rests on it instead, with a small bounce.
      if (z + s.w * Math.sin(t.a) < 0) {
        const rest = Math.asin(Math.min(1, z / s.w));
        t.a = t.a > Math.PI / 2 ? Math.PI + rest : -rest;
        t.v *= -.22;
      }
      z = Math.max(0, z + s.w * Math.sin(t.a));
      if (Math.abs(goal - t.a) > .02 || Math.abs(t.v) > .12) still = false;
    });
    return still || (!s.held && s.age - s.wait > 3);
  };
  const tick = now => {
    const dt = Math.min((now - last) / 1000, .04); last = now;
    const landed = [];
    for (const s of sheets) {
      let done = false;
      for (let i = 0; i < 4; i++) done = move(s, dt / 4) || done;
      if (done) landed.push(s); else draw(s);
    }
    // Pages land in order, so the ones under them are always right.
    if (landed.length && (!busy || landed.length === sheets.length)) {
      if (busy) { sheets.forEach(s => s.el.remove()); sheets.length = 0; busy = false; if (shutting) { shutting = false; turn(-1); } }
      else {
        const drop = s => { sheets.splice(sheets.indexOf(s), 1); s.el.remove(); };
        while (sheets.length && landed.includes(sheets[0]) && sheets[0].to === 1) drop(sheets[0]);
        while (sheets.length && landed.includes(sheets[sheets.length - 1]) && sheets[sheets.length - 1].to === 0) drop(sheets[sheets.length - 1]);
      }
      settle();
    }
    // A soft shadow under whatever is in the air.
    const up = sheets.reduce((m, s) => Math.max(m, Math.sin(Math.PI * Math.min(1, Math.max(0, s.p)))), 0);
    book.style.setProperty('--shadow', (up * .24).toFixed(3));
    slide();
    frame = sheets.length ? requestAnimationFrame(tick) : 0;
  };
  const run = () => { if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); } };
  const clear = () => { sheets.forEach(s => s.el.remove()); sheets.length = 0; busy = false; shutting = false; };

  const tell = () => { say.textContent = page === 0 ? 'Book closed' : page === 1 ? 'Contents' : `${CHAPTERS[page - 2][0]}, page ${page - 1} of ${CHAPTERS.length}`; };
  // The leaf between page n and page n + 1, picked up from the air if it is already moving.
  const leaf = n => sheets.find(s => s.n === n) || lift(n, n, n + 1, front(n), back(n + 1), n < page ? 1 : 0, n);
  const turn = way => {
    if (busy || (way > 0 ? page >= LAST : page <= 0)) return;
    if (calm.matches) { clear(); page += way; settle(); slide(); tell(); return; }
    const s = leaf(way > 0 ? page : page - 1);
    s.to = way > 0 ? 1 : 0; s.age = 0; s.held = false;
    page += way;
    settle(); run(); tell();
  };
  // A long jump riffles through several pages at once.
  const go = to => {
    if (busy || to === page) return;
    if (calm.matches) { clear(); page = to; settle(); slide(); tell(); return; }
    if (page === 0 || (to === 0 && page === 1)) return turn(to > page ? 1 : -1);
    if (to === 0) { go(1); shutting = true; return; } // back to the contents first, then the cover closes
    clear();
    const from = page, lo = Math.min(from, to), hi = Math.max(from, to), up = to > from;
    const mids = []; for (let i = lo + 1; i < hi; i++) mids.push(i);
    while (mids.length < 4) mids.push(99);
    busy = true; page = to;
    stack([lo, ...mids, hi], lo, hi, up);
  };
  const stack = (seq, lo, hi, up) => {
    const total = seq.length - 1;
    for (let i = 0; i < total; i++) {
      const s = lift(i + 1, lo, hi, front(seq[i]), back(seq[i + 1]), up ? 0 : 1, i + 1);
      s.to = up ? 1 : 0;
      s.wait = (up ? i : total - 1 - i) * .085;
      draw(s);
    }
    settle(); run(); tell();
  };

  // Fingers: the page follows, and a flick or a third of the way across is enough to turn it.
  let drag = null, moved = false;
  stage.addEventListener('pointerdown', e => {
    if (drag || !e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
    moved = false;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, s: null, trail: [[e.timeStamp, e.clientX]] };
  });
  addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.s) {
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy)) return;
      moved = true;
      if (busy || calm.matches) return;
      const way = dx < 0 ? 1 : -1;
      if (way < 0 && page === 0) return;
      drag.way = way;
      drag.stuck = way > 0 && page === LAST;
      drag.s = leaf(way > 0 ? page : page - 1);
      drag.x = e.clientX; drag.p = drag.s.p;
      drag.s.held = true;
      settle(); run();
      return;
    }
    const pull = -dx / (pw * 1.1);
    drag.s.to = drag.stuck ? Math.max(0, Math.min(.12, pull * .2)) : Math.min(.97, Math.max(.02, drag.p + pull));
    drag.trail.push([e.timeStamp, e.clientX]);
    if (drag.trail.length > 6) drag.trail.shift();
  });
  const release = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const { s, way, trail, stuck, x } = drag; drag = null;
    if (!s) {
      if (moved && calm.matches && e.type === 'pointerup') turn(e.clientX < x ? 1 : -1);
      return;
    }
    const [t0, x0] = trail[0], speed = (e.clientX - x0) / Math.max(e.timeStamp - t0, 16);
    let over = way > 0 ? s.p > .34 : s.p > .66;
    if (Math.abs(speed) > .3) over = speed < 0;
    if (stuck || (e.type === 'pointercancel')) over = stuck ? false : way < 0;
    s.held = false; s.age = 0; s.to = over ? 1 : 0;
    s.v = Math.max(-5, Math.min(5, -speed * 1000 / (pw * 1.1)));
    page = over ? s.n + 1 : s.n;
    settle(); run(); tell();
  };
  addEventListener('pointerup', release);
  addEventListener('pointercancel', release);
  stage.addEventListener('dragstart', e => e.preventDefault());
  stage.addEventListener('click', e => {
    if (moved && e.detail) return;
    const b = e.target.closest('[data-go]');
    if (b) go(+b.dataset.go);
  });

  $('prev').addEventListener('click', () => turn(-1));
  $('next').addEventListener('click', () => turn(1));
  $('toContents').addEventListener('click', () => go(1));
  $('close').addEventListener('click', () => go(page === 0 ? 1 : 0));
  addEventListener('keydown', e => {
    if ($('menu').open || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'ArrowRight') turn(1);
    else if (e.key === 'ArrowLeft') turn(-1);
    else if (e.key === 'Escape') go(0);
  });

  const fit = () => { drag = null; clear(); measure(); settle(); slide(); };
  let size = '';
  new ResizeObserver(() => {
    const now = stage.clientWidth + 'x' + stage.clientHeight;
    if (now !== size) { size = now; fit(); }
  }).observe(stage);
  fit();
  // The book opens by itself once its lettering is ready.
  Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1500))]).then(() => setTimeout(() => { if (page === 0 && !sheets.length && !drag) turn(1); }, 650));
}
