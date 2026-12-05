---
title: "Single-foil power prediction"
# Cards on the homepage are in date order, newest first.
date: 2026-04-01
# Shown on the homepage card (two lines at most).
summary: "A closed-form model for force, moment, and power over the cycle."
# Filled tags on the card: the kind of work.
card_tags:
  - "Single foil"
  - "Prediction"
# Small chips on the card, under the tags: what came out of this work. `paper:` with the name
# of a folder in content/publications/ is shown as "Paper [n]", n being that paper's number.
results:
  - paper: 2026-harmonic-power-oscillating-foils
  - "Talk, UMERC + METS 2026"
# Links on the card and at the top of the page. icon: a name from layouts/_partials/icon.html
links:
  - url: "/#model"
    label: Try the model
    icon: play
  - url: https://arxiv.org/abs/2611.14746
    label: Paper
    icon: document-text
---

<!-- Cover image: featured.png in this folder (shown on the card and at the top of this page).
     The card shows the middle band of a 3:2 image, about twice as wide as high. -->

An oscillating foil extracts power from a current by heaving and pitching. Its motion is large and
its forces are set by the vortices it sheds, so classical unsteady aerodynamics cannot accurately
predict the time-dependent force and power.

From 405 two-dimensional simulations that cover heave amplitude, pitch amplitude and frequency, the
lift and the pitching moment are decomposed into odd Fourier harmonics, and each Fourier
coefficient is regressed on sixteen physics-based polynomial terms in the kinematic parameters.
The result is a closed-form expression for the force, moment, and power at every instant of the
cycle. The model recovers the cycle-averaged power with a leave-one-out R² of 0.98, and reproduces
the instantaneous lift with a median peak error of 9% and a median phase error below 1% of the
period. It can stand in for a simulation when designing a device or an array. The [interactive model](/#model) on the home page runs it.

## Related work

- **J. Shen** and J. A. Franck. *Harmonic structure and parametric prediction of instantaneous power in
  oscillating foils.* Submitted to the Journal of Fluid Mechanics.
  [arXiv:2611.14746](https://arxiv.org/abs/2611.14746)
- **J. Shen** (presenter) and J. A. Franck. [*A predictive model for time-resolved loads on
  oscillating-foil energy harvesters.*](https://umerc2026.exordo.com/programme/presentation/156)
  Oral presentation, UMERC + METS 2026, 6 August 2026.
