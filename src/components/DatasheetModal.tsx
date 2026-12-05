import React, { useEffect, useRef, useState } from 'react';
import { Download, Play, X } from 'lucide-react';
import {
  FAN_PRESETS,
  FLYWHEEL_MATERIALS,
  FLYWHEEL_PRESETS,
  FLYWHEEL_REFERENCE_SYSTEMS,
  IMPELLER_MATERIALS,
  ORV3_PRESETS,
  PLATE_PRESETS,
  SystemId,
} from '../engineering/physics';

interface StackLayer {
  name: string;
  color: string;
  w: number;
  h: number;
}

const ExplodedStackBlueprint: React.FC<{
  moduleId: string;
  title: string;
  layers: StackLayer[];
}> = ({ moduleId, title, layers }) => {
  const [gap, setGap] = useState(36);
  const [animating, setAnimating] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
    };
  }, []);

  const handleAnimate = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    const targetAssembled = gap > 18;
    let cur = gap;
    setAnimating(true);
    timerRef.current = window.setInterval(() => {
      cur = targetAssembled ? cur - 2 : cur + 2;
      if ((targetAssembled && cur <= 4) || (!targetAssembled && cur >= 48)) {
        cur = targetAssembled ? 4 : 48;
        if (timerRef.current !== null) window.clearInterval(timerRef.current);
        timerRef.current = null;
        setAnimating(false);
      }
      setGap(cur);
    }, 24);
  };

  const W = 640;
  const cx = 148;
  const top = 36;
  const totalH = layers.reduce((acc, l) => acc + l.h, 0) + gap * (layers.length - 1) + top + 24;
  const reversed = [...layers].map((l, idx) => ({ ...l, stepNo: idx + 1 })).reverse();

  let cursorY = top;
  const positioned = reversed.map((layer) => {
    const y = cursorY;
    cursorY += layer.h + gap;
    return { ...layer, y };
  });

  const handleDownloadSvg = () => {
    const esc = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
    const body = positioned
      .map((l) => {
        const ty = l.y + l.h / 2;
        return `<rect x="${cx - l.w / 2}" y="${l.y}" width="${l.w}" height="${l.h}" rx="2" fill="${l.color}" stroke="#0a1620" stroke-width="1"/>
<circle cx="${cx + 175}" cy="${ty}" r="10" fill="none" stroke="#ffb020"/>
<text x="${cx + 175}" y="${ty + 4}" fill="#ffb020" font-family="Arial,sans-serif" font-size="12" font-weight="700" text-anchor="middle">${l.stepNo}</text>
<line x1="${cx + l.w / 2}" y1="${ty}" x2="${cx + 165}" y2="${ty}" stroke="#86a9c4" stroke-width="0.8"/>
<text x="${cx + 195}" y="${ty + 4}" fill="#dcecf7" font-family="Barlow,Arial,sans-serif" font-size="13">${esc(l.name)}</text>`;
      })
      .join('\n');

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${totalH}" width="${W}" height="${totalH}" role="img" aria-label="${esc(title)} exploded-to-assembly schematic">
<rect width="${W}" height="${totalH}" fill="#06111b"/>
<text x="12" y="22" fill="#dcecf7" font-family="Barlow Condensed,Arial,sans-serif" font-size="17" font-weight="600">${esc(title)}</text>
<line x1="${cx}" y1="${top - 6}" x2="${cx}" y2="${totalH - 12}" stroke="#ffb020" stroke-width="1" stroke-dasharray="6 4" opacity="0.8"/>
${body}
</svg>`;
    const blob = new Blob([svg], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${moduleId}-exploded-blueprint.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="border border-[#1f446d] bg-[#081d38] p-3">
      <div className="overflow-x-auto border border-[#173659] bg-[#06111b]">
        <svg
          viewBox={`0 0 ${W} ${totalH}`}
          className="h-auto w-full min-w-[460px]"
          role="img"
          aria-label={`${title} interactive exploded-to-assembly blueprint`}
        >
          <rect width={W} height={totalH} fill="#06111b" />
          <text
            x={12}
            y={22}
            fill="#dcecf7"
            fontFamily="Barlow Condensed, Arial, sans-serif"
            fontSize={17}
            fontWeight={600}
          >
            {title}
          </text>
          <line
            x1={cx}
            y1={top - 6}
            x2={cx}
            y2={totalH - 12}
            stroke="#ffb020"
            strokeWidth={1}
            strokeDasharray="6 4"
            opacity={0.8}
          />
          {positioned.map((l) => {
            const ty = l.y + l.h / 2;
            return (
              <g key={l.stepNo}>
                <rect
                  x={cx - l.w / 2}
                  y={l.y}
                  width={l.w}
                  height={l.h}
                  rx={2}
                  fill={l.color}
                  stroke="#0a1620"
                  strokeWidth={1}
                />
                <circle cx={cx + 175} cy={ty} r={10} fill="none" stroke="#ffb020" />
                <text
                  x={cx + 175}
                  y={ty + 4}
                  fill="#ffb020"
                  fontFamily="IBM Plex Mono, monospace"
                  fontSize={11}
                  fontWeight={700}
                  textAnchor="middle"
                >
                  {l.stepNo}
                </text>
                <line
                  x1={cx + l.w / 2}
                  y1={ty}
                  x2={cx + 165}
                  y2={ty}
                  stroke="#86a9c4"
                  strokeWidth={0.8}
                />
                <text x={cx + 195} y={ty + 4} fill="#dcecf7" fontSize={12.5}>
                  {l.name}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs">
        <span className="text-[#9ec2ea] whitespace-nowrap">Separation</span>
        <input
          type="range"
          min={4}
          max={60}
          value={gap}
          onChange={(e) => setGap(Number(e.target.value))}
          aria-label={`Explode separation for ${title}`}
          className="cad-slider flex-1 min-w-[140px]"
        />
        <span className="font-mono-tabular w-10 text-right text-[#ffb547]">{gap}px</span>
        <button
          type="button"
          onClick={handleAnimate}
          className="inline-flex items-center gap-1.5 border border-[#4f95d4] bg-[#134778] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#1a5c99]"
        >
          <Play className="h-3 w-3" aria-hidden="true" />
          {animating ? 'Animating...' : gap > 18 ? 'Animate Assembly' : 'Animate Explode'}
        </button>
        <button
          type="button"
          onClick={handleDownloadSvg}
          className="inline-flex items-center gap-1.5 border border-[#22d3ee]/70 px-2.5 py-1 text-xs font-medium text-[#22d3ee] hover:bg-[#22d3ee] hover:text-[#041821]"
        >
          <Download className="h-3 w-3" aria-hidden="true" />
          Download SVG
        </button>
      </div>
    </div>
  );
};

interface DatasheetModalProps {
  open: boolean;
  activeSystem: SystemId;
  onClose: () => void;
  onApplyFanPreset: (presetId: string) => void;
  onApplyPlatePreset: (presetId: string) => void;
  onApplyOrv3Preset: (presetId: string) => void;
}

export const DatasheetModal: React.FC<DatasheetModalProps> = ({
  open,
  activeSystem,
  onClose,
  onApplyFanPreset,
  onApplyPlatePreset,
  onApplyOrv3Preset,
}) => {
  const [tab, setTab] = useState<'datasheets' | 'guides' | 'essays' | 'verification'>('datasheets');
  const [guideModule, setGuideModule] = useState<'cooling' | 'hydrogen' | 'flywheel'>(() =>
    activeSystem === 'pem' ? 'hydrogen' : activeSystem === 'fly' ? 'flywheel' : 'cooling',
  );

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Sourced Datasheets and Engineering Dossier"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#030d1c]/85 p-4"
      onClick={onClose}
    >
      <div
        className="cad-scroll max-h-[88vh] w-full max-w-5xl overflow-y-auto border border-[#2b6cb0] bg-[#071a33] p-6 text-[#d4e8ff] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#1d4169] pb-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-white">
              TwinGuard 3D — Sourced Datasheets, Multi-Level Guides &amp; Essays
            </h2>
            <p className="mt-1 text-xs text-[#84aad4]">
              Corrected vendor specifications, 8th-grade-to-senior-engineer blueprints, and SelectUSA / RVO technical essays.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('datasheets')}
              className={`border px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                tab === 'datasheets'
                  ? 'border-[#ffb547] bg-[#ffb547] font-semibold text-[#181000]'
                  : 'border-[#244f7d] bg-[#09213f] text-[#9ec2ea] hover:text-white'
              }`}
            >
              Corrected Datasheets
            </button>
            <button
              type="button"
              onClick={() => setTab('guides')}
              className={`border px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                tab === 'guides'
                  ? 'border-[#ffb547] bg-[#ffb547] font-semibold text-[#181000]'
                  : 'border-[#244f7d] bg-[#09213f] text-[#9ec2ea] hover:text-white'
              }`}
            >
              5-Part Blueprints &amp; Guides
            </button>
            <button
              type="button"
              onClick={() => setTab('essays')}
              className={`border px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                tab === 'essays'
                  ? 'border-[#ffb547] bg-[#ffb547] font-semibold text-[#181000]'
                  : 'border-[#244f7d] bg-[#09213f] text-[#9ec2ea] hover:text-white'
              }`}
            >
              Engineering Essays
            </button>
            <button
              type="button"
              onClick={() => setTab('verification')}
              className={`border px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                tab === 'verification'
                  ? 'border-[#ffb547] bg-[#ffb547] font-semibold text-[#181000]'
                  : 'border-[#244f7d] bg-[#09213f] text-[#9ec2ea] hover:text-white'
              }`}
            >
              Verification &amp; Standards
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close datasheet and dossier modal"
              className="border border-[#244f7d] p-1.5 text-[#8fb4de] hover:border-[#ffb547] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {tab === 'datasheets' && (
          <div className="space-y-6 pt-5">
            {/* Corrections Notice */}
            <div className="border border-[#2b6cb0] bg-[#09213f] p-3.5 text-xs leading-relaxed text-[#b9d6f4]">
              <strong className="text-[#ffb547]">Brief Corrections Applied:</strong>{' '}
              <strong>9GA0412P3K01</strong> (40×40×28 mm single-rotor) and{' '}
              <strong>PFR0412XHE</strong> (no 40×56 mm datasheet) were removed;{' '}
              <strong>9CRA0412K501</strong> is included for a like-for-like 40×40×56 mm comparison.{' '}
              ORv3 uses <strong>3 kW</strong> modules (not 3.3 kW) with{' '}
              <strong>3-phase Δ 180–305 VAC / Y 360–528 VAC</strong> inputs (no 380 V HVDC in sources).
            </div>

            {/* 1. Fans */}
            <section>
              <div className="mb-2 flex items-baseline justify-between">
                <h3 className="font-display text-lg font-semibold text-white">
                  1. Fan Comparison (40×40×56 mm) {activeSystem === 'fan' ? '· Active' : ''}
                </h3>
                <span className="text-xs text-[#84aad4]">Click any row to load baseline</span>
              </div>
              <div className="overflow-x-auto border border-[#1f446d]">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#1f446d] bg-[#09213f] text-[11px] text-[#8ab1dc]">
                      <th className="px-3 py-2">Model</th>
                      <th className="px-3 py-2">Voltage</th>
                      <th className="px-3 py-2">Max RPM (F / R)</th>
                      <th className="px-3 py-2">Airflow</th>
                      <th className="px-3 py-2">Static Pressure</th>
                      <th className="px-3 py-2">Power / Noise</th>
                      <th className="px-3 py-2">Material (Source)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#173659]">
                    {FAN_PRESETS.map((p) => (
                      <tr
                        key={p.id}
                        onClick={() => {
                          onApplyFanPreset(p.id);
                          onClose();
                        }}
                        className="cursor-pointer transition-colors hover:bg-[#0d2a4e]"
                      >
                        <td className="px-3 py-2 font-semibold text-white">{p.name}</td>
                        <td className="px-3 py-2 text-[#9ec2ea]">{p.ratedVoltage}</td>
                        <td className="font-mono-tabular px-3 py-2 text-white">
                          {p.frontRpm.toLocaleString()} / {p.rearRpm.toLocaleString()}
                        </td>
                        <td className="font-mono-tabular px-3 py-2">{p.airflowCfm.toFixed(2)} CFM</td>
                        <td className="font-mono-tabular px-3 py-2">
                          {p.staticPressureMmH2O.toFixed(1)} mmH₂O ({p.staticPressurePa} Pa)
                        </td>
                        <td className="font-mono-tabular px-3 py-2">
                          {p.powerW} W ({p.currentA} A){p.noiseDba ? ` · ${p.noiseDba} dBA` : ''}
                        </td>
                        <td className="px-3 py-2 text-[#ffb547]">{p.materialNote}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-2 text-[11px] text-[#8cb1d9]">
                Delta lists its material only as &ldquo;Plastic (UL 94 V-0)&rdquo;. PBT-GF30 is a
                common assumption not named in sources. {IMPELLER_MATERIALS.abs.notes}
              </p>
            </section>

            {/* 2. Liquid Cold Plates */}
            <section>
              <div className="mb-2 flex items-baseline justify-between">
                <h3 className="font-display text-lg font-semibold text-white">
                  2. Cold Plate Comparison {activeSystem === 'plate' ? '· Active' : ''}
                </h3>
                <span className="text-xs text-[#84aad4]">
                  OCP max velocity 1.5 m/s · flatness &lt; 0.1 mm
                </span>
              </div>
              <div className="overflow-x-auto border border-[#1f446d]">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#1f446d] bg-[#09213f] text-[11px] text-[#8ab1dc]">
                      <th className="px-3 py-2">Source</th>
                      <th className="px-3 py-2">Load</th>
                      <th className="px-3 py-2">R_th (°C/W)</th>
                      <th className="px-3 py-2">Flow (LPM)</th>
                      <th className="px-3 py-2">ΔP (kPa)</th>
                      <th className="px-3 py-2">Fin Pitch / Wetted Materials</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#173659]">
                    {PLATE_PRESETS.map((p) => (
                      <tr
                        key={p.id}
                        onClick={() => {
                          onApplyPlatePreset(p.id);
                          onClose();
                        }}
                        className="cursor-pointer transition-colors hover:bg-[#0d2a4e]"
                      >
                        <td className="px-3 py-2 font-semibold text-white">{p.name}</td>
                        <td className="font-mono-tabular px-3 py-2">~{p.ratedPowerW} W</td>
                        <td className="font-mono-tabular px-3 py-2 text-white">
                          {p.rthCPerW.toFixed(3)} °C/W
                        </td>
                        <td className="font-mono-tabular px-3 py-2">{p.nominalFlowLpm} LPM</td>
                        <td className="font-mono-tabular px-3 py-2">{p.nominalDpKpa} kPa</td>
                        <td className="px-3 py-2 text-[#9ec2ea]">
                          {p.finPitchMm} · {p.wettedMaterials}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-2 text-[11px] text-[#8cb1d9]">
                Note: CoolIT has a conflicting 0.035 °C/W figure in another OCP document alongside
                the 0.009 °C/W summary. Wetted materials (C11000 copper, EPDM, stainless steel) must
                be confirmed against vendor BOMs.
              </p>
            </section>

            {/* 3. OCP ORv3 Power Shelf */}
            <section>
              <div className="mb-2 flex items-baseline justify-between">
                <h3 className="font-display text-lg font-semibold text-white">
                  3. OCP ORv3 Power Shelf &amp; 3 kW Rectifier{' '}
                  {activeSystem === 'orv3' ? '· Active' : ''}
                </h3>
                <span className="text-xs text-[#84aad4]">
                  97.5% peak · 96.5% full-load w/ fan (no 80 PLUS Titanium in sources)
                </span>
              </div>
              <div className="overflow-x-auto border border-[#1f446d]">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#1f446d] bg-[#09213f] text-[11px] text-[#8ab1dc]">
                      <th className="px-3 py-2">Unit / Reference</th>
                      <th className="px-3 py-2">Rating &amp; Bus</th>
                      <th className="px-3 py-2">AC Input</th>
                      <th className="px-3 py-2">Efficiency</th>
                      <th className="px-3 py-2">Power Factor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#173659]">
                    {ORV3_PRESETS.map((p) => (
                      <tr
                        key={p.id}
                        onClick={() => {
                          onApplyOrv3Preset(p.id);
                          onClose();
                        }}
                        className="cursor-pointer transition-colors hover:bg-[#0d2a4e]"
                      >
                        <td className="px-3 py-2 font-semibold text-white">{p.name}</td>
                        <td className="font-mono-tabular px-3 py-2">
                          {p.modulePowerKw} kW · 50 V AC / 48 V BBU
                        </td>
                        <td className="px-3 py-2">3Φ Δ 180–305 V / Y 360–528 VAC</td>
                        <td className="font-mono-tabular px-3 py-2 text-white">
                          {p.peakEfficiencyPct}% peak / {p.fullLoadEfficiencyPct}% full
                        </td>
                        <td className="font-mono-tabular px-3 py-2 text-[#ffb547]">
                          ≥ {p.pfLimit} (0.9992 meas. @ 240V)
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* 4. Flywheel UPS Reference Systems & Worked Sizing */}
            <section>
              <div className="mb-2 flex items-baseline justify-between">
                <h3 className="font-display text-lg font-semibold text-white">
                  4. Flywheel UPS Reference Systems &amp; Worked Sizing{' '}
                  {activeSystem === 'fly' ? '· Active' : ''}
                </h3>
                <span className="text-xs text-[#84aad4]">
                  Rotor dims, AMB/touchdown gaps &amp; vacuum are design assumptions · ISO 21940-11
                </span>
              </div>
              <div className="overflow-x-auto border border-[#1f446d]">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#1f446d] bg-[#09213f] text-[11px] text-[#8ab1dc]">
                      <th className="px-3 py-2">Sourced System</th>
                      <th className="px-3 py-2">Power</th>
                      <th className="px-3 py-2">Rotor &amp; Speed</th>
                      <th className="px-3 py-2">Ride-Through / Energy</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#173659]">
                    {FLYWHEEL_REFERENCE_SYSTEMS.map((ref) => (
                      <tr key={ref.id} className="hover:bg-[#0d2a4e]">
                        <td className="px-3 py-2 font-semibold text-white">{ref.system}</td>
                        <td className="font-mono-tabular px-3 py-2">{ref.power}</td>
                        <td className="px-3 py-2 text-[#9ec2ea]">{ref.rotorAndSpeed}</td>
                        <td className="font-mono-tabular px-3 py-2 text-[#ffb547]">
                          {ref.rideThroughOrEnergy}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                {Object.values(FLYWHEEL_MATERIALS).map((mat) => (
                  <div key={mat.id} className="border border-[#1f446d] bg-[#081d38] p-3 text-xs">
                    <div className="font-semibold text-white">{mat.shortLabel}</div>
                    <div className="font-mono-tabular mt-1 text-[11px] text-[#ffb547]">
                      ρ = {mat.densityKgM3.toLocaleString()} kg/m³ · Limit {mat.limitMPa} MPa
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-[#9ec2ea]">{mat.notes}</p>
                  </div>
                ))}
              </div>
              <p className="mt-2 text-[11px] text-[#8cb1d9]">
                Worked 10,000 RPM sizing example (own calculation, not a vendor part):{' '}
                {FLYWHEEL_PRESETS[0].sourceNote}. Verify UL 1778 &amp; IEC 62040-3 thresholds before
                hardware release.
              </p>
            </section>

            {/* 5. PEM Fuel Cell Stack */}
            <section className="border border-[#1f446d] bg-[#081d38] p-3.5 text-xs">
              <h4 className="font-display text-base font-semibold text-white">
                5. HydroGuard 3D · 2-Cell &amp; 3-Cell PEM Fuel Cell Stack{' '}
                {activeSystem === 'pem' ? '· Active' : ''}
              </h4>
              <p className="mt-1 text-[#9ec2ea]">
                Diagram-accurate layered stack: 316L &amp; anodized aluminum end plates · dielectric
                insulation coating · copper current collectors · graphite &amp; coated Ti bipolar
                plates (H₂ / O₂ serpentine channels) · Viton/EPDM sub-gaskets · woven carbon GDL ·
                Pt/C catalyst electrodes · PFSA PEM (H⁺ crossover bridge, ≤85 °C) · glowing external
                e⁻ load circuit.
              </p>
            </section>
          </div>
        )}

        {tab === 'guides' && (
          <div className="space-y-4 pt-5 text-sm leading-relaxed text-[#c6def7]">
            <div className="flex flex-wrap items-center justify-between gap-3 border border-[#1f446d] bg-[#081d38] p-3">
              <div className="text-xs text-[#9ec2ea]">
                Five-Level Guide (8th-Grade Analogy → Senior Architecture → Equations → Interactive SVG Blueprint)
              </div>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { id: 'cooling', label: '01. OCP-TwinGuard 3D (Cooling)' },
                    { id: 'hydrogen', label: '02. HydroGuard 3D (PEM)' },
                    { id: 'flywheel', label: '03. Grid-KineticGuard 3D (Flywheel)' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setGuideModule(item.id)}
                    className={`border px-2.5 py-1 text-xs font-medium transition-colors ${
                      guideModule === item.id
                        ? 'border-[#ffb547] bg-[#ffb547] font-semibold text-[#181000]'
                        : 'border-[#244f7d] bg-[#09213f] text-[#9ec2ea] hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {guideModule === 'cooling' && (
              <div className="space-y-3">
                <details open className="border border-[#1f446d] bg-[#081d38] p-4">
                  <summary className="cursor-pointer font-semibold text-white">
                    1. Simple Explanation (8th-Grade Student Level)
                  </summary>
                  <p className="mt-2 text-xs leading-relaxed text-[#d4e8ff]">
                    Imagine running a marathon in a heavy winter coat—you would overheat and collapse. A
                    computer chip (GPU or CPU) is a sprinter inside a tiny metal box. To keep it from
                    melting, we either blow air across metal fins with small, high-speed fans, or pump cold
                    liquid through tiny copper tunnels sitting right on top of the chip.
                  </p>
                </details>

                <details open className="border border-[#1f446d] bg-[#081d38] p-4">
                  <summary className="cursor-pointer font-semibold text-white">
                    2. Engineering Architecture &amp; Standards (Senior Engineer)
                  </summary>
                  <p className="mt-2 text-xs leading-relaxed text-[#d4e8ff]">
                    High-density 1U/2U Open Compute Project (OCP) server blades running 700–1000 W TDP exceed
                    what standard ABS-framed fans can handle. Industrial 40×40×56 mm counter-rotating BLDC fans
                    use UL 94 V-0 polymer impellers (assumed PBT-GF30 or LCP) and dual ball bearings, generating
                    approximately 650 Pa (≈66.8 mmH₂O) at roughly 11,000–17,500 RPM depending on fan design and
                    rotor configuration. Above ~700 W per socket, vendor-reported thermal resistances can approach
                    0.015 °C/W for some high-performance liquid cold plates under stated test conditions (with
                    0.014–0.019 °C/W under OCP OAI guidance, max 1.5 m/s velocity, flatness &lt; 0.1 mm); facility
                    environmental conditions are governed separately by ASHRAE TC 9.9.
                  </p>
                </details>

                <details open className="border border-[#1f446d] bg-[#081d38] p-4">
                  <summary className="cursor-pointer font-semibold text-white">
                    3. Core Mathematical Formulas (With Units &amp; Qualifiers)
                  </summary>
                  <div className="mt-2 grid gap-3 sm:grid-cols-2">
                    <div className="border border-[#173659] bg-[#061428] p-3">
                      <div className="text-[11px] font-semibold text-[#ffb547]">Fan Affinity Laws</div>
                      <div className="font-mono-tabular mt-1 text-xs text-white">
                        Q₂ = Q₁·(N₂/N₁) · ΔP₂ = ΔP₁·(N₂/N₁)² · P₂ = P₁·(N₂/N₁)³
                      </div>
                      <p className="mt-1.5 text-[11px] text-[#9ec2ea]">
                        Q = Airflow [CFM], ΔP = Static Pressure [Pa / mmH₂O], P = Ideal Shaft Power [W], N = Speed [RPM].
                        Valid for the same fan and similar flow; the cube law models ideal shaft power (not
                        measured electrical input), and the installed operating point lies where the scaled fan
                        curve meets the system curve.
                      </p>
                    </div>
                    <div className="border border-[#173659] bg-[#061428] p-3">
                      <div className="text-[11px] font-semibold text-[#38bdf8]">
                        Chip Junction Temperature &amp; Coolant Rise
                      </div>
                      <div className="font-mono-tabular mt-1 text-xs text-white">
                        T_junction = T_inlet + (P_GPU × R_th) · ΔT = Q / (ρ · V̇ · c_p)
                      </div>
                      <p className="mt-1.5 text-[11px] text-[#9ec2ea]">
                        Worked example: A 1000 W GPU at R_th = 0.015 °C/W on 30 °C coolant sits near 45 °C
                        case/junction above ambient thermal interface resistance.
                      </p>
                    </div>
                  </div>
                </details>

                <details open className="border border-[#1f446d] bg-[#081d38] p-4">
                  <summary className="cursor-pointer font-semibold text-white">
                    4. Interactive Drawing &amp; Exploded-to-Assembly Sequence
                  </summary>
                  <div className="mt-3 space-y-3">
                    <ExplodedStackBlueprint
                      moduleId="cooling-fan"
                      title="Counter-Rotating BLDC Fan (40×40×56 mm)"
                      layers={[
                        { name: 'Die-cast aluminum / UL 94 V-0 frame', color: '#b9bec6', w: 280, h: 26 },
                        { name: 'Lower stainless dual ball bearing', color: '#dadde0', w: 96, h: 16 },
                        { name: 'Copper stator windings', color: '#b8683a', w: 150, h: 24 },
                        { name: 'NdFeB rotor (0.5 mm air gap)', color: '#8c9096', w: 190, h: 22 },
                        { name: 'PBT-GF30 / LCP impeller', color: '#2a2d33', w: 260, h: 26 },
                      ]}
                    />
                    <ExplodedStackBlueprint
                      moduleId="cooling-plate"
                      title="Direct-to-Chip Liquid Cold Plate"
                      layers={[
                        { name: 'Copper micro-channel baseplate', color: '#b8683a', w: 280, h: 24 },
                        { name: 'EPDM O-ring perimeter seal', color: '#1a1a1a', w: 280, h: 10 },
                        { name: 'Acrylic / manifold top cover', color: '#7cc4ea', w: 280, h: 26 },
                        { name: 'Inlet & outlet G1/4 ports (≤1.5 m/s)', color: '#c9a22a', w: 120, h: 20 },
                      ]}
                    />
                    <ol className="list-decimal space-y-1 pl-5 text-xs text-[#d4e8ff]">
                      <li>Press-fit stainless-steel dual ball bearings into the hub housing.</li>
                      <li>Mount the wound copper stator core and check insulation resistance.</li>
                      <li>Slide the neodymium permanent-magnet rotor onto the shaft keeping ~0.5 mm radial gap.</li>
                      <li>Seat the EPDM O-ring in the copper cold-plate groove and star-torque perimeter bolts.</li>
                    </ol>
                  </div>
                </details>

                <details open className="border border-[#1f446d] bg-[#081d38] p-4">
                  <summary className="cursor-pointer font-semibold text-white">
                    5. Typical Deployment Environments &amp; Accuracy Notes
                  </summary>
                  <p className="mt-2 text-[11px] text-[#9ec2ea]">
                    Proposed deployment categories (illustrative applications, not confirmed installations):
                  </p>
                  <ul className="mt-1 list-disc space-y-1 pl-5 text-xs text-[#d4e8ff]">
                    <li>AI hyperscale data centers and high-performance computing (HPC) facilities.</li>
                    <li>Cloud server farms and edge telecom micro-data centers.</li>
                  </ul>
                  <p className="mt-2 border border-dashed border-[#ffb547]/60 bg-[#061428] p-2.5 text-[11px] text-[#f3dcae]">
                    Accuracy note: Lumped R_th varies with flow rate, coolant chemistry, and die heat flux;
                    confirm wetted BOMs (C11000 Cu / EPDM / stainless steel) before hardware qualification.
                  </p>
                </details>
              </div>
            )}

            {guideModule === 'hydrogen' && (
              <div className="space-y-3">
                <details open className="border border-[#1f446d] bg-[#081d38] p-4">
                  <summary className="cursor-pointer font-semibold text-white">
                    1. Simple Explanation (8th-Grade Student Level)
                  </summary>
                  <p className="mt-2 text-xs leading-relaxed text-[#d4e8ff]">
                    A normal battery stores electricity in chemicals until it runs empty. A hydrogen fuel cell
                    is more like an engine that keeps going as long as you feed it hydrogen gas and air.
                    Inside a thin plastic-like sheet called the membrane, hydrogen splits into tiny charged
                    particles—making clean electricity while only pure water drips out of the exhaust!
                  </p>
                </details>

                <details open className="border border-[#1f446d] bg-[#081d38] p-4">
                  <summary className="cursor-pointer font-semibold text-white">
                    2. Engineering Architecture &amp; Standards (Senior Engineer)
                  </summary>
                  <p className="mt-2 text-xs leading-relaxed text-[#d4e8ff]">
                    A modular Proton Exchange Membrane (PEM) stack converts chemical Gibbs free energy directly
                    into DC power without combustion. Machined graphite or coated titanium bipolar plates carry
                    humidified H₂ (anode) and O₂/air (cathode) through porous carbon-cloth gas diffusion layers
                    (GDL) to a Pt/C-catalyzed membrane electrode assembly (MEA). Operating around 60–80 °C keeps
                    the polymer hydrated (&gt;85 °C risks dehydration). Stationary fuel-cell architecture
                    references <strong>IEC 62282</strong> and hydrogen fuel purity follows <strong>ISO 14687</strong>.
                  </p>
                </details>

                <details open className="border border-[#1f446d] bg-[#081d38] p-4">
                  <summary className="cursor-pointer font-semibold text-white">
                    3. Core Mathematical Formulas (With LHV/HHV Basis)
                  </summary>
                  <div className="mt-2 grid gap-3 sm:grid-cols-2">
                    <div className="border border-[#173659] bg-[#061428] p-3">
                      <div className="text-[11px] font-semibold text-[#38bdf8]">Nernst Reversible Cell Voltage</div>
                      <div className="font-mono-tabular mt-1 text-xs text-white">
                        E_cell = E⁰ − (R·T / 2F) · ln[ p_H₂O / (p_H₂ · p_O₂^0.5) ]
                      </div>
                      <p className="mt-1.5 text-[11px] text-[#9ec2ea]">
                        E⁰ ≈ 1.229 V, R = 8.314 J/(mol·K), T = Stack Temp [K], F = 96,485 C/mol. Real cell
                        voltage is lower due to activation, ohmic, and mass-transport losses.
                      </p>
                    </div>
                    <div className="border border-[#173659] bg-[#061428] p-3">
                      <div className="text-[11px] font-semibold text-[#34d399]">
                        Faraday H₂ Consumption &amp; Waste Heat (LHV vs HHV Basis)
                      </div>
                      <div className="font-mono-tabular mt-1 text-xs text-white">
                        ṅ_H₂ = (N_cells · I) / (2F) [mol/s] · Q_heat = P_elec · (1.253 / V_cell − 1) [LHV]
                      </div>
                      <p className="mt-1.5 text-[11px] text-[#9ec2ea]">
                        Live UI evaluator uses the LHV thermoneutral basis (1.253 V, vapor exhaust); on an HHV
                        liquid-water basis use 1.481 V: Q_heat = P_elec · (1.481 / V_cell − 1).
                      </p>
                    </div>
                  </div>
                </details>

                <details open className="border border-[#1f446d] bg-[#081d38] p-4">
                  <summary className="cursor-pointer font-semibold text-white">
                    4. Interactive Drawing &amp; Exploded-to-Assembly Sequence
                  </summary>
                  <div className="mt-3 space-y-3">
                    <ExplodedStackBlueprint
                      moduleId="pem-stack"
                      title="PEM Fuel Cell Stack (Repeating Cell Architecture)"
                      layers={[
                        { name: 'Anodized end plate + insulation + Cu collector', color: '#2b6cb8', w: 290, h: 26 },
                        { name: 'Graphite / coated Ti anode bipolar plate + Viton', color: '#555a62', w: 270, h: 22 },
                        { name: 'GDL – MEA (Pt/C catalyst & PFSA PEM) – GDL', color: '#7cc4ea', w: 220, h: 20 },
                        { name: 'Cathode bipolar plate (O₂ / Air channels)', color: '#a4aab0', w: 270, h: 22 },
                        { name: 'Opposite 316L end plate + 4× M10 tie rods', color: '#b9bec6', w: 290, h: 26 },
                      ]}
                    />
                    <ol className="list-decimal space-y-1 pl-5 text-xs text-[#d4e8ff]">
                      <li>Place the end plate, dielectric insulation sheet, and copper current collector on the jig.</li>
                      <li>Stack the graphite or coated-titanium anode bipolar plate and Viton perimeter sub-gasket.</li>
                      <li>Align the GDL–MEA–GDL sandwich so Pt catalyst zones match serpentine channels without tearing.</li>
                      <li>Cap with the cathode plate and opposite end plate; tighten 4× M10 tie rods evenly (18–38 N·m).</li>
                    </ol>
                  </div>
                </details>

                <details open className="border border-[#1f446d] bg-[#081d38] p-4">
                  <summary className="cursor-pointer font-semibold text-white">
                    5. Typical Deployment Environments &amp; Accuracy Notes
                  </summary>
                  <p className="mt-2 text-[11px] text-[#9ec2ea]">
                    Proposed deployment categories (illustrative applications, not confirmed installations):
                  </p>
                  <ul className="mt-1 list-disc space-y-1 pl-5 text-xs text-[#d4e8ff]">
                    <li>Hydrogen microgrids and zero-carbon data-center backup-power pilots.</li>
                    <li>Telecom backup systems and renewable hydrogen hubs.</li>
                  </ul>
                  <p className="mt-2 border border-dashed border-[#ffb547]/60 bg-[#061428] p-2.5 text-[11px] text-[#f3dcae]">
                    Accuracy note: Clamping pressure, membrane hydration, and purge strategy matter as much as
                    plate geometry; obtain empirical polarization curves from the stack manufacturer.
                  </p>
                </details>
              </div>
            )}

            {guideModule === 'flywheel' && (
              <div className="space-y-3">
                <details open className="border border-[#1f446d] bg-[#081d38] p-4">
                  <summary className="cursor-pointer font-semibold text-white">
                    1. Simple Explanation (8th-Grade Student Level)
                  </summary>
                  <p className="mt-2 text-xs leading-relaxed text-[#d4e8ff]">
                    Have you ever spun a heavy bicycle wheel or spinning top and noticed how hard it is to
                    stop? A flywheel is a super-heavy, ultra-smooth steel or carbon wheel spinning at 7,700–36,750
                    RPM (depending on design) inside a low-pressure vacuum chamber. When the power grid blinks,
                    that spinning wheel acts like a mechanical battery—turning motion straight back into
                    electricity in milliseconds so servers stay online.
                  </p>
                </details>

                <details open className="border border-[#1f446d] bg-[#081d38] p-4">
                  <summary className="cursor-pointer font-semibold text-white">
                    2. Engineering Architecture &amp; Standards (Senior Engineer)
                  </summary>
                  <p className="mt-2 text-xs leading-relaxed text-[#d4e8ff]">
                    Kinetic UPS systems bridge sub-second AI compute transients without chemical battery wear.
                    Operating across ~7,700–36,750 RPM depending on vendor architecture (10,000 RPM in our
                    worked sizing example), the rotor levitates inside an assumed 0.5 mm radial air-gap via
                    closed-loop PID Active Magnetic Bearings (AMBs), operating in a low-pressure chamber that
                    significantly reduces aerodynamic windage drag (modeled explicitly in ThermalWindageSolver).
                    Rotor balance references <strong>ISO 1940-1 (superseded by ISO 21940-11)</strong>; system
                    containment and ride-through must be verified against <strong>IEC 62040-3</strong> and{' '}
                    <strong>UL 1778</strong>.
                  </p>
                </details>

                <details open className="border border-[#1f446d] bg-[#081d38] p-4">
                  <summary className="cursor-pointer font-semibold text-white">
                    3. Core Mathematical Formulas (Disc vs Ring &amp; AMB Sign Convention)
                  </summary>
                  <div className="mt-2 grid gap-3 sm:grid-cols-2">
                    <div className="border border-[#173659] bg-[#061428] p-3">
                      <div className="text-[11px] font-semibold text-[#ffb547]">
                        Kinetic Energy &amp; Centrifugal Hoop Stress
                      </div>
                      <div className="font-mono-tabular mt-1 text-xs text-white">
                        Thin ring: σ = ρ·ω²·r² · Solid disc: σ_max = ((3+ν)/8)·ρ·ω²·r²
                      </div>
                      <p className="mt-1.5 text-[11px] text-[#9ec2ea]">
                        A solid disc experiences lower peak stress—approximately ((3+ν)/8) times the thin-ring
                        upper-bound value. Worked example (350 kg steel, r = 0.30 m, 10,000 RPM): E = 8.63 MJ
                        (2.40 kWh), thin-ring ≈ 775 MPa, solid-disc peak ≈ 319 MPa (SF ≈ 2.66 vs 850 MPa yield).
                      </p>
                    </div>
                    <div className="border border-[#173659] bg-[#061428] p-3">
                      <div className="text-[11px] font-semibold text-[#38bdf8]">
                        Active Magnetic Bearing Force &amp; PID Law
                      </div>
                      <div className="font-mono-tabular mt-1 text-xs text-white">
                        F_em = k_i·i_c + k_x·x · i_c = K_p·e + K_i·∫e dt + K_d·de/dt
                      </div>
                      <p className="mt-1.5 text-[11px] text-[#9ec2ea]">
                        Sign convention (matching GridKineticEngine.ts): k_x &gt; 0 is the destabilizing
                        open-loop magnetic pull toward the wall, requiring K_p·k_i &gt; k_x for closed-loop
                        stability. Radial excursion &gt; 0.35 mm latches a touchdown contact event.
                      </p>
                    </div>
                  </div>
                </details>

                <details open className="border border-[#1f446d] bg-[#081d38] p-4">
                  <summary className="cursor-pointer font-semibold text-white">
                    4. Interactive Drawing &amp; Exploded-to-Assembly Sequence
                  </summary>
                  <div className="mt-3 space-y-3">
                    <ExplodedStackBlueprint
                      moduleId="flywheel-ups"
                      title="Kinetic Flywheel UPS (Vertical-Axis Stack)"
                      layers={[
                        { name: 'Steel burst containment & vacuum base', color: '#aeb4bc', w: 290, h: 26 },
                        { name: 'Lower AMB stator + touchdown ball bearing', color: '#22d3ee', w: 190, h: 22 },
                        { name: '350 kg rotor disc + PM motor core', color: '#8b929b', w: 270, h: 32 },
                        { name: 'Upper AMB assembly', color: '#22d3ee', w: 190, h: 22 },
                        { name: 'Burst lid + high-vacuum elastomer seal', color: '#cfd6dd', w: 290, h: 24 },
                      ]}
                    />
                    <ol className="list-decimal space-y-1 pl-5 text-xs text-[#d4e8ff]">
                      <li>Bolt the heavy steel lower vacuum containment housing onto a vibration-isolated pad.</li>
                      <li>Install lower AMB stator coils and mechanical touchdown backup ball bearings.</li>
                      <li>Lower the ISO 21940-11 (G1.0) balanced rotor disc and PM core onto the shaft fixture.</li>
                      <li>Mount upper AMB assembly, seal burst lid, and evacuate chamber (≤10 Pa) before levitation.</li>
                    </ol>
                  </div>
                </details>

                <details open className="border border-[#1f446d] bg-[#081d38] p-4">
                  <summary className="cursor-pointer font-semibold text-white">
                    5. Typical Deployment Environments &amp; Accuracy Notes
                  </summary>
                  <p className="mt-2 text-[11px] text-[#9ec2ea]">
                    Proposed deployment categories (illustrative applications, not confirmed installations):
                  </p>
                  <ul className="mt-1 list-disc space-y-1 pl-5 text-xs text-[#d4e8ff]">
                    <li>AI hyperscale data-center power rooms and HPC facilities.</li>
                    <li>Semiconductor fabs and utility frequency-response stations.</li>
                  </ul>
                  <p className="mt-2 border border-dashed border-[#ffb547]/60 bg-[#061428] p-2.5 text-[11px] text-[#f3dcae]">
                    Accuracy note: Vendor datasheets omit rotor dimensions, bearing gaps, and chamber vacuum;
                    all defaults are illustrative design assumptions requiring test-rig validation vs UL 1778
                    and IEC 62040-3.
                  </p>
                </details>
              </div>
            )}
          </div>
        )}

        {tab === 'essays' && (
          <div className="space-y-8 pt-5 text-sm leading-relaxed text-[#c6def7]">
            <article className="space-y-3 border-b border-[#1d4169] pb-6">
              <div className="text-xs font-semibold tracking-wide text-[#ffb547]">
                OCP-TwinGuard 3D · SelectUSA &amp; RVO Technical Brief
              </div>
              <h3 className="font-display text-2xl font-semibold text-white">
                Deterministic Hardware Validation at the Edge: Bridging Open Compute Standards with
                Multi-Agent Browser Simulation
              </h3>
              <p>
                Modern high-density artificial intelligence data centers operate at thermal and
                mechanical extremes that render conventional consumer-grade cooling assumptions
                obsolete. Within a 1U or 2U Open Compute Project (OCP) server chassis, thermal
                dissipation must overcome tightly packed fin arrays, high-TDP accelerator packages
                exceeding 700 W to 1000 W, and continuous 24×7 operational duty cycles.
              </p>
              <h4 className="font-semibold text-white">
                1. Material Integrity and Aerodynamic Scaling in Counter-Rotating Fans
              </h4>
              <p>
                Industrial 40×40×56 mm counter-rotating server fans—exemplified by Delta GFB0412EHS
                and Sanyo Denki 9CRA0412 series—run front/rear rotors across real datasheet bands of
                10,400 to 17,500 RPM to generate 435 to 655 Pa static pressure. Operating at high
                rotational velocities induces significant centrifugal hoop stress across the hub and
                blades, requiring UL 94 V-0 polymers such as PBT-GF30 or LCP rather than unreinforced
                ABS, paired with dual ball bearings and ~0.5 mm rotor-to-housing air-gap clearance.
              </p>
              <h4 className="font-semibold text-white">
                2. Direct-to-Chip Liquid Cold Plates &amp; Erosion Boundaries
              </h4>
              <p>
                As rack power densities exceed forced-air limits, copper micro-channel cold plates
                (0.1–1.0 mm meso-channels under OCP OAI guidance) achieve thermal resistances around
                0.014–0.019 °C/W at 1.5–3.5 LPM, while enforcing coolant inlet velocity below
                1.5 m/s to prevent copper erosion and surface flatness under 0.1 mm.
              </p>
              <h4 className="font-semibold text-white">
                3. ORv3 Power Shelf Stability &amp; Multi-Agent Screening
              </h4>
              <p>
                Open Compute Rack v3 (ORv3) power shelves deliver 50 V AC-fed (48 V BBU) power using
                3 kW rectifier modules with 97.5% peak efficiency (96.5% full-load including fan)
                and measured power factor exceeding 0.99 across 3-phase delta (180–305 VAC) and wye
                (360–528 VAC) inputs. OCP-TwinGuard 3D unifies aerodynamic, liquid-thermal,
                kinetic, and electrical screening into a deterministic browser twin with optional
                Gemini deep-audit verification.
              </p>
            </article>

            <article className="space-y-3 border-b border-[#1d4169] pb-6">
              <div className="text-xs font-semibold tracking-wide text-[#38bdf8]">
                HydroGuard 3D · Engineering Narrative
              </div>
              <h3 className="font-display text-2xl font-semibold text-white">
                Anatomy of Clean Power: Inside the PEM Hydrogen Fuel Cell Stack
              </h3>
              <p>
                <strong className="text-white">Chapter 1 — The Compression Spine:</strong> Every
                Proton Exchange Membrane (PEM) fuel cell stack begins with mechanical discipline.
                Heavy-duty 316L stainless and anodized aluminum end-plates joined by 4× M10 tie rods
                apply uniform clamping torque (18–38 N·m) across all internal component layers—sealing
                sub-gaskets against gas cross-leakage without crushing porous carbon-cloth diffusion
                layers, while dielectric insulation coatings isolate the copper current collectors.
              </p>
              <p>
                <strong className="text-white">Chapter 2 — Bipolar Plates &amp; Gas Diffusion:</strong>{' '}
                Past the ported coolant manifolds, hydrogen (H₂) enters the anode circuit while air
                (O₂) feeds the cathode. Machined graphite and coated titanium bipolar plates route
                reactants across serpentine flow fields into woven carbon-cloth Gas Diffusion Layers
                (GDL).
              </p>
              <p>
                <strong className="text-white">Chapter 3 — The Proton Bridge (MEA) &amp; External Circuit:</strong>{' '}
                At the Membrane Electrode Assembly, Pt/C catalyst electrodes split H₂ into H⁺ protons
                and e⁻ electrons. The polymer membrane conducts H⁺ ions to the cathode while e⁻
                electrons flow from the Anode Current Collector through the external DC circuit loop
                to deliver electrical power.
              </p>
              <p>
                <strong className="text-white">Chapter 4 — Deterministic Guardrails:</strong>{' '}
                Above 85 °C, the PEM membrane dehydrates and proton conductivity collapses; uncoated
                steel plates leach ions that poison the Pt catalyst. HydroGuard 3D pairs live
                serpentine H₂/O₂, H⁺ crossover, and e⁻ circuit visualization with instant deterministic
                safety screening aligned with ISO 14687 and IEC 62282.
              </p>
            </article>

            <article className="space-y-3 border-b border-[#1d4169] pb-6">
              <div className="text-xs font-semibold tracking-wide text-[#ffb547]">
                Grid-KineticGuard 3D · Control, Thermodynamics &amp; Stochastic Reliability Essay
              </div>
              <h3 className="font-display text-2xl font-semibold text-white">
                Electromechanical Resilience at High Rotational Velocity: Control, Thermodynamics, and
                Stochastic Reliability in Kinetic Flywheel UPS Systems
              </h3>
              <p>
                <strong className="text-white">1. Bridging Transient Compute Spikes Without Chemical Degradation:</strong>{' '}
                Modern artificial intelligence data centers experience violent, sub-second power transients
                as GPU clusters transition instantaneously from idle states to full compute loads.
                Conventional chemical battery banks suffer accelerated cycle degradation under high-rate
                pulsing and introduce thermal runaway hazards. Grid-KineticGuard 3D models an industrial
                regenerative flywheel UPS engineered to absorb and discharge megawatt-scale kinetic energy
                (E = ½·I·ω²) across thousands of daily charge-discharge cycles using time-domain RK4 solvers
                that track angular velocity droop ω(t), DC-bus sag, and ride-through autonomy.
              </p>
              <p>
                <strong className="text-white">2. Vacuum Aerodynamics and Thermal Dissipation:</strong>{' '}
                At atmospheric pressure, aerodynamic windage scales cubically with angular velocity
                (P_windage ∝ ρ_air · ω³ · r⁴ · L), rapidly turning stored kinetic energy into rotor heat.
                Enclosing the forged AISI 4340 alloy steel or T700 carbon-fiber composite rotor inside an
                evacuated containment shield drops ρ_air by orders of magnitude, balancing residual windage
                friction, stator I²R copper losses, and rotor eddy-current heating against radiative and
                housing heat rejection.
              </p>
              <p>
                <strong className="text-white">3. Active Magnetic Bearing (AMB) Stabilization:</strong>{' '}
                The rotor levitates frictionlessly inside a 0.5 mm radial air-gap governed by Active
                Magnetic Bearings. Because electromagnetic suspension is unstable in open loop due to
                destabilizing magnetic pull (<span className="font-mono-tabular">F_em = kᵢ·i_c + kₓ·x</span>{' '}
                with <span className="font-mono-tabular">kₓ &gt; 0</span>), a closed-loop PID controller
                (<span className="font-mono-tabular">i_c = K_p·e + K_i·∫e dt + K_d·de/dt</span>, requiring{' '}
                <span className="font-mono-tabular">K_p·kᵢ &gt; kₓ</span>) counteracts gyroscopic precession
                and mass unbalance (<span className="font-mono-tabular">m·e·ω²</span>). Any excursion beyond
                0.35 mm latches mechanical touchdown backup bearings as a contact event requiring inspection.
              </p>
              <p>
                <strong className="text-white">4. Probabilistic Reliability via Monte Carlo Simulation:</strong>{' '}
                Executing a 1,000-trial seeded Weibull Monte Carlo simulation across vacuum seals,
                power-stage IGBTs, touchdown bearings, and cyclic rotor fatigue quantifies B10 life,
                mean time to first failure, and dominant failure bottlenecks directly in the browser for
                SelectUSA, RVO, and enterprise infrastructure reviewers.
              </p>
            </article>

            <article className="space-y-3">
              <div className="text-xs font-semibold tracking-wide text-emerald-400">
                SelectUSA &amp; RVO Technical Dossier · Multi-Agent Architecture
              </div>
              <h3 className="font-display text-2xl font-semibold text-white">
                Deterministic Multi-Agent Orchestration: Building Industrial 3D Digital Twins Without
                Cloud Latency
              </h3>
              <p>
                Modern hardware validation demands two capabilities that rarely coexist in conventional
                software tools: rapid generative prototyping and strict physical determinism. While
                large language models excel at synthesizing Three.js procedural geometry, thermodynamic
                equations, and user-interface layouts, relying on live cloud API calls during every
                slider interaction introduces latency, token exhaustion, and non-deterministic outputs.
                Multi-Agent AI Orchestration solves this bottleneck by separating build-time intelligence
                from run-time execution.
              </p>
              <h4 className="font-semibold text-white">1. Role-Specialized Build-Time Synthesis</h4>
              <p>
                Real-time retrieval agents extract verified industry baselines—such as Open Compute
                Project (OCP) thermal envelopes, ISO 21940-11 / ISO 1940-1 rotor balance grades, and
                Proton Exchange Membrane (PEM) stoichiometry. Procedural geometry engines translate those
                physical dimensions into multi-layered Three.js assemblies, complete with ported coolant
                manifolds, gas diffusion layers, animated reactant paths, and external electron circuits.
                Finally, deterministic physics engines embed closed-form scaling laws directly into
                client-side TypeScript.
              </p>
              <h4 className="font-semibold text-white">2. Zero-Dependency Client-Side Execution</h4>
              <p>
                Every slider adjustment—whether modifying rotational speed, vacuum chamber pressure,
                current density, inlet temperature, or material grade—executes deterministic math locally
                in real time, while on-demand AI deep reviews remain explicitly opt-in.
              </p>
              <h4 className="font-semibold text-white">3. Human-in-the-Loop Architectural Governance</h4>
              <p>
                At the center stands the human system architect enforcing engineering realism over
                superficial visuals: rejecting unverified claims in favor of sourced datasheets,
                explicit design assumptions, and transparent verification disclaimers for global
                programs like SelectUSA and RVO.
              </p>
            </article>
          </div>
        )}

        {tab === 'verification' && (
          <div className="space-y-6 pt-5 text-xs leading-relaxed text-[#c6def7]">
            <div className="border border-[#2b6cb0] bg-[#09213f] p-4">
              <div className="text-xs font-semibold text-[#ffb547]">
                Verification Status &amp; Scope Boundary
              </div>
              <p className="mt-1 text-[#d4e8ff]">
                TwinGuard 3D is an educational and exploratory engineering simulation platform.
                Implemented checks verify internal equation behavior, dimensional consistency, and
                deterministic reproducibility—not physical equipment qualification or certification.
              </p>
            </div>

            <section>
              <h3 className="font-display mb-2 text-lg font-semibold text-white">
                1. Model Verification Status
              </h3>
              <div className="overflow-x-auto border border-[#1f446d]">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#0b2342] text-[11px] text-[#8cb1d9] uppercase">
                    <tr>
                      <th className="px-3 py-2">Validation Dimension</th>
                      <th className="px-3 py-2">Current State</th>
                      <th className="px-3 py-2">Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#173659]">
                    <tr className="bg-[#081d38]">
                      <td className="px-3 py-2 font-medium text-white">Dimensional consistency &amp; SI units</td>
                      <td className="px-3 py-2 font-semibold text-emerald-400">Validated (Analytical)</td>
                      <td className="px-3 py-2">Verified in GridKineticEngine.ts &amp; physics.ts solvers</td>
                    </tr>
                    <tr className="bg-[#061428]">
                      <td className="px-3 py-2 font-medium text-white">RK4 numerical integration &amp; speed floor</td>
                      <td className="px-3 py-2 font-semibold text-emerald-400">Validated (Analytical)</td>
                      <td className="px-3 py-2">Clean energy clamp at ω_min without DC-bus divergence</td>
                    </tr>
                    <tr className="bg-[#081d38]">
                      <td className="px-3 py-2 font-medium text-white">Seeded Weibull Monte Carlo reproducibility</td>
                      <td className="px-3 py-2 font-semibold text-emerald-400">Validated (Deterministic)</td>
                      <td className="px-3 py-2">Seeded LCG + Box-Muller trials report B10 &amp; MTTFF</td>
                    </tr>
                    <tr className="bg-[#061428]">
                      <td className="px-3 py-2 font-medium text-white">Vendor acceptance &amp; hardware prototyping</td>
                      <td className="px-3 py-2 font-semibold text-[#ffb547]">Not Yet Validated</td>
                      <td className="px-3 py-2">Requires physical fan, cold-plate, PEM, &amp; spin-pit test rigs</td>
                    </tr>
                    <tr className="bg-[#081d38]">
                      <td className="px-3 py-2 font-medium text-white">Regulatory &amp; safety certification (UL / IEC)</td>
                      <td className="px-3 py-2 font-semibold text-rose-400">Not Started</td>
                      <td className="px-3 py-2">Must not replace accredited UL 1778, IEC 62040, or IEC 62282 testing</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>

            <section>
              <h3 className="font-display mb-2 text-lg font-semibold text-white">
                2. Reference Standards Traceability Matrix
              </h3>
              <div className="overflow-x-auto border border-[#1f446d]">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#0b2342] text-[11px] text-[#8cb1d9] uppercase">
                    <tr>
                      <th className="px-3 py-2">Domain Area</th>
                      <th className="px-3 py-2">Reference Standard</th>
                      <th className="px-3 py-2">Scope in TwinGuard 3D</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#173659]">
                    <tr className="bg-[#081d38]">
                      <td className="px-3 py-2 font-medium text-white">Data Center Thermal Environment</td>
                      <td className="font-mono-tabular px-3 py-2 text-[#38bdf8]">ASHRAE TC 9.9</td>
                      <td className="px-3 py-2">Facility air/water class guidance (not cold-plate R_th)</td>
                    </tr>
                    <tr className="bg-[#061428]">
                      <td className="px-3 py-2 font-medium text-white">Open Hardware Architecture</td>
                      <td className="font-mono-tabular px-3 py-2 text-[#38bdf8]">OCP OAI / ORv3</td>
                      <td className="px-3 py-2">0.014–0.019 °C/W cold-plate guidance, 1.5 m/s velocity, 3 kW shelves</td>
                    </tr>
                    <tr className="bg-[#081d38]">
                      <td className="px-3 py-2 font-medium text-white">Hydrogen Fuel Quality</td>
                      <td className="font-mono-tabular px-3 py-2 text-[#38bdf8]">ISO 14687</td>
                      <td className="px-3 py-2">Reactant purity baseline for Pt/C catalyst longevity</td>
                    </tr>
                    <tr className="bg-[#061428]">
                      <td className="px-3 py-2 font-medium text-white">Fuel Cell Systems</td>
                      <td className="font-mono-tabular px-3 py-2 text-[#38bdf8]">IEC 62282</td>
                      <td className="px-3 py-2">Stationary fuel-cell system safety and stack terminology</td>
                    </tr>
                    <tr className="bg-[#081d38]">
                      <td className="px-3 py-2 font-medium text-white">Rotor Balancing</td>
                      <td className="font-mono-tabular px-3 py-2 text-[#38bdf8]">ISO 21940-11 (formerly ISO 1940-1)</td>
                      <td className="px-3 py-2">G1.0 / G2.5 / G6.3 rigid-rotor permissible unbalance calculation</td>
                    </tr>
                    <tr className="bg-[#061428]">
                      <td className="px-3 py-2 font-medium text-white">UPS Systems &amp; Containment</td>
                      <td className="font-mono-tabular px-3 py-2 text-[#38bdf8]">IEC 62040 / UL 1778</td>
                      <td className="px-3 py-2">Reference ride-through &amp; safety target (unverified in simulation)</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>

            <section className="border border-[#1f446d] bg-[#061428] p-4">
              <h4 className="font-semibold text-white">
                SelectUSA, RVO &amp; Reviewer Positioning Note
              </h4>
              <p className="mt-1.5 text-[#9ec2ea]">
                This workspace illustrates multidisciplinary clean-tech and AI-infrastructure engineering
                trade-offs for R&amp;D, STEM education, and innovation review (including SelectUSA and RVO
                discussions). It should not be interpreted as evidence of manufacturing operations, customer
                contracts, regulatory certification, or commercial hardware deployment.
              </p>
            </section>
          </div>
        )}
      </div>
    </div>
  );
};
