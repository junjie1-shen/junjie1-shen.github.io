// Regenerates assets/js/foil-coefficients.js from the paper's closed-form model and checks
// the JavaScript port (assets/js/foil-model.js) against the Python values.
//
// 1. On the research machine, in paper1_single_foil, dump dataset/step2_ridge_results.npz as JSON:
//      { "feature_names": [16 names],
//        "targets": [{ "signal": "Fy"|"Mz"|"Fx", "k": harmonic, "ab": "a"|"b",
//                      "coef": [16 values, physical units, theta0 in radians],
//                      "r2": leave-one-out R2, "n_terms": terms kept }, ...],
//        "ref": [{ "p": [f, h0, theta0_deg], "c": [coef . features, one per target] }, ...] }
// 2. Here:  node tools/make_foil_coefficients.js export.json assets/js/foil-coefficients.js assets/js/foil-model.js
//    The printed "worst" difference should be at rounding level (about 1e-15).
const fs = require('fs');
const [, , src, out, modelPath] = process.argv;
const d = JSON.parse(fs.readFileSync(src, 'utf8'));
const header =
  '/*\n' +
  ' * Coefficients of the closed-form force model (second Ridge step) of Shen and Franck,\n' +
  ' * arXiv:2611.14746, from dataset/step2_ridge_results.npz of the research repository.\n' +
  ' * Generated file: do not edit by hand. A zero means the term was not kept for that target.\n' +
  ' */\n';
const body = { feature_names: d.feature_names, targets: d.targets };
fs.writeFileSync(out, header + 'window.FoilCoefficients = ' + JSON.stringify(body, null, 1) + ';\n');

global.window = {};
eval(fs.readFileSync(out, 'utf8'));
eval(fs.readFileSync(modelPath, 'utf8'));
let worst = 0;
for (const r of d.ref) {
  const c = window.FoilModel.coeffs({ fstar: r.p[0], h0: r.p[1], theta0: r.p[2] });
  const e = Math.max(...c.map((v, i) => Math.abs(v - r.c[i])));
  worst = Math.max(worst, e);
  console.log(r.p.join(', '), ' max abs diff', e.toExponential(2));
}
console.log('worst', worst.toExponential(2), 'bytes', fs.statSync(out).size);
