import React from 'react';
import { Activity, ChevronRight, Sparkles, AlertTriangle, CheckCircle2, XCircle, Loader2 } from 'lucide-react';
import {
  AgentStatus,
  FAN_PRESETS,
  FanOperatingParams,
  FLYWHEEL_MATERIALS,
  FLYWHEEL_PRESETS,
  FlywheelAdvancedAnalysis,
  FlywheelMaterialId,
  FlywheelOperatingParams,
  IMPELLER_MATERIALS,
  ImpellerMaterialId,
  IsoBalanceGrade,
  ORV3_PRESETS,
  Orv3OperatingParams,
  PemOperatingParams,
  PLATE_PRESETS,
  PlateOperatingParams,
  SystemId,
  ValidationEvaluation,
} from '../engineering/physics';

export interface GeminiReviewResult {
  summary: string;
  criticalRisks: string[];
  assumptionChecks: string[];
  recommendations: string[];
}

interface ValidationDrawerProps {
  open: boolean;
  onToggleOpen: () => void;
  system: SystemId;
  evaluation: ValidationEvaluation;
  fanParams: FanOperatingParams;
  onChangeFanParams: (next: FanOperatingParams) => void;
  onSelectFanPreset: (presetId: string) => void;
  plateParams: PlateOperatingParams;
  onChangePlateParams: (next: PlateOperatingParams) => void;
  onSelectPlatePreset: (presetId: string) => void;
  flyParams: FlywheelOperatingParams;
  onChangeFlyParams: (next: FlywheelOperatingParams) => void;
  flyAnalysis: FlywheelAdvancedAnalysis | null;
  onOpenKineticLab: () => void;
  orv3Params: Orv3OperatingParams;
  onChangeOrv3Params: (next: Orv3OperatingParams) => void;
  onSelectOrv3Preset: (presetId: string) => void;
  pemParams: PemOperatingParams;
  onChangePemParams: (next: PemOperatingParams) => void;
  aiReview: GeminiReviewResult | null;
  aiLoading: boolean;
  aiError: string | null;
  onRunAiReview: () => void;
}

