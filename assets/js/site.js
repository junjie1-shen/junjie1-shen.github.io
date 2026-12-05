/*
 * Small behaviours of the page shell.
 *
 * 1. Light and dark. The page follows the device's setting. The sun / moon button overrides it,
 *    and the override is kept in the browser only for as long as it differs from the device: as
 *    soon as the two agree again the page goes back to following the device, also when the
 *    device switches at dusk. (The first paint is set by the small script in the page's head.)
 *    A switch changes every part of the page in the same frame, and where the browser can, the
 *    new look sweeps in: night from the top left corner to the bottom right, day back the other
 *    way (base.css, theme-wipe).
 * 2. The folded menu of narrow windows closes when one of its links is used.
 * 3. "Cite" shows a publication's BibTeX entry in a dialog, with a button to copy it.
 */
(function () {
  'use strict';

  // ── 1. Light and dark ──────────────────────────────────────────────────────────────────
  var KEY = 'color-theme', root = document.documentElement;
  var device = window.matchMedia('(prefers-color-scheme: dark)');
  var still = window.matchMedia('(prefers-reduced-motion: reduce)');
  function stored() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function keep(value) { try { value ? localStorage.setItem(KEY, value) : localStorage.removeItem(KEY); } catch (e) {} }
  function wanted() {
    var s = stored();
    if (s && (s === 'dark') === device.matches) { keep(null); s = null; }
    return s ? s === 'dark' : device.matches;
  }
  // The switch itself, in one frame: the hover fades stay off (class theme-switching) until the
  // new colours are in.
  function set(dark) {
    root.classList.add('theme-switching');
    root.classList.toggle('dark', dark);
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { root.classList.remove('theme-switching'); });
    });
  }
  // The background picture of the other mode is hidden, so the browser has not loaded it yet. It
  // is fetched ahead, to be there when the new look sweeps in.
  var backgrounds = null;
  function loadBackgrounds() {
    if (!backgrounds) {
      backgrounds = Promise.all(Array.prototype.map.call(document.querySelectorAll('.site-bg'), function (el) {
        var url = (/url\(["']?([^"')]+)/.exec(el.style.backgroundImage) || [])[1];
        if (!url) return null;
        var img = new Image();
        img.src = url;
        return img.decode ? img.decode().catch(function () {}) : null;
      }));
    }
    return backgrounds;
  }
  // The sweep. The new look shows through a picture of its edge (base.css, theme-wipe) that slides
  // diagonally across the page in SWEEP_MS, speeding up and then slowing down. The picture is drawn
  // for the window's size at 1/SCALE of its resolution (the edge is soft anyway): fully covering
  // up to a wavy line, then fading out evenly (as a plain gradient would) over SOFT of the page's
  // extent across the edge. The waves are low, WAVE_A of that extent either way, and WAVE_L long,
  // with a smaller wave over them so that they do not look machine-made. Night comes from the top
  // left corner; for day the picture is turned round and slides back from the bottom right.
  var SWEEP_MS = 1500, EASE = 'cubic-bezier(0.45, 0, 0.55, 1)', WAIT_MS = 400;
  var SCALE = 8, SOFT = 0.25, WAVE_A = 0.02, WAVE_L = 0.25;
  var sweep = !!(document.startViewTransition && root.animate && window.URL && URL.createObjectURL);
  var edge = null;
  function blobUrl(canvas) {
    return new Promise(function (resolve, reject) {
      canvas.toBlob(function (blob) {
        if (!blob) { reject(); return; }
        var url = URL.createObjectURL(blob), img = new Image();
        img.src = url;
        (img.decode ? img.decode() : Promise.resolve()).then(function () { resolve(url); }, function () { resolve(url); });
      });
    });
  }
  function drawEdge(W, H) {
    var R2 = Math.SQRT2, S = (W + H) / R2;                 // the page's extent across the edge
    var band = SOFT * S, A = WAVE_A * S, L = WAVE_L * S;
    var reach = band / 2 + 1.35 * A;                         // the edge's reach either side of its middle
    var d0 = -((W + H) / 2 + R2 * reach);                    // the picture's start, along both axes
    var cw = Math.ceil((W - d0) / SCALE), ch = Math.ceil((H - d0) / SCALE), mid = S + reach;
    var night = document.createElement('canvas'), day = document.createElement('canvas');
    night.width = day.width = cw; night.height = day.height = ch;
    var gn = night.getContext('2d'), gd = day.getContext('2d');
    var pn = gn.createImageData(cw, ch), pd = gd.createImageData(cw, ch);
    for (var j = 0; j < ch; j++) {
      for (var i = 0; i < cw; i++) {
        var x = (i + 0.5) * SCALE, y = (j + 0.5) * SCALE, s = (x + y) / R2, t = (x - y) / R2;
        var line = mid + A * (Math.sin(2 * Math.PI * t / L) + 0.35 * Math.sin(2 * Math.PI * t / (0.47 * L) + 1.7));
        var u = (s - line) / band + 0.5, a = u <= 0 ? 255 : u >= 1 ? 0 : Math.round(255 * (1 - u));
        pn.data[(j * cw + i) * 4 + 3] = a;                                   // black, this much cover
        pd.data[((ch - 1 - j) * cw + (cw - 1 - i)) * 4 + 3] = a;             // the same, turned round
      }
    }
    gn.putImageData(pn, 0, 0);
    gd.putImageData(pd, 0, 0);
    var Wi = cw * SCALE, Hi = ch * SCALE;
    return {
      key: W + 'x' + H, size: Wi + 'px ' + Hi + 'px',
      night: { url: blobUrl(night), from: [d0, d0], to: [0, 0] },
      day: { url: blobUrl(day), from: [W - Wi - d0, H - Hi - d0], to: [W - Wi, H - Hi] }
    };
  }
  function edgeFor(W, H) {
    if (!edge || edge.key !== W + 'x' + H) {
      if (edge) [edge.night, edge.day].forEach(function (p) { p.url.then(function (u) { URL.revokeObjectURL(u); }, function () {}); });
      edge = drawEdge(W, H);
    }
    return edge;
  }
  // With the sweep where the browser has View Transitions and the visitor has not asked for less
  // motion; otherwise at once. A click waits at most WAIT_MS for the other background picture.
  // One sweep at a time: from the click until the sweep has ended the switch is busy, and what asks
  // for a switch meanwhile (the button again, the device at dusk) is done once it has ended.
  var busy = false, behind = false;
  function show(dark) {
    if (busy) { behind = true; return; }
    if (root.classList.contains('dark') === dark) return;
    if (!sweep || still.matches || document.hidden) { set(dark); return; }
    busy = true;
    var e = edgeFor(window.innerWidth, window.innerHeight), way = dark ? e.night : e.day;
    var wait = new Promise(function (r) { setTimeout(r, WAIT_MS); });
    Promise.all([way.url, Promise.race([loadBackgrounds(), wait])]).then(function (got) {
      var at = function (p) { return p[0] + 'px ' + p[1] + 'px'; };
      root.style.setProperty('--theme-wave', 'url("' + got[0] + '")');
      root.style.setProperty('--theme-wave-size', e.size);
      root.style.setProperty('--theme-wave-at', at(way.from));
      root.classList.add('theme-wipe');
      var t = running = document.startViewTransition(function () { set(dark); });
      t.ready.then(function () {
        moving = root.animate({ maskPosition: [at(way.from), at(way.to)], webkitMaskPosition: [at(way.from), at(way.to)] },
          { duration: SWEEP_MS, easing: EASE, fill: 'both', pseudoElement: '::view-transition-new(root)' });
        if (rushed) rush();
      }, function () {});
      t.finished.then(ended, ended);
    }, function () { set(dark); ended(); });
  }
  function ended() {
    if (moving) moving.cancel();                 // a finished one would hold the next sweep's edge
    running = moving = pressedAt = null;
    rushed = busy = false;
    root.classList.remove('theme-wipe');
    ['--theme-wave', '--theme-wave-size', '--theme-wave-at'].forEach(function (p) { root.style.removeProperty(p); });
    var q = queued, again = behind;
    queued = null;
    behind = false;
    requestAnimationFrame(function () {
      if (q) replay(q);
      if (again) show(wanted());
    });
  }
  // While the sweep runs, the old look is a still picture over the page: the page cannot move under
  // it, and the browser lets nothing on it be hit (a click or a wheel turn lands on the root). So a
  // click, a wheel turn, a key that moves the page, or a press makes the sweep finish quickly (in
  // FINISH_MS, gliding on, not cut off); once it has, the click, wheel turn or key is done on the
  // page (the last one, if there were several): a click or wheel turn on what lies under the pointer.
  var FINISH_MS = 300, MOVE_KEYS = /^(Arrow(Up|Down)|Page(Up|Down)| |Home|End)$/;
  var running = null, moving = null, rushed = false, queued = null;
  function rush() {
    rushed = true;
    if (!moving) return;                                               // not started yet: on start
    var rate = moving.playbackRate || 1, left = (SWEEP_MS - (moving.currentTime || 0)) / rate;
    if (left > FINISH_MS) moving.updatePlaybackRate(rate * left / FINISH_MS);
  }
  function replay(q) {
    if (q.key) {
      if (document.contains(q.target)) q.target.dispatchEvent(new KeyboardEvent('keydown', { key: q.key, shiftKey: q.shift, bubbles: true, cancelable: true }));
      return;
    }
    var el = document.elementFromPoint(q.x, q.y);
    while (el && !(el instanceof HTMLElement)) el = el.parentElement;   // an icon's drawing: its holder
    if (!el || el === root) return;
    if (q.type === 'click') el.click();
    else el.dispatchEvent(new WheelEvent('wheel', { deltaX: q.dx, deltaY: q.dy, deltaMode: q.mode, clientX: q.x, clientY: q.y, bubbles: true, cancelable: true }));
  }
  var pressedAt = null;                                                // where a press began, mid-sweep
  function hold(e) {
    if (!running) return;
    if (e.type === 'keydown') {
      var t = e.target;
      if (!MOVE_KEYS.test(e.key) || e.altKey || e.ctrlKey || e.metaKey ||
          (t.closest && t.closest('input, select, textarea, [contenteditable]'))) return;
      queued = { key: e.key, shift: e.shiftKey, target: t };
    } else {
      if (e.target !== root) return;
      if (e.type === 'pointerdown') pressedAt = [e.clientX, e.clientY];
      // A click is kept for later only if the press did not move (a drag must not open a link).
      var still = !pressedAt || Math.abs(e.clientX - pressedAt[0]) + Math.abs(e.clientY - pressedAt[1]) < 10;
      if (e.type === 'wheel' || (e.type === 'click' && still)) {
        queued = { type: e.type, x: e.clientX, y: e.clientY, dx: e.deltaX, dy: e.deltaY, mode: e.deltaMode };
      }
    }
    if (e.type !== 'pointerdown') { e.preventDefault(); e.stopPropagation(); }
    rush();
  }
  document.addEventListener('click', hold, true);
  window.addEventListener('wheel', hold, { capture: true, passive: false });
  document.addEventListener('pointerdown', hold, true);
  document.addEventListener('keydown', hold, true);
  root.classList.toggle('dark', wanted());
  device.addEventListener('change', function () { show(wanted()); });
  document.addEventListener('click', function (e) {
    if (!(e.target.closest && e.target.closest('.theme-toggle'))) return;
    if (busy) {                                  // a sweep is on its way: it hurries, this click follows
      queued = { type: 'click', x: e.clientX, y: e.clientY };
      rush();
      return;
    }
    keep(root.classList.contains('dark') ? 'light' : 'dark');
    show(wanted());
  });
  // Both made ahead, a moment after the page has loaded.
  window.addEventListener('load', function () {
    setTimeout(function () {
      loadBackgrounds();
      if (sweep) edgeFor(window.innerWidth, window.innerHeight);
    }, 1000);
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
