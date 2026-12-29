{
  // Paste the Google Apps Script web app link here (it ends in /exec). See backend/signup-sheet.gs.
  // While empty, the buttons read "Sign-ups open soon" and the form stays closed.
  const SHEET_URL = "";

  const buttons = document.querySelectorAll('.join, #join');
  const notes = document.querySelectorAll('.joinNote, #joinNote');

  if (!SHEET_URL) {
    buttons.forEach(b => {
      b.textContent = 'Sign-ups open soon';
      b.setAttribute('aria-disabled', 'true');
      b.addEventListener('click', e => e.preventDefault());
    });
    notes.forEach(n => {
      n.textContent = n.id ? 'Keep an eye out. The invite request form is on its way.' : 'The invite request form is on its way.';
    });
  } else {
    notes.forEach(n => { n.textContent = 'It only takes a minute.'; });

    const box = document.createElement('dialog');
    box.className = 'su';
    box.setAttribute('aria-label', 'Request your invite');
    const slide = (id, question, attrs, button, back) => `
      <form class="su-slide" novalidate><div class="su-in">
        <label class="su-q" for="su-${id}">${question}</label>
        <input id="su-${id}" name="${id}" ${attrs}>
        <p class="su-err" role="alert"></p>
        <div class="su-row"><button class="su-btn">${button}</button>${back ? '<button type="button" class="su-back">Back</button>' : ''}</div>
      </div></form>`;
    box.innerHTML = `
      <div class="su-top">
        <div class="su-meter" role="progressbar" aria-label="Progress" aria-valuemin="0" aria-valuemax="3"><i></i></div>
        <button type="button" class="su-x" aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 5l14 14M19 5L5 19"/></svg></button>
      </div>
      <div class="su-track">
        ${slide('name', "What's your first name?", 'type="text" autocomplete="given-name" maxlength="80" enterkeyhint="next"', 'Next')}
        ${slide('email', "What's your email?", 'type="email" autocomplete="email" maxlength="254" enterkeyhint="next"', 'Next', true)}
        ${slide('goal', "What's one thing you want to follow through on?<small>Optional</small>", 'type="text" autocomplete="off" maxlength="300" enterkeyhint="send"', 'Send', true)}
        <div class="su-slide su-done"><div class="su-in">
          <img src="${new URL('seal-phoenix.png', document.currentScript.src)}" alt="">
          <h2 class="su-q" tabindex="-1"></h2>
          <p>Your request is in. Keep an eye on your email.</p>
          <button type="button" class="su-btn">Done</button>
        </div></div>
      </div>`;
    document.body.append(box);

    const slides = [...box.querySelectorAll('.su-slide')];
    const track = box.querySelector('.su-track');
    const meter = box.querySelector('.su-meter');
    const thanks = box.querySelector('.su-done .su-q');
    const field = i => slides[i].querySelector('input');
    let at = 0, sending = false;

    const go = i => {
      at = i;
      slides.forEach((s, n) => { s.classList.toggle('on', n === i); s.inert = n !== i; });
      track.style.transform = `translateX(${-100 * i}%)`;
      meter.firstElementChild.style.width = `${i / 3 * 100}%`;
      meter.setAttribute('aria-valuenow', i);
      (field(i) || thanks).focus({ preventScroll: true });
    };

    const problem = i => {
      const input = field(i), value = input.value.trim();
      if (i === 0 && !value) return 'Please add your first name.';
      if (i === 1 && (!value || !input.validity.valid)) return 'Please check your email address.';
      return '';
    };

    const send = async () => {
      const button = slides[2].querySelector('.su-btn'), error = slides[2].querySelector('.su-err');
      sending = true; button.disabled = true; button.textContent = 'Sending';
      const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 30000);
      try {
        const body = new URLSearchParams([0, 1, 2].map(i => [field(i).name, field(i).value.trim()]));
        const answer = await (await fetch(SHEET_URL, { method: 'POST', body, signal: stop.signal })).json();
        if (!answer.ok) throw new Error('not saved');
        thanks.textContent = `Thank you, ${field(0).value.trim()}`;
        go(3);
      } catch {
        error.textContent = "That didn't go through. Please try again.";
      } finally {
        clearTimeout(timer);
        sending = false; button.disabled = false; button.textContent = 'Send';
      }
    };

    slides.slice(0, 3).forEach((s, i) => {
      s.addEventListener('submit', e => {
        e.preventDefault();
        if (sending || at !== i) return;
        const message = problem(i);
        s.querySelector('.su-err').textContent = message;
        if (message) field(i).focus();
        else if (i < 2) go(i + 1);
        else send();
      });
      s.querySelector('.su-back')?.addEventListener('click', () => { if (!sending) go(i - 1); });
    });

    const shut = () => box.close();
    box.querySelector('.su-x').addEventListener('click', shut);
    box.querySelector('.su-done .su-btn').addEventListener('click', shut);
    box.addEventListener('close', () => { document.documentElement.style.overflow = ''; });

    buttons.forEach(b => b.addEventListener('click', e => {
      e.preventDefault();
      if (at === 3) slides.slice(0, 3).forEach(s => s.reset());
      slides.slice(0, 3).forEach(s => { s.querySelector('.su-err').textContent = ''; });
      document.documentElement.style.overflow = 'hidden';
      box.showModal();
      if (!sending) go(at === 3 ? 0 : at);
    }));
  }
}
