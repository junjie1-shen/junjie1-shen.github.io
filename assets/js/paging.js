/*
 * One block per screen (assets/css/site.css) makes the page body the thing that scrolls, not the
 * window. This script does what follows from that, in any window at least 560 px high:
 *
 *   - the body gets the keyboard focus on load, so that the arrow keys, Page Down and the space
 *     bar scroll it;
 *   - a link to a place on the same page (the menu: /#research, /#model, /#papers; the [1] in the
 *     model) brings its target into view in the body;
 *   - at the end of a block, one turn of the wheel (or a key) brings in the next block. Inside a
 *     block taller than the body the scroll is the browser's own, but it stops exactly at the
 *     block's end (left to itself the browser would run past the end, and the snapping would
 *     pull it back);
 *   - pressing the mouse on the page and dragging up or down moves the page with the hand and,
 *     on release, goes straight to the next or the previous block, wherever in the current block
 *     the drag began;
 *   - every move from block to block is one glide of GLIDE_MS that speeds up, then slows down.
 *     Going down a block comes in at its start, going up at its end (when it is taller than the
 *     body), so the part next to where the page came from is in view.
 */
(function () {
  var body = document.querySelector('.page-body');
  var wide = window.matchMedia('(min-height: 560px)');
  if (!body) return;

  var GLIDE_MS = 700;          // from one block to the next
  var EDGE_MS = 250;           // the last stretch of a tall block, to its very end
  var RETURN_MS = 450;         // back to where a short drag began
  var DRAG_START = 10;         // px of vertical movement before a press becomes a drag
  var DRAG_FOLLOW = 0.9;       // how much of the hand's movement the page follows

  var blocks = Array.prototype.slice.call(body.querySelectorAll(':scope > section.home-block'));
  var paged = function () { return wide.matches && blocks.length > 1; };
  function clamp(top) { return Math.max(0, Math.min(top, body.scrollHeight - body.clientHeight)); }

  // ── The glide ─────────────────────────────────────────────────────────────────────────
  // Evenly faster over the first ACCEL of the time, evenly slower over the rest: two parabolas
  // that meet at the same speed. The page is under way from the first frames, so a turn of the
  // wheel is answered at once (a cubic ease-in-out stood nearly still for its first quarter
  // second). While it runs the body's snapping is off (class is-paging), or the browser would
  // pull against it.
  var ACCEL = 0.4;
  function ease(x) { return x < ACCEL ? x * x / ACCEL : 1 - (1 - x) * (1 - x) / (1 - ACCEL); }
  var frame = 0;
  // Where the browser's own scroll is heading (see ahead below); forgotten when the page is moved
  // here.
  var heading = null;
  function stop() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    heading = null;
    body.classList.remove('is-paging');
  }
  function glide(to, ms) {
    stop();
    to = clamp(to);
    var from = body.scrollTop, t0 = performance.now(), d = ms || GLIDE_MS;
    if (Math.abs(to - from) < 1) return;
    body.classList.add('is-paging');
    (function step(now) {
      var x = Math.max(0, Math.min(1, (now - t0) / d));
      body.scrollTop = from + (to - from) * ease(x);
      if (x < 1) frame = requestAnimationFrame(step); else stop();
    })(t0);
  }

  function current(top) {
    var mid = (top == null ? body.scrollTop : top) + body.clientHeight / 2, at = 0;
    blocks.forEach(function (s, i) { if (s.offsetTop <= mid) at = i; });
    return at;
  }
  // Where a block comes in, by wheel, key or drag: going down at its start, going up at its end
  // (for one taller than the body), so that the part next to where the page came from is in
  // view, as in ordinary scrolling.
  function arrival(s, dir) {
    return dir > 0 ? s.offsetTop : Math.max(s.offsetTop, s.offsetTop + s.offsetHeight - body.clientHeight);
  }

  // ── Wheel and keys ────────────────────────────────────────────────────────────────────
  // The browser animates its own scroll over a moment, so it can be heading further than where
  // it is: the steps left to it in the last SETTLE_MS are added up.
  var SETTLE_MS = 250;
  function ahead() {
    return heading && performance.now() - heading.at < SETTLE_MS ? heading.top : body.scrollTop;
  }
  function leftToBrowser(dir, step) {
    heading = { at: performance.now(), top: clamp(ahead() + dir * step) };
  }
  // dir: 1 down, -1 up. step: how far the browser would scroll for this event (at least).
  // true: the move is made here (the caller cancels the event); false: it is left to the browser.
  function page(dir, step) {
    if (!paged()) return false;
    if (frame) return true;
    var top = ahead(), i = current(top), s = blocks[i];
    var end = s.offsetTop + s.offsetHeight - body.clientHeight;        // this block's end in view
    var left = dir > 0 ? end - top : top - s.offsetTop;                // what is left of it that way
    if (left > 2) {
      if (left >= step) return false;                                  // the browser scrolls on
      glide(dir > 0 ? end : s.offsetTop, EDGE_MS);                     // to the block's very end
      return true;
    }
    var next = blocks[i + dir];
    if (!next) return false;
    glide(arrival(next, dir));
    return true;
  }
  // One turn of the wheel, or one swipe on a touchpad, makes one move. A mouse wheel sends one
  // event per notch, the notches well apart and each as big as the one before. A touchpad sends
  // one per frame while the fingers move, and for a second after they have left it goes on
  // sending ever smaller ones (inertia). So once a move is made, the events that follow are
  // dropped while the glide runs, and after it as long as they belong to the same swipe. A new
  // move needs a pause of PAUSE_MS, or a notch: an event at least NOTCH_GAP_MS after the one
  // before, which itself came at least as long after its own predecessor (a touchpad's come a
  // few ms apart; one late event in a stream, when the page was busy for a moment, is not
  // enough), at least NOTCH_MIN px, and not smaller than the event before (inertia always is).
  var PAUSE_MS = 160, NOTCH_GAP_MS = 40, NOTCH_MIN = 20;
  var LINE_PX = 40, ARROW_PX = 60;   // a wheel step given in lines; an arrow key (both at least)
  var last = { at: 0, gap: Infinity, size: 0 }, dropping = false;
  body.addEventListener('wheel', function (e) {
    if (e.ctrlKey || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
    var now = performance.now(), dir = e.deltaY > 0 ? 1 : -1;
    var size = Math.abs(e.deltaY) * (e.deltaMode === 1 ? LINE_PX : e.deltaMode === 2 ? body.clientHeight : 1);
    var gap = now - last.at;
    var fresh = gap >= PAUSE_MS ||
      (gap >= NOTCH_GAP_MS && last.gap >= NOTCH_GAP_MS && size >= NOTCH_MIN && size >= last.size);
    last = { at: now, gap: gap, size: size };
    if (dropping) {
      if (frame || !fresh) { e.preventDefault(); return; }
      dropping = false;
    }
    if (page(dir, size)) { e.preventDefault(); dropping = true; }
    else leftToBrowser(dir, size);
  }, { passive: false });
  body.addEventListener('keydown', function (e) {
    if (e.target !== body || e.altKey || e.ctrlKey || e.metaKey) return;
    var dir = { ArrowDown: 1, PageDown: 1, ' ': e.shiftKey ? -1 : 1, ArrowUp: -1, PageUp: -1 }[e.key];
    if (!dir) return;
    var step = e.key === 'ArrowDown' || e.key === 'ArrowUp' ? ARROW_PX : body.clientHeight;
    if (page(dir, step)) e.preventDefault();
    else leftToBrowser(dir, step);
  });

  // ── A block a little too tall ─────────────────────────────────────────────────────────
  // A block only a little taller than the body would scroll a few pixels before the next one
  // comes in. Its part marked data-fit (the panels of the model, not its heading) is then scaled
  // down, with CSS zoom so that the layout follows, just enough for the block to fit, but not
  // below FIT_MIN. It keeps its full-size width in its own (zoomed) units, so that all of it
  // shrinks alike (left to fill the width, its wide column would grow instead), and is centred.
  // A block that would need more keeps its size and scrolls (see page above).
  var FIT_MIN = 0.9;
  var fitting = blocks.map(function (s) { return s.querySelector('[data-fit]'); });
  var fitQueued = false;
  function fit() {
    fitQueued = false;
    fitting.forEach(function (el, i) {
      if (!el) return;
      var st = el.style;
      st.zoom = st.width = st.marginLeft = st.marginRight = '';          // measure at full size
      if (!paged()) return;
      var over = blocks[i].offsetHeight - body.clientHeight;
      if (over <= 0) return;
      var cs = getComputedStyle(el);
      var h = el.offsetHeight + parseFloat(cs.marginTop) + parseFloat(cs.marginBottom);
      var z = (h - over - 1) / h;
      if (z < FIT_MIN) return;
      st.width = el.getBoundingClientRect().width + 'px';
      st.marginLeft = st.marginRight = 'auto';
      st.zoom = z.toFixed(4);
    });
  }
  function refit() {
    if (fitQueued) return;
    fitQueued = true;
    requestAnimationFrame(fit);
  }
  // Again whenever the body changes size (the window) or the part itself does (its content is
  // drawn after this script runs, and can grow, e.g. by a note under the inputs).
  if (window.ResizeObserver && fitting.some(Boolean)) {
    var watch = new ResizeObserver(refit);
    watch.observe(body);
    fitting.forEach(function (el) { if (el) watch.observe(el); });
  }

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
    if (dy < -need && i < blocks.length - 1) glide(arrival(blocks[i + 1], 1));
    else if (dy > need && i > 0) glide(arrival(blocks[i - 1], -1));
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
