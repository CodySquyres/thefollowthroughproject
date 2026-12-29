// The name in Home's header shows only while the big logo is out of view, above the page or behind the header.
{
  const name = document.getElementById('siteName');
  new IntersectionObserver(([logo]) => name.classList.toggle('on', !logo.isIntersecting), {
    rootMargin: `-${document.querySelector('header').offsetHeight}px 0px 0px`
  }).observe(document.querySelector('.hero img'));
}
