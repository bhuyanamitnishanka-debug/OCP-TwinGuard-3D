# TwinGuard 3D

**Conceptual Industrial Digital-Twin Validation Platform for Cooling, PEM Hydrogen Power & Kinetic Energy Storage**

> **Live app:** [Open TwinGuard 3D on GitHub Pages](https://bhuyanamitnishanka-debug.github.io/OCP-TwinGuard-3D/)

TwinGuard 3D is an open-source, browser-native React, TypeScript, and Three.js engineering exploration and educational suite. It pairs procedural exploded 3D CAD geometry with deterministic physics models, multi-level engineering documentation, and interactive assembly blueprints—running client-side with zero mandatory cloud runtime dependencies and optional server-side `@google/genai` review.

> **Status:** Educational and exploratory simulation platform. Review [Verification Status](#verification-status) and the [Engineering Validation Disclaimer](#engineering-validation-disclaimer-and-strategic-context) before relying on any output.

---

## Verification Status

Current models are analytical engineering models, educational demonstrator tools, and exploratory simulations.

| Validation Dimension | Status | Scope & Notes |
|---|---|---|
| Interactive 3D CAD & Exploded Blueprints | ✅ Implemented | Procedural Three.js geometry & SVG assembly cross-sections |
| Dimensional Consistency & SI Units | ✅ Implemented | Enforced across `GridKineticEngine.ts` & `physics.ts` |
| Numerical Integration (RK4 & Thermal ODE) | ✅ Implemented | Includes clean energy clamp at `ω_min` without bus divergence |
| Seeded Monte Carlo Reproducibility | ✅ Implemented | Deterministic LCG + Box-Muller Weibull reliability trials |
| Vendor Acceptance Testing | ⬜ Not Yet Validated | Requires physical fan, cold-plate, PEM, & spin-pit characterization |
| Hardware Prototype & Field Measurements | ⬜ Not Yet Validated | No empirical lab test-rig data bound to default presets |
| Certification & Regulatory Qualification | ⬜ Not Started | Simulation outputs do not establish compliance with UL / IEC / ISO standards |

## Reference Standards Traceability Matrix

Referenced standards provide engineering context and target screening bounds; they do not imply product certification.

| Area | Reference Standard | Role in TwinGuard 3D |
|---|---|---|
| Data Center Thermal Environment | ASHRAE TC 9.9 | Governs facility air/water environmental classes (not cold-plate thermal resistance) |
| Open Hardware Architecture | OCP OAI / ORv3 | Cold-plate guidance (`0.014–0.019 °C/W`, `≤ 1.5 m/s` velocity), `3 kW` rectifier shelves |
| Hydrogen Fuel Quality | ISO 14687 | Reactant purity baseline protecting Pt/C PEM catalyst longevity |
| Fuel Cell Systems | IEC 62282 | Stationary fuel-cell safety & stack architecture reference |
| Rotor Balancing | ISO 1940-1 (superseded by ISO 21940-11) | Rigid-rotor permissible unbalance calculation (`G1.0`, `G2.5`, `G6.3`) |
| UPS Systems & Safety | IEC 62040 / UL 1778 | Reference ride-through and containment targets (not tested in hardware) |

## Three-Module Engineering Portfolio

### 1. OCP-TwinGuard 3D — Data Center Cooling & ORv3 Power Shelves

- **Counter-Rotating 40×40×56 mm Server Fans:** Sourced presets for Delta GFB0412EHS, Sanyo Denki 9CRA0412P5G03, and 9CRA0412K501, generating approximately 650 Pa at roughly 11,000–17,500 RPM depending on fan design and rotor configuration.
- **Affinity Laws & System Curve Note:** Evaluates `Q₂/Q₁ = N₂/N₁`, `ΔP₂/ΔP₁ = (N₂/N₁)²`, and `P₂/P₁ = (N₂/N₁)³` for the same fan under comparable flow; `P₂` models ideal aerodynamic shaft power (not wall-plug electrical power), and the installed operating point settles where the scaled fan curve meets the chassis system curve.
- **1000 W-Class Liquid Cold Plates:** Vendor-reported thermal resistances can approach `0.015 °C/W` for some high-performance liquid cold plates under stated test conditions (and `0.014–0.019 °C/W` under OCP OAI guidance with `≤ 1.5 m/s` inlet velocity and `< 0.1 mm` flatness); facility environmental conditions are governed separately by ASHRAE TC 9.9.
- **OCP ORv3 Power Shelves:** 3-phase delta (`180–305 VAC`) / wye (`360–528 VAC`) `3 kW` rectifier modules (`≥ 0.98 PF` limit, `50 V` / `48 V BBU` bus) and `N+1` redundancy checks.
- **Typical Deployment Environments** *(proposed deployment categories, not confirmed installations):* AI hyperscale data centers, high-performance computing (HPC) facilities, cloud server farms, and edge telecom micro-data centers.

### 2. HydroGuard 3D — PEM Hydrogen Fuel Cell Stack

- **3D Micro-Layer CAD:** Interactive 2-cell and 3-cell exploded assemblies (316L/anodized end plates, dielectric insulation, Cu current collectors, graphite/coated-Ti bipolar plates, Viton/EPDM sub-gaskets, woven GDL, Pt/C catalyst MEA, and external e⁻ load circuit with live H₂ / O₂ / H⁺ / e⁻ particle visualization).
- **Electrochemistry & Thermodynamics:**
  - Nernst reversible potential (`E⁰ ≈ 1.229 V`) minus activation, ohmic, and mass-transport polarization losses.
  - Faraday hydrogen consumption: `ṅ_H₂ = (N_cells · I) / (2F)` (`\dot{n}_{H_2}` in `mol/s`).
  - Heat-rejection basis (explicitly labeled):
    - **LHV basis** (used in live UI evaluator): `Q_heat = P_elec · (1.253 / V_cell − 1)`
    - **HHV basis:** `Q_heat = P_elec · (1.481 / V_cell − 1)`
- **Typical Deployment Environments** *(proposed deployment categories, not confirmed installations):* Hydrogen microgrids, zero-carbon data-center backup pilots, renewable hydrogen hubs, and telecom backup systems.

### 3. Grid-KineticGuard 3D — Flywheel UPS, AMB Control & Reliability Lab

- **Reference Sizing Scenario** *(illustrative design assumptions for the worked 10,000 RPM example; commercial steel/aerospace units span ~7,700–36,750 RPM):* `350 kg` forged AISI 4340 steel rotor (`r = 0.30 m`, `L = 0.16 m`, `I = 15.75 kg·m²`), 10,000 → 5,000 RPM speed range, 8.63 MJ (2.40 kWh) total stored energy (1.80 kWh usable), 500 kW rated output, 750 V nominal DC bus.
- **Centrifugal Hoop Stress Distinction:**
  - Thin-ring upper bound: `σ = ρ·ω²·r²` (~775 MPa at 10,000 RPM).
  - Solid disc peak stress: `σ_max = ((3 + ν) / 8) · ρ · ω² · r²` (~319 MPa at 10,000 RPM — lower peak stress by roughly `((3 + ν) / 8)` relative to the thin-ring bound).
- **Modular TypeScript Engine** (`src/engineering/GridKineticEngine.ts`):
  1. `KineticFlywheelPlant` — Fourth-order Runge–Kutta (RK4) transient load-step solver tracking ω(t), RPM droop, DC-bus voltage sag, inverter latency, and usable ride-through energy clamped at `ω_min`.
  2. `ThermalWindageSolver` — Operating in a low-pressure chamber that significantly reduces aerodynamic windage drag (modeled explicitly via `P_windage = C_f · π · ρ(P_vac) · ω³ · r⁴ · L`), coupled with stator I²R, rotor eddy-current loss, and a two-lump rotor/housing thermal ODE.
  3. `ActiveMagneticBearingPID` — Linearized radial AMB (`F_em = kᵢ·i_c + kₓ·x` with open-loop destabilizing magnetic pull `kₓ > 0`, requiring closed-loop proportional gain `K_p·kᵢ > kₓ` for stability), rotating unbalance (`m·e·ω²`), and irreversible 0.35 mm touchdown contact latch inside a 0.50 mm radial air gap.
  4. `MonteCarloReliabilityEngine` — Seeded deterministic (LCG + Box-Muller) 1,000-trial Weibull inverse-transform series reliability outputting B10 life, Mean Time to First Failure (non-repairable series time-to-first-failure), 10-year survival %, and dominant bottleneck component.
- **Typical Deployment Environments** *(proposed deployment categories, not confirmed installations):* AI hyperscale data-center power rooms, HPC facilities, semiconductor fabs, and utility frequency-response stations.

## Multi-Level Educational Framework

Inside **Datasheets & Essays → 5-Part Blueprints & Guides** (plus the **Verification & Standards** tab), each flagship assembly presents:

1. **8th-Grade Student Explanation** — Plain-language physical analogies.
2. **Engineering Architecture & Standards** — Materials, failure boundaries, and standards context.
3. **Core Mathematical Formulas** — Equations with units, sign conventions, and explicit qualifiers.
4. **Interactive SVG Blueprint & Assembly Sequence** — Adjustable layer separation, Animate Assembly, Download SVG export, and numbered steps.
5. **Typical Deployment Environments & Accuracy Notes** — Proposed application categories paired with modeling caveats.

## Technology Stack & Repository Structure

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4 (bundled locally with zero CDN runtime dependencies), Three.js, Lucide Icons
- **Backend:** Express (`server.ts`) hosting Vite dev middleware / static production bundles and optional opt-in `POST /api/engineering-review` (`@google/genai`)

```text
├── index.html                           # Application entry HTML
├── package.json                         # Dependencies and build/lint/dev scripts
├── server.ts                            # Express server + optional Gemini deep-audit route
├── LICENSE                              # MIT License
├── README.md                            # Project documentation & verification dossier
└── src/
    ├── App.tsx                          # Top-level Three.js twin shell & parameter controls
    ├── index.css                        # Tailwind CSS v4 styles & CAD theme utilities
    ├── cad/
    │   └── cadBuilders.ts               # Procedural Three.js geometry for all 5 assemblies
    ├── components/
    │   ├── CadViewport.tsx              # Interactive Three.js viewport & explode controls
    │   ├── DatasheetModal.tsx           # Datasheets, 5-part guides, essays & verification matrix
    │   ├── KineticLabModal.tsx          # KPI cards + 4 SVG plots (RK4, Thermal, AMB, Weibull MC)
    │   └── ValidationDrawer.tsx         # Parameter sliders, 3-agent verdicts & opt-in AI review
    └── engineering/
        ├── GridKineticEngine.ts         # Zero-dependency 5-module flywheel simulation package
        └── physics.ts                   # Sourced datasheet presets & deterministic evaluators
```

## Run Locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser. Optional server-side deep reviews use `GEMINI_API_KEY` from the server environment.

To type-check and build for production:

```bash
npm run lint
npm run build
```

## Evidence & Validation Roadmap

Future validation artifacts will be added as empirical measurements and external reviews are completed:

- Unit-test suite verifying energy conservation and closed-form Weibull B10 analytical convergence.
- Analytical benchmark comparisons and CSV simulation export.
- Physical laboratory test comparisons (airflow/static pressure rig, cold-plate `R_th` bench, PEM polarization curve, AMB dynamic frequency response, and rotor spin-pit characterization).

## Engineering Validation Disclaimer & Strategic Context

TwinGuard 3D is an educational, exploratory, and research-oriented platform. Default rotor dimensions, bearing air gaps, vacuum pressures, PID gains, and Weibull parameters represent illustrative design assumptions rather than vendor test data or certified equipment performance. Outputs from this software must not be used as the sole basis for equipment qualification, safety certification, procurement, pressure-system approval, or commercial deployment without physical testing and accredited standards compliance.

**SelectUSA & RVO Context:** While TwinGuard 3D explores engineering challenges relevant to US and European infrastructure programs (SelectUSA, RVO), this software demonstrator should not be interpreted as evidence of manufacturing operations, customer contracts, regulatory certification, or commercial deployment.

## License

Released under the **MIT License**. See [`LICENSE`](LICENSE).
