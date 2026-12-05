/*
 * Small behaviours of the page shell.
 *
 * 1. Light and dark. The page follows the device's setting. The sun / moon button overrides it,
 *    and the override is kept in the browser only for as long as it differs from the device: as
 *    soon as the two agree again the page goes back to following the device, also when the
 *    device switches at dusk. (The first paint is set by the small script in the page's head.)
 * 2. The folded menu of narrow windows closes when one of its links is used.
 * 3. "Cite" shows a publication's BibTeX entry in a dialog, with a button to copy it.
 */
(function () {
  'use strict';

  // ── 1. Light and dark ──────────────────────────────────────────────────────────────────
  var KEY = 'color-theme', root = document.documentElement;
  var device = window.matchMedia('(prefers-color-scheme: dark)');
  function stored() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function keep(value) { try { value ? localStorage.setItem(KEY, value) : localStorage.removeItem(KEY); } catch (e) {} }
  function sync() {
    var s = stored();
    if (s && (s === 'dark') === device.matches) { keep(null); s = null; }
    root.classList.toggle('dark', s ? s === 'dark' : device.matches);
  }
  sync();
  device.addEventListener('change', sync);
  document.addEventListener('click', function (e) {
    if (!(e.target.closest && e.target.closest('.theme-toggle'))) return;
    keep(root.classList.contains('dark') ? 'light' : 'dark');
    sync();
  });

  // ── 2. Folded menu ─────────────────────────────────────────────────────────────────────
  document.addEventListener('click', function (e) {
    if (!(e.target.closest && e.target.closest('#nav-menu a'))) return;
    var box = document.getElementById('nav-toggle');
    if (box) box.checked = false;
  });

  // ── 3. Cite ────────────────────────────────────────────────────────────────────────────
  var dialog = null;
  function citeDialog() {
    if (dialog) return dialog;
    dialog = document.createElement('dialog');
    dialog.className = 'cite-dialog';
    dialog.innerHTML = '<h2>Cite</h2><pre></pre><p><button type="button" data-copy>Copy</button><button type="button" data-close>Close</button></p>';
    document.body.appendChild(dialog);
    dialog.addEventListener('click', function (e) {
      if (e.target === dialog || e.target.hasAttribute('data-close')) dialog.close();
      if (e.target.hasAttribute('data-copy') && navigator.clipboard) {
        navigator.clipboard.writeText(dialog.querySelector('pre').textContent).then(function () {
          e.target.textContent = 'Copied';
          setTimeout(function () { e.target.textContent = 'Copy'; }, 1500);
        });
      }
    });
    return dialog;
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-bibtex]');
    if (!b) return;
    var d = citeDialog();
    d.querySelector('pre').textContent = b.getAttribute('data-bibtex').trim();
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
  });
})();
