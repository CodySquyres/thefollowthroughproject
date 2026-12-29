{
  const SAMPLES = [
    "I finally sent the email I'd been putting off for a month.",
    "Day 12 of walking every morning. The dog is thrilled.",
    "To whoever needs it: you're allowed to begin again today.",
    "I'm going to finish my first song by spring.",
    "Called my dad. We talked for an hour.",
    "Some weeks the thing I follow through on is rest.",
    "I want to open a little bakery. There, I said it out loud.",
    "Cleaned out the garage. Found my old camera. Taking it out this weekend.",
    "Thank you for showing up for me when I didn't.",
    "One page a day. That's all. One page.",
    "I signed up for the class. I'm nervous and I'm going anyway.",
    "Keep going. I'm rooting for you.",
    "This is a longer sample note, so you can see what happens when someone has a lot to say. On the wall it gets trimmed to a few lines, and when you tap it the whole note opens up full size so you can read every word."
  ].map(message => ({ message, name: '', sample: true }));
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
    if (note.name) { const from = document.createElement('small'); from.textContent = note.name; el.append(from); }
    if (note.sample) { const mark = document.createElement('em'); mark.textContent = 'Sample'; el.append(mark); }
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
    paper(big, i);
    big.append(close);
    big.showModal();
    big.scrollTop = 0;
  };
  big.addEventListener('click', e => { if (e.target === big) {
    const r = big.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) big.close();
  } });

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
    wall.scrollTo((plane.offsetWidth - wall.clientWidth) / 2, (plane.offsetHeight - wall.clientHeight) / 2);
  };
  let width = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; layout(); } });

  // Touch uses the browser's own scrolling. A mouse can drag the wall.
  let from = null, moved = false;
  wall.addEventListener('pointerdown', e => {
    moved = false;
    if (e.pointerType === 'mouse' && e.button === 0) from = [e.clientX, e.clientY, wall.scrollLeft, wall.scrollTop];
  });
  addEventListener('pointermove', e => {
    if (!from) return;
    const dx = e.clientX - from[0], dy = e.clientY - from[1];
    if (!moved && Math.hypot(dx, dy) < 6) return;
    moved = true;
    wall.classList.add('drag');
    wall.scrollTo(from[2] - dx, from[3] - dy);
  });
  addEventListener('pointerup', () => { from = null; wall.classList.remove('drag'); });
  wall.addEventListener('click', e => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);

  const load = async () => {
    if (PREVIEW) { notes = SAMPLES; status.textContent = 'Drag around. Tap a note to open it.'; layout(); return; }
    layout();
    if (!SHEET_URL) { status.textContent = 'The wall opens soon.'; return; }
    status.textContent = 'Loading notes';
    try {
      const answer = await (await fetch(SHEET_URL + '?messages=1')).json();
      if (!answer.ok) throw new Error('not loaded');
      notes = answer.messages;
      status.textContent = notes.length ? 'Drag around. Tap a note to open it.' : 'No notes yet. Leave the first one.';
      layout();
    } catch {
      status.textContent = "The notes didn't load. Please refresh the page.";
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
