// Counts down to the first meeting: Monday, Jan 25, 2027, 7 PM Pacific.
(() => {
  const START = Date.parse('2027-01-25T19:00:00-08:00'), HOUR = 3600000;
  const block = document.getElementById('countdown'), clock = document.getElementById('clock');
  const cells = [...clock.querySelectorAll('b')];

  const local = zone => new Intl.DateTimeFormat('en-US', {
    weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: zone
  }).format(START).replace(':00', '');
  if (local() !== local('America/Los_Angeles')) document.getElementById('yourTime').textContent = `Your time: ${local()}`;

  const tick = () => {
    const left = START - Date.now();
    if (left <= -HOUR) { block.hidden = true; return; } // the first call is over
    if (left <= 0) {
      clock.hidden = document.getElementById('cal').hidden = true;
      document.getElementById('countTitle').textContent = 'The first meeting is happening now';
    } else {
      const s = Math.ceil(left / 1000);
      [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60].forEach((n, i) => {
        const text = i ? String(n).padStart(2, '0') : String(n);
        if (cells[i].textContent !== text) cells[i].textContent = text;
      });
      clock.hidden = false;
    }
    setTimeout(tick, 1000 - Date.now() % 1000);
  };
  tick();
})();
