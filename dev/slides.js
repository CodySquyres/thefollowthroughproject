// The Google Apps Script web app link (it ends in /exec). Every build with this link saves to the same Sheet. See backend/signup-sheet.gs.
// While empty: on the live site the forms stay closed; on /dev/ and /test/ they open as a preview that saves nothing.
const SHEET_URL = "https://script.google.com/macros/s/AKfycbzLxj5KGdyL7hh15EvKFkiq4YOyVTNK0h_6wvvr9Nsmb7eBuYRUA29T9g234EOVuHwErg/exec";

const SITE = new URL('.', document.currentScript.src);
const TESTING = /\/(dev|test)\/$/.test(SITE.pathname);
const PREVIEW = !SHEET_URL && TESTING;

// A form that asks one question per slide, full screen or as a small window. Returns a function that opens it.
function slideForm({ label, type, small, questions, thanks, after }) {
  const last = questions.length;
  const box = document.createElement('dialog');
  box.className = small ? 'su su-win' : 'su';
  box.setAttribute('aria-label', label);
  const slide = (q, i) => {
    const id = `su-${type}-${q.name}`;
    const input = q.long
      ? `<textarea id="${id}" name="${q.name}" maxlength="${q.max}"></textarea><p class="su-count" aria-hidden="true"></p>`
      : `<input id="${id}" name="${q.name}" type="${q.email ? 'email' : 'text'}" maxlength="${q.max}" autocomplete="${q.fill || 'off'}"${q.tidy ? ' autocapitalize="none" autocorrect="off" spellcheck="false"' : ''} enterkeyhint="${i === last - 1 ? 'send' : 'next'}">`;
    return `
      <form class="su-slide" novalidate><div class="su-in">
        <label class="su-q" for="${id}">${q.ask}${q.missing ? '' : `<small>${q.hint || 'Optional'}</small>`}</label>
        ${input}
        <p class="su-err" role="alert"></p>
        <div class="su-row"><button class="su-btn">${i === last - 1 ? 'Send' : 'Next'}</button>${i ? '<button type="button" class="su-back">Back</button>' : ''}</div>
      </div></form>`;
  };
  box.innerHTML = `
    <div class="su-top">
      ${small ? `<p class="su-name">${label}</p>` : ''}
      <div class="su-meter" role="progressbar" aria-label="Progress" aria-valuemin="0" aria-valuemax="${last}"><i></i></div>
      <button type="button" class="su-x" aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 5l14 14M19 5L5 19"/></svg></button>
    </div>
    <div class="su-track">
      ${questions.map(slide).join('')}
      <div class="su-slide su-done"><div class="su-in">
        <img src="${new URL('seal-phoenix.png', SITE)}" alt="">
        <h2 class="su-q" tabindex="-1"></h2>
        <p>${PREVIEW ? 'Preview only. Nothing was saved.' : after}</p>
        <button type="button" class="su-btn">Done</button>
      </div></div>
    </div>`;
  document.body.append(box);

  const slides = [...box.querySelectorAll('.su-slide')];
  const forms = slides.slice(0, last);
  const track = box.querySelector('.su-track');
  const meter = box.querySelector('.su-meter');
  const title = box.querySelector('.su-done .su-q');
  const fields = forms.map(f => f.querySelector('input, textarea'));
  let at = 0, sending = false;

  const count = () => fields.forEach((f, i) => {
    if (questions[i].long) forms[i].querySelector('.su-count').textContent = `${f.value.length} / ${questions[i].max}`;
  });
  const go = i => {
    at = i;
    slides.forEach((s, n) => { s.classList.toggle('on', n === i); s.inert = n !== i; });
    track.style.transform = `translateX(${-100 * i}%)`;
    meter.firstElementChild.style.width = `${i / last * 100}%`;
    meter.setAttribute('aria-valuenow', i);
    (fields[i] || title).focus({ preventScroll: true });
  };
  const problem = i => {
    const { missing, tidy, wrong } = questions[i];
    if (tidy && fields[i].value.trim() && !tidy(fields[i].value)) return wrong;
    return missing && (!fields[i].value.trim() || !fields[i].validity.valid) ? missing : '';
  };
  const send = async () => {
    const button = forms[last - 1].querySelector('.su-btn'), error = forms[last - 1].querySelector('.su-err');
    const answers = Object.fromEntries(fields.map((f, i) => [f.name, questions[i].tidy ? questions[i].tidy(f.value) : f.value.trim()]));
    sending = true; button.disabled = true; button.textContent = 'Sending';
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 30000);
    try {
      if (!PREVIEW) {
        const body = new URLSearchParams({ type, ...answers });
        const answer = await (await fetch(SHEET_URL, { method: 'POST', body, signal: stop.signal })).json();
        if (!answer.ok) throw new Error('not saved');
      }
      title.textContent = thanks(answers);
      go(last);
    } catch {
      error.textContent = "That didn't go through. Please try again.";
    } finally {
      clearTimeout(timer);
      sending = false; button.disabled = false; button.textContent = 'Send';
    }
  };

  forms.forEach((form, i) => {
    form.addEventListener('submit', e => {
      e.preventDefault();
      if (sending || at !== i) return;
      const message = problem(i);
      form.querySelector('.su-err').textContent = message;
      if (message) fields[i].focus();
      else if (i < last - 1) go(i + 1);
      else send();
    });
    form.addEventListener('input', count);
    form.querySelector('.su-back')?.addEventListener('click', () => { if (!sending) go(i - 1); });
  });
  box.querySelector('.su-x').addEventListener('click', () => box.close());
  box.querySelector('.su-done .su-btn').addEventListener('click', () => box.close());

  // A phone's keyboard covers the page without resizing it, so the window follows the part that is still in view.
  const view = window.visualViewport;
  const fit = () => {
    if (!small || !view || view.scale > 1.01) return;
    box.style.setProperty('--see', `${view.height}px`);
    box.style.setProperty('--from', `${view.offsetTop}px`);
    box.classList.toggle('tight', view.height < 480);
  };
  view?.addEventListener('resize', fit);
  view?.addEventListener('scroll', fit);

  return () => {
    if (at === last) forms.forEach(f => f.reset());
    forms.forEach(f => { f.querySelector('.su-err').textContent = ''; });
    count();
    fit();
    box.showModal();
    if (!sending) go(at === last ? 0 : at);
  };
}
