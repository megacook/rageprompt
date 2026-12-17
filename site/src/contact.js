// Contact form. Diagnostics from the app arrive in the URL fragment (#d=base64 JSON), which browsers never send to a server.
// This runs before the visit counter loads and removes the fragment from the address, so analytics never sees it.
(function () {
  var diag = '';
  var m = /(?:^#|&)d=([^&]+)/.exec(location.hash);
  if (m) {
    try {
      var b = decodeURIComponent(m[1]).replace(/-/g, '+').replace(/_/g, '/');
      var txt = decodeURIComponent(escape(atob(b)));
      var o = JSON.parse(txt);
      diag = JSON.stringify(o, null, 2).slice(0, 20000);
    } catch (e) { diag = ''; }
  }
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  var q = new URLSearchParams(location.search);
  document.addEventListener('DOMContentLoaded', function () {
    var f = document.getElementById('contact'); if (!f) return;
    var type = q.get('type');
    if (['bug', 'question', 'idea'].indexOf(type) > -1) f.elements.type.value = type;
    var box = document.getElementById('diag-wrap'), pre = document.getElementById('diag'), tick = document.getElementById('diag-on');
    if (diag) { box.hidden = false; pre.textContent = diag; }
    var exp = document.getElementById('expected-wrap');
    function sync() { exp.hidden = f.elements.type.value !== 'bug'; }
    [].forEach.call(f.elements.type, function (r) { r.addEventListener('change', sync); }); sync();
    document.querySelectorAll('[data-pick]').forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); f.elements.type.value = a.dataset.pick; sync(); f.scrollIntoView({ behavior: 'smooth' }); setTimeout(function () { f.elements.email.focus(); }, 300); }); });
    var note = document.getElementById('contact-note'), btn = f.querySelector('button[type=submit]');
    f.addEventListener('submit', async function (e) {
      e.preventDefault();
      if (!f.reportValidity()) return;
      btn.disabled = true; note.textContent = 'Sending…';
      var body = { email: f.elements.email.value, type: f.elements.type.value, subject: f.elements.subject.value, message: f.elements.message.value,
        expected: f.elements.type.value === 'bug' ? f.elements.expected.value : '', diagnostics: diag && tick.checked ? diag : '', website: f.elements.website.value, t: Math.round(performance.now()), from: q.get('from') === 'app' ? 'app' : 'site' };
      var mail = ' You can also email us at <a href="mailto:help@rageprompt.si">help@rageprompt.si</a>.';
      var msg = { 503: 'The form isn’t open yet. Please email us at <a href="mailto:help@rageprompt.si">help@rageprompt.si</a> instead.', 429: 'That’s a lot of messages in a short time. Please try again in an hour.' + mail };
      try {
        var r = await fetch('/api/report', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        var j = {}; try { j = await r.json(); } catch (x) {}
        if (r.ok) { f.hidden = true; var done = document.getElementById('contact-done'); done.hidden = false; done.querySelector('.ref').textContent = j.ticket ? 'Your reference is ' + j.ticket + '.' : ''; done.focus(); return; }
        note.innerHTML = msg[r.status] || (j.error === 'email' ? 'That email address doesn’t look right.' : j.error === 'empty' ? 'Please add a subject and what happened.' : 'That didn’t send. Please try again.' + mail);
      } catch (x) { note.innerHTML = 'That didn’t send. Check your connection and try again.' + mail; }
      btn.disabled = false;
    });
  });
})();
