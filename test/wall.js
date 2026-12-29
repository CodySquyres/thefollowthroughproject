{
  // Made-up notes, shown only on dev and tester, after any approved ones.
  const SAMPLES = [
    ["Keep going. I'm rooting for you.", "Maya"],
    ["You don't have to do it all today. Just the next bit.", "Theo"],
    ["To whoever needs it: you're allowed to begin again today.", ""],
    ["Starting is the hard part. You already did it.", "Rosa"],
    ["Ten minutes counts. Go do your ten minutes.", ""],
    ["Rest is part of it too. Come back tomorrow.", "June"],
    ["Say the dream out loud. Somebody will want to help.", "Priya"],
    ["I was scared the first day too. It gets lighter.", "Walt"],
    ["Somebody noticed you showing up. I promise.", ""],
    ["One page a day is still a book.", "Noor"],
    ["Be nervous. Go anyway.", "Eli"],
    ["You're closer than you were last week.", "Bea"],
    ["This one's a longer test note, so you can see how a full letter looks. If you're on your fourth try, good. That means you came back three times. Tell one person what you're working on and let them ask you about it every week. That was the missing piece for me. You're almost there.", "Marcus"],
    ["Small steps still move you forward.", "Ines"],
    ["I learned to swim at 52. It's not too late.", "Gloria"],
    ["Future you is already saying thank you.", ""],
    ["Ask for help. It's braver than it looks.", "Sam"],
    ["Bad week? You still get another Monday.", ""],
    ["Someone's proud of you, even if they forgot to say it.", "Harold"],
    ["Slow is fine. Stopped is fine too. Just start again.", "Kei"],
    ["You applied. That was the brave part.", "Dani"],
    ["Pick the guitar back up. It missed you.", "Leo"],
    ["Say yes to the thing you keep thinking about.", "Amara"],
    ["Nobody else can make what you're making.", ""],
    ["Text the friend. They'd love to hear from you.", "Tess"],
    ["It took me three years to fix one porch step. You're doing great.", "Frank"],
    ["You don't need it all figured out. Just show up.", ""],
    ["The first mile is the longest one. You've got this.", "Joy"],
    ["Drink some water. Then go do the thing.", "Olive"],
    ["Finish it badly. You can fix it later.", "Ben"]
  ].map(([message, name], i) => ({ message, name, instagram: i % 6 ? '' : 'instagram' })); // Instagram's own account, to try the icon
  const PAPERS = ['#fdfcf9', '#e8dbc0', '#f1ede6', '#d9c3a0', '#6c4b34'];

  const wall = document.getElementById('wall');
  const plane = document.getElementById('plane');
  const status = document.getElementById('wallStatus');
  const big = document.getElementById('bigslip');
  const leave = document.getElementById('leave');
  let notes = [];

  // Takes an Instagram name or profile link and gives back only the name, or nothing if it isn't one.
  // The same check is in backend/signup-sheet.gs.
  const instagram = value => {
    const text = String(value || '').trim();
    const found = text.match(/^(?:(?:https?:\/\/)?(?:www\.|m\.)?instagram\.com\/)?@?([a-z0-9_.]{1,30})\/?(?:[?#].*)?$/i);
    const name = found ? found[1].toLowerCase() : '';
    return /^\.|\.$|\.\.|^(www\.|m\.)?instagram\.com$|^(p|reel|reels|stories|explore|accounts|direct)$/.test(name) ? '' : name;
  };

  const fill = (el, note, tag) => {
    const text = document.createElement(tag), from = document.createElement('small');
    const words = document.createElement('span'), name = document.createElement('span');
    words.textContent = note.message;
    name.textContent = note.name || 'Anonymous';
    text.append(words); from.append(name);
    const handle = instagram(note.instagram);
    if (handle) {
      const link = document.createElement('a');
      link.className = 'ig';
      link.href = `https://www.instagram.com/${handle}/`;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.setAttribute('aria-label', `${note.name || 'Anonymous'} on Instagram, opens in a new tab`);
      link.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="6"/><circle cx="12" cy="12" r="4.6"/><circle cx="17.4" cy="6.6" r=".7"/></svg>';
      from.append('\u00a0', link);
    }
    el.replaceChildren(text, from);
  };
  const paper = (el, i) => {
    const c = PAPERS[(i * 7 + (i >> 2)) % PAPERS.length];
    el.style.setProperty('--c', c);
    el.classList.toggle('dark', c === '#6c4b34');
  };
  const show = i => {
    const close = document.createElement('button');
    close.setAttribute('aria-label', 'Close note');
    close.textContent = '\u00d7';
    close.addEventListener('click', () => big.close());
    fill(big, notes[i], 'p');
    big.append(close);
    // Start on the letter itself, so no focus box shows around the close button.
    const text = big.querySelector('p');
    text.tabIndex = -1;
    text.autofocus = true;
    big.showModal();
    big.scrollTop = 0;
  };
  big.addEventListener('click', e => { if (e.target === big) {
    const r = big.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) big.close();
  } });

  // The wall moves like a map: x and y are where its corner sits, and 1 is the closest zoom.
  let x = 0, y = 0, zoom = 1, glide = 0;
  const draw = () => {
    x = Math.min(0, Math.max(wall.clientWidth - plane.offsetWidth * zoom, x));
    y = Math.min(0, Math.max(wall.clientHeight - plane.offsetHeight * zoom, y));
    plane.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${zoom})`;
  };
  // Zooms around a point, so whatever is under the fingers stays there. The wood always fills the screen.
  const zoomTo = (next, px, py) => {
    const cover = Math.max(wall.clientWidth / plane.offsetWidth, wall.clientHeight / plane.offsetHeight);
    next = Math.min(1, Math.max(0.25, cover, next));
    x = px - (px - x) * next / zoom;
    y = py - (py - y) * next / zoom;
    zoom = next;
  };
  const stopGlide = () => { cancelAnimationFrame(glide); };
  const startGlide = (vx, vy) => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let last = performance.now();
    const step = now => {
      const ms = Math.min(now - last, 40); last = now;
      x += vx * ms; y += vy * ms;
      const drop = Math.exp(-ms / 325);
      vx *= drop; vy *= drop;
      draw();
      if (Math.hypot(vx, vy) > 0.02) glide = requestAnimationFrame(step);
    };
    glide = requestAnimationFrame(step);
  };

  // The hint fades once there are notes to look at and someone has had time to read it, or starts moving.
  const hideHint = () => { if (plane.childElementCount) status.classList.add('gone'); };

  // A short pop-up explains the wall on someone's first visit. The ? button opens it again.
  const intro = document.getElementById('intro'), seen = 'wall-intro:' + SITE.pathname;
  document.getElementById('help').addEventListener('click', () => intro.showModal());
  document.getElementById('introClose').addEventListener('click', () => intro.close());
  intro.addEventListener('click', e => { if (e.target === intro) intro.close(); });
  intro.addEventListener('close', () => {
    try { localStorage.setItem(seen, '1'); } catch {} // private browsing may refuse
    setTimeout(hideHint, 6000);
  });
  let first = true;
  try { first = !localStorage.getItem(seen); } catch {}
  if (first) intro.showModal(); else setTimeout(hideHint, 6000);
  wall.addEventListener('pointerdown', hideHint);

  const fingers = new Map();
  let moved = false, trail = [], grip = null;
  // The middle of the fingers, and how far apart they are.
  const hold = () => {
    const p = [...fingers.values()], box = wall.getBoundingClientRect();
    const mx = p.reduce((n, f) => n + f[0], 0) / p.length - box.left, my = p.reduce((n, f) => n + f[1], 0) / p.length - box.top;
    return { mx, my, apart: p.length > 1 ? Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) : 0 };
  };
  wall.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    stopGlide();
    if (!fingers.size) moved = false;
    fingers.set(e.pointerId, [e.clientX, e.clientY]);
    if (fingers.size > 1) moved = true;
    grip = hold(); trail = [];
  });
  addEventListener('pointermove', e => {
    if (!fingers.has(e.pointerId)) return;
    fingers.set(e.pointerId, [e.clientX, e.clientY]);
    const now = hold(), dx = now.mx - grip.mx, dy = now.my - grip.my;
    if (!moved) {
      if (Math.hypot(dx, dy) < 6) return;
      moved = true; grip = now;
      wall.classList.add('drag');
      return;
    }
    x += dx; y += dy;
    if (grip.apart && now.apart) zoomTo(zoom * now.apart / grip.apart, now.mx, now.my);
    grip = now;
    draw();
    trail.push([performance.now(), dx, dy]);
  });
  const lift = e => {
    if (!fingers.delete(e.pointerId)) return;
    if (fingers.size) { grip = hold(); trail = []; return; }
    wall.classList.remove('drag');
    const now = performance.now(), recent = trail.filter(t => now - t[0] < 90);
    if (e.type === 'pointerup' && recent.length > 1) {
      const ms = Math.max(now - recent[0][0], 16);
      startGlide(recent.reduce((n, t) => n + t[1], 0) / ms, recent.reduce((n, t) => n + t[2], 0) / ms);
    }
  };
  addEventListener('pointerup', lift);
  addEventListener('pointercancel', lift);
  // A drag that ends on a note should not open it. Keyboard presses (detail 0) always do.
  wall.addEventListener('click', e => { if (moved && e.detail) { e.stopPropagation(); e.preventDefault(); } }, true);
  wall.addEventListener('dragstart', e => e.preventDefault());

  // Trackpad and mouse wheel: scroll to move, pinch or Ctrl + scroll to zoom.
  wall.addEventListener('wheel', e => {
    e.preventDefault();
    stopGlide();
    const box = wall.getBoundingClientRect();
    if (e.ctrlKey) zoomTo(zoom * Math.exp(-e.deltaY / 200), e.clientX - box.left, e.clientY - box.top);
    else { x -= e.deltaX; y -= e.deltaY; }
    draw();
  }, { passive: false });
  // Keyboard: arrows move, + and - zoom, and Tab brings each note into view.
  wall.addEventListener('keydown', e => {
    const go = { ArrowLeft: [90, 0], ArrowRight: [-90, 0], ArrowUp: [0, 90], ArrowDown: [0, -90] }[e.key];
    const size = { '+': 1.2, '=': 1.2, '-': 1 / 1.2 }[e.key];
    if (e.ctrlKey || e.metaKey || !(go || size)) return;
    e.preventDefault();
    stopGlide();
    if (go) { x += go[0]; y += go[1]; } else zoomTo(zoom * size, wall.clientWidth / 2, wall.clientHeight / 2);
    draw();
  });
  wall.addEventListener('focusin', e => {
    wall.scrollTo(0, 0);
    if (e.target === wall || !e.target.matches(':focus-visible')) return;
    const slip = e.target.closest('.slip');
    x = wall.clientWidth / 2 - (slip.offsetLeft + slip.offsetWidth / 2) * zoom;
    y = wall.clientHeight / 2 - (slip.offsetTop + slip.offsetHeight / 2) * zoom;
    draw();
  });

  // Notes fill a loose grid from the middle outward, so the newest ones greet you first.
  const layout = () => {
    const w = innerWidth < 700 ? 180 : 230, cw = w + 44, ch = w + 34, edge = 110;
    const odd = n => n | 1;
    const cols = odd(Math.max(Math.ceil(Math.sqrt(notes.length * 1.2)), Math.ceil(wall.clientWidth * 1.35 / cw)));
    const rows = odd(Math.max(Math.ceil(notes.length / cols), Math.ceil(wall.clientHeight * 1.25 / ch)));
    const cells = [];
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) cells.push([x, y, Math.hypot((x - (cols - 1) / 2) * cw, (y - (rows - 1) / 2) * ch)]);
    cells.sort((a, b) => a[2] - b[2]);
    const wobble = (i, k) => (Math.sin(i * 12.9898 + k * 78.233) * 43758.5453 % 1);
    plane.style.width = cols * cw + edge * 2 + 'px';
    plane.style.height = rows * ch + edge * 2 + 'px';
    plane.replaceChildren(...notes.map((note, i) => {
      const slip = document.createElement('div');
      slip.className = 'slip';
      slip.style.setProperty('--w', w + 'px');
      slip.style.setProperty('--r', wobble(i, 1) * 4 + 'deg');
      slip.style.left = edge + cells[i][0] * cw + 22 + wobble(i, 2) * 14 + 'px';
      slip.style.top = edge + cells[i][1] * ch + 10 + wobble(i, 3) * 12 + 'px';
      paper(slip, i);
      fill(slip, note, 'button');
      slip.firstChild.addEventListener('click', () => show(i));
      return slip;
    }));
    zoom = 1;
    x = (wall.clientWidth - plane.offsetWidth) / 2;
    y = (wall.clientHeight - plane.offsetHeight) / 2;
    zoomTo(0.6, wall.clientWidth / 2, wall.clientHeight / 2); // opens zoomed out, centred
    draw();
  };
  let width = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; stopGlide(); layout(); } else { zoomTo(zoom, 0, 0); draw(); } });


  const load = async () => {
    if (PREVIEW) { notes = SAMPLES; status.textContent = 'Drag around, pinch to zoom, tap to open.'; layout(); return; }
    layout();
    if (!SHEET_URL) { status.textContent = 'The wall opens soon.'; return; }
    status.textContent = 'Loading notes';
    try {
      const answer = await (await fetch(SHEET_URL + '?messages=1')).json();
      if (!answer.ok) throw new Error('not loaded');
      notes = TESTING ? [...answer.messages, ...SAMPLES] : answer.messages; // test notes never show on the live site
      status.textContent = notes.length ? 'Drag around, pinch to zoom, tap to open.' : "No notes yet. Leave the first one for someone who's trying.";
      layout();
    } catch {
      status.textContent = "The notes didn't load. Please refresh the page.";
      if (TESTING) { notes = SAMPLES; layout(); }
    }
  };
  load();

  if (!SHEET_URL && !PREVIEW) {
    leave.setAttribute('aria-disabled', 'true');
  } else {
    leave.addEventListener('click', slideForm({
      label: 'Leave an encouraging note',
      type: 'message',
      questions: [
        { name: 'message', ask: "What would you say to someone who's trying?", max: 280, long: true, missing: 'Please write a note first.' },
        { name: 'name', ask: "What's your first name?", max: 80, fill: 'given-name' },
        { name: 'instagram', ask: 'Want to tag your Instagram?', hint: 'Optional. Copy your Instagram account link and paste it here.', max: 200, tidy: instagram, wrong: 'Please paste the link to your Instagram profile, or type your Instagram name.' }
      ],
      thanks: () => 'Thank you',
      after: "Someone needed that. Your note will appear once it's reviewed."
    }));
  }
}
