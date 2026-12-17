// Download page tabs (only shipped once Windows is released): shows the visitor's own system first.
(() => {
  const tabs = [...document.querySelectorAll('.ostabs [role=tab]')];
  if (!tabs.length) return;
  const show = id => tabs.forEach(t => { const on = t.id === id; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; document.getElementById(t.getAttribute('aria-controls')).hidden = !on; });
  const ua = navigator.userAgentData?.platform || navigator.platform || navigator.userAgent;
  const fromHash = () => location.hash === '#windows' ? 'tab-win' : location.hash === '#mac' ? 'tab-mac' : '';
  show(fromHash() || (/^win|windows/i.test(ua) ? 'tab-win' : 'tab-mac'));
  addEventListener('hashchange', () => { const id = fromHash(); if (id) show(id); });
  const pick = id => { show(id); history.replaceState(null, '', id === 'tab-win' ? '#windows' : '#mac'); };
  document.documentElement.classList.add('ostabbed');
  tabs.forEach((t, i) => {
    t.onclick = () => pick(t.id);
    t.onkeydown = e => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { const n = tabs[(i + d + tabs.length) % tabs.length]; pick(n.id); n.focus(); } };
  });
})();
