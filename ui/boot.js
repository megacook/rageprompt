/* The opening: the logo loses its temper once, then gets out of the way. Once per visit, and any key or click skips it. */
(() => {
  const root = document.documentElement;
  try { if (sessionStorage.opened || matchMedia('(prefers-reduced-motion: reduce)').matches) return; sessionStorage.opened = 1; } catch { return; }
  root.classList.add('boot');
  const end = () => { if (root.classList.contains('booted')) return; root.classList.add('booted'); setTimeout(() => { root.classList.remove('boot', 'booted'); document.getElementById('boot')?.remove(); }, 420); };
  addEventListener('pointerdown', end, { once: true }); addEventListener('keydown', end, { once: true }); setTimeout(end, 1900);
})();
