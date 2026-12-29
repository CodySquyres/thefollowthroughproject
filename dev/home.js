// The name in Home's header follows the big logo: it fades in as the logo slides up behind the header, and out as it returns.
{
  const name = document.getElementById('siteName');
  const header = document.querySelector('header'), logo = document.querySelector('.hero img');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let waiting = false;

  const follow = () => {
    waiting = false;
    const { top, height } = logo.getBoundingClientRect();
    const hidden = height ? Math.min(1, Math.max(0, (header.getBoundingClientRect().bottom - top) / height)) : 0;
    name.style.opacity = still.matches ? Math.floor(hidden) : hidden * hidden * (3 - 2 * hidden);
  };
  const queue = () => { if (!waiting) { waiting = true; requestAnimationFrame(follow); } };

  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  addEventListener('load', queue);
  addEventListener('pageshow', queue);
  follow();
}
