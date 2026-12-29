{
  const buttons = document.querySelectorAll('.join, #join');
  const notes = document.querySelectorAll('.joinNote, #joinNote');

  // A small window that asks for a first name and an email. Returns a function that opens it.
  const inviteWindow = () => {
    const box = document.createElement('dialog');
    box.className = 'su ask-win';
    box.setAttribute('aria-labelledby', 'suTitle');
    box.innerHTML = `
      <div class="su-bar">
        <h2 id="suTitle">Request your invite</h2>
        <button type="button" class="su-x" aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 5l14 14M19 5L5 19"/></svg></button>
      </div>
      <div class="su-body">
        <form novalidate>
          <label for="suName">First name</label>
          <input id="suName" name="name" type="text" maxlength="80" autocomplete="given-name" enterkeyhint="next" aria-describedby="suError">
          <label for="suEmail">Email</label>
          <input id="suEmail" name="email" type="email" maxlength="254" autocomplete="email" enterkeyhint="send" aria-describedby="suError">
          <p class="su-err" id="suError" role="alert"></p>
          <button class="su-btn">Submit</button>
        </form>
        <div class="su-thanks" hidden>
          <img src="${new URL('seal-phoenix.png', SITE)}" alt="">
          <p class="su-hi" tabindex="-1"></p>
          <p>${PREVIEW ? 'Preview only. Nothing was saved.' : 'Your request is in. Keep an eye on your email.'}</p>
          <button type="button" class="su-btn">Done</button>
        </div>
      </div>`;
    document.body.append(box);

    const form = box.querySelector('form'), done = box.querySelector('.su-thanks'), hi = box.querySelector('.su-hi');
    const name = box.querySelector('#suName'), email = box.querySelector('#suEmail');
    const error = box.querySelector('.su-err'), submit = form.querySelector('.su-btn');
    let sending = false;

    const clear = () => { error.textContent = ''; [name, email].forEach(f => f.removeAttribute('aria-invalid')); };
    const stopAt = (field, message) => { error.textContent = message; field.setAttribute('aria-invalid', 'true'); field.focus(); };

    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (sending) return;
      clear();
      const first = name.value.trim(), address = email.value.trim();
      if (!first) return stopAt(name, 'Please add your first name.');
      if (!address || !email.validity.valid) return stopAt(email, 'Please check your email address.');
      sending = submit.disabled = true;
      submit.textContent = 'Sending';
      const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 30000);
      try {
        if (!PREVIEW) {
          const body = new URLSearchParams({ type: 'signup', name: first, email: address });
          const answer = await (await fetch(SHEET_URL, { method: 'POST', body, signal: stop.signal })).json();
          if (!answer.ok) throw new Error('not saved');
        }
        hi.textContent = `Thank you, ${first}`;
        form.hidden = true;
        done.hidden = false;
        hi.focus({ preventScroll: true });
      } catch {
        error.textContent = "That didn't go through. Please try again.";
      } finally {
        clearTimeout(timer);
        sending = submit.disabled = false;
        submit.textContent = 'Submit';
      }
    });
    box.querySelector('.su-x').addEventListener('click', () => box.close());
    done.querySelector('.su-btn').addEventListener('click', () => box.close());

    // A phone's keyboard covers the page without resizing it, so the window centers itself in the part still in view.
    const view = window.visualViewport;
    const fit = () => {
      if (!view || view.scale > 1.01) return;
      box.style.setProperty('--see', `${view.height}px`);
      box.style.setProperty('--from', `${view.offsetTop}px`);
      box.classList.toggle('tight', view.height < 420);
    };
    view?.addEventListener('resize', fit);
    view?.addEventListener('scroll', fit);

    return () => {
      if (box.open) return;
      if (!done.hidden) { form.reset(); form.hidden = false; done.hidden = true; }
      clear();
      fit();
      box.showModal();
      name.focus({ preventScroll: true });
    };
  };

  if (!SHEET_URL && !PREVIEW) {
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
    const open = inviteWindow();
    buttons.forEach(b => b.addEventListener('click', e => { e.preventDefault(); open(); }));
    // The Request an invite page opens the form right away.
    if (document.querySelector('[data-open]')) open();
  }
}
