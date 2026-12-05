import React, { useMemo } from 'react';
import { RefreshCw, X } from 'lucide-react';
import {
  FlywheelAdvancedAnalysis,
  FlywheelOperatingParams,
} from '../engineering/physics';

interface KineticLabModalProps {
  open: boolean;
  onClose: () => void;
  flyParams: FlywheelOperatingParams;
  onChangeFlyParams: (next: FlywheelOperatingParams) => void;
  analysis: FlywheelAdvancedAnalysis;
}

export const KineticLabModal: React.FC<KineticLabModalProps> = ({
  open,
  onClose,
  flyParams,
  onChangeFlyParams,
  analysis,
}) => {
  const {
    transient,
    minDcBusV,
    endRpm,
    thermalHistory,
    thermalSteady,
    ambHistory,
    ambPeakExcursionMm,
    ambTouchdownLatched,
    ambNaturalFreqHz,
    ambDampingRatio,
    reliability,
    specs,
  } = analysis;

  const initialUsableKWh = transient[0]?.storedEnergyKWh ?? 0;
  const endUsableKWh = transient[transient.length - 1]?.storedEnergyKWh ?? 0;
  const dcBusSagV = Math.max(0, specs.dcBusNominalV - minDcBusV);

  // Build SVG polyline paths for RK4 Transient (RPM & Vdc)
  const transientPaths = useMemo(() => {
    const w = 440;
    const h = 150;
    const padL = 42;
    const padR = 40;
    const padT = 14;
    const padB = 24;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;
    const maxT = transient[transient.length - 1]?.t || 5;
    const rpmTop = Math.max(flyParams.maxRpm * 1.05, 10500);
    const rpmBot = Math.max(0, flyParams.minRpm * 0.8);
    const vTop = 800;
    const vBot = Math.min(600, minDcBusV - 30);

    const rpmPts: string[] = [];
    const vPts: string[] = [];
    for (const pt of transient) {
      const x = padL + (pt.t / maxT) * plotW;
      const yRpm =
        padT + plotH - ((pt.rpm - rpmBot) / Math.max(1, rpmTop - rpmBot)) * plotH;
      const yV =
        padT + plotH - ((pt.dcBusVoltage - vBot) / Math.max(1, vTop - vBot)) * plotH;
      rpmPts.push(`${x.toFixed(1)},${Math.min(padT + plotH, Math.max(padT, yRpm)).toFixed(1)}`);
      vPts.push(`${x.toFixed(1)},${Math.min(padT + plotH, Math.max(padT, yV)).toFixed(1)}`);
    }
    return {
      w,
      h,
      padL,
      padR,
      padT,
      padB,
      plotW,
      plotH,
      rpmTop,
      rpmBot,
      vTop,
      vBot,
      rpmLine: rpmPts.join(' '),
      vLine: vPts.join(' '),
    };
  }, [transient, flyParams.maxRpm, flyParams.minRpm, minDcBusV]);

  // Build SVG polyline for AMB Radial Orbit (x, y in um inside 500 um air-gap)
  const ambOrbitPath = useMemo(() => {
    const size = 200;
    const cx = size / 2;
    const cy = size / 2;
    const maxRadiusUm = 500; // 0.5 mm mechanical air-gap
    const scale = (size / 2 - 14) / maxRadiusUm;
    const pts = ambHistory.map((pt) => {
      const xUm = pt.x * 1e6;
      const yUm = pt.y * 1e6;
      const px = cx + Math.max(-maxRadiusUm, Math.min(maxRadiusUm, xUm)) * scale;
      const py = cy - Math.max(-maxRadiusUm, Math.min(maxRadiusUm, yUm)) * scale;
      return `${px.toFixed(1)},${py.toFixed(1)}`;
    });
    return {
      size,
      cx,
      cy,
      airGapR: 500 * scale,
      touchdownR: 350 * scale,
      line: pts.join(' '),
    };
  }, [ambHistory]);

  // Build SVG polyline for Thermal 1-hr integration (Rotor & Housing degC)
  const thermalPaths = useMemo(() => {
    const w = 440;
    const h = 135;
    const padL = 42;
    const padR = 16;
    const padT = 14;
    const padB = 24;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;
    const maxT = thermalHistory[thermalHistory.length - 1]?.t || 3600;
    const maxTemp = Math.max(
      45,
      ...thermalHistory.map((pt) => Math.max(pt.rotorTempC, pt.housingTempC)),
    );
    const minTemp = 20;

    const rPts: string[] = [];
    const hPts: string[] = [];
    for (const pt of thermalHistory) {
      const x = padL + (pt.t / maxT) * plotW;
      const yR = padT + plotH - ((pt.rotorTempC - minTemp) / Math.max(1, maxTemp - minTemp)) * plotH;
      const yH =
        padT + plotH - ((pt.housingTempC - minTemp) / Math.max(1, maxTemp - minTemp)) * plotH;
      rPts.push(`${x.toFixed(1)},${yR.toFixed(1)}`);
      hPts.push(`${x.toFixed(1)},${yH.toFixed(1)}`);
    }
    return { w, h, padL, padT, plotW, plotH, maxTemp, minTemp, rLine: rPts.join(' '), hLine: hPts.join(' ') };
  }, [thermalHistory]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Grid-KineticGuard 3D Solver and Monte Carlo Lab"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#030d1c]/85 p-4"
      onClick={onClose}
    >
      <div
        className="cad-scroll max-h-[90vh] w-full max-w-6xl overflow-y-auto border border-[#2b6cb0] bg-[#071a33] p-6 text-[#d4e8ff] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#1d4169] pb-4">
          <div>
            <div className="text-xs font-medium text-[#ffb547]">
              GridKineticEngine.ts · Pure TypeScript Client-Side Solvers
            </div>
            <h2 className="font-display mt-0.5 text-2xl font-semibold text-white">
              Grid-KineticGuard 3D — Transient, AMB PID, Thermal &amp; Weibull Monte Carlo Lab
            </h2>
            <p className="mt-1 text-xs text-[#84aad4]">
              Worked design example ({specs.massKg.toFixed(0)} kg rotor, r = {specs.radiusM} m,{' '}
              {flyParams.maxRpm.toLocaleString()} RPM). Defaults are design assumptions requiring test-rig validation.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close kinetic lab"
            className="border border-[#244f7d] p-1.5 text-[#8fb4de] hover:border-[#ffb547] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Top 4-Card Live Solver KPI Dashboard */}
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="border border-[#1f446d] bg-[#061428] px-3.5 py-2.5">
            <div className="text-[10px] font-medium tracking-wider text-[#84aad4] uppercase">
              Rotor Speed (RK4 Step)
            </div>
            <div className="font-mono-tabular mt-1 text-xl font-semibold text-white">
              {flyParams.maxRpm.toLocaleString()} <span className="text-xs font-normal text-[#84aad4]">RPM</span>
            </div>
            <div className="font-mono-tabular mt-0.5 text-[11px] text-[#9ec2ea]">
              Post-5s end: {endRpm.toFixed(0)} RPM
            </div>
          </div>

          <div className="border border-[#1f446d] bg-[#061428] px-3.5 py-2.5">
            <div className="text-[10px] font-medium tracking-wider text-[#84aad4] uppercase">
              Usable Ride-Through Energy
            </div>
            <div className="font-mono-tabular mt-1 text-xl font-semibold text-[#ffb547]">
              {initialUsableKWh.toFixed(2)} <span className="text-xs font-normal text-[#84aad4]">kWh</span>
            </div>
            <div className="font-mono-tabular mt-0.5 text-[11px] text-[#9ec2ea]">
              Remaining @ 5s: {endUsableKWh.toFixed(2)} kWh
            </div>
          </div>

          <div className="border border-[#1f446d] bg-[#061428] px-3.5 py-2.5">
            <div className="text-[10px] font-medium tracking-wider text-[#84aad4] uppercase">
              Min DC-Bus Voltage
            </div>
            <div className="font-mono-tabular mt-1 text-xl font-semibold text-[#38bdf8]">
              {minDcBusV.toFixed(1)} <span className="text-xs font-normal text-[#84aad4]">V</span>
            </div>
            <div className="font-mono-tabular mt-0.5 text-[11px] text-[#9ec2ea]">
              Sag −{dcBusSagV.toFixed(1)} V from {specs.dcBusNominalV} V nom
            </div>
          </div>

          <div className="border border-[#1f446d] bg-[#061428] px-3.5 py-2.5">
            <div className="text-[10px] font-medium tracking-wider text-[#84aad4] uppercase">
              10-Yr Weibull Survival
            </div>
            <div className="font-mono-tabular mt-1 text-xl font-semibold text-emerald-400">
              {reliability.tenYearSurvivalProbabilityPct.toFixed(1)}
              <span className="text-xs font-normal text-[#84aad4]">%</span>
            </div>
            <div className="font-mono-tabular mt-0.5 text-[11px] text-[#9ec2ea]">
              B10 {(reliability.b10LifeHours / 1000).toFixed(1)} kh · Bottleneck: {reliability.dominantFailureBottleneck}
            </div>
          </div>
        </div>

        {/* Exploratory Simulation Readiness Notice */}
        <div className="mt-3 border border-[#1f446d] bg-[#061529] px-3.5 py-2 text-[11px] text-[#9dc0e6]">
          <span className="font-semibold text-[#ffb547]">Exploratory Simulation:</span> Computed
          metrics reflect worked-example rotor parameters and uncertified design assumptions (not
          UL 1778 or IEC 62040-3 test-rig qualification).
        </div>

        {/* Interactive Lab Controls Strip */}
        <div className="mt-4 grid gap-3 border border-[#1f446d] bg-[#081d38] p-3.5 sm:grid-cols-4">
          <div>
            <div className="flex justify-between text-[11px] text-[#9ec2ea]">
              <span>Base UPS Load</span>
              <span className="font-mono-tabular font-semibold text-white">{flyParams.loadKw} kW</span>
            </div>
            <input
              type="range"
              className="cad-slider mt-1.5"
              min={100}
              max={800}
              step={25}
              value={flyParams.loadKw}
              onChange={(e) => onChangeFlyParams({ ...flyParams, loadKw: Number(e.target.value) })}
            />
          </div>

          <div>
            <div className="flex justify-between text-[11px] text-[#9ec2ea]">
              <span>GPU Rack Step Spike</span>
              <span className="font-mono-tabular font-semibold text-[#ffb547]">
                +{flyParams.stepLoadKw} kW
              </span>
            </div>
            <input
              type="range"
              className="cad-slider mt-1.5"
              min={0}
              max={450}
              step={25}
              value={flyParams.stepLoadKw}
              onChange={(e) =>
                onChangeFlyParams({ ...flyParams, stepLoadKw: Number(e.target.value) })
              }
            />
          </div>

          <div>
            <div className="flex justify-between text-[11px] text-[#9ec2ea]">
              <span>Chamber Vacuum</span>
              <span className="font-mono-tabular font-semibold text-white">{flyParams.vacuumPa} Pa</span>
            </div>
            <select
              value={flyParams.vacuumPa}
              onChange={(e) => onChangeFlyParams({ ...flyParams, vacuumPa: Number(e.target.value) })}
              className="mt-1 w-full border border-[#2d5f94] bg-[#0a2444] px-2 py-1 text-xs text-white"
            >
              <option value={5}>5 Pa (0.05 mbar · Nominal)</option>
              <option value={50}>50 Pa (0.5 mbar · Warning)</option>
              <option value={1200}>1,200 Pa (12 mbar · Loss of Vacuum)</option>
            </select>
          </div>

          <div className="flex items-end justify-between gap-2">
            <div>
              <div className="text-[11px] text-[#9ec2ea]">Monte Carlo Seed</div>
              <div className="font-mono-tabular text-sm font-semibold text-white">
                #{reliability.seed} · {reliability.trials} trials
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                onChangeFlyParams({
                  ...flyParams,
                  mcSeed: (flyParams.mcSeed % 997) + 17,
                })
              }
              className="inline-flex items-center gap-1.5 border border-[#4f95d4] bg-[#134778] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[#1a5c99]"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Re-seed MC
            </button>
          </div>
        </div>

        {/* 2x2 Engineering Visualizations */}
        <div className="mt-5 grid gap-4 lg:grid-cols-2">
          {/* Panel 1: RK4 Load-Step Transient */}
          <section className="border border-[#1f446d] bg-[#081d38] p-4">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="font-display text-lg font-semibold text-white">
                1. RK4 Load-Step Response (0–5 s)
              </h3>
              <span className="font-mono-tabular text-xs text-[#38bdf8]">
                Min Bus: {minDcBusV.toFixed(1)} V · End Speed: {endRpm.toFixed(0)} RPM
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-[#84aad4]">
              Step applied at t = 0.25 s ({flyParams.loadKw} → {flyParams.loadKw + flyParams.stepLoadKw} kW).
              Rotor clamps energy extraction at {flyParams.minRpm.toLocaleString()} RPM while DC-bus shows sag.
            </p>
            <svg
              viewBox={`0 0 ${transientPaths.w} ${transientPaths.h}`}
              className="mt-2 w-full border border-[#173659] bg-[#061428]"
              role="img"
              aria-label="RK4 Load-Step Speed and DC-Bus Voltage Plot"
            >
              {/* Grid lines */}
              {[0.25, 0.5, 0.75].map((f) => {
                const y = transientPaths.padT + transientPaths.plotH * f;
                return (
                  <line
                    key={f}
                    x1={transientPaths.padL}
                    x2={transientPaths.w - transientPaths.padR}
                    y1={y}
                    y2={y}
                    stroke="#173659"
                    strokeDasharray="3 3"
                  />
                );
              })}
              <polyline
                fill="none"
                stroke="#ffb547"
                strokeWidth="2"
                points={transientPaths.rpmLine}
              />
              <polyline
                fill="none"
                stroke="#38bdf8"
                strokeWidth="2"
                strokeDasharray="5 3"
                points={transientPaths.vLine}
              />
              <text x={8} y={20} fill="#ffb547" fontSize="9" fontFamily="IBM Plex Mono">
                {Math.round(transientPaths.rpmTop)} RPM
              </text>
              <text x={8} y={transientPaths.h - 24} fill="#ffb547" fontSize="9" fontFamily="IBM Plex Mono">
                {Math.round(transientPaths.rpmBot)}
              </text>
              <text
                x={transientPaths.w - 36}
                y={20}
                fill="#38bdf8"
                fontSize="9"
                fontFamily="IBM Plex Mono"
              >
                {transientPaths.vTop}V
              </text>
              <text
                x={transientPaths.w - 36}
                y={transientPaths.h - 24}
                fill="#38bdf8"
                fontSize="9"
                fontFamily="IBM Plex Mono"
              >
                {Math.round(transientPaths.vBot)}V
              </text>
              <text
                x={transientPaths.padL}
                y={transientPaths.h - 6}
                fill="#84aad4"
                fontSize="9"
                fontFamily="IBM Plex Mono"
              >
                0.0s (Amber = RPM · Dashed Cyan = V_dc)
              </text>
              <text
                x={transientPaths.w - 58}
                y={transientPaths.h - 6}
                fill="#84aad4"
                fontSize="9"
                fontFamily="IBM Plex Mono"
              >
                5.0s
              </text>
            </svg>
          </section>

          {/* Panel 2: Thermal Windage & Rotor/Housing Integration */}
          <section className="border border-[#1f446d] bg-[#081d38] p-4">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="font-display text-lg font-semibold text-white">
                2. Vacuum Windage &amp; Thermal ODE (1 hr)
              </h3>
              <span className="font-mono-tabular text-xs text-[#ffb547]">
                Total Loss: {thermalSteady.totalLossW.toFixed(0)} W
              </span>
            </div>
            <div className="mt-1.5 grid grid-cols-3 gap-2 text-[11px]">
              <div className="border border-[#173659] bg-[#061428] px-2 py-1">
                <div className="text-[#84aad4]">Windage Drag</div>
                <div className="font-mono-tabular font-semibold text-white">
                  {thermalSteady.windageLossW.toFixed(1)} W
                </div>
              </div>
              <div className="border border-[#173659] bg-[#061428] px-2 py-1">
                <div className="text-[#84aad4]">Stator I²R</div>
                <div className="font-mono-tabular font-semibold text-white">
                  {thermalSteady.statorCopperLossW.toFixed(0)} W
                </div>
              </div>
              <div className="border border-[#173659] bg-[#061428] px-2 py-1">
                <div className="text-[#84aad4]">Rotor / Housing</div>
                <div className="font-mono-tabular font-semibold text-white">
                  {thermalSteady.rotorTempC.toFixed(1)} / {thermalSteady.housingTempC.toFixed(1)} °C
                </div>
              </div>
            </div>
            <svg
              viewBox={`0 0 ${thermalPaths.w} ${thermalPaths.h}`}
              className="mt-2 w-full border border-[#173659] bg-[#061428]"
              role="img"
              aria-label="1-hour Rotor and Housing Temperature Rise Plot"
            >
              <polyline fill="none" stroke="#fb7185" strokeWidth="2" points={thermalPaths.rLine} />
              <polyline
                fill="none"
                stroke="#34d399"
                strokeWidth="2"
                strokeDasharray="4 3"
                points={thermalPaths.hLine}
              />
              <text x={8} y={20} fill="#fb7185" fontSize="9" fontFamily="IBM Plex Mono">
                {thermalPaths.maxTemp.toFixed(1)}°C
              </text>
              <text x={8} y={thermalPaths.h - 24} fill="#84aad4" fontSize="9" fontFamily="IBM Plex Mono">
                {thermalPaths.minTemp}°C
              </text>
              <text
                x={thermalPaths.padL}
                y={thermalPaths.h - 6}
                fill="#84aad4"
                fontSize="9"
                fontFamily="IBM Plex Mono"
              >
                t=0 (Rose = Rotor Hub · Dashed Emerald = Housing)
              </text>
              <text
                x={thermalPaths.w - 44}
                y={thermalPaths.h - 6}
                fill="#84aad4"
                fontSize="9"
                fontFamily="IBM Plex Mono"
              >
                3600s
              </text>
            </svg>
          </section>

          {/* Panel 3: Active Magnetic Bearing PID Radial Orbit */}
          <section className="border border-[#1f446d] bg-[#081d38] p-4">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="font-display text-lg font-semibold text-white">
                3. Active Magnetic Bearing (AMB) PID Orbit
              </h3>
              <span
                className={`font-mono-tabular text-xs font-semibold ${
                  ambTouchdownLatched ? 'text-rose-400' : 'text-emerald-400'
                }`}
              >
                {ambTouchdownLatched ? 'TOUCHDOWN CONTACT LATCHED' : 'LEVITATED IN AIR GAP'}
              </span>
            </div>
            <div className="mt-2 flex flex-col items-center gap-4 sm:flex-row">
              <svg
                viewBox={`0 0 ${ambOrbitPath.size} ${ambOrbitPath.size}`}
                className="h-44 w-44 shrink-0 border border-[#173659] bg-[#061428]"
                role="img"
                aria-label="AMB Radial Orbit Inside 500 micrometer Air Gap"
              >
                <circle
                  cx={ambOrbitPath.cx}
                  cy={ambOrbitPath.cy}
                  r={ambOrbitPath.airGapR}
                  fill="none"
                  stroke="#3b82f6"
                  strokeWidth="1.2"
                />
                <circle
                  cx={ambOrbitPath.cx}
                  cy={ambOrbitPath.cy}
                  r={ambOrbitPath.touchdownR}
                  fill="none"
                  stroke="#fb7185"
                  strokeDasharray="4 3"
                  strokeWidth="1.2"
                />
                <line
                  x1={ambOrbitPath.cx}
                  x2={ambOrbitPath.cx}
                  y1={8}
                  y2={ambOrbitPath.size - 8}
                  stroke="#173659"
                />
                <line
                  x1={8}
                  x2={ambOrbitPath.size - 8}
                  y1={ambOrbitPath.cy}
                  y2={ambOrbitPath.cy}
                  stroke="#173659"
                />
                <polyline
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth="1.8"
                  points={ambOrbitPath.line}
                />
                <text x={8} y={14} fill="#84aad4" fontSize="8" fontFamily="IBM Plex Mono">
                  Outer: 500µm gap
                </text>
                <text x={8} y={ambOrbitPath.size - 6} fill="#fb7185" fontSize="8" fontFamily="IBM Plex Mono">
                  Dashed: 350µm touchdown
                </text>
              </svg>
              <div className="flex-1 space-y-2 text-xs">
                <div className="grid grid-cols-2 gap-2">
                  <div className="border border-[#173659] bg-[#061428] p-2">
                    <div className="text-[10px] text-[#84aad4]">PEAK EXCURSION</div>
                    <div className="font-mono-tabular text-sm font-semibold text-white">
                      {(ambPeakExcursionMm * 1000).toFixed(1)} µm
                    </div>
                  </div>
                  <div className="border border-[#173659] bg-[#061428] p-2">
                    <div className="text-[10px] text-[#84aad4]">NATURAL FREQ / ζ</div>
                    <div className="font-mono-tabular text-sm font-semibold text-white">
                      {ambNaturalFreqHz.toFixed(1)} Hz · ζ={ambDampingRatio.toFixed(2)}
                    </div>
                  </div>
                </div>
                <p className="text-[11px] leading-relaxed text-[#9dc0e6]">
                  Linearized actuator <span className="font-mono-tabular text-white">F = kᵢ·i_c + kₓ·x</span>{' '}
                  stabilizes positive destabilizing magnetic stiffness (<span className="font-mono-tabular">kₓ &gt; 0</span>,
                  requiring <span className="font-mono-tabular">K_p·kᵢ &gt; kₓ</span>) and rotating unbalance (
                  <span className="font-mono-tabular">m·e·ω²</span>). Any excursion beyond 350 µm latches a mechanical
                  touchdown contact event requiring bearing inspection.
                </p>
              </div>
            </div>
          </section>

          {/* Panel 4: Monte Carlo Weibull Reliability */}
          <section className="border border-[#1f446d] bg-[#081d38] p-4">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="font-display text-lg font-semibold text-white">
                4. Weibull Monte Carlo Reliability ({reliability.trials} Trials)
              </h3>
              <span className="font-mono-tabular text-xs text-emerald-400">
                10-Yr Survival: {reliability.tenYearSurvivalProbabilityPct.toFixed(1)}%
              </span>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-2 text-xs">
              <div className="border border-[#173659] bg-[#061428] p-2">
                <div className="text-[10px] text-[#84aad4]">B10 LIFE</div>
                <div className="font-mono-tabular text-sm font-semibold text-white">
                  {(reliability.b10LifeHours / 1000).toFixed(1)} kh
                </div>
              </div>
              <div className="border border-[#173659] bg-[#061428] p-2">
                <div className="text-[10px] text-[#84aad4]">MEAN TIME TO 1ST FAIL</div>
                <div className="font-mono-tabular text-sm font-semibold text-white">
                  {(reliability.meanTimeToFirstFailureHours / 1000).toFixed(1)} kh
                </div>
              </div>
              <div className="border border-[#173659] bg-[#061428] p-2">
                <div className="text-[10px] text-[#84aad4]">BOTTLENECK</div>
                <div className="truncate font-semibold text-[#ffb547]">
                  {reliability.dominantFailureBottleneck}
                </div>
              </div>
            </div>
            <div className="mt-3 space-y-2">
              {reliability.components.map((comp) => (
                <div key={comp.name} className="text-[11px]">
                  <div className="flex justify-between text-[#b9d6f4]">
                    <span>{comp.name}</span>
                    <span className="font-mono-tabular text-white">
                      {comp.limitingTrialsPct.toFixed(1)}% first-fail · B10 {(comp.b10Hours / 1000).toFixed(0)} kh
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full bg-[#061428]">
                    <div
                      className="h-1.5 bg-[#ffb547]"
                      style={{ width: `${Math.min(100, comp.limitingTrialsPct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-2 text-[10px] text-[#7ca4cf]">
              Non-repairable series-system time-to-first-failure (distinct from repairable MTBF). Weibull
              parameters are design assumptions requiring empirical component life validation.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
};
