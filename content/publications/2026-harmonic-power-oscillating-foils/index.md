---
title: "Harmonic structure and parametric prediction of instantaneous power in oscillating foils"
# Written as on the paper. The name that matches data/me.yaml (given + family) is shown in bold.
authors:
- Junjie Shen
- Jennifer A. Franck
date: "2026-11-10T00:00:00Z"

# Shown as "Type" on the paper's page.
publication_type: Preprint

# Preprint for now. After acceptance, replace with:
# publication:
#   name: "Journal of Fluid Mechanics"
#   volume:
publication:
  name: "arXiv preprint (submitted to Journal of Fluid Mechanics)"

peer_reviewed: false
open_access: true

abstract: "A closed-form model is developed to predict the instantaneous lift, pitching moment, and power of an oscillating-foil energy harvester directly from its kinematic input. Such foils extract renewable power from moving water through sinusoidal heaving and pitching. However, due to their large-amplitude motion and vortex-dominated dynamics, classical unsteady aerodynamics cannot accurately predict the time-dependent force and power generation. To generate the model, 405 two-dimensional simulations are computed which vary heave amplitude, pitch amplitude, and frequency, representing the energy harvesting kinematic parameter space. The lift and pitching moment are decomposed into odd Fourier harmonics, and each Fourier coefficient is regressed on sixteen physics-based polynomial terms derived from the kinematic, power, and energy scalings. The regression is performed in two Ridge steps, one for attribution and one for the deployable predictor. The attribution shows that the first harmonic, which contains the mean power, depends on the motion amplitudes. The higher harmonics respond nonlinearly to the frequency, which determines the number and timing of the vortex shedding. The model recovers the cycle-averaged power with a leave-one-out R² of 0.98, and reproduces the instantaneous lift with a median peak error of 9% and a median phase error below 1% of the period. The harmonic order of the response counts the discrete vortex events in each stroke, as confirmed by the wake visualization. The model's analytical expression for time-dependent force and power can be utilized as a fast and accurate alternative to high-fidelity simulations, specifically targeting device design and array optimization of oscillating foils."

# Shown in lists instead of the full abstract.
summary: "A closed-form model that predicts the instantaneous lift, pitching moment, and power of an oscillating-foil energy harvester directly from its kinematics."

tags:
- Oscillating Foils
- Energy Harvesting
- Reduced-Order Modeling

# arXiv number: gives the Preprint link.
arxiv: "2611.14746"

links:
- type: pdf
  url: https://arxiv.org/pdf/2611.14746

---