function StatusLabel({ status }: { status: AgentStatus | 'NOMINAL' }) {
  if (status === 'PASS' || status === 'NOMINAL') {
    return (
      <span className="inline-flex items-center gap-1 font-mono-tabular text-[11px] font-semibold text-emerald-400">
        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
        {status}
      </span>
    );
  }
  if (status === 'WARNING') {
    return (
      <span className="inline-flex items-center gap-1 font-mono-tabular text-[11px] font-semibold text-amber-300">
        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
        WARNING
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 font-mono-tabular text-[11px] font-semibold text-rose-400">
      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
      CRITICAL
    </span>
  );
}

interface SliderControlProps {
  id: string;
  label: string;
  valueDisplay: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (val: number) => void;
}

function SliderControl({
  id,
  label,
  valueDisplay,
  min,
  max,
  step,
  value,
  onChange,
}: SliderControlProps) {
  return (
    <label htmlFor={id} className="block py-1.5">
      <div className="mb-1.5 flex items-baseline justify-between gap-2 text-xs">
        <span className="text-[#9dc2ea]">{label}</span>
        <span className="font-mono-tabular font-semibold text-white">{valueDisplay}</span>
      </div>
      <input
        id={id}
        type="range"
        className="cad-slider"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  );
}

export const ValidationDrawer: React.FC<ValidationDrawerProps> = ({
  open,
  onToggleOpen,
  system,
  evaluation,
  fanParams,
  onChangeFanParams,
  onSelectFanPreset,
  plateParams,
  onChangePlateParams,
  onSelectPlatePreset,
  flyParams,
  onChangeFlyParams,
  flyAnalysis,
  onOpenKineticLab,
  orv3Params,
  onChangeOrv3Params,
  onSelectOrv3Preset,
  pemParams,
  onChangePemParams,
  aiReview,
  aiLoading,
  aiError,
  onRunAiReview,
}) => {
  if (!open) {
    return (
      <button
        type="button"
        onClick={onToggleOpen}
        className="absolute right-4 top-20 z-20 flex items-center gap-2 border border-[#244f7d] bg-[#061830]/95 px-3.5 py-2 text-xs font-semibold text-[#d4e8ff] transition-colors hover:border-[#ffb547] hover:text-white focus-visible:outline-2 focus-visible:outline-white"
      >
        <span>Validation Lab</span>
        <span className="text-[#83a8d4]">·</span>
        <StatusLabel status={evaluation.overallStatus} />
      </button>
    );
  }

  return (
    <aside
      aria-label="Engineering validation console"
      className="cad-scroll absolute bottom-20 right-4 top-16 z-20 flex w-[348px] max-w-[calc(100vw-32px)] flex-col overflow-y-auto border border-[#244f7d] bg-[#061830]/95 p-4 text-[#d4e8ff] shadow-2xl md:bottom-6"
    >
      <div className="flex items-start justify-between gap-2 border-b border-[#1d4169] pb-3">
        <div>
          <div className="text-[11px] font-medium text-[#7fa6d4]">
            {evaluation.presetBasis} · Engineering Telemetry
          </div>
          <h2 className="font-display mt-0.5 text-lg font-semibold leading-tight text-white">
            {evaluation.presetName}
          </h2>
        </div>
        <div className="flex items-center gap-2.5">
          <StatusLabel status={evaluation.overallStatus} />
          <button
            type="button"
            onClick={onToggleOpen}
            title="Collapse validation panel"
            aria-label="Collapse validation panel"
            className="border border-[#244f7d] p-1 text-[#8fb4de] transition-colors hover:border-[#ffb547] hover:text-white"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <p className="mt-2 text-[11px] leading-relaxed text-[#82a8d2]">{evaluation.sourceNote}</p>

      <div className="mt-3 grid grid-cols-2 gap-2">
        {evaluation.metrics.map((m) => (
          <div
            key={m.id}
            className={`border p-2.5 ${
              m.highlight === 'critical'
                ? 'border-rose-500/70 bg-rose-950/35'
                : m.highlight === 'warning'
                  ? 'border-amber-500/60 bg-amber-950/25'
                  : 'border-[#1f446d] bg-[#0a2140]'
            }`}
          >
            <div className="text-[10px] font-medium tracking-wide text-[#84aad4]">{m.label}</div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="font-mono-tabular text-lg font-semibold text-white">{m.value}</span>
              <span className="font-mono-tabular text-[11px] text-[#7ea4cf]">{m.unit}</span>
            </div>
            <div className="mt-0.5 text-[10px] text-[#6a90bb]">{m.basis}</div>
          </div>
        ))}
      </div>

      <div className="mt-4 border-t border-[#1d4169] pt-3">
        <div className="mb-2 text-xs font-semibold text-white">Operating Parameters</div>

        {system === 'fan' && (
          <div className="space-y-1">
            <label className="block py-1">
              <span className="mb-1 block text-xs text-[#9dc2ea]">40×40×56 mm Counter-Rotating Baseline</span>
              <select
                value={fanParams.presetId}
                onChange={(e) => onSelectFanPreset(e.target.value)}
                className="w-full border border-[#2d5f94] bg-[#0a2444] px-2.5 py-1.5 text-xs text-white focus-visible:outline-2 focus-visible:outline-white"
              >
                {FAN_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.frontRpm.toLocaleString()}/{p.rearRpm.toLocaleString()})
                  </option>
                ))}
              </select>
            </label>

            <label className="block py-1">
              <span className="mb-1 block text-xs text-[#9dc2ea]">Impeller Material (Assumed Grade)</span>
              <select
                value={fanParams.materialId}
                onChange={(e) =>
                  onChangeFanParams({
                    ...fanParams,
                    materialId: e.target.value as ImpellerMaterialId,
                  })
                }
                className="w-full border border-[#2d5f94] bg-[#0a2444] px-2.5 py-1.5 text-xs text-white focus-visible:outline-2 focus-visible:outline-white"
              >
                {Object.values(IMPELLER_MATERIALS).map((mat) => (
                  <option key={mat.id} value={mat.id}>
                    {mat.label}
                  </option>
                ))}
              </select>
            </label>

            <SliderControl
              id="fan-front-rpm"
              label="Front Rotor Speed"
              valueDisplay={`${fanParams.frontRpm.toLocaleString()} RPM`}
              min={5000}
              max={25000}
              step={250}
              value={fanParams.frontRpm}
              onChange={(frontRpm) => onChangeFanParams({ ...fanParams, frontRpm })}
            />

            <SliderControl
              id="fan-rear-rpm"
              label="Rear Rotor Speed"
              valueDisplay={`${fanParams.rearRpm.toLocaleString()} RPM`}
              min={2000}
              max={22000}
              step={250}
              value={fanParams.rearRpm}
              onChange={(rearRpm) => onChangeFanParams({ ...fanParams, rearRpm })}
            />

            <SliderControl
              id="fan-heat"
              label="Channel Heat Load"
              valueDisplay={`${fanParams.heatLoadW} W`}
              min={150}
              max={2000}
              step={50}
              value={fanParams.heatLoadW}
              onChange={(heatLoadW) => onChangeFanParams({ ...fanParams, heatLoadW })}
            />

            <SliderControl
              id="fan-ambient"
              label="Inlet Air Temp"
              valueDisplay={`${fanParams.ambientC} °C`}
              min={15}
              max={45}
              step={1}
              value={fanParams.ambientC}
              onChange={(ambientC) => onChangeFanParams({ ...fanParams, ambientC })}
            />

            <SliderControl
              id="fan-gap"
              label="Rotor-Housing Air Gap"
              valueDisplay={`${fanParams.airGapMm.toFixed(2)} mm`}
              min={0.2}
              max={1.2}
              step={0.05}
              value={fanParams.airGapMm}
              onChange={(airGapMm) => onChangeFanParams({ ...fanParams, airGapMm })}
            />
          </div>
        )}

        {system === 'plate' && (
          <div className="space-y-1">
            <label className="block py-1">
              <span className="mb-1 block text-xs text-[#9dc2ea]">Cold-Plate Benchmark Source</span>
              <select
                value={plateParams.presetId}
                onChange={(e) => onSelectPlatePreset(e.target.value)}
                className="w-full border border-[#2d5f94] bg-[#0a2444] px-2.5 py-1.5 text-xs text-white focus-visible:outline-2 focus-visible:outline-white"
              >
                {PLATE_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} (R_th ≤ {p.rthCPerW.toFixed(3)})
                  </option>
                ))}
              </select>
            </label>

            <SliderControl
              id="plate-heat"
              label="ASIC / GPU Heat Load (Q)"
              valueDisplay={`${plateParams.heatLoadW} W`}
              min={300}
              max={2000}
              step={50}
              value={plateParams.heatLoadW}
              onChange={(heatLoadW) => onChangePlateParams({ ...plateParams, heatLoadW })}
            />

            <SliderControl
              id="plate-flow"
              label="Coolant Flow Rate"
              valueDisplay={`${plateParams.flowLpm.toFixed(1)} LPM`}
              min={0.5}
              max={5.0}
              step={0.1}
              value={plateParams.flowLpm}
              onChange={(flowLpm) => onChangePlateParams({ ...plateParams, flowLpm })}
            />

            <SliderControl
              id="plate-inlet"
              label="Water Inlet Temp"
              valueDisplay={`${plateParams.inletTempC} °C`}
              min={15}
              max={45}
              step={1}
              value={plateParams.inletTempC}
              onChange={(inletTempC) => onChangePlateParams({ ...plateParams, inletTempC })}
            />

            <SliderControl
              id="plate-port"
              label="Inlet Port Bore ID (OCP 1.5 m/s)"
              valueDisplay={`${plateParams.portInnerDiaMm.toFixed(1)} mm`}
              min={4.0}
              max={12.0}
              step={0.5}
              value={plateParams.portInnerDiaMm}
              onChange={(portInnerDiaMm) => onChangePlateParams({ ...plateParams, portInnerDiaMm })}
            />

            <SliderControl
              id="plate-flat"
              label="Contact Surface Flatness"
              valueDisplay={`${plateParams.flatnessMm.toFixed(2)} mm`}
              min={0.02}
              max={0.2}
              step={0.01}
              value={plateParams.flatnessMm}
              onChange={(flatnessMm) => onChangePlateParams({ ...plateParams, flatnessMm })}
            />

            <SliderControl
              id="plate-oring"
              label="EPDM O-Ring Squeeze (Assumed)"
              valueDisplay={`${plateParams.oringCompressionPct.toFixed(0)}%`}
              min={8}
              max={38}
              step={1}
              value={plateParams.oringCompressionPct}
              onChange={(oringCompressionPct) =>
                onChangePlateParams({ ...plateParams, oringCompressionPct })
              }
            />
          </div>
        )}

        {system === 'fly' && (
          <div className="space-y-1">
            <div className="border border-[#1f446d] bg-[#0a2140] px-2.5 py-2 text-[11px] text-[#9ec2ea]">
              {FLYWHEEL_PRESETS[0].name} · r = 0.30 m (Verify UL 1778 / IEC 62040-3)
            </div>

            <label className="block py-1">
              <span className="mb-1 block text-xs text-[#9dc2ea]">Rotor Material Grade</span>
              <select
                value={flyParams.materialId}
                onChange={(e) =>
                  onChangeFlyParams({
                    ...flyParams,
                    materialId: e.target.value as FlywheelMaterialId,
                  })
                }
                className="w-full border border-[#2d5f94] bg-[#0a2444] px-2.5 py-1.5 text-xs text-white focus-visible:outline-2 focus-visible:outline-white"
              >
                {Object.values(FLYWHEEL_MATERIALS).map((mat) => (
                  <option key={mat.id} value={mat.id}>
                    {mat.label}
                  </option>
                ))}
              </select>
            </label>

            <SliderControl
              id="fly-max-rpm"
              label="Peak Charge Speed (Max RPM)"
              valueDisplay={`${flyParams.maxRpm.toLocaleString()} RPM`}
              min={6000}
              max={15000}
              step={250}
              value={flyParams.maxRpm}
              onChange={(maxRpm) => onChangeFlyParams({ ...flyParams, maxRpm })}
            />

            <SliderControl
              id="fly-min-rpm"
              label="Discharge Floor (Min RPM)"
              valueDisplay={`${flyParams.minRpm.toLocaleString()} RPM`}
              min={2000}
              max={9000}
              step={250}
              value={flyParams.minRpm}
              onChange={(minRpm) => onChangeFlyParams({ ...flyParams, minRpm })}
            />

            <SliderControl
              id="fly-load-kw"
              label="Base UPS Discharge Load"
              valueDisplay={`${flyParams.loadKw} kW`}
              min={100}
              max={800}
              step={25}
              value={flyParams.loadKw}
              onChange={(loadKw) => onChangeFlyParams({ ...flyParams, loadKw })}
            />

            <SliderControl
              id="fly-step-kw"
              label="GPU Rack Step Spike (RK4)"
              valueDisplay={`+${flyParams.stepLoadKw} kW`}
              min={0}
              max={450}
              step={25}
              value={flyParams.stepLoadKw}
              onChange={(stepLoadKw) => onChangeFlyParams({ ...flyParams, stepLoadKw })}
            />

            <label className="block py-1">
              <span className="mb-1 block text-xs text-[#9dc2ea]">ISO 21940-11 Balance Grade</span>
              <select
                value={flyParams.balanceGrade}
                onChange={(e) =>
                  onChangeFlyParams({
                    ...flyParams,
                    balanceGrade: e.target.value as IsoBalanceGrade,
                  })
                }
                className="w-full border border-[#2d5f94] bg-[#0a2444] px-2.5 py-1.5 text-xs text-white focus-visible:outline-2 focus-visible:outline-white"
              >
                <option value="G1.0">G1.0 (PASS · Precision High-Speed Rotor)</option>
                <option value="G2.5">G2.5 (WARNING · Standard Industrial)</option>
                <option value="G6.3">G6.3 (CRITICAL · Worse than G2.5)</option>
              </select>
            </label>

            <label className="block py-1">
              <span className="mb-1 block text-xs text-[#9dc2ea]">Vacuum Chamber Pressure (Assumed)</span>
              <select
                value={flyParams.vacuumPa}
                onChange={(e) =>
                  onChangeFlyParams({ ...flyParams, vacuumPa: Number(e.target.value) })
                }
                className="w-full border border-[#2d5f94] bg-[#0a2444] px-2.5 py-1.5 text-xs text-white focus-visible:outline-2 focus-visible:outline-white"
              >
                <option value={5}>5 Pa / 0.05 mbar (PASS ≤ 10 Pa)</option>
                <option value={50}>50 Pa / 0.5 mbar (WARNING ≤ 100 Pa)</option>
                <option value={1200}>1,200 Pa (CRITICAL &gt; 1000 Pa · Trip Spin-Down)</option>
              </select>
            </label>

            <label className="block py-1">
              <span className="mb-1 block text-xs text-[#9dc2ea]">Backup Touchdown Bearing Events</span>
              <select
                value={flyParams.touchdownEvents}
                onChange={(e) =>
                  onChangeFlyParams({ ...flyParams, touchdownEvents: Number(e.target.value) })
                }
                className="w-full border border-[#2d5f94] bg-[#0a2444] px-2.5 py-1.5 text-xs text-white focus-visible:outline-2 focus-visible:outline-white"
              >
                <option value={0}>0 Events (PASS · AMB Levitated)</option>
                <option value={1}>1 Event (WARNING · Inspect Bearings)</option>
                <option value={2}>2+ Events (CRITICAL · Replace Touchdown)</option>
              </select>
            </label>

            <SliderControl
              id="fly-shaft"
              label="Shaft Diameter (d)"
              valueDisplay={`${flyParams.shaftDiameterMm} mm`}
              min={20}
              max={64}
              step={2}
              value={flyParams.shaftDiameterMm}
              onChange={(shaftDiameterMm) => onChangeFlyParams({ ...flyParams, shaftDiameterMm })}
            />

            <SliderControl
              id="fly-torque"
              label="Peak Discharge Torque (T)"
              valueDisplay={`${flyParams.torqueNm} N·m`}
              min={50}
              max={600}
              step={10}
              value={flyParams.torqueNm}
              onChange={(torqueNm) => onChangeFlyParams({ ...flyParams, torqueNm })}
            />

            {flyAnalysis && (
              <div className="mt-2 border border-[#2b6cb0] bg-[#081d38] p-2.5 text-[11px]">
                <div className="flex items-center justify-between text-[#ffb547]">
                  <span className="font-semibold">GridKineticEngine Solvers</span>
                  <span className="font-mono-tabular">
                    {flyAnalysis.reliability.tenYearSurvivalProbabilityPct.toFixed(1)}% 10-yr
                  </span>
                </div>
                <div className="mt-1.5 grid grid-cols-2 gap-1.5 font-mono-tabular text-[10px] text-[#9ec2ea]">
                  <div>DC Bus Min: {flyAnalysis.minDcBusV.toFixed(0)} V</div>
                  <div>Windage: {flyAnalysis.thermalSteady.windageLossW.toFixed(0)} W</div>
                  <div>AMB Orbit: {(flyAnalysis.ambPeakExcursionMm * 1000).toFixed(1)} µm</div>
                  <div>B10 Life: {(flyAnalysis.reliability.b10LifeHours / 1000).toFixed(1)} kh</div>
                </div>
                <button
                  type="button"
                  onClick={onOpenKineticLab}
                  className="mt-2 flex w-full items-center justify-center gap-1.5 border border-[#4f95d4] bg-[#134778] px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#1a5c99]"
                >
                  <Activity className="h-3.5 w-3.5" aria-hidden="true" />
                  Open Transient, AMB &amp; Monte Carlo Charts
                </button>
              </div>
            )}
          </div>
        )}

        {system === 'orv3' && (
          <div className="space-y-1">
            <label className="block py-1">
              <span className="mb-1 block text-xs text-[#9dc2ea]">ORv3 Shelf Datasheet Baseline</span>
              <select
                value={orv3Params.presetId}
                onChange={(e) => onSelectOrv3Preset(e.target.value)}
                className="w-full border border-[#2d5f94] bg-[#0a2444] px-2.5 py-1.5 text-xs text-white focus-visible:outline-2 focus-visible:outline-white"
              >
                {ORV3_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block py-1">
              <span className="mb-1 block text-xs text-[#9dc2ea]">AC Shelf Input Feed</span>
              <select
                value={orv3Params.acFeedTopology}
                onChange={(e) =>
                  onChangeOrv3Params({
                    ...orv3Params,
                    acFeedTopology: e.target.value as 'delta-240' | 'wye-277',
                  })
                }
                className="w-full border border-[#2d5f94] bg-[#0a2444] px-2.5 py-1.5 text-xs text-white focus-visible:outline-2 focus-visible:outline-white"
              >
                <option value="delta-240">3-Phase Delta (180–305 VAC · 240 V nom)</option>
                <option value="wye-277">3-Phase Wye (360–528 VAC · 277 V L-N)</option>
              </select>
            </label>

            <label className="block py-1">
              <span className="mb-1 block text-xs text-[#9dc2ea]">DC Output Bus Mode</span>
              <select
                value={orv3Params.busMode}
                onChange={(e) =>
                  onChangeOrv3Params({
                    ...orv3Params,
                    busMode: e.target.value as 'ac-50v' | 'bbu-48v',
                  })
                }
                className="w-full border border-[#2d5f94] bg-[#0a2444] px-2.5 py-1.5 text-xs text-white focus-visible:outline-2 focus-visible:outline-white"
              >
                <option value="ac-50v">50 V Fixed (Normal AC Input)</option>
                <option value="bbu-48v">48 V (Battery Backup Mode)</option>
              </select>
            </label>

            <SliderControl
              id="orv3-load"
              label="Shelf Load Percentage"
              valueDisplay={`${orv3Params.loadPct}%`}
              min={10}
              max={100}
              step={5}
              value={orv3Params.loadPct}
              onChange={(loadPct) => onChangeOrv3Params({ ...orv3Params, loadPct })}
            />

            <SliderControl
              id="orv3-modules"
              label="Active 3 kW Rectifier Modules"
              valueDisplay={`${orv3Params.activeModules} × 3 kW`}
              min={1}
              max={6}
              step={1}
              value={orv3Params.activeModules}
              onChange={(activeModules) => onChangeOrv3Params({ ...orv3Params, activeModules })}
            />

            <SliderControl
              id="orv3-ambient"
              label="Rack Inlet Air Temp"
              valueDisplay={`${orv3Params.ambientC} °C`}
              min={15}
              max={48}
              step={1}
              value={orv3Params.ambientC}
              onChange={(ambientC) => onChangeOrv3Params({ ...orv3Params, ambientC })}
            />
          </div>
        )}

        {system === 'pem' && (
          <div className="space-y-1">
            <div className="py-1">
              <span className="mb-1.5 block text-xs text-[#9dc2ea]">Stack Cell Count</span>
              <div className="grid grid-cols-2 gap-2">
                {([2, 3] as const).map((count) => (
                  <button
                    key={count}
                    type="button"
                    aria-pressed={pemParams.cellCount === count}
                    onClick={() => onChangePemParams({ ...pemParams, cellCount: count })}
                    className={`border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                      pemParams.cellCount === count
                        ? 'border-[#22d3ee] bg-[#22d3ee] font-semibold text-[#041821]'
                        : 'border-[#2d5f94] bg-[#0a2444] text-[#9ec2ea] hover:text-white'
                    }`}
                  >
                    {count === 2 ? '2-Cell PEM' : '3-Cell FC Stack'}
                  </button>
                ))}
              </div>
            </div>

            <label className="block py-1">
              <span className="mb-1 block text-xs text-[#9dc2ea]">Bipolar Plate Material</span>
              <select
                value={pemParams.bipolarMaterial}
                onChange={(e) =>
                  onChangePemParams({
                    ...pemParams,
                    bipolarMaterial: e.target.value as 'graphite-ti' | 'uncoated-steel',
                  })
                }
                className="w-full border border-[#2d5f94] bg-[#0a2444] px-2.5 py-1.5 text-xs text-white focus-visible:outline-2 focus-visible:outline-white"
              >
                <option value="graphite-ti">Graphite &amp; Coated Titanium</option>
                <option value="uncoated-steel">Uncoated Steel (Catalyst Poison Risk)</option>
              </select>
            </label>

            <SliderControl
              id="pem-temp"
              label="Internal Stack Temp (≤85 °C)"
              valueDisplay={`${pemParams.stackTempC} °C`}
              min={40}
              max={95}
              step={1}
              value={pemParams.stackTempC}
              onChange={(stackTempC) => onChangePemParams({ ...pemParams, stackTempC })}
            />

            <SliderControl
              id="pem-current"
              label="Current Density (j)"
              valueDisplay={`${pemParams.currentDensityACm2.toFixed(2)} A/cm²`}
              min={0.2}
              max={1.4}
              step={0.05}
              value={pemParams.currentDensityACm2}
              onChange={(currentDensityACm2) =>
                onChangePemParams({ ...pemParams, currentDensityACm2 })
              }
            />

            <SliderControl
              id="pem-torque"
              label="M10 Tie-Rod Clamping Torque"
              valueDisplay={`${pemParams.tieRodTorqueNm} N·m`}
              min={10}
              max={45}
              step={1}
              value={pemParams.tieRodTorqueNm}
              onChange={(tieRodTorqueNm) => onChangePemParams({ ...pemParams, tieRodTorqueNm })}
            />

            <SliderControl
              id="pem-h2"
              label="H₂ Anode Pressure"
              valueDisplay={`${pemParams.h2PressureBar.toFixed(1)} bar`}
              min={1.0}
              max={3.0}
              step={0.1}
              value={pemParams.h2PressureBar}
              onChange={(h2PressureBar) => onChangePemParams({ ...pemParams, h2PressureBar })}
            />

            <SliderControl
              id="pem-stoich"
              label="Air / O₂ Stoichiometry (λ)"
              valueDisplay={`${pemParams.airStoich.toFixed(1)} λ`}
              min={1.2}
              max={3.0}
              step={0.1}
              value={pemParams.airStoich}
              onChange={(airStoich) => onChangePemParams({ ...pemParams, airStoich })}
            />
          </div>
        )}
      </div>

      <div className="mt-4 border-t border-[#1d4169] pt-3">
        <div className="mb-2 text-xs font-semibold text-white">Validation Agents</div>
        <div className="space-y-2">
          {evaluation.agents.map((agent) => (
            <section key={agent.id} className="border border-[#1f446d] bg-[#081d38] p-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[11px] font-semibold text-white">{agent.title}</h3>
                <StatusLabel status={agent.status} />
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-[#9dc0e6]">{agent.summary}</p>
              <div className="mt-1 text-[10px] text-[#6d94bf]">{agent.reference}</div>
            </section>
          ))}
        </div>
      </div>

      <div className="mt-4 border-t border-[#1d4169] pt-3">
        <button
          type="button"
          onClick={onRunAiReview}
          disabled={aiLoading}
          className="flex w-full items-center justify-center gap-2 border border-[#ffb547]/70 bg-[#14355c] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1a4576] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {aiLoading ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#ffb547]" aria-hidden="true" />
              Running Gemini Engineering Review...
            </>
          ) : (
            <>
              <Sparkles className="h-3.5 w-3.5 text-[#ffb547]" aria-hidden="true" />
              Run Gemini Engineering Review
            </>
          )}
        </button>

        {aiError && (
          <div
            role="alert"
            className="mt-2 border border-rose-500/60 bg-rose-950/40 p-2.5 text-[11px] leading-relaxed text-rose-200"
          >
            {aiError}
          </div>
        )}

        {aiReview && (
          <div className="mt-2.5 space-y-2 border border-[#2c5c8f] bg-[#08203d] p-3 text-[11px]">
            <div className="font-semibold text-[#ffb547]">Gemini Deep Audit Summary</div>
            <p className="leading-relaxed text-[#d4e8ff]">{aiReview.summary}</p>

            <div>
              <div className="font-semibold text-rose-300">Critical Risks</div>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-[#a9c8ea]">
                {aiReview.criticalRisks.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>

            <div>
              <div className="font-semibold text-amber-300">Assumptions Requiring Verification</div>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-[#a9c8ea]">
                {aiReview.assumptionChecks.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>

            <div>
              <div className="font-semibold text-emerald-300">Recommended Mitigations</div>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-[#a9c8ea]">
                {aiReview.recommendations.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>

      <p className="mt-3 text-[10px] leading-relaxed text-[#6b91bc]">
        Engineering screening model only. Separate verified vendor datasheets from design
        assumptions before hardware sign-off.
      </p>
    </aside>
  );
};
