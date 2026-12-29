{
  const buttons = document.querySelectorAll('.join, #join');
  const notes = document.querySelectorAll('.joinNote, #joinNote');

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
    const open = slideForm({
      label: 'Request your invite',
      type: 'signup',
      small: true,
      questions: [
        { name: 'name', ask: "What's your first name?", max: 80, fill: 'given-name', missing: 'Please add your first name.' },
        { name: 'email', ask: "What's your email?", max: 254, email: true, fill: 'email', missing: 'Please check your email address.' },
        { name: 'goal', ask: "What's one thing you want to follow through on?", max: 300 }
      ],
      thanks: a => `Thank you, ${a.name}`,
      after: 'Your request is in. Keep an eye on your email.'
    });
    buttons.forEach(b => b.addEventListener('click', e => { e.preventDefault(); open(); }));
    // The Request an invite page opens the form right away.
    if (document.querySelector('[data-open]')) open();
  }
}
