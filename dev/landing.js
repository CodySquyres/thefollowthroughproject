// The invite form on the one-page public site. Saves to the same Sheet as the full site's form (SHEET_URL is in slides.js).
(() => {
  const form = document.getElementById('invite'), error = document.getElementById('error');
  const { name, email } = form.elements, button = form.querySelector('button');
  let sending = false;

  const stopAt = (field, message) => { error.textContent = message; field.setAttribute('aria-invalid', 'true'); field.focus(); };
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (sending) return;
    error.textContent = '';
    name.removeAttribute('aria-invalid'); email.removeAttribute('aria-invalid');
    const first = name.value.trim();
    if (!first) return stopAt(name, 'Please add your first name.');
    if (!email.value.trim() || !email.validity.valid) return stopAt(email, 'Please check your email address.');

    sending = button.disabled = true;
    button.textContent = 'Sending';
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 30000);
    try {
      const body = new URLSearchParams({ type: 'signup', name: first, email: email.value.trim() });
      const answer = await (await fetch(SHEET_URL, { method: 'POST', body, signal: stop.signal })).json();
      if (!answer.ok) throw new Error('not saved');
      const title = document.createElement('h2'), next = document.createElement('p');
      title.textContent = `Thank you, ${first}`;
      title.tabIndex = -1;
      next.textContent = 'Your request is in. Keep an eye on your email.';
      document.getElementById('ask').replaceChildren(title, next);
      title.focus();
    } catch {
      error.textContent = "That didn't go through. Please try again.";
      button.disabled = false;
      button.textContent = 'Request your invite';
    } finally {
      clearTimeout(timer);
      sending = false;
    }
  });
})();
