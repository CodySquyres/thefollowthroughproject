// The social icons and email in the footer and the menu. Paste each full profile link between its quotes.
// An icon with no link yet shows only on dev, where it does nothing. Tester and live leave it out.
{
  const EMAIL = 'thefollowthroughproject@gmail.com';
  const SOCIAL = {
    Instagram: 'https://www.instagram.com/thefollowthroughproject',
    TikTok: 'https://www.tiktok.com/@thefollowthroughproject',
    Facebook: 'https://www.facebook.com/profile.php?id=61555331112846'
  };

  const ICONS = {
    Instagram: '<g fill="none" stroke="currentColor" stroke-width="2"><rect x="2.5" y="2.5" width="19" height="19" rx="5.5"/><circle cx="12" cy="12" r="4.4"/></g><circle cx="17.3" cy="6.7" r="1.3"/>',
    TikTok: '<path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z"/>',
    Facebook: '<path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14C17.174 2.097 15.943 2 14.643 2 11.928 2 10 3.657 10 6.7v2.8H7v4h3V22h4z"/>'
  };
  const onDev = location.pathname.includes('/dev/');

  const icons = () => {
    const row = document.createElement('div');
    row.className = 'social';
    for (const [name, link] of Object.entries(SOCIAL)) {
      if (!link && !onDev) continue;
      const a = document.createElement('a');
      if (link) { a.href = link; a.target = '_blank'; a.rel = 'noopener noreferrer'; }
      a.setAttribute('role', 'link');
      a.setAttribute('aria-label', link ? `${name}, opens in a new tab` : `${name}, link not added yet`);
      if (!link) a.setAttribute('aria-disabled', 'true');
      a.innerHTML = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${ICONS[name]}</svg>`;
      row.append(a);
    }
    return row;
  };

  const email = () => {
    const mail = document.createElement('p'), address = document.createElement('a');
    mail.className = 'mail';
    address.href = `mailto:${EMAIL}`;
    address.textContent = EMAIL;
    mail.append(address);
    return mail;
  };

  const nav = document.querySelector('.menu nav');
  if (nav) {
    const more = document.createElement('div');
    more.className = 'menu-more';
    more.append(icons(), email());
    nav.append(more);
  }

  const logo = document.querySelector('footer img');
  if (logo) {
    logo.after(icons());
    const box = logo.parentElement, version = box.querySelector('.ver');
    version ? version.before(email()) : box.append(email());
  }
}
