/*
 * Oscillating-foil force model for the homepage demo: the closed-form model of
 * J. Shen and J. A. Franck, "Harmonic structure and parametric prediction of
 * instantaneous power in oscillating foils" (arXiv:2611.14746).
 *
 * Each Fourier coefficient of C_Fy, C_Mz and C_Fx is a linear combination of sixteen
 * polynomial terms in (f, h0, theta0). The coefficients are the second Ridge step of the
 * paper (pipeline/05_compute_closed_form.py of the research repository), fitted on 405
 * two-dimensional simulations at Re = 1000 of a 10 % thick elliptical foil pitching about
 * mid-chord. They are in foil-coefficients.js (window.FoilCoefficients), exported from
 * dataset/step2_ridge_results.npz. To update, regenerate that file.
 *
 * Conventions (same as the research code):
 *   tau = t / T, phase within one cycle
 *   h(tau)     = -h0 cos(2 pi tau)        heave in chords, positive up
 *   theta(tau) = -theta0 sin(2 pi tau)    pitch, theta0 in radians inside the model
 *   forces normalised by 0.5 rho U^2 c, U = 1
 *   C_Fy, C_Mz: harmonics 1, 3, 5.  C_Fx: mean + harmonics 2, 4, 6.
 *   C_P = hdot C_Fy + thetadot C_Mz
 *   The coefficients were fitted to curves sampled at t/T = 1/256 ... 1 and transformed
 *   from sample 0, so the force phase lags the kinematic phase by one sample (PHASE_LAG).
 *
 * Contract used by foil-predictor.js:
 *   FoilModel.placeholder        false for the real model
 *   FoilModel.params             the three inputs
 *   FoilModel.presets
 *   FoilModel.geometry           { shape: 'ellipse', thickness, pivot }
 *   FoilModel.kinematics(p, tau) -> { h, theta, hdot, thetadot }   (hdot / U, thetadot c / U)
 *   FoilModel.predict(p)         -> { CL, CM, CD } as Fourier series { c0, n, a, b }
 *   FoilModel.inRange(p)
 *   FoilModel.field              null. Reserved for a flow-field provider, see foil-predictor.js.
 */
(function () {
  'use strict';

  var K = window.FoilCoefficients;
  var TWO_PI = 2 * Math.PI;
  var DEG = Math.PI / 180;
  var PHASE_LAG = 1 / 256;

  var params = [
    { key: 'fstar', label: 'Reduced frequency', symbol: '<i>f c</i>/<i>U</i><sub>∞</sub>', unit: '', min: 0.08, max: 0.16, step: 0.0025, value: 0.12, digits: 3 },
    { key: 'h0', label: 'Heave amplitude', symbol: '<i>h</i><sub>0</sub>/<i>c</i>', unit: '', min: 0.5, max: 1.5, step: 0.025, value: 1.0, digits: 3 },
    { key: 'theta0', label: 'Pitch amplitude', symbol: '<i>θ</i><sub>0</sub>', unit: '°', min: 40, max: 80, step: 1, value: 60, digits: 0 }
  ];

  var presets = [
    { name: 'Mid-range', fstar: 0.12, h0: 1.0, theta0: 60 },   // the centre of all three ranges
    // Highest cycle-averaged power and highest efficiency of this model inside the ranges above,
    // from a grid search (steps 0.0025, 0.025, 1 deg). The power optimum sits on the upper
    // limits of h0 and theta0. Efficiency = mean C_P / tip-to-tip excursion.
    { name: 'Max power', fstar: 0.1275, h0: 1.5, theta0: 80 },
    { name: 'Max efficiency', fstar: 0.1575, h0: 0.525, theta0: 75 }
  ];

  function kinematics(p, tau) {
    var w = TWO_PI * tau, th0 = p.theta0 * DEG, om = TWO_PI * p.fstar;
    return {
      h: -p.h0 * Math.cos(w),
      theta: -th0 * Math.sin(w),
      hdot: p.h0 * om * Math.sin(w),
      thetadot: -th0 * om * Math.cos(w)
    };
  }

  // The sixteen polynomial terms, in the order of K.feature_names.
  function features(p) {
    var f = p.fstar, h = p.h0, t = p.theta0 * DEG;
    return [f, h, t, f * h, f * t, f * f * h, f * f * t, f * f, f * h * t, f * t * t,
            f * f * h * h, f * f * h * t, f * f * t * t, h * t, t * t, f * h * h];
  }

  // One value per entry of K.targets (the 19 Fourier coefficients).
  function coeffs(p) {
    var x = features(p);
    return K.targets.map(function (t) {
      var s = 0;
      for (var j = 0; j < x.length; j++) s += t.coef[j] * x[j];
      return s;
    });
  }

  function series(c, signal) {
    var out = { c0: 0, n: [], a: [], b: [] }, byK = {};
    K.targets.forEach(function (t, i) {
      if (t.signal !== signal) return;
      if (t.k === 0) { out.c0 = c[i]; return; }
      (byK[t.k] = byK[t.k] || { a: 0, b: 0 })[t.ab] = c[i];
    });
    Object.keys(byK).map(Number).sort(function (x, y) { return x - y; }).forEach(function (k) {
      // Shift the series by PHASE_LAG so that it is a function of the kinematic phase tau.
      var d = TWO_PI * k * PHASE_LAG, a = byK[k].a, b = byK[k].b;
      out.n.push(k);
      out.a.push(a * Math.cos(d) - b * Math.sin(d));
      out.b.push(a * Math.sin(d) + b * Math.cos(d));
    });
    return out;
  }

  function predict(p) {
    var c = coeffs(p);
    return { CL: series(c, 'Fy'), CM: series(c, 'Mz'), CD: series(c, 'Fx') };
  }

  function inRange(p) {
    return params.every(function (d) { return p[d.key] >= d.min - 1e-9 && p[d.key] <= d.max + 1e-9; });
  }

  window.FoilModel = {
    placeholder: false,
    params: params,
    presets: presets,
    geometry: { shape: 'ellipse', thickness: 0.10, pivot: 0.5 },
    kinematics: kinematics,
    features: features,
    coeffs: coeffs,
    predict: predict,
    inRange: inRange,
    field: null
  };
})();
