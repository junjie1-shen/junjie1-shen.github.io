---
title: "Single-foil wake prediction"
date: 2026-11-22
summary: "A low-order model for the flow field in the wake behind the foil."
card_tags:
  - "Single foil"
  - "Prediction"
results:
  - "Talk, APS DFD 2026"
links:
  - url: https://dfd-meeting.aps.org/dfd/2026/events/A08/15
    label: Abstract
    icon: document-text
---

<!-- Cover image: featured.png in this folder. The card shows the middle band of a 3:2 image,
     about twice as wide as high. -->

The wake of an oscillating foil decides what a second foil placed downstream will meet. This work
builds a low-order model that gives the wake velocity field for chosen kinematics without running a
new simulation.

The model has three steps: a network predicts the near wake in a frame that moves with the
vortices, a convection step carries it downstream, and a Fourier neural operator corrects the whole
window. It is trained on two-dimensional simulations at a Reynolds number of 1000.

## Related work

- **J. Shen** (presenter) and J. A. Franck. [*A low-order model for predicting the wake of an
  energy-harvesting oscillating foil.*](https://dfd-meeting.aps.org/dfd/2026/events/A08/15)
  DFD Interact flash talk, session A08 (Unsteady Aerodynamics and Gusts), APS Division of Fluid
  Dynamics Annual Meeting, Orlando, 22 to 24 November 2026.
