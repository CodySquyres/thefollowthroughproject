{
  const menu = document.getElementById('menu');
  const shut = () => {
    if (!menu.open || menu.classList.contains('closing')) return;
    const done = () => { menu.classList.remove('closing'); menu.close(); };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return done();
    menu.classList.add('closing');
    setTimeout(done, 290);
  };
  document.getElementById('menuOpen').addEventListener('click', () => menu.showModal());
  document.getElementById('menuClose').addEventListener('click', shut);
  menu.addEventListener('cancel', e => { e.preventDefault(); shut(); });
  // Coming back with the browser's Back button should show the page, not the menu.
  addEventListener('pagehide', () => menu.close());
}
