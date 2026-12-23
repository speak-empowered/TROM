const header = document.querySelector('.header');
const toggle = header?.querySelector('.nav-toggle');
const nav = header?.querySelector('.nav');
if (header && toggle && nav) {
  const mobile = matchMedia('(max-width: 900px)');
  function close() { toggle.setAttribute('aria-expanded', 'false'); }
  toggle.hidden = false;
  header.dataset.menuReady = 'true';
  toggle.addEventListener('click', () => toggle.setAttribute('aria-expanded', String(toggle.getAttribute('aria-expanded') !== 'true')));
  nav.addEventListener('click', event => { if (event.target.closest('a')) close(); });
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') { close(); toggle.focus(); } });
  document.addEventListener('click', event => { if (!header.contains(event.target)) close(); });
  mobile.addEventListener('change', close);
  const measure = () => document.documentElement.style.setProperty('--header-offset', `${header.offsetHeight + 24}px`);
  new ResizeObserver(measure).observe(header);
  measure();
}
