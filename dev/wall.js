{
  // Made-up notes, shown only on dev and tester until the Sheet is connected.
  const SAMPLES = [
    ["I finally sent the email I'd been putting off for a month.", "Maya"],
    ["Day 12 of walking every morning. The dog is thrilled.", "Theo"],
    ["To whoever needs it: you're allowed to begin again today.", ""],
    ["I'm going to finish my first song by spring.", "Rosa"],
    ["Called my dad. We talked for an hour.", ""],
    ["Some weeks the thing I follow through on is rest.", "June"],
    ["I want to open a little bakery. There, I said it out loud.", "Priya"],
    ["Cleaned out the garage. Found my old camera. Taking it out this weekend.", "Walt"],
    ["Thank you for showing up for me when I didn't.", ""],
    ["One page a day. That's all. One page.", "Noor"],
    ["I signed up for the class. I'm nervous and I'm going anyway.", "Eli"],
    ["Keep going. I'm rooting for you.", "Bea"],
    ["This one's a longer test note, so you can see how a full letter looks. I've started this same project four times. This time I told someone about it, and she asks me how it's going every week. It turns out that was the missing piece. I'm almost there.", "Marcus"],
    ["I cooked dinner at home five nights in a row.", "Ines"],
    ["I'm learning to swim. I'm 52.", "Gloria"],
    ["Dear future me: I hope you kept the garden.", ""],
    ["I asked for help today and nothing bad happened.", "Sam"],
    ["Paid off the last of it. I cried in the parking lot.", ""],
    ["I'm writing letters to my grandkids, one for every birthday.", "Harold"],
    ["Some days it's ten minutes. Ten minutes still counts.", "Kei"],
    ["I applied. Whatever happens, I applied.", "Dani"],
    ["My guitar has new strings and I have no more excuses.", "Leo"],
    ["I'm going to say yes to the trip.", "Amara"],
    ["I put my phone in a drawer and read a whole book.", ""],
    ["I told my best friend about the dream. She said, okay, when do we start?", "Tess"],
    ["Fixed the porch step. It only took three years.", "Frank"],
    ["I don't have it figured out, but I showed up.", ""],
    ["I ran a mile without stopping. A whole mile.", "Joy"],
    ["If you're reading this, go drink some water and send that text.", "Olive"],
    ["I want to be someone who finishes things. Starting with this note.", "Ben"]
  ].map(([message, name]) => ({ message, name }));
  const PAPERS = ['#fdfcf9', '#e8dbc0', '#f1ede6', '#d9c3a0', '#6c4b34'];

  const wall = document.getElementById('wall');
  const plane = document.getElementById('plane');
  const status = document.getElementById('wallStatus');
  const big = document.getElementById('bigslip');
  const leave = document.getElementById('leave');
  let notes = [];

  const fill = (el, note, tag) => {
    el.textContent = '';
    const text = document.createElement(tag);
    text.textContent = note.message;
    el.append(text);
    const from = document.createElement('small');
    from.textContent = note.name || 'Anonymous';
    el.append(from);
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
  setTimeout(hideHint, 6000);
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
    x = wall.clientWidth / 2 - (e.target.offsetLeft + e.target.offsetWidth / 2) * zoom;
    y = wall.clientHeight / 2 - (e.target.offsetTop + e.target.offsetHeight / 2) * zoom;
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
      const slip = document.createElement('button');
      slip.className = 'slip';
      slip.style.setProperty('--w', w + 'px');
      slip.style.setProperty('--r', wobble(i, 1) * 4 + 'deg');
      slip.style.left = edge + cells[i][0] * cw + 22 + wobble(i, 2) * 14 + 'px';
      slip.style.top = edge + cells[i][1] * ch + 10 + wobble(i, 3) * 12 + 'px';
      paper(slip, i);
      fill(slip, note, 'span');
      slip.addEventListener('click', () => show(i));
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
      status.textContent = notes.length ? 'Drag around, pinch to zoom, tap to open.' : 'No notes yet. Leave the first one.';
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
      label: 'Leave a message',
      type: 'message',
      questions: [
        { name: 'message', ask: "What's your message?", max: 280, long: true, missing: 'Please write a message.' },
        { name: 'name', ask: "What's your first name?", max: 80, fill: 'given-name' }
      ],
      thanks: () => 'Thank you',
      after: "Thanks, your note will appear once it's reviewed."
    }));
  }
}
