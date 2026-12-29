// A few notes from the Encouragement wall. The section stays hidden when there are none to show.
(async () => {
  const section = document.getElementById('homeNotes');
  let notes = [];
  try { if (SHEET_URL || PREVIEW) notes = await loadNotes(); } catch { if (TESTING) notes = SAMPLE_NOTES; }
  notes = notes.filter(n => n.message.length <= 110).slice(0, 3);
  if (!notes.length) return;
  section.querySelector('.few').replaceChildren(...notes.map(n => {
    const slip = document.createElement('li'), text = document.createElement('span'), from = document.createElement('small');
    slip.className = 'slip';
    text.textContent = n.message;
    from.textContent = n.name || 'Anonymous';
    slip.append(text, from);
    return slip;
  }));
  section.hidden = false;
})();
