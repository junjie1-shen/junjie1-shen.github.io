/*
 * One block per screen (assets/css/site.css) makes the page body the thing that scrolls, not the
 * window. This script does what follows from that, in any window at least 560 px high:
 *
 *   - the body gets the keyboard focus on load, so that the arrow keys, Page Down and the space
 *     bar scroll it;
 *   - a link to a place on the same page (the menu: /#research, /#model, /#papers; the [1] in the
 *     model) brings its target into view in the body;
 *   - at the end of a block, one turn of the wheel (or a key) brings in the next block. Inside a
 *     block taller than the body the scroll is the browser's own until the block's end;
 *   - pressing the mouse on the page and dragging up or down moves the page with the hand and,
 *     on release, goes straight to the next or the previous block, wherever in the current block
 *     the drag began;
 *   - every move from block to block is one glide of GLIDE_MS that speeds up, then slows down.
 */
(function () {
  var body = document.querySelector('.page-body');
  var wide = window.matchMedia('(min-height: 560px)');
  if (!body) return;

  var GLIDE_MS = 900;          // from one block to the next
  var RETURN_MS = 450;         // back to where a short drag began
  var DRAG_START = 10;         // px of vertical movement before a press becomes a drag
  var DRAG_FOLLOW = 0.9;       // how much of the hand's movement the page follows

  var blocks = Array.prototype.slice.call(body.querySelectorAll(':scope > section.home-block'));
  var paged = function () { return wide.matches && blocks.length > 1; };

  // ── The glide ─────────────────────────────────────────────────────────────────────────
  // It speeds up over the first half and slows down over the second (ease in and out, cubic).
  // While it runs the body's snapping is off (class is-paging), or the browser would pull
  // against it.
  function ease(x) { return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
  var frame = 0;
  function stop() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    body.classList.remove('is-paging');
  }
  function glide(to, ms) {
    stop();
    to = Math.max(0, Math.min(to, body.scrollHeight - body.clientHeight));
    var from = body.scrollTop, t0 = performance.now(), d = ms || GLIDE_MS;
    if (Math.abs(to - from) < 1) return;
    body.classList.add('is-paging');
    (function step(now) {
      var x = Math.min(1, (now - t0) / d);
      body.scrollTop = from + (to - from) * ease(x);
      if (x < 1) frame = requestAnimationFrame(step); else stop();
    })(t0);
  }

  function current(top) {
    var mid = (top == null ? body.scrollTop : top) + body.clientHeight / 2, at = 0;
    blocks.forEach(function (s, i) { if (s.offsetTop <= mid) at = i; });
    return at;
  }

  // ── Wheel and keys ────────────────────────────────────────────────────────────────────
  function page(dir) {
    // true: handled here (the caller cancels the event); false: leave it to the browser
    if (!paged()) return false;
    if (frame) return true;
    var i = current(), s = blocks[i], top = body.scrollTop, bottom = top + body.clientHeight;
    if (dir > 0) {
      if (s.offsetTop + s.offsetHeight - bottom > 2) return false;      // more of this block below
      if (i === blocks.length - 1) return false;
      glide(blocks[i + 1].offsetTop);
    } else {
      if (top - s.offsetTop > 2) return false;                          // more of this block above
      if (i === 0) return false;
      var p = blocks[i - 1];                                            // arrive at the end of a tall block
      glide(Math.max(p.offsetTop, p.offsetTop + p.offsetHeight - body.clientHeight));
    }
    return true;
  }
  // A touchpad keeps sending wheel events for a second after the fingers have left. Those that
  // follow a page turn without a pause belong to the same gesture and are dropped.
  var lastWheel = 0, sameGesture = false;
  body.addEventListener('wheel', function (e) {
    if (e.ctrlKey || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
    var now = performance.now(), gap = now - lastWheel;
    lastWheel = now;
    if (sameGesture) {
      if (gap < 160 || frame) { e.preventDefault(); return; }
      sameGesture = false;
    }
    if (page(e.deltaY > 0 ? 1 : -1)) { e.preventDefault(); sameGesture = true; }
  }, { passive: false });
  body.addEventListener('keydown', function (e) {
    if (e.target !== body || e.altKey || e.ctrlKey || e.metaKey) return;
    var dir = { ArrowDown: 1, PageDown: 1, ' ': e.shiftKey ? -1 : 1, ArrowUp: -1, PageUp: -1 }[e.key];
    if (dir && page(dir)) e.preventDefault();
  });

  // ── Drag ──────────────────────────────────────────────────────────────────────────────
  // Mouse only (a touch screen scrolls by itself). Not from the controls of the model or its
  // chart, which have their own use for a press. A press that moves less than DRAG_START, or
  // mostly sideways (selecting a line of text), is not a drag.
  var NO_DRAG = 'input, select, textarea, button, label, [contenteditable], .fd-chart-wrap, .fd-legend, .fd-control, .fd-presets';
  var drag = null, justDragged = false;
  body.addEventListener('pointerdown', function (e) {
    if (!paged() || e.pointerType !== 'mouse' || e.button !== 0) return;
    if (e.target.closest && e.target.closest(NO_DRAG)) return;
    drag = { x: e.clientX, y: e.clientY, top: body.scrollTop, on: false };
  });
  window.addEventListener('pointermove', function (e) {
    if (!drag) return;
    var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.on) {
      if (Math.abs(dy) < DRAG_START || Math.abs(dy) < 1.2 * Math.abs(dx)) return;
      drag.on = true;
      stop();
      body.classList.add('is-dragging');
      var sel = window.getSelection && window.getSelection();
      if (sel && sel.removeAllRanges) sel.removeAllRanges();
    }
    body.scrollTop = drag.top - dy * DRAG_FOLLOW;
    e.preventDefault();
  });
  function release(e) {
    if (!drag) return;
    var d = drag;
    drag = null;
    if (!d.on) return;
    body.classList.remove('is-dragging');
    justDragged = true;
    setTimeout(function () { justDragged = false; }, 0);
    var dy = e.clientY - d.y, need = Math.min(110, body.clientHeight * 0.12), i = current(d.top);
    if (dy < -need && i < blocks.length - 1) glide(blocks[i + 1].offsetTop);
    else if (dy > need && i > 0) glide(blocks[i - 1].offsetTop);
    else glide(d.top, RETURN_MS);
  }
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  // A drag that began on a card or an image must neither open the link nor pick the image up.
  document.addEventListener('click', function (e) {
    if (justDragged) { e.preventDefault(); e.stopPropagation(); }
  }, true);
  body.addEventListener('dragstart', function (e) { if (drag) e.preventDefault(); });

  // ── Links to a place on the page ──────────────────────────────────────────────────────
  function show(hash) {
    if (!wide.matches || !hash || hash.length < 2) return false;
    var target;
    try { target = document.getElementById(decodeURIComponent(hash.slice(1))); } catch (e) { return false; }
    if (!target || !body.contains(target)) return false;
    if (blocks.indexOf(target) >= 0) glide(target.offsetTop);
    else target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return true;
  }

  if (wide.matches) {
    body.setAttribute('tabindex', '-1');
    if (!location.hash) body.focus({ preventScroll: true });
  }
  window.addEventListener('hashchange', function () { show(location.hash); });
  document.addEventListener('click', function (e) {
    if (justDragged) return;
    var a = e.target.closest && e.target.closest('a[href*="#"]');
    if (!a || a.target === '_blank') return;
    var url;
    try { url = new URL(a.href, location.href); } catch (err) { return; }
    // Same page only: a link to another page loads it, and the browser scrolls on arrival.
    if (url.origin !== location.origin || url.pathname !== location.pathname) return;
    if (url.hash === '#top' || url.hash === '') { if (wide.matches) glide(0); return; }
    setTimeout(function () { show(url.hash); }, 0);
  });
})();
