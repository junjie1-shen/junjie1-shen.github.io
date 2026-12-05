/*
 * Interactive oscillating-foil predictor: inputs, foil animation, waveform chart, mean table.
 * The physics lives in foil-model.js (window.FoilModel); this file is UI only.
 */
(function () {
  'use strict';

  var root = document.querySelector('[data-foil-demo]');
  var M = window.FoilModel;
  if (!root || !M) return;

  var TWO_PI = 2 * Math.PI;
  var N = 240; // samples per cycle
  var FLOW_TIME_PER_SECOND = 2; // playback rate, in c/U per second of screen time
  var $ = function (sel) { return root.querySelector(sel); };

  // Series shown in the chart. Order is fixed: colour follows the quantity, never its rank.
  // Three colours, two line styles: the colour is the channel (heave, pitch, streamwise and
  // total). Solid and dashed tell the two lines of one colour apart: C_L, C_M and C_P,total
  // are solid; C_P,heave, C_P,pitch and C_D are dashed. C_P,total, the headline quantity,
  // is drawn heavier than the rest.
  var SERIES = [
    { key: 'CL', sub: 'L', on: true, color: 'var(--fd-c-heave)', dash: false },
    { key: 'CD', sub: 'D', on: false, color: 'var(--fd-c-total)', dash: true },
    { key: 'CM', sub: 'M', on: true, color: 'var(--fd-c-pitch)', dash: false },
    { key: 'CPh', sub: 'P,heave', on: false, color: 'var(--fd-c-heave)', dash: true },
    { key: 'CPp', sub: 'P,pitch', on: false, color: 'var(--fd-c-pitch)', dash: true },
    { key: 'CPt', sub: 'P,total', on: true, color: 'var(--fd-c-total)', dash: false, bold: true }
  ];
  function swatch(s) { return '<span class="fd-swatch' + (s.dash ? ' fd-swatch--dash' : '') + (s.bold ? ' fd-swatch--bold' : '') + '" style="color:' + s.color + '"></span>'; }

  var state = { p: {}, tau: 0, playing: true, hoverTau: null, data: null, showError: false };
  M.params.forEach(function (d) { state.p[d.key] = d.value; });
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) state.playing = false;

  // ── Maths ────────────────────────────────────────────────────────────────
  function evalSeries(f, tau) {
    var v = f.c0 || 0;
    for (var k = 0; k < f.n.length; k++) {
      var w = TWO_PI * f.n[k] * tau;
      v += f.a[k] * Math.cos(w) + f.b[k] * Math.sin(w);
    }
    return v;
  }

  function compute() {
    var f = M.predict(state.p);
    var d = { tau: [], CL: [], CD: [], CM: [], CPh: [], CPp: [], CPt: [], mean: {} };
    for (var i = 0; i <= N; i++) {
      var tau = i / N, k = M.kinematics(state.p, tau);
      var cl = evalSeries(f.CL, tau), cd = evalSeries(f.CD, tau), cm = evalSeries(f.CM, tau);
      var ph = cl * k.hdot, pp = cm * k.thetadot;
      d.tau.push(tau); d.CL.push(cl); d.CD.push(cd); d.CM.push(cm);
      d.CPh.push(ph); d.CPp.push(pp); d.CPt.push(ph + pp);
    }
    SERIES.forEach(function (s) {
      var sum = 0;
      for (var i = 0; i < N; i++) sum += d[s.key][i];
      d.mean[s.key] = sum / N;
    });
    // Efficiency against the tip-to-tip excursion of the foil, Y_p (in chords).
    var xp = M.geometry.pivot, lo = Infinity, hi = -Infinity;
    for (var j = 0; j < N; j++) {
      var kj = M.kinematics(state.p, j / N), s = Math.sin(kj.theta);
      [-xp, 1 - xp].forEach(function (x) { var y = kj.h + x * s; if (y < lo) lo = y; if (y > hi) hi = y; });
    }
    d.mean.Yp = hi - lo;
    d.mean.eta = d.mean.CPt / d.mean.Yp;
    d.inRange = M.inRange(state.p);
    // Model error at these inputs (null outside the training range, or when there is no data).
    d.unc = M.uncertainty ? M.uncertainty(state.p) : null;
    state.data = d;
  }

  function valueAt(key, tau) {
    var x = ((tau % 1) + 1) % 1 * N, i = Math.floor(x), t = x - i, a = state.data[key];
    return a[i] + (a[Math.min(i + 1, N)] - a[i]) * t;
  }

  // A band offset is stored at a few phases of the cycle. Smooth periodic interpolation
  // (Catmull-Rom) between them.
  function offsetAt(arr, tau) {
    var P = arr.length, x = ((tau % 1) + 1) % 1 * P, i = Math.floor(x), t = x - i;
    var p0 = arr[(i + P - 1) % P], p1 = arr[i % P], p2 = arr[(i + 1) % P], p3 = arr[(i + 2) % P];
    return 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t);
  }

  // ── Controls ─────────────────────────────────────────────────────────────
  function fmt(v, digits) { return (Math.abs(v) < 5e-4 ? 0 : v).toFixed(digits).replace('-', '−'); }

  function buildControls() {
    var html = '';
    M.params.forEach(function (d) {
      html += '<div class="fd-control">' +
        '<label for="fd-' + d.key + '"><span class="fd-control__name">' + d.label + '</span>' +
        '<span class="fd-control__sym">' + d.symbol + '</span></label>' +
        '<div class="fd-control__row">' +
        '<input type="range" id="fd-' + d.key + '" data-key="' + d.key + '" min="' + d.min + '" max="' + d.max + '" step="' + d.step + '" value="' + d.value + '">' +
        '<span class="fd-control__num"><input type="number" data-key="' + d.key + '" step="' + d.step + '" value="' + d.value + '" aria-label="' + d.label + ' value">' +
        (d.unit ? '<span>' + d.unit + '</span>' : '') + '</span>' +
        '</div>' +
        '<div class="fd-control__range">' + d.min + ' – ' + d.max + (d.unit || '') + '</div>' +
        '</div>';
    });
    $('[data-fd="controls"]').innerHTML = html;

    $('[data-fd="presets"]').innerHTML = M.presets.map(function (p, i) {
      return '<button type="button" class="fd-chip" data-preset="' + i + '">' + p.name + '</button>';
    }).join('');

    // Two labelled groups of pill toggles: forces and moment, then power.
    $('[data-fd="legend"]').innerHTML = [['Forces', ['CL', 'CM', 'CD']], ['Power', ['CPh', 'CPp', 'CPt']]].map(function (g) {
      return '<div class="fd-legend__group" role="group" aria-label="' + g[0] + '"><span class="fd-legend__name">' + g[0] + '</span>' +
        g[1].map(function (k) { return SERIES.filter(function (s) { return s.key === k; })[0]; }).map(function (s) {
          return '<label class="fd-toggle"><input type="checkbox" data-series="' + s.key + '"' + (s.on ? ' checked' : '') + '>' +
            '<span class="fd-toggle__pill">' + swatch(s) +
            '<span>C<sub>' + s.sub + '</sub></span></span></label>';
        }).join('') + '</div>';
    }).join('') + (M.uncertainty && M.uncertainty(state.p) ?
      // Third group: the model-error switch, off to start with.
      '<div class="fd-legend__group fd-legend__group--error"><label class="fd-toggle" title="Error of the model against the simulations it was built from, each one predicted without using it. The band holds 80% of them; the averages show a 90% interval.">' +
      '<input type="checkbox" data-fd-error><span class="fd-toggle__pill"><span class="fd-swatch fd-swatch--band"></span><span>Model error</span></span></label></div>' : '');

    root.addEventListener('input', function (e) {
      var t = e.target, key = t.getAttribute('data-key');
      if (!key) return;
      var v = parseFloat(t.value);
      if (!isFinite(v)) return;
      setParam(key, v, t);
    });
    root.addEventListener('change', function (e) {
      var t = e.target;
      if (t.hasAttribute('data-series')) {
        SERIES.forEach(function (s) { if (s.key === t.getAttribute('data-series')) s.on = t.checked; });
        drawChart();
      } else if (t.hasAttribute('data-fd-error')) {
        state.showError = t.checked;
        drawChart(); drawTable();
      }
    });
    root.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-preset')) {
        var p = M.presets[+b.getAttribute('data-preset')];
        M.params.forEach(function (d) { state.p[d.key] = p[d.key]; });
        syncInputs(null);
        update();
      } else if (b.hasAttribute('data-fd-play')) {
        state.playing = !state.playing;
        syncPlay();
        if (state.playing) { last = null; requestAnimationFrame(tick); }
      }
    });
  }

  function setParam(key, v, source) {
    var d = M.params.filter(function (x) { return x.key === key; })[0];
    // Typed values may leave the training range (flagged below) but stay physical.
    var lo = d.min * 0.25, hi = d.max * 2;
    state.p[key] = Math.min(hi, Math.max(lo, v));
    syncInputs(source);
    update();
  }

  function syncInputs(source) {
    M.params.forEach(function (d) {
      root.querySelectorAll('[data-key="' + d.key + '"]').forEach(function (el) {
        if (el === source) return;
        el.value = el.type === 'range' ? state.p[d.key] : +state.p[d.key].toFixed(d.digits + 1);
      });
    });
  }

  function syncPlay() {
    var b = $('[data-fd-play]');
    b.textContent = state.playing ? 'Pause' : 'Play';
    b.setAttribute('aria-pressed', state.playing ? 'true' : 'false');
  }

  // ── Foil scene ───────────────────────────────────────────────────────────
  // A wide window, 100 px per chord: the foil on the left, 1.5 chords from the edge, and the wake
  // region of the wake model downstream of it (WAKE, in chords from the pitch axis). That region
  // is outlined and holds a note until a flow field is provided (FoilModel.field): the field is
  // to be shown only after the wake-prediction paper is published. Under the window, the colour
  // bar of the vorticity. The picture is always the whole window, so its proportions are the
  // same on every screen: on a narrow one it is simply smaller.
  // The window is that of the fixed-window movies of the research figures: x from -1.5 to 7.5
  // chords, y within 2.5 chords of the stroke centre (9 x 5 chords). At the largest heave
  // amplitude (1.5 c) the tips of the foil reach 2 c, which leaves half a chord above and below.
  var SCENE = { w: 900, h: 500, cx: 150, cy: 250, bar: 70 };
  var WAKE = { x0: 0.5, x1: 7.5 };
  // Vorticity bands of the research figures (field_colors.py, WZ_COLORS; bounds -3.5 ... 3.5).
  var WZ = {
    colors: ['#42B5DB', '#5FC8ED', '#7FDCFE', '#B8EAFE', '#FFFFFF', '#FED9C0', '#F6BBC6', '#E9A1B9', '#D98BA5'],
    bounds: ['−3.5', '−2.5', '−1.5', '−0.5', '0.5', '1.5', '2.5', '3.5']
  };
  var RESERVED_NOTE = ['Predicted wake flow field', 'To be shown here once the wake-prediction paper is released.'];
  var foilEl, extentTop, extentBot, pathEl, midEl;

  function foilPath() {
    // Ellipse of chord 1 and the model's thickness, origin at the pitch axis.
    var g = M.geometry, pts = [], n = 64;
    for (var i = 0; i < n; i++) {
      var a = TWO_PI * i / n;
      pts.push((0.5 - g.pivot + 0.5 * Math.cos(a)).toFixed(4) + ',' + (0.5 * g.thickness * Math.sin(a)).toFixed(4));
    }
    return 'M' + pts.join('L') + 'Z';
  }

  function sceneScale() {
    var hd = M.params.filter(function (d) { return d.key === 'h0'; })[0];
    var hmax = Math.max(state.p.h0, hd.max);
    return SCENE.h / (2 * (hmax + 1.0));
  }

  function buildScene() {
    var s = SCENE, arrows = '';
    [s.cy - 115, s.cy, s.cy + 115].forEach(function (y) {
      arrows += '<line x1="10" y1="' + y + '" x2="58" y2="' + y + '" class="fd-flow" marker-end="url(#fd-arrow)"/>';
    });
    $('[data-fd="scene"]').innerHTML =
      '<svg viewBox="0 0 ' + s.w + ' ' + (s.h + s.bar) + '" role="img" aria-label="Animated foil heaving and pitching for the selected inputs. The wake region behind it is reserved for the predicted flow field.">' +
      '<defs><marker id="fd-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,1 L9,5 L0,9" class="fd-flow-head"/></marker></defs>' +
      arrows +
      '<text x="10" y="' + (s.cy - 129) + '" class="fd-scene-label">U∞</text>' +
      // These three lines stop short of the wake region (their right ends are set in drawSceneStatic).
      '<line data-el="mid" x1="76" y1="' + s.cy + '" y2="' + s.cy + '" class="fd-midline"/>' +
      '<line data-el="top" x1="90" class="fd-extent"/>' +
      '<line data-el="bot" x1="90" class="fd-extent"/>' +
      // The wake region: outline, note and colour bar (drawReserved).
      '<g data-el="wake"></g>' +
      // Flow-field layer, drawn under the foil. Empty until FoilModel.field is provided:
      // an object { draw(layer, p, tau, view) } where view = { cx, cy, scale } maps chords to pixels.
      '<g data-el="field"></g>' +
      '<line data-el="path" x1="' + s.cx + '" x2="' + s.cx + '" class="fd-pivot-path"/>' +
      '<g data-el="foil"><path d="' + foilPath() + '" class="fd-foil"/><circle r="0.035" class="fd-pivot"/></g>' +
      '</svg>';
    foilEl = $('[data-el="foil"]'); extentTop = $('[data-el="top"]'); extentBot = $('[data-el="bot"]'); pathEl = $('[data-el="path"]');
    midEl = $('[data-el="mid"]');
    fitScene();
  }

  function fitScene() { drawReserved(); }

  // Outline of the wake region with its note, and the colour bar under it, centred on the part
  // of the region that is in view.
  function drawReserved() {
    var g = $('[data-el="wake"]');
    if (!g) return;
    var s = SCENE, sc = sceneScale();
    var x0 = s.cx + WAKE.x0 * sc, x1 = Math.min(s.cx + WAKE.x1 * sc, s.w) - 2;
    var mid = (x0 + x1) / 2, h = '';
    h += '<rect class="fd-reserved" x="' + x0.toFixed(1) + '" y="2" width="' + (x1 - x0).toFixed(1) + '" height="' + (s.h - 4) + '"/>';
    if (!M.field) {
      var lines = RESERVED_NOTE, titleLines = 1, y = s.cy - (lines.length - 1) * 12;
      lines.forEach(function (line, i) {
        h += '<text class="' + (i < titleLines ? 'fd-reserved-title' : 'fd-reserved-note') + '" x="' + mid.toFixed(1) + '" y="' + (y + i * 26 + (i >= titleLines ? 6 : 0)) + '">' + line + '</text>';
      });
    }
    h += '<text class="fd-reserved-x" x="' + (x0 + 8).toFixed(1) + '" y="' + (s.h - 12) + '">' + WAKE.x0 + '<tspan font-style="italic">c</tspan></text>';
    h += '<text class="fd-reserved-x" text-anchor="end" x="' + (x1 - 8).toFixed(1) + '" y="' + (s.h - 12) + '">' + WAKE.x1 + '<tspan font-style="italic">c</tspan></text>';
    // Colour bar: nine bands, their bounds written under the joins.
    var bw = 54, n = WZ.colors.length, bx = mid - n * bw / 2, by = s.h + 16, bh = 18;
    h += '<g class="fd-cbar">';
    WZ.colors.forEach(function (c, i) { h += '<rect x="' + (bx + i * bw).toFixed(1) + '" y="' + by + '" width="' + bw + '" height="' + bh + '" fill="' + c + '"/>'; });
    WZ.bounds.forEach(function (t, i) {
      h += '<text x="' + (bx + (i + 1) * bw).toFixed(1) + '" y="' + (by + bh + 23) + '">' + t + '</text>';
    });
    h += '<text class="fd-cbar-title" x="' + (bx - 14).toFixed(1) + '" y="' + (by + 16) + '"><tspan font-style="italic">ω</tspan><tspan font-style="italic" font-size="17" dy="6">z</tspan></text>';
    h += '</g>';
    g.innerHTML = h;
  }

  function drawSceneStatic() {
    var sc = sceneScale(), y1 = SCENE.cy - state.p.h0 * sc, y2 = SCENE.cy + state.p.h0 * sc;
    extentTop.setAttribute('y1', y1); extentTop.setAttribute('y2', y1);
    extentBot.setAttribute('y1', y2); extentBot.setAttribute('y2', y2);
    pathEl.setAttribute('y1', y1); pathEl.setAttribute('y2', y2);
    // The guide lines end just before the wake region.
    var stop = (SCENE.cx + WAKE.x0 * sc - 8).toFixed(1);
    [midEl, extentTop, extentBot].forEach(function (el) { el.setAttribute('x2', stop); });
    drawReserved();
  }

  function drawFoil() {
    var k = M.kinematics(state.p, state.tau), sc = sceneScale();
    // Screen y points down, so a nose-up pitch (leading edge on the left) is a positive SVG rotation.
    // Same drawing convention as the research movies: flow from the left, y up, and the
    // ellipse turned by -theta on a y-down screen.
    foilEl.setAttribute('transform', 'translate(' + SCENE.cx + ',' + (SCENE.cy - k.h * sc).toFixed(2) + ') rotate(' + (-k.theta * 180 / Math.PI).toFixed(2) + ') scale(' + sc.toFixed(3) + ')');
    if (M.field) M.field.draw($('[data-el="field"]'), state.p, state.tau, { cx: SCENE.cx, cy: SCENE.cy, scale: sc });
  }

  // ── Chart ────────────────────────────────────────────────────────────────
  var C = { w: 640, h: 330, l: 56, r: 18, t: 14, b: 50 };
  var yScale, cursorEl, hoverEl, markers = [];

  function niceStep(span, target) {
    var raw = span / target, mag = Math.pow(10, Math.floor(Math.log10(raw))), n = raw / mag;
    return (n < 1.5 ? 1 : n < 3 ? 2 : n < 7 ? 5 : 10) * mag;
  }
  function X(tau) { return C.l + tau * (C.w - C.l - C.r); }

  // The lowest and highest value each series reaches anywhere inside the input ranges, found
  // once by sampling the model on a grid. The y axis is set from these instead of from the
  // curves on screen, so it stays put while the inputs change. It only changes when a
  // different set of lines is shown.
  var extents = null;
  function computeExtents() {
    // ext[key] = [lowest, highest, lowest with the error band, highest with the error band]
    var G = 9, ext = {}, savedP = state.p, savedData = state.data;
    SERIES.forEach(function (s) { ext[s.key] = [0, 0, 0, 0]; });
    (function walk(i, p) {
      if (i === M.params.length) {
        state.p = p; compute();
        SERIES.forEach(function (s) {
          var a = state.data[s.key], e = ext[s.key];
          for (var n = 0; n < a.length; n++) { if (a[n] < e[0]) e[0] = a[n]; if (a[n] > e[1]) e[1] = a[n]; }
          var u = state.data.unc;
          if (u) for (var j = 0; j < u.phases; j++) {
            var v = valueAt(s.key, j / u.phases);
            e[2] = Math.min(e[2], v + u.band[s.key].lo[j]); e[3] = Math.max(e[3], v + u.band[s.key].hi[j]);
          }
        });
        return;
      }
      var d = M.params[i];
      for (var j = 0; j < G; j++) {
        var q = {}, k;
        for (k in p) q[k] = p[k];
        q[d.key] = d.min + (d.max - d.min) * j / (G - 1);
        walk(i + 1, q);
      }
    })(0, {});
    state.p = savedP; state.data = savedData;
    return ext;
  }

  function drawChart() {
    var d = state.data, vis = SERIES.filter(function (s) { return s.on; });
    if (!extents) extents = computeExtents();
    var band = state.showError && d.unc ? d.unc.band : null;
    var lo = 0, hi = 0;
    vis.forEach(function (s) {
      // A little headroom, because the grid can miss the exact extreme. With the error band
      // switched on, make room for the band as well.
      var e = extents[s.key];
      lo = Math.min(lo, e[0] * 1.03, state.showError ? e[2] * 1.03 : 0); hi = Math.max(hi, e[1] * 1.03, state.showError ? e[3] * 1.03 : 0);
      // Typed inputs outside the ranges can go further still: then follow the curves.
      d[s.key].forEach(function (v) { if (v < lo) lo = v; if (v > hi) hi = v; });
    });
    if (hi - lo < 1e-6) { lo = -1; hi = 1; }
    var step = niceStep(hi - lo, 6);
    lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step;
    yScale = function (v) { return C.t + (hi - v) / (hi - lo) * (C.h - C.t - C.b); };

    var g = '', v, i;
    var dec = step < 0.1 ? 2 : step < 1 ? 1 : 0;
    for (v = lo; v <= hi + 1e-9; v += step) {
      var zero = Math.abs(v) < 1e-9;
      g += '<line x1="' + C.l + '" x2="' + (C.w - C.r) + '" y1="' + yScale(v) + '" y2="' + yScale(v) + '" class="' + (zero ? 'fd-zero' : 'fd-gridline') + '"/>' +
        '<text x="' + (C.l - 10) + '" y="' + (yScale(v) + 5) + '" text-anchor="end" class="fd-tick">' + fmt(v, dec) + '</text>';
    }
    // Vertical grid at the quarter cycles: the foil is at mid-stroke at 0.25 and 0.75 and
    // turns around at 0, 0.5 and 1.
    [0, 0.25, 0.5, 0.75, 1].forEach(function (t) {
      g += '<line x1="' + X(t) + '" x2="' + X(t) + '" y1="' + C.t + '" y2="' + (C.h - C.b) + '" class="fd-gridline"/>' +
        '<text x="' + X(t) + '" y="' + (C.h - C.b + 22) + '" text-anchor="middle" class="fd-tick">' + t + '</text>';
    });
    g += '<text x="' + X(0.5) + '" y="' + (C.h - 6) + '" text-anchor="middle" class="fd-axis-title">t / T</text>';

    // Error band, under the lines: the model curve plus the low and the high offset.
    if (band) vis.forEach(function (s) {
      var b = band[s.key], up = '', down = '';
      for (i = 0; i <= N; i++) {
        var x = X(d.tau[i]).toFixed(1), y = d[s.key][i];
        up += (i ? 'L' : 'M') + x + ',' + yScale(y + offsetAt(b.hi, d.tau[i])).toFixed(1);
        down = 'L' + x + ',' + yScale(y + offsetAt(b.lo, d.tau[i])).toFixed(1) + down;
      }
      g += '<path d="' + up + down + 'Z" class="fd-band" style="fill:' + s.color + '"/>';
    });

    // No labels on the lines: the toggles above carry each line's colour, and the hover
    // readout names every value.
    vis.forEach(function (s) {
      var pts = '';
      for (i = 0; i <= N; i++) pts += (i ? 'L' : 'M') + X(d.tau[i]).toFixed(1) + ',' + yScale(d[s.key][i]).toFixed(1);
      g += '<path d="' + pts + '" class="fd-line' + (s.dash ? ' fd-line--dash' : '') + (s.bold ? ' fd-line--bold' : '') + (d.inRange ? '' : ' fd-line--extrap') + '" style="stroke:' + s.color + '"/>';
    });
    g += '<line data-el="cursor" y1="' + C.t + '" y2="' + (C.h - C.b) + '" class="fd-cursor"/>' +
      // One marker per line, riding along it in step with the foil. Filled for a solid line,
      // a ring for a dashed one.
      vis.map(function (s) {
        return '<circle data-marker="' + s.key + '" r="' + (s.bold ? 6.5 : 5.5) + '" class="fd-marker' + (s.dash ? ' fd-marker--ring' : '') + '" style="color:' + s.color + '"/>';
      }).join('') +
      '<g data-el="hover" style="display:none"><line y1="' + C.t + '" y2="' + (C.h - C.b) + '" class="fd-crosshair"/></g>' +
      '<rect data-el="hit" x="' + C.l + '" y="' + C.t + '" width="' + (C.w - C.l - C.r) + '" height="' + (C.h - C.t - C.b) + '" fill="transparent"/>';

    $('[data-fd="chart"]').innerHTML = '<svg viewBox="0 0 ' + C.w + ' ' + C.h + '" role="img" aria-label="Predicted force and power coefficients over one cycle">' + g + '</svg>';
    cursorEl = $('[data-el="cursor"]'); hoverEl = $('[data-el="hover"]');
    markers = vis.map(function (s) { return { key: s.key, el: $('[data-marker="' + s.key + '"]') }; });
    $('[data-fd="empty"]').hidden = vis.length > 0;
    drawCursor();
    drawHover();
  }

  function drawCursor() {
    if (!cursorEl) return;
    var x = X(state.tau).toFixed(1);
    cursorEl.setAttribute('x1', x); cursorEl.setAttribute('x2', x);
    markers.forEach(function (m) {
      m.el.setAttribute('cx', x);
      m.el.setAttribute('cy', yScale(valueAt(m.key, state.tau)).toFixed(1));
    });
  }

  function drawHover() {
    var tip = $('[data-fd="tip"]');
    if (state.hoverTau === null || !hoverEl) { if (hoverEl) hoverEl.style.display = 'none'; tip.hidden = true; return; }
    var tau = state.hoverTau, x = X(tau), vis = SERIES.filter(function (s) { return s.on; });
    var dots = '<line x1="' + x + '" x2="' + x + '" y1="' + C.t + '" y2="' + (C.h - C.b) + '" class="fd-crosshair"/>';
    var rows = '<div class="fd-tip__head">t / T = ' + tau.toFixed(2) + '</div>';
    vis.forEach(function (s) {
      var v = valueAt(s.key, tau);
      dots += '<circle cx="' + x + '" cy="' + yScale(v) + '" r="4.5" class="fd-dot" style="fill:' + s.color + '"/>';
      rows += '<div class="fd-tip__row">' + swatch(s) + '<span>C<sub>' + s.sub + '</sub></span><b>' + fmt(v, 3) + '</b></div>';
    });
    hoverEl.innerHTML = dots; hoverEl.style.display = '';
    tip.innerHTML = rows; tip.hidden = false;
    var frac = x / C.w;
    tip.style.left = (frac * 100) + '%';
    tip.style.transform = 'translateX(' + (frac > 0.6 ? 'calc(-100% - 12px)' : '12px') + ')';
  }

  function bindHover() {
    var wrap = $('[data-fd="chart"]');
    function move(e) {
      var svg = wrap.querySelector('svg');
      if (!svg) return;
      var r = svg.getBoundingClientRect(), px = (e.touches ? e.touches[0].clientX : e.clientX) - r.left;
      var tau = (px / r.width * C.w - C.l) / (C.w - C.l - C.r);
      state.hoverTau = tau < 0 || tau > 1 ? null : tau;
      drawHover();
    }
    wrap.addEventListener('mousemove', move);
    wrap.addEventListener('touchmove', move, { passive: true });
    wrap.addEventListener('mouseleave', function () { state.hoverTau = null; drawHover(); });
  }

  // ── Table ────────────────────────────────────────────────────────────────
  function drawTable() {
    var m = state.data.mean;
    // With the model error switched on, each average carries its interval. The efficiency is
    // the total power over the swept height, so its interval is that of the power, scaled.
    var u = state.showError && state.data.unc ? state.data.unc.mean : null;
    var pm = function (v, digits, unit) { return u ? '<span class="fd-stat__pm">± ' + v.toFixed(digits) + (unit || '') + '</span>' : ''; };
    var rows = [
      ['Mean C<sub>P,heave</sub>', fmt(m.CPh, 3), u && pm(u.CPh, 3)], ['Mean C<sub>P,pitch</sub>', fmt(m.CPp, 3), u && pm(u.CPp, 3)],
      ['Mean C<sub>P,total</sub>', fmt(m.CPt, 3), u && pm(u.CPt, 3)], ['Mean C<sub>D</sub>', fmt(m.CD, 3), u && pm(u.CD, 3)],
      ['Efficiency η', fmt(m.eta * 100, 1) + '%', u && pm(u.CPt / m.Yp * 100, 1, '%')]
    ];
    $('[data-fd="table"]').innerHTML = rows.map(function (r, i) {
      return '<div class="fd-stat' + (i === 4 ? ' fd-stat--eta' : '') + '"><dt>' + r[0] + '</dt><dd>' + r[1] + (r[2] || '') + '</dd></div>';
    }).join('');
    $('[data-fd="range"]').hidden = state.data.inRange;
  }

  // ── Loop ─────────────────────────────────────────────────────────────────
  function update() { compute(); drawSceneStatic(); drawFoil(); drawChart(); drawTable(); }

  var last = null;
  function tick(now) {
    if (!state.playing) return;
    if (last !== null) {
      // Playback follows flow time: one second on screen is FLOW_TIME_PER_SECOND convective
      // times c/U, so the period on screen is T = 1/f* divided by that rate.
      var period = 1 / state.p.fstar / FLOW_TIME_PER_SECOND;
      state.tau = (state.tau + Math.min(now - last, 100) / 1000 / period) % 1;
      drawFoil(); drawCursor();
    }
    last = now;
    requestAnimationFrame(tick);
  }

  buildControls(); buildScene(); bindHover(); syncPlay();
  $('[data-fd="placeholder"]').hidden = !M.placeholder;
  update();
  if (state.playing) requestAnimationFrame(tick);
})();
