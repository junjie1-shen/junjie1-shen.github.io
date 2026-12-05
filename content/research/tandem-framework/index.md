---
title: "Tandem-foil array framework"
date: 2026-12-01
summary: "Predicting and optimizing the power of a two-foil tandem array."
card_tags:
  - "Multiple foils"
  - "Prediction"
  - "Optimization"
results:
  - "Poster, APS DFD 2026"
links:
  - url: https://dfd-meeting.aps.org/dfd/2026/events/K01/116
    label: Abstract
    icon: document-text
---

<!-- Cover image: featured.png in this folder. The card shows the middle band of a 3:2 image,
     about twice as wide as high. -->

In an array, a downstream foil works in the wake of the one ahead of it. Depending on spacing and
timing it can lose power to that wake or gain from it.

This work predicts the power and efficiency of a two-foil tandem array without simulating the
pair. Two neural networks trained on single-foil simulations are used: one gives the forces and
power of a foil from its kinematics, the other the wake behind the leading foil. Both feed the
wake-foil interaction model of Ribeiro and Franck (2024). With the three together the kinematics
of the array can be optimized under constraints, and the outcome is compared with simulations of
both foils.

## Related work

- A. Brey (presenter), **J. Shen**, B. L. R. Ribeiro and J. A. Franck. [*Prediction of energy
  harvesting on oscillating foil arrays through data-driven and physics-based
  modeling.*](https://dfd-meeting.aps.org/dfd/2026/events/K01/116) Poster 116, APS Division of
  Fluid Dynamics Annual Meeting, Orlando, 22 to 24 November 2026.
