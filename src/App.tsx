import React, { useCallback, useMemo, useState } from 'react';
import {
  BookOpen,
  Camera,
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  Focus,
  RotateCcw,
  Thermometer,
  X,
} from 'lucide-react';
import { PartMeta } from './cad/cadBuilders';
import { CadViewport } from './components/CadViewport';
import { DatasheetModal } from './components/DatasheetModal';
import { KineticLabModal } from './components/KineticLabModal';
import { GeminiReviewResult, ValidationDrawer } from './components/ValidationDrawer';
import {
  evaluateFan,
  evaluateFlywheel,
  evaluateOrv3,
  evaluatePem,
  evaluatePlate,
  exportValidationHtmlReport,
  FAN_PRESETS,
  FanOperatingParams,
  FlywheelOperatingParams,
  ORV3_PRESETS,
  Orv3OperatingParams,
  PemOperatingParams,
  PLATE_PRESETS,
  PlateOperatingParams,
  runFlywheelAdvancedSuite,
  SystemId,
} from './engineering/physics';

export default function App() {
  const [system, setSystem] = useState<SystemId>('fan');
  const [explodePct, setExplodePct] = useState(0);
  const [spinEnabled, setSpinEnabled] = useState(true);
  const [autoOrbit, setAutoOrbit] = useState(false);
  const [showCallouts, setShowCallouts] = useState(true);
  const [thermalMapEnabled, setThermalMapEnabled] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [datasheetModalOpen, setDatasheetModalOpen] = useState(false);
  const [kineticLabOpen, setKineticLabOpen] = useState(false);
  const [resetCameraNonce, setResetCameraNonce] = useState(0);
  const [exportPngNonce, setExportPngNonce] = useState(0);

  const [parts, setParts] = useState<PartMeta[]>([]);
  const [subtitle, setSubtitle] = useState('');
  const [selectedPart, setSelectedPart] = useState<PartMeta | null>(null);
  const [isolatedPartId, setIsolatedPartId] = useState<string | null>(null);

  const [fanParams, setFanParams] = useState<FanOperatingParams>({
    presetId: FAN_PRESETS[0].id,
    materialId: 'pbt',
    frontRpm: FAN_PRESETS[0].frontRpm,
    rearRpm: FAN_PRESETS[0].rearRpm,
    heatLoadW: 700,
    ambientC: 25,
    airGapMm: 0.5,
  });

  const [plateParams, setPlateParams] = useState<PlateOperatingParams>({
    presetId: PLATE_PRESETS[0].id,
    heatLoadW: PLATE_PRESETS[0].ratedPowerW,
    flowLpm: PLATE_PRESETS[0].nominalFlowLpm,
    inletTempC: PLATE_PRESETS[0].inletTempC,
    baseplateMm: 2.0,
    oringCompressionPct: 22,
    portInnerDiaMm: 8.0,
    flatnessMm: 0.05,
  });

  const [flyParams, setFlyParams] = useState<FlywheelOperatingParams>({
    presetId: 'steel-4340-example',
    materialId: 'steel4340',
    minRpm: 5000,
    maxRpm: 10000,
    loadKw: 250,
    stepLoadKw: 200,
    vacuumPa: 5,
    balanceGrade: 'G1.0',
    touchdownEvents: 0,
    shaftDiameterMm: 42,
    torqueNm: 250,
    safetyFactor: 2.0,
    mcSeed: 42,
  });

  const [orv3Params, setOrv3Params] = useState<Orv3OperatingParams>({
    presetId: ORV3_PRESETS[0].id,
    loadPct: 75,
    acFeedTopology: 'delta-240',
    busMode: 'ac-50v',
    ambientC: 28,
    activeModules: 6,
  });

  const [pemParams, setPemParams] = useState<PemOperatingParams>({
    cellCount: 2,
    activeAreaCm2: 120,
    currentDensityACm2: 0.8,
    stackTempC: 68,
    h2PressureBar: 1.6,
    airStoich: 2.0,
    tieRodTorqueNm: 26,
    bipolarMaterial: 'graphite-ti',
  });

  const [aiReview, setAiReview] = useState<GeminiReviewResult | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const evaluation = useMemo(() => {
    const defaultCount =
      system === 'fan' ? 8 : system === 'plate' ? 5 : system === 'fly' ? 4 : system === 'orv3' ? 6 : 18;
    const count = parts.length || defaultCount;
    if (system === 'fan') return evaluateFan(fanParams, count);
    if (system === 'plate') return evaluatePlate(plateParams, count);
    if (system === 'fly') return evaluateFlywheel(flyParams, count);
    if (system === 'orv3') return evaluateOrv3(orv3Params, count);
    return evaluatePem(pemParams, count);
  }, [system, parts.length, fanParams, plateParams, flyParams, orv3Params, pemParams]);

  const flyAnalysis = useMemo(
    () => (system === 'fly' ? runFlywheelAdvancedSuite(flyParams) : null),
    [system, flyParams],
  );

  const handleSwitchSystem = useCallback((nextSystem: SystemId) => {
    setSystem(nextSystem);
    setSelectedPart(null);
    setIsolatedPartId(null);
    setAiReview(null);
    setAiError(null);
  }, []);

  const handleSelectFanPreset = useCallback((presetId: string) => {
    const found = FAN_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setSystem('fan');
    setFanParams((prev) => ({
      ...prev,
      presetId: found.id,
      frontRpm: found.frontRpm,
      rearRpm: found.rearRpm,
    }));
    setAiReview(null);
    setAiError(null);
  }, []);

  const handleSelectPlatePreset = useCallback((presetId: string) => {
    const found = PLATE_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setSystem('plate');
    setPlateParams((prev) => ({
      ...prev,
      presetId: found.id,
      heatLoadW: found.ratedPowerW,
      flowLpm: found.nominalFlowLpm,
      inletTempC: found.inletTempC,
    }));
    setAiReview(null);
    setAiError(null);
  }, []);

  const handleSelectOrv3Preset = useCallback((presetId: string) => {
    const found = ORV3_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setSystem('orv3');
    setOrv3Params((prev) => ({
      ...prev,
      presetId: found.id,
      activeModules: found.moduleCount,
    }));
    setAiReview(null);
    setAiError(null);
  }, []);

  const handlePartsLoaded = useCallback((loadedParts: PartMeta[], nextSubtitle: string) => {
    setParts(loadedParts);
    setSubtitle(nextSubtitle);
  }, []);

  const getOperatingSummary = useCallback((): Array<{ label: string; value: string }> => {
    if (system === 'fan') {
      return [
        { label: 'Front Rotor Speed', value: `${fanParams.frontRpm.toLocaleString()} RPM` },
        { label: 'Rear Rotor Speed', value: `${fanParams.rearRpm.toLocaleString()} RPM` },
        { label: 'Impeller Material', value: fanParams.materialId.toUpperCase() },
        { label: 'Channel Heat Load', value: `${fanParams.heatLoadW} W` },
        { label: 'Ambient Inlet Temp', value: `${fanParams.ambientC} °C` },
        { label: 'Rotor-to-Housing Air Gap', value: `${fanParams.airGapMm.toFixed(2)} mm` },
      ];
    }
    if (system === 'plate') {
      return [
        { label: 'Heat Load (Q)', value: `${plateParams.heatLoadW} W` },
        { label: 'Coolant Flow Rate', value: `${plateParams.flowLpm.toFixed(1)} LPM` },
        { label: 'Water Inlet Temp', value: `${plateParams.inletTempC} °C` },
        { label: 'Inlet Port ID', value: `${plateParams.portInnerDiaMm.toFixed(1)} mm` },
        { label: 'Contact Flatness', value: `${plateParams.flatnessMm.toFixed(2)} mm` },
        { label: 'EPDM O-Ring Compression', value: `${plateParams.oringCompressionPct}%` },
      ];
    }
    if (system === 'fly') {
      return [
        { label: 'Rotor Material', value: flyParams.materialId },
        { label: 'Operating RPM Band', value: `${flyParams.minRpm.toLocaleString()} – ${flyParams.maxRpm.toLocaleString()} RPM` },
        { label: 'Base / Step Load', value: `${flyParams.loadKw} kW (+${flyParams.stepLoadKw} kW step)` },
        { label: 'Vacuum Chamber', value: `${flyParams.vacuumPa} Pa` },
        { label: 'ISO 21940-11 Grade', value: flyParams.balanceGrade },
        { label: 'Touchdown Events', value: String(flyParams.touchdownEvents) },
        { label: 'Shaft Diameter (d)', value: `${flyParams.shaftDiameterMm} mm` },
        { label: 'Discharge Torque (T)', value: `${flyParams.torqueNm} N·m` },
      ];
    }
    if (system === 'orv3') {
      return [
        { label: 'Shelf Load', value: `${orv3Params.loadPct}% (${orv3Params.activeModules} × 3 kW)` },
        { label: 'AC Feed Topology', value: orv3Params.acFeedTopology === 'delta-240' ? '3Φ Delta 240 VAC' : '3Φ Wye 277 VAC' },
        { label: 'DC Output Bus', value: orv3Params.busMode === 'ac-50v' ? '50 V (AC)' : '48 V (BBU)' },
        { label: 'Rack Ambient Temp', value: `${orv3Params.ambientC} °C` },
      ];
    }
    return [
      { label: 'Architecture', value: `${pemParams.cellCount} cells · ${pemParams.activeAreaCm2} cm²` },
      { label: 'Current Density', value: `${pemParams.currentDensityACm2.toFixed(2)} A/cm²` },
      { label: 'Stack Temperature', value: `${pemParams.stackTempC} °C` },
      { label: 'M10 Tie-Rod Torque', value: `${pemParams.tieRodTorqueNm} N·m` },
      { label: 'Bipolar Plate Material', value: pemParams.bipolarMaterial === 'graphite-ti' ? 'Graphite / Coated Ti' : 'Uncoated Steel' },
    ];
  }, [system, fanParams, plateParams, flyParams, orv3Params, pemParams]);

  const handleExportReport = useCallback(() => {
    exportValidationHtmlReport(evaluation, getOperatingSummary());
  }, [evaluation, getOperatingSummary]);

  const handleRunAiReview = useCallback(async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const operatingParams: Record<string, string | number> =
        system === 'fan'
          ? { ...fanParams }
          : system === 'plate'
            ? { ...plateParams }
            : system === 'fly'
              ? { ...flyParams }
              : system === 'orv3'
                ? { ...orv3Params }
                : { ...pemParams };

      const res = await fetch('/api/engineering-review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          system,
          systemLabel: evaluation.systemLabel,
          presetName: evaluation.presetName,
          presetBasis: evaluation.presetBasis,
          operatingParams,
          computedMetrics: evaluation.metrics.map((m) => ({
            label: m.label,
            value: m.value,
            unit: m.unit,
          })),
          agentVerdicts: evaluation.agents.map((a) => ({
            id: a.id,
            title: a.title,
            status: a.status,
            summary: a.summary,
          })),
          assumptions: evaluation.assumptions,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || `Review request failed (${res.status})`);
      }
      setAiReview(data as GeminiReviewResult);
    } catch (err: unknown) {
      setAiError(err instanceof Error ? err.message : 'Unable to reach Gemini engineering review.');
    } finally {
      setAiLoading(false);
    }
  }, [system, fanParams, plateParams, flyParams, orv3Params, pemParams, evaluation]);

  const frontRpmRatio =
    system === 'fan' ? fanParams.frontRpm / 16000 : system === 'fly' ? flyParams.maxRpm / 10000 : 1;
  const rearRpmRatio = system === 'fan' ? fanParams.rearRpm / 15400 : 1;

  const navItems: Array<{ id: SystemId; label: string }> = [
    { id: 'fan', label: '1U BLDC Fan' },
    { id: 'plate', label: 'Cold Plate' },
    { id: 'fly', label: 'Flywheel' },
    { id: 'orv3', label: 'ORv3 Shelf' },
    { id: 'pem', label: 'PEM Stack' },
  ];

  return (
    <div className="cad-blueprint-bg relative flex h-screen w-screen flex-col overflow-hidden select-none">
      {/* Three-Zone Top Bar */}
      <header className="z-30 flex items-center justify-between gap-4 border-b border-[#244f7d] bg-[#06162c]/95 px-4 py-2.5 md:gap-8">
        <div className="font-display text-xl font-bold tracking-wide text-white whitespace-nowrap shrink-0">
          {system === 'pem'
            ? 'HydroGuard 3D'
            : system === 'fly'
              ? 'Grid-KineticGuard 3D'
              : 'OCP-TwinGuard 3D'}
        </div>

        <nav
          aria-label="Hardware assemblies"
          className="flex items-center gap-1.5 overflow-x-auto md:gap-2"
        >
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSwitchSystem(item.id)}
              aria-pressed={system === item.id}
              className={`border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                system === item.id
                  ? item.id === 'pem'
                    ? 'border-[#22d3ee] bg-[#22d3ee] font-semibold text-[#041821]'
                    : 'border-[#ffb547] bg-[#ffb547] font-semibold text-[#181000]'
                  : 'border-[#244f7d] bg-[#081f3d] text-[#a7c6ea] hover:border-[#4b85c2] hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setDatasheetModalOpen(true)}
            className="hidden items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#9ec2ea] underline-offset-4 hover:text-white hover:underline whitespace-nowrap shrink-0 sm:inline-flex"
          >
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            Datasheets &amp; Essays
          </button>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportReport}
            className="inline-flex items-center gap-1.5 border border-[#4f95d4] bg-[#134778] px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors hover:bg-[#1a5c99]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Export Report</span>
            <span className="sm:hidden">Export</span>
          </button>
        </div>
      </header>

      <main className="relative flex-1 overflow-hidden">
        <CadViewport
          system={system}
          impellerMaterial={fanParams.materialId}
          flyMaterialId={flyParams.materialId}
          pemBipolarMaterial={pemParams.bipolarMaterial}
          pemCellCount={pemParams.cellCount}
          explodePct={explodePct}
          spinEnabled={spinEnabled}
          autoOrbit={autoOrbit}
          showCallouts={showCallouts}
          thermalMapEnabled={thermalMapEnabled}
          thermalRatio={evaluation.thermalRatio}
          overallStatus={evaluation.overallStatus}
          criticalPartMatch={evaluation.criticalPartMatch}
          frontRpmRatio={frontRpmRatio}
          rearRpmRatio={rearRpmRatio}
          selectedPartId={selectedPart?.id ?? null}
          isolatedPartId={isolatedPartId}
          sidebarOpen={sidebarOpen}
          resetCameraNonce={resetCameraNonce}
          exportPngNonce={exportPngNonce}
          onSelectPart={setSelectedPart}
          onPartsLoaded={handlePartsLoaded}
        />

        {/* Quiet Context Subtitle & PEM Circuit Legend */}
        <div className="pointer-events-none absolute left-5 top-3 z-10 flex flex-col gap-1.5">
          <div className="max-w-xl text-xs text-[#87add9]">{subtitle}</div>
          {system === 'pem' && (
            <div className="flex flex-wrap items-center gap-3.5 text-[11px] text-[#bfe3f7]">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2 w-2 rounded-full bg-[#22d3ee]" />
                H₂ Anode
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2 w-2 rounded-full bg-[#ffb020]" />
                O₂ / Air Cathode
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2 w-2 rounded-full bg-[#3b82f6]" />
                Coolant
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2 w-2 rounded-full bg-[#a7f3d0]" />
                H⁺ Proton
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2 w-2 rounded-full bg-[#34d399]" />
                e⁻ External Circuit
              </span>
            </div>
          )}
        </div>

        {evaluation.overallStatus === 'CRITICAL' && (
          <div
            role="alert"
            className="absolute left-1/2 top-4 z-20 -translate-x-1/2 border border-rose-400 bg-rose-950/95 px-4 py-1.5 font-mono-tabular text-xs font-semibold text-white shadow-lg"
          >
            CRITICAL LIMIT EXCEEDED · {evaluation.agents.find((a) => a.status === 'CRITICAL')?.title}
          </div>
        )}

        {selectedPart && (
          <div className="absolute left-5 top-14 z-20 w-72 border border-[#38bdf8]/70 bg-[#061830]/95 p-3 text-xs text-[#d4e8ff] shadow-xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[10px] font-medium text-[#38bdf8]">
                  Selected Sub-Assembly · {selectedPart.basis}
                </div>
                <div className="font-display mt-0.5 text-base font-semibold text-white">
                  {selectedPart.name}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedPart(null);
                  setIsolatedPartId(null);
                }}
                aria-label="Close part inspector"
                className="p-0.5 text-[#87add9] hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="mt-1.5 text-[11px] text-[#9dc0e6]">{selectedPart.spec}</div>
            <div className="mt-1 text-[11px] text-[#7ca4cf]">
              Material: <span className="text-white">{selectedPart.materialLabel}</span>
            </div>
            <div className="mt-2.5 flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setIsolatedPartId((cur) => (cur === selectedPart.id ? null : selectedPart.id))
                }
                className={`inline-flex items-center gap-1.5 border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  isolatedPartId === selectedPart.id
                    ? 'border-[#ffb547] bg-[#ffb547] text-[#181000]'
                    : 'border-[#2b6cb0] bg-[#0b274b] text-white hover:border-[#ffb547]'
                }`}
              >
                {isolatedPartId === selectedPart.id ? (
                  <>
                    <Eye className="h-3 w-3" /> Show Full Assembly
                  </>
                ) : (
                  <>
                    <Focus className="h-3 w-3" /> Isolate Part
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        <ValidationDrawer
          open={sidebarOpen}
          onToggleOpen={() => setSidebarOpen((v) => !v)}
          system={system}
          evaluation={evaluation}
          fanParams={fanParams}
          onChangeFanParams={setFanParams}
          onSelectFanPreset={handleSelectFanPreset}
          plateParams={plateParams}
          onChangePlateParams={setPlateParams}
          onSelectPlatePreset={handleSelectPlatePreset}
          flyParams={flyParams}
          onChangeFlyParams={setFlyParams}
          flyAnalysis={flyAnalysis}
          onOpenKineticLab={() => setKineticLabOpen(true)}
          orv3Params={orv3Params}
          onChangeOrv3Params={setOrv3Params}
          onSelectOrv3Preset={handleSelectOrv3Preset}
          pemParams={pemParams}
          onChangePemParams={setPemParams}
          aiReview={aiReview}
          aiLoading={aiLoading}
          aiError={aiError}
          onRunAiReview={handleRunAiReview}
        />

        <div
          className={`absolute bottom-4 z-20 flex flex-col items-center transition-transform duration-200 ${
            sidebarOpen
              ? 'left-4 right-4 md:left-6 md:right-[372px]'
              : 'left-1/2 w-[min(680px,94vw)] -translate-x-1/2'
          }`}
        >
          <button
            type="button"
            onClick={() => setDockCollapsed((v) => !v)}
            className="inline-flex items-center gap-1.5 border border-b-0 border-[#244f7d] bg-[#061830]/95 px-3 py-1 text-[11px] font-medium text-[#9ec2ea] hover:text-white"
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" /> Show CAD Controls
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" /> Hide Controls
              </>
            )}
          </button>

          {!dockCollapsed && (
            <div className="w-full max-w-[660px] border border-[#244f7d] bg-[#061830]/95 px-4 py-3 shadow-2xl">
              <div className="mb-1.5 flex items-baseline justify-between gap-4">
                <label htmlFor="explode-slider" className="font-display text-base font-semibold text-white">
                  {system === 'pem' ? 'Assembly Separation' : 'Exploded View'}
                </label>
                <output
                  htmlFor="explode-slider"
                  className="font-mono-tabular text-sm font-semibold text-[#ffb547]"
                >
                  {explodePct}%
                </output>
              </div>
              <input
                id="explode-slider"
                type="range"
                min={0}
                max={100}
                step={1}
                value={explodePct}
                onChange={(e) => setExplodePct(Number(e.target.value))}
                className="cad-slider"
              />
              <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#9dc0e6]">
                <label className="inline-flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={spinEnabled}
                    onChange={(e) => setSpinEnabled(e.target.checked)}
                    className="accent-[#ffb547]"
                  />
                  {system === 'pem' ? 'Animate H₂/O₂ & e⁻ flow' : 'Spin rotors'}
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={autoOrbit}
                    onChange={(e) => setAutoOrbit(e.target.checked)}
                    className="accent-[#ffb547]"
                  />
                  Auto-orbit
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={showCallouts}
                    onChange={(e) => setShowCallouts(e.target.checked)}
                    className="accent-[#ffb547]"
                  />
                  Callouts
                </label>
                <button
                  type="button"
                  onClick={() => setThermalMapEnabled((v) => !v)}
                  aria-pressed={thermalMapEnabled}
                  className={`inline-flex items-center gap-1 border px-2 py-0.5 text-[11px] whitespace-nowrap transition-colors ${
                    thermalMapEnabled
                      ? 'border-[#ffb547] bg-[#ffb547] font-semibold text-[#181000]'
                      : 'border-[#244f7d] bg-[#09213f] text-[#a7c6ea] hover:text-white'
                  }`}
                >
                  <Thermometer className="h-3 w-3" aria-hidden="true" />
                  Thermal / Stress Map
                </button>
              </div>
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#1d4169] pt-2 text-[11px]">
                <div className="flex items-center gap-1.5">
                  <span className="text-[#7ca4cf]">Separation:</span>
                  {[0, 35, 70, 100].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => setExplodePct(pct)}
                      className={`border px-2 py-0.5 font-mono-tabular transition-colors ${
                        explodePct === pct
                          ? 'border-[#ffb547] bg-[#ffb547] font-semibold text-[#181000]'
                          : 'border-[#244f7d] bg-[#09213f] text-[#9ec2ea] hover:text-white'
                      }`}
                    >
                      {pct}%
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setExportPngNonce((n) => n + 1)}
                    className="inline-flex items-center gap-1 text-[#6ee7c7] hover:text-white whitespace-nowrap"
                  >
                    <Camera className="h-3 w-3" aria-hidden="true" />
                    Export PNG
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setResetCameraNonce((n) => n + 1);
                      setIsolatedPartId(null);
                    }}
                    className="inline-flex items-center gap-1 text-[#8ab1dc] hover:text-white whitespace-nowrap"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    Reset view
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      <DatasheetModal
        open={datasheetModalOpen}
        activeSystem={system}
        onClose={() => setDatasheetModalOpen(false)}
        onApplyFanPreset={handleSelectFanPreset}
        onApplyPlatePreset={handleSelectPlatePreset}
        onApplyOrv3Preset={handleSelectOrv3Preset}
      />

      {flyAnalysis && (
        <KineticLabModal
          open={kineticLabOpen}
          onClose={() => setKineticLabOpen(false)}
          flyParams={flyParams}
          onChangeFlyParams={setFlyParams}
          analysis={flyAnalysis}
        />
      )}
    </div>
  );
}
