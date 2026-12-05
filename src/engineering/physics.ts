import {
  ActiveMagneticBearingPID,
  DEFAULT_WEIBULL_PARAMS,
  IAMBControlState,
  IFlywheelSpecs,
  IMonteCarloResult,
  IThermalWindageState,
  ITransientStepPoint,
  KineticFlywheelPlant,
  MonteCarloReliabilityEngine,
  ThermalWindageSolver,
  rpmToRadPerSec,
} from './GridKineticEngine';

export type SystemId = 'fan' | 'plate' | 'fly' | 'orv3' | 'pem';

export type BasisTag = 'Datasheet' | 'Design Assumption' | 'Worked Example';

export type AgentStatus = 'PASS' | 'WARNING' | 'CRITICAL';

export type ImpellerMaterialId = 'pbt' | 'lcp' | 'alu' | 'abs';

export interface ImpellerMaterialSpec {
  id: ImpellerMaterialId;
  label: string;
  shortLabel: string;
  densityKgM3: number;
  hoopAllowableMPa: number;
  maxContinuousTempC: number;
  notes: string;
  basis: BasisTag;
  colorHex: number;
}

export const IMPELLER_MATERIALS: Record<ImpellerMaterialId, ImpellerMaterialSpec> = {
  pbt: {
    id: 'pbt',
    label: 'PBT-GF30 (30% Glass-Fiber, UL 94 V-0)',
    shortLabel: 'PBT-GF30',
    densityKgM3: 1550,
    hoopAllowableMPa: 95,
    maxContinuousTempC: 110,
    notes: 'Common industrial grade (Delta/Sanyo sources list "Plastic, UL 94 V-0" without naming PBT-GF30).',
    basis: 'Design Assumption',
    colorHex: 0x16181c,
  },
  lcp: {
    id: 'lcp',
    label: 'LCP (Liquid Crystal Polymer)',
    shortLabel: 'LCP',
    densityKgM3: 1620,
    hoopAllowableMPa: 130,
    maxContinuousTempC: 150,
    notes: 'Stiffer and holds up better at high temperature near tip-speed limits.',
    basis: 'Design Assumption',
    colorHex: 0x2c3440,
  },
  alu: {
    id: 'alu',
    label: 'ADC12 Aluminum Alloy',
    shortLabel: 'Aluminum ADC12',
    densityKgM3: 2700,
    hoopAllowableMPa: 150,
    maxContinuousTempC: 175,
    notes: 'High mechanical yield; higher inertia increases bearing start load.',
    basis: 'Design Assumption',
    colorHex: 0xb9bec6,
  },
  abs: {
    id: 'abs',
    label: 'Standard ABS (Unreinforced)',
    shortLabel: 'Standard ABS',
    densityKgM3: 1040,
    hoopAllowableMPa: 35,
    maxContinuousTempC: 60,
    notes: 'Softens at ~90–100 °C and creeps under centrifugal load above ~60 °C.',
    basis: 'Design Assumption',
    colorHex: 0xd99b38,
  },
};

export interface FanDatasheetPreset {
  id: string;
  name: string;
  type: 'Counter-Rotating';
  dimensionsMm: string;
  ratedVoltage: string;
  frontRpm: number;
  rearRpm: number;
  airflowCfm: number;
  staticPressureMmH2O: number;
  staticPressurePa: number;
  noiseDba: number | null;
  powerW: number;
  currentA: number;
  materialNote: string;
  basis: BasisTag;
  sourceNote: string;
}

// Corrected like-for-like 40x40x56 mm counter-rotating comparison
// (9GA0412P3K01 is 40x40x28mm single-rotor; PFR0412XHE has no 40x56mm datasheet -> excluded)
export const FAN_PRESETS: FanDatasheetPreset[] = [
  {
    id: 'delta-ehs',
    name: 'Delta GFB0412EHS',
    type: 'Counter-Rotating',
    dimensionsMm: '40 × 40 × 56 mm',
    ratedVoltage: '12 V DC',
    frontRpm: 16000,
    rearRpm: 15400,
    airflowCfm: 32.18,
    staticPressureMmH2O: 66.82,
    staticPressurePa: 655,
    noiseDba: 64.5,
    powerW: 15.6,
    currentA: 1.3,
    materialNote: 'Plastic, UL 94 V-0 (grade not stated)',
    basis: 'Datasheet',
    sourceNote: '16,000 / 15,400 RPM · 32.18 CFM · 66.82 mmH₂O (≈655 Pa) · 64.5 dBA · 15.6 W (1.30 A @ 12 V)',
  },
  {
    id: 'sanyo-p5g03',
    name: 'Sanyo Denki 9CRA0412P5G03',
    type: 'Counter-Rotating',
    dimensionsMm: '40 × 40 × 56 mm',
    ratedVoltage: '12 V DC (10.8–13.2 V)',
    frontRpm: 14000,
    rearRpm: 10400,
    airflowCfm: 27.2,
    staticPressureMmH2O: 44.4,
    staticPressurePa: 435.9,
    noiseDba: null,
    powerW: 12.0,
    currentA: 1.0,
    materialNote: 'Plastic (grade not stated)',
    basis: 'Datasheet',
    sourceNote: '14,000 / 10,400 RPM · 27.2 CFM · 435.9 Pa (44.4 mmH₂O) · 12 W (1.00 A @ 12 V, OCP source)',
  },
  {
    id: 'sanyo-k501',
    name: 'Sanyo Denki 9CRA0412K501',
    type: 'Counter-Rotating',
    dimensionsMm: '40 × 40 × 56 mm',
    ratedVoltage: '12 V DC',
    frontRpm: 17000,
    rearRpm: 13000,
    airflowCfm: 33.5,
    staticPressureMmH2O: 66.3,
    staticPressurePa: 650,
    noiseDba: 65.0,
    powerW: 21.6,
    currentA: 1.8,
    materialNote: 'Plastic (grade not stated)',
    basis: 'Datasheet',
    sourceNote: '17,000 / 13,000 RPM · 33.5 CFM · 650 Pa (≈66 mmH₂O) · 65 dBA · 21.6 W (1.8 A @ 12 V)',
  },
];

export interface PlateDatasheetPreset {
  id: string;
  name: string;
  dimensionsMm: string;
  ratedPowerW: number;
  nominalFlowLpm: number;
  nominalDpKpa: number;
  inletTempC: number;
  rthCPerW: number;
  finPitchMm: string;
  wettedMaterials: string;
  basis: BasisTag;
  sourceNote: string;
}

export const PLATE_PRESETS: PlateDatasheetPreset[] = [
  {
    id: 'tc-1000',
    name: 'ToneCooling TC-1000',
    dimensionsMm: '83 × 70 × 16.3 mm',
    ratedPowerW: 1000,
    nominalFlowLpm: 2.0,
    nominalDpKpa: 8.0,
    inletTempC: 30,
    rthCPerW: 0.015,
    finPitchMm: 'Not published',
    wettedMaterials: 'Copper (grade not stated)',
    basis: 'Datasheet',
    sourceNote: '1000 W · R_th ≤ 0.015 °C/W · 2 LPM @ 8 kPa (1.16 psi) · 30 °C inlet (vendor marketing spec)',
  },
  {
    id: 'ocp-oai-boyd',
    name: 'OCP OAI Guideline (Boyd Study)',
    dimensionsMm: 'OCP OAI Reference Envelope',
    ratedPowerW: 1000,
    nominalFlowLpm: 2.5,
    nominalDpKpa: 12.0,
    inletTempC: 30,
    rthCPerW: 0.0165,
    finPitchMm: '0.1–1.0 mm (meso-channel)',
    wettedMaterials: 'Confirm C11000 Cu / EPDM / SS vs BOM',
    basis: 'Datasheet',
    sourceNote: 'OCP OAI: R_th 0.014–0.019 °C/W · 1.5–3.5 LPM/plate · 0.1–1.0 mm fin pitch · max 1.5 m/s velocity',
  },
  {
    id: 'boyd-summary',
    name: 'Boyd (Third-Party Summary)',
    dimensionsMm: 'Direct-to-Chip',
    ratedPowerW: 1000,
    nominalFlowLpm: 2.2,
    nominalDpKpa: 12.0,
    inletTempC: 30,
    rthCPerW: 0.01,
    finPitchMm: 'Not published',
    wettedMaterials: 'Not stated (confirm BOM)',
    basis: 'Datasheet',
    sourceNote: '~1000 W · R_th 0.008–0.012 °C/W · ~12 kPa (1.74 psi) · third-party summary',
  },
  {
    id: 'coolit-summary',
    name: 'CoolIT (Third-Party Summary)',
    dimensionsMm: 'Direct-to-Chip',
    ratedPowerW: 1500,
    nominalFlowLpm: 2.5,
    nominalDpKpa: 15.0,
    inletTempC: 30,
    rthCPerW: 0.009,
    finPitchMm: 'Not published',
    wettedMaterials: 'Not stated (confirm BOM)',
    basis: 'Datasheet',
    sourceNote: '~1500 W · 0.009 °C/W (~15 kPa / 2.18 psi). Note: another OCP source cites 0.035 °C/W (unreconciled).',
  },
  {
    id: 'asetek-summary',
    name: 'Asetek (Third-Party Summary)',
    dimensionsMm: 'Direct-to-Chip',
    ratedPowerW: 350,
    nominalFlowLpm: 1.5,
    nominalDpKpa: 8.0,
    inletTempC: 30,
    rthCPerW: 0.0175,
    finPitchMm: 'Not published',
    wettedMaterials: 'Not stated (confirm BOM)',
    basis: 'Datasheet',
    sourceNote: '~350 W · R_th 0.015–0.020 °C/W · ~8 kPa (1.16 psi) · third-party summary',
  },
];

export type FlywheelMaterialId = 'steel4340' | 't700Rim' | 'castIron';

export interface FlywheelMaterialSpec {
  id: FlywheelMaterialId;
  label: string;
  shortLabel: string;
  densityKgM3: number;
  limitMPa: number;
  limitBasis: string;
  basis: BasisTag;
  colorHex: number;
  notes: string;
}

export const FLYWHEEL_MATERIALS: Record<FlywheelMaterialId, FlywheelMaterialSpec> = {
  steel4340: {
    id: 'steel4340',
    label: 'AISI 4340 Forged Steel (Yield 850 MPa)',
    shortLabel: 'AISI 4340 Steel',
    densityKgM3: 7850,
    limitMPa: 850,
    limitBasis: 'Yield 850–862 MPa (UTS 1,080 MPa)',
    basis: 'Datasheet',
    colorHex: 0x6d7580,
    notes: 'Sourced material yield 850–862 MPa, UTS 1,080 MPa. Standard industrial steel hub.',
  },
  t700Rim: {
    id: 't700Rim',
    label: 'T700S Carbon Fiber Wound Rim (2,000 MPa Assumed)',
    shortLabel: 'T700S Carbon Rim',
    densityKgM3: 1600,
    limitMPa: 2000,
    limitBasis: 'Wound-rim allowable 2,000 MPa (single fiber 4,900 MPa)',
    basis: 'Design Assumption',
    colorHex: 0x1c2026,
    notes: 'Single-fiber UTS 4,900 MPa (sourced); wound composite rim allowable 2,000 MPa & ρ ≈ 1,600 kg/m³ are design assumptions.',
  },
  castIron: {
    id: 'castIron',
    label: 'Gray Cast Iron EN-GJL-300 (UTS 300 MPa, Brittle)',
    shortLabel: 'Gray Cast Iron',
    densityKgM3: 7150,
    limitMPa: 300,
    limitBasis: 'UTS 138–431 MPa (brittle, no yield)',
    basis: 'Datasheet',
    colorHex: 0x4b4844,
    notes: 'Brittle with no yield plateau. At 319 MPa disc stress it sits at or beyond tensile failure; 775 MPa thin-ring exceeds entire range.',
  },
};

export interface FlywheelReferenceSystem {
  id: string;
  system: string;
  power: string;
  rotorAndSpeed: string;
  rideThroughOrEnergy: string;
  source: string;
}

export const FLYWHEEL_REFERENCE_SYSTEMS: FlywheelReferenceSystem[] = [
  {
    id: 'ap-plus',
    system: 'Active Power CleanSource PLUS',
    power: '250–1000 kW modules',
    rotorAndSpeed: 'Steel flywheel, 10,000 RPM',
    rideThroughOrEnergy: '24.5 s @ 100% · 32 s @ 75% · 47 s @ 50% · 84 s @ 25%',
    source: 'Active Power Datasheet',
  },
  {
    id: 'ap-hd',
    system: 'Active Power CleanSource HD',
    power: '625–675 kW',
    rotorAndSpeed: 'Steel flywheel, 7,700 RPM (~1,700 lb)',
    rideThroughOrEnergy: '15 s @ 100% load',
    source: 'Active Power Datasheet',
  },
  {
    id: 'vycon-xe',
    system: 'Vycon VDC-XE',
    power: '300 kW max',
    rotorAndSpeed: 'Aerospace steel hub, PM M/G, AMB, 14,500–36,750 RPM, 705 kg',
    rideThroughOrEnergy: '4,000 kW·s at 130 kW',
    source: 'Eaton / Vycon Brochure',
  },
  {
    id: 'vycon-vdc',
    system: 'Vycon VDC',
    power: '215 kW',
    rotorAndSpeed: '18,500–36,000 RPM, 826 kg',
    rideThroughOrEnergy: 'n/a in tech spec',
    source: 'Eaton / Vycon Tech Spec',
  },
  {
    id: 'beacon',
    system: 'Beacon Power',
    power: '100 kW, 25 kWh',
    rotorAndSpeed: 'Wound carbon-fiber rotor, 15,000 RPM peak',
    rideThroughOrEnergy: '25 kWh grid regulation',
    source: 'Beacon Power Summary',
  },
];

export interface FlywheelPreset {
  id: string;
  name: string;
  materialName: string;
  densityKgM3: number;
  massKg: number;
  radiusM: number;
  poissonNu: number;
  yieldStrengthMPa: number;
  safetyFactor: number;
  minRpm: number;
  maxRpm: number;
  ratedRpm: number;
  loadKw: number;
  shaftDiameterMm: number;
  torqueNm: number;
  basis: BasisTag;
  sourceNote: string;
}

export const FLYWHEEL_PRESETS: FlywheelPreset[] = [
  {
    id: 'steel-4340-example',
    name: '10,000 RPM Flywheel Design Example (350 kg)',
    materialName: 'Forged AISI 4340 Steel',
    densityKgM3: 7850,
    massKg: 350,
    radiusM: 0.3,
    poissonNu: 0.29,
    yieldStrengthMPa: 850,
    safetyFactor: 2.0,
    minRpm: 5000,
    maxRpm: 10000,
    ratedRpm: 10000,
    loadKw: 250,
    shaftDiameterMm: 42,
    torqueNm: 250,
    basis: 'Worked Example',
    sourceNote:
      'Own sizing (not a vendor part): 350 kg steel disc, r = 0.30 m, I = 15.75 kg·m² · 8.63 MJ (2.40 kWh) @ 10,000 RPM · 24.6 s @ 250 kW (η=0.97)',
  },
];

export interface Orv3Preset {
  id: string;
  name: string;
  modulePowerKw: number;
  moduleCount: number;
  busVoltageAcMode: number;
  busVoltageBbuMode: number;
  peakEfficiencyPct: number;
  fullLoadEfficiencyPct: number;
  pfLimit: number;
  basis: BasisTag;
  sourceNote: string;
}

export const ORV3_PRESETS: Orv3Preset[] = [
  {
    id: 'orv3-advanced-energy',
    name: 'OCP ORv3 3 kW Shelf (Advanced Energy Ref)',
    modulePowerKw: 3.0,
    moduleCount: 6,
    busVoltageAcMode: 50.0,
    busVoltageBbuMode: 48.0,
    peakEfficiencyPct: 97.5,
    fullLoadEfficiencyPct: 96.5,
    pfLimit: 0.98,
    basis: 'Datasheet',
    sourceNote: '3 kW modules · 50 V AC / 48 V BBU · 97.5% peak / 96.5% full-load eff (w/ fan) · PF limit ≥ 0.98',
  },
  {
    id: 'orv3-artesyn',
    name: 'OCP ORv3 3 kW Rectifier (Artesyn Ref)',
    modulePowerKw: 3.0,
    moduleCount: 6,
    busVoltageAcMode: 50.0,
    busVoltageBbuMode: 48.0,
    peakEfficiencyPct: 97.5,
    fullLoadEfficiencyPct: 96.5,
    pfLimit: 0.98,
    basis: 'Datasheet',
    sourceNote: 'Artesyn 3 kW unit: PF ≥ 0.98 (>50% load), ≥ 0.97 (30–100%), ≥ 0.95 (10–30%); 3-phase Δ 180–305V / Y 360–528V',
  },
];

// ---------- Pure Engineering Equations ----------
export const rpmToRad = (rpm: number): number => (rpm * 2 * Math.PI) / 60;

export const inertiaDisc = (massKg: number, radiusM: number): number =>
  0.5 * massKg * radiusM * radiusM;

export const kineticEnergyJ = (inertiaKgM2: number, omegaRadS: number): number =>
  0.5 * inertiaKgM2 * omegaRadS * omegaRadS;

export const hoopThinRingPa = (rhoKgM3: number, omegaRadS: number, radiusM: number): number =>
  rhoKgM3 * omegaRadS * omegaRadS * radiusM * radiusM;

export const hoopSolidDiscPa = (
  rhoKgM3: number,
  omegaRadS: number,
  radiusM: number,
  nu = 0.29,
): number => ((3 + nu) / 8) * rhoKgM3 * omegaRadS * omegaRadS * radiusM * radiusM;

export const scaleCFM = (cfmRef: number, rpmRef: number, rpm: number): number =>
  rpmRef > 0 ? cfmRef * (rpm / rpmRef) : 0;

export const scalePressure = (pRef: number, rpmRef: number, rpm: number): number =>
  rpmRef > 0 ? pRef * Math.pow(rpm / rpmRef, 2) : 0;

export const scalePower = (wRef: number, rpmRef: number, rpm: number): number =>
  rpmRef > 0 ? wRef * Math.pow(rpm / rpmRef, 3) : 0;

export const junctionTemp = (tInletC: number, powerW: number, rth: number): number =>
  tInletC + powerW * rth;

export const coolantDeltaT = (powerW: number, lpm: number, rho = 997, cp = 4180): number =>
  lpm > 0 ? powerW / (rho * (lpm / 60000) * cp) : 0;

export const heatTransferQ = (lpm: number, deltaT: number, rho = 997, cp = 4180): number =>
  rho * (lpm / 60000) * cp * deltaT;

export const tipSpeedMs = (rpm: number, radiusM: number): number => rpmToRad(rpm) * radiusM;

export const rideThroughSec = (
  inertiaKgM2: number,
  rpmMax: number,
  rpmMin: number,
  loadKW: number,
  eta = 0.97,
): number => {
  const wMax = rpmToRad(rpmMax);
  const wMin = rpmToRad(rpmMin);
  const usableJ = Math.max(0, kineticEnergyJ(inertiaKgM2, wMax) - kineticEnergyJ(inertiaKgM2, wMin));
  return loadKW > 0 ? (usableJ * eta) / (loadKW * 1000) : 0;
};

// ISO 21940-11 (carries forward ISO 1940-1): permissible eccentricity in um & unbalance in g*mm
export const ePerUm = (balanceG: number, rpm: number): number => (rpm > 0 ? (9549 * balanceG) / rpm : 0);
export const uPerGmm = (balanceG: number, rpm: number, massKg: number): number =>
  ePerUm(balanceG, rpm) * massKg;

export const shaftShearPa = (torqueNm: number, diameterM: number): number =>
  diameterM > 0 ? (16 * torqueNm) / (Math.PI * diameterM ** 3) : 0;

// ---------- Unified Validation Output Interfaces ----------
export interface FanOperatingParams {
  presetId: string;
  materialId: ImpellerMaterialId;
  frontRpm: number;
  rearRpm: number;
  heatLoadW: number;
  ambientC: number;
  airGapMm: number;
}

export interface PlateOperatingParams {
  presetId: string;
  heatLoadW: number;
  flowLpm: number;
  inletTempC: number;
  baseplateMm: number;
  oringCompressionPct: number;
  portInnerDiaMm: number;
  flatnessMm: number;
}

export type IsoBalanceGrade = 'G1.0' | 'G2.5' | 'G6.3';

export interface FlywheelOperatingParams {
  presetId: string;
  materialId: FlywheelMaterialId;
  minRpm: number;
  maxRpm: number;
  loadKw: number;
  stepLoadKw: number;
  vacuumPa: number;
  balanceGrade: IsoBalanceGrade;
  touchdownEvents: number;
  shaftDiameterMm: number;
  torqueNm: number;
  safetyFactor: number;
  mcSeed: number;
}

export interface Orv3OperatingParams {
  presetId: string;
  loadPct: number;
  acFeedTopology: 'delta-240' | 'wye-277';
  busMode: 'ac-50v' | 'bbu-48v';
  ambientC: number;
  activeModules: number;
}

export interface PemOperatingParams {
  cellCount: 2 | 3;
  activeAreaCm2: number;
  currentDensityACm2: number;
  stackTempC: number;
  h2PressureBar: number;
  airStoich: number;
  tieRodTorqueNm: number;
  bipolarMaterial: 'graphite-ti' | 'uncoated-steel';
}

export interface TelemetryMetric {
  id: string;
  label: string;
  value: string;
  unit: string;
  basis: BasisTag;
  highlight?: 'normal' | 'warning' | 'critical';
}

export interface AgentVerdict {
  id: string;
  title: string;
  status: AgentStatus;
  summary: string;
  reference: string;
}

export interface ValidationEvaluation {
  system: SystemId;
  systemLabel: string;
  presetName: string;
  presetBasis: BasisTag;
  sourceNote: string;
  overallStatus: 'NOMINAL' | 'WARNING' | 'CRITICAL';
  metrics: TelemetryMetric[];
  agents: [AgentVerdict, AgentVerdict, AgentVerdict];
  assumptions: string[];
  criticalPartMatch: RegExp | null;
  thermalRatio: number;
}

const FAN_ROTOR_RADIUS_M = 0.0185;

export function evaluateFan(params: FanOperatingParams, partCount: number): ValidationEvaluation {
  const preset = FAN_PRESETS.find((p) => p.id === params.presetId) ?? FAN_PRESETS[0];
  const mat = IMPELLER_MATERIALS[params.materialId];

  const nominalEffRpm = (preset.frontRpm + preset.rearRpm) / 2;
  const currentEffRpm = (params.frontRpm + params.rearRpm) / 2;
  const peakRpm = Math.max(params.frontRpm, params.rearRpm);

  const cfm = scaleCFM(preset.airflowCfm, nominalEffRpm, currentEffRpm);
  const staticPressure = scalePressure(preset.staticPressureMmH2O, nominalEffRpm, currentEffRpm);
  const elecPowerW = scalePower(preset.powerW, nominalEffRpm, currentEffRpm);
  const omega = rpmToRad(peakRpm);
  const hoopMPa = hoopThinRingPa(mat.densityKgM3, omega, FAN_ROTOR_RADIUS_M) / 1e6;
  const tipSpeedMS = omega * FAN_ROTOR_RADIUS_M;

  const effectiveAirTempRise = cfm > 0 ? params.heatLoadW / (cfm * 0.59) : 60;
  const exhaustTempC = params.ambientC + effectiveAirTempRise;

  let a1Status: AgentStatus = partCount >= 6 ? 'PASS' : 'WARNING';
  let a2Status: AgentStatus = 'PASS';
  let a3Status: AgentStatus = 'PASS';

  const a1Summary = `${partCount} CAD subassemblies. Impeller: ${mat.shortLabel} (ρ = ${mat.densityKgM3} kg/m³). Source lists "${preset.materialNote}" — PBT-GF30 is an unstated industry assumption.`;

  if (params.airGapMm < 0.35 || params.airGapMm > 0.9) a2Status = 'WARNING';
  if (params.airGapMm < 0.25) a2Status = 'CRITICAL';
  const a2Summary = `Rotor-to-housing air gap ${params.airGapMm.toFixed(2)} mm (assumed target ~0.50 mm); dual ball bearings; front ${params.frontRpm.toLocaleString()} / rear ${params.rearRpm.toLocaleString()} RPM pair.`;

  const isCounterAboveDatasheet = peakRpm > 17500;
  const isUnrealistic25k = peakRpm >= 22000;
  const isAbsThermalCreep = mat.id === 'abs' && (exhaustTempC > 60 || peakRpm > 12000);
  const isStressExceeded = hoopMPa > mat.hoopAllowableMPa;

  if (isUnrealistic25k || isAbsThermalCreep || isStressExceeded) {
    a3Status = 'CRITICAL';
  } else if (isCounterAboveDatasheet || exhaustTempC > 55 || params.ambientC > 35) {
    a3Status = 'WARNING';
  }

  let a3Detail = `Peak hoop ${hoopMPa.toFixed(2)} MPa vs ${mat.hoopAllowableMPa} MPa screening limit; tip speed ${tipSpeedMS.toFixed(1)} m/s; exhaust est. ${exhaustTempC.toFixed(1)} °C.`;
  if (isUnrealistic25k) {
    a3Detail = `Peak ${peakRpm.toLocaleString()} RPM exceeds 40×40×56 mm counter-rotating datasheet capability (real dual-rotor band 10,400–17,500 RPM).`;
  } else if (isAbsThermalCreep) {
    a3Detail = `Standard ABS softens at 90–100 °C and creeps above ~60 °C / 12,000 RPM (exhaust ${exhaustTempC.toFixed(1)} °C). Use UL 94 V-0 PBT-GF30 or LCP.`;
  } else if (isCounterAboveDatasheet) {
    a3Detail = `Rotor speed exceeds sourced Delta/Sanyo Denki 40×40×56 mm datasheet bounds (max 17,000/13,000 to 17,500 RPM). ${a3Detail}`;
  }

  const statuses = [a1Status, a2Status, a3Status];
  const overallStatus = statuses.includes('CRITICAL')
    ? 'CRITICAL'
    : statuses.includes('WARNING')
      ? 'WARNING'
      : 'NOMINAL';

  const thermalRatio = Math.min(
    1,
    Math.max(hoopMPa / mat.hoopAllowableMPa, (peakRpm / 22000) * 0.85, exhaustTempC / 80),
  );

  return {
    system: 'fan',
    systemLabel: '40×40×56 mm Counter-Rotating BLDC Fan',
    presetName: preset.name,
    presetBasis: preset.basis,
    sourceNote: preset.sourceNote,
    overallStatus,
    metrics: [
      { id: 'cfm', label: 'AIRFLOW', value: cfm.toFixed(1), unit: 'CFM', basis: 'Datasheet' },
      {
        id: 'pressure',
        label: 'STATIC PRESSURE',
        value: staticPressure.toFixed(1),
        unit: 'mmH₂O',
        basis: 'Datasheet',
      },
      {
        id: 'hoop',
        label: 'HOOP STRESS',
        value: hoopMPa.toFixed(2),
        unit: 'MPa',
        basis: 'Design Assumption',
        highlight: isStressExceeded || isAbsThermalCreep ? 'critical' : 'normal',
      },
      {
        id: 'power',
        label: 'INPUT POWER',
        value: elecPowerW.toFixed(1),
        unit: 'W',
        basis: 'Datasheet',
        highlight: isCounterAboveDatasheet ? 'warning' : 'normal',
      },
    ],
    agents: [
      {
        id: 'a1',
        title: '01. Exploded BOM & Material Audit',
        status: a1Status,
        summary: a1Summary,
        reference: 'Delta GFB0412EHS / Sanyo Denki 9CRA0412P5G03 & K501',
      },
      {
        id: 'a2',
        title: '02. Clearance & Dual-Rotor Alignment',
        status: a2Status,
        summary: a2Summary,
        reference: 'Design assumptions: dual ball bearing, ~0.5 mm air gap',
      },
      {
        id: 'a3',
        title: '03. Affinity Laws & Creep Screening',
        status: a3Status,
        summary: a3Detail,
        reference: 'scaleCFM, scalePressure, scalePower · thin-ring hoop model',
      },
    ],
    assumptions: [
      'Delta lists impeller/frame only as "Plastic, UL 94 V-0"; PBT-GF30 is a common assumption not named in sources.',
      'Dual ball bearing and ~0.5 mm rotor-to-housing air gap are design assumptions.',
      '9GA0412P3K01 (40×40×28 mm single rotor) and PFR0412XHE (no 40×56 mm datasheet) are excluded.',
    ],
    criticalPartMatch: overallStatus === 'CRITICAL' ? /impeller|rotor/i : null,
    thermalRatio: Math.min(1, Math.max(0, thermalRatio)),
  };
}

export function evaluatePlate(params: PlateOperatingParams, partCount: number): ValidationEvaluation {
  const preset = PLATE_PRESETS.find((p) => p.id === params.presetId) ?? PLATE_PRESETS[0];

  const deltaTK = coolantDeltaT(params.heatLoadW, params.flowLpm);
  const outletTempC = params.inletTempC + deltaTK;
  const tCaseC = junctionTemp(params.inletTempC, params.heatLoadW, preset.rthCPerW);
  const dpKpa = preset.nominalDpKpa * (params.flowLpm / preset.nominalFlowLpm) ** 2;

  // OCP coolant velocity check: v = Q_vol / Area (limit 1.5 m/s to prevent erosion)
  const flowM3s = params.flowLpm / 60000;
  const portAreaM2 = Math.PI * ((params.portInnerDiaMm / 1000) / 2) ** 2;
  const velocityMS = portAreaM2 > 0 ? flowM3s / portAreaM2 : 0;

  let a1Status: AgentStatus = partCount >= 4 ? 'PASS' : 'WARNING';
  let a2Status: AgentStatus = 'PASS';
  let a3Status: AgentStatus = 'PASS';

  if (params.baseplateMm < 1.5 || params.baseplateMm > 3.0 || params.flatnessMm >= 0.1) {
    a1Status = params.flatnessMm >= 0.15 ? 'CRITICAL' : 'WARNING';
  }
  const a1Summary = `${partCount} layers (${preset.dimensionsMm}). Baseplate ${params.baseplateMm.toFixed(1)} mm (assumed 1.5–3 mm); surface flatness ${params.flatnessMm.toFixed(2)} mm (OCP guidance < 0.10 mm).`;

  if (params.oringCompressionPct < 15 || params.oringCompressionPct > 30 || velocityMS > 1.5) {
    a2Status =
      params.oringCompressionPct < 10 || params.oringCompressionPct > 35 || velocityMS > 2.0
        ? 'CRITICAL'
        : 'WARNING';
  }
  const a2Summary = `EPDM squeeze ${params.oringCompressionPct.toFixed(0)}% (15–30% band). Inlet velocity ${velocityMS.toFixed(2)} m/s (OCP max 1.50 m/s to prevent erosion); ΔP ≈ ${dpKpa.toFixed(1)} kPa.`;

  if (tCaseC > 65 || outletTempC > 50 || params.flowLpm < 1.0) {
    a3Status = 'CRITICAL';
  } else if (tCaseC > 50 || deltaTK > 10 || params.heatLoadW > preset.ratedPowerW) {
    a3Status = 'WARNING';
  }
  const a3Summary = `T_junction = ${tCaseC.toFixed(1)} °C (R_th ≤ ${preset.rthCPerW.toFixed(3)} °C/W); coolant ΔT = ${deltaTK.toFixed(2)} K (outlet ${outletTempC.toFixed(1)} °C @ ${params.flowLpm.toFixed(1)} LPM).`;

  const statuses = [a1Status, a2Status, a3Status];
  const overallStatus = statuses.includes('CRITICAL')
    ? 'CRITICAL'
    : statuses.includes('WARNING')
      ? 'WARNING'
      : 'NOMINAL';

  const thermalRatio = Math.min(1, Math.max(0, (tCaseC - 25) / 50));

  return {
    system: 'plate',
    systemLabel: '1000W-Class Liquid Cold Plate',
    presetName: preset.name,
    presetBasis: preset.basis,
    sourceNote: preset.sourceNote,
    overallStatus,
    metrics: [
      {
        id: 'deltaT',
        label: 'COOLANT ΔT',
        value: deltaTK.toFixed(2),
        unit: 'K',
        basis: 'Datasheet',
        highlight: deltaTK > 10 ? 'warning' : 'normal',
      },
      {
        id: 'tcase',
        label: 'JUNCTION TEMP',
        value: tCaseC.toFixed(1),
        unit: '°C',
        basis: 'Datasheet',
        highlight: tCaseC > 65 ? 'critical' : tCaseC > 50 ? 'warning' : 'normal',
      },
      {
        id: 'vel',
        label: 'PORT VELOCITY',
        value: velocityMS.toFixed(2),
        unit: 'm/s',
        basis: 'Datasheet',
        highlight: velocityMS > 2.0 ? 'critical' : velocityMS > 1.5 ? 'warning' : 'normal',
      },
      {
        id: 'dp',
        label: 'PRESSURE DROP',
        value: dpKpa.toFixed(1),
        unit: 'kPa',
        basis: 'Datasheet',
      },
    ],
    agents: [
      {
        id: 'a1',
        title: '01. Flatness, Baseplate & Wetted BOM',
        status: a1Status,
        summary: a1Summary,
        reference: 'OCP OAI guidance (<0.1 mm flatness) · confirm C11000/EPDM/SS BOM',
      },
      {
        id: 'a2',
        title: '02. Erosion Velocity & EPDM Seal',
        status: a2Status,
        summary: a2Summary,
        reference: 'OCP OAI max 1.5 m/s coolant velocity · EPDM 15–30% squeeze',
      },
      {
        id: 'a3',
        title: '03. Thermal Resistance & Coolant Rise',
        status: a3Status,
        summary: a3Summary,
        reference: 'junctionTemp = T_in + P·R_th · coolantDeltaT = Q/(ρ·V̇·cp)',
      },
    ],
    assumptions: [
      'Vendor cold-plate figures are unrated marketing numbers; OCP OAI (0.014–0.019 °C/W, 1.5–3.5 LPM, 0.1–1.0 mm fin pitch) is the most reliable.',
      'CoolIT shows conflicting third-party reports (0.009 °C/W vs 0.035 °C/W in OCP template) — unverified.',
      'Wetted materials (C11000 copper, EPDM, stainless steel) are not stated in sources and must be verified against vendor BOMs.',
    ],
    criticalPartMatch: overallStatus === 'CRITICAL' ? /copper|gasket/i : null,
    thermalRatio,
  };
}

export function evaluateFlywheel(params: FlywheelOperatingParams, partCount: number): ValidationEvaluation {
  const preset = FLYWHEEL_PRESETS[0];
  const mat = FLYWHEEL_MATERIALS[params.materialId];

  // Scale rotor mass smoothly with material density against steel baseline (350 kg @ 7850 kg/m^3)
  const effectiveMassKg = preset.massKg * (mat.densityKgM3 / 7850);
  const inertia = inertiaDisc(effectiveMassKg, preset.radiusM);

  const safeMinRpm = Math.min(params.minRpm, params.maxRpm);
  const omegaMax = rpmToRad(params.maxRpm);

  const energyMaxMJ = kineticEnergyJ(inertia, omegaMax) / 1e6;
  const energyMaxKWh = energyMaxMJ / 3.6;
  const rideThroughS = rideThroughSec(inertia, params.maxRpm, safeMinRpm, params.loadKw, 0.97);

  const tipSpeedMS = tipSpeedMs(params.maxRpm, preset.radiusM);
  const hoopDiscMPa = hoopSolidDiscPa(mat.densityKgM3, omegaMax, preset.radiusM, preset.poissonNu) / 1e6;
  const hoopRingMPa = hoopThinRingPa(mat.densityKgM3, omegaMax, preset.radiusM) / 1e6;
  const burstMarginSF = hoopDiscMPa > 0 ? mat.limitMPa / hoopDiscMPa : 99;

  const shaftShearMPa = shaftShearPa(params.torqueNm, params.shaftDiameterMm / 1000) / 1e6;
  const allowShearMPa = (0.577 * mat.limitMPa) / params.safetyFactor;

  const balanceG = params.balanceGrade === 'G1.0' ? 1.0 : params.balanceGrade === 'G2.5' ? 2.5 : 6.3;
  const ePermUm = ePerUm(balanceG, params.maxRpm);
  const uPermGmm = uPerGmm(balanceG, params.maxRpm, effectiveMassKg);
  const overspeedPct = (params.maxRpm / preset.ratedRpm) * 100;

  const advanced = runFlywheelAdvancedSuite(params);
  const ambPeakUm = advanced.ambPeakExcursionMm * 1000;
  const ambTouchdownDetected = advanced.ambTouchdownLatched || params.touchdownEvents > 0;
  const windageW = advanced.thermalSteady.windageLossW;

  let a1Status: AgentStatus = 'PASS';
  let a2Status: AgentStatus = 'PASS';
  let a3Status: AgentStatus = 'PASS';

  // Thresholds: burstMarginSF (PASS >= 2.0, WARN >= 1.5, CRIT < 1.5); brittle cast iron check
  if (burstMarginSF < 1.5 || (mat.id === 'castIron' && hoopDiscMPa >= 300)) {
    a1Status = 'CRITICAL';
  } else if (burstMarginSF < 2.0 || partCount < 6) {
    a1Status = 'WARNING';
  }
  const a1Summary = `${partCount} CAD subsystems · ${mat.shortLabel} (${effectiveMassKg.toFixed(0)} kg, I = ${inertia.toFixed(2)} kg·m²). Solid-disc σ_hoop = ${hoopDiscMPa.toFixed(0)} MPa (thin-ring upper bound ${hoopRingMPa.toFixed(0)} MPa) vs ${mat.limitMPa} MPa limit → Burst SF = ${burstMarginSF.toFixed(2)}×.`;

  // Thresholds: vacuumPa (<=10 PASS, <=100 WARN, >1000 CRIT), touchdownEvents (0 PASS, 1 WARN, >=2 CRIT) + AMB radial excursion > 350 um
  if (params.vacuumPa > 1000 || params.touchdownEvents >= 2 || advanced.ambTouchdownLatched) {
    a2Status = 'CRITICAL';
  } else if (params.vacuumPa > 10 || params.touchdownEvents === 1 || ambPeakUm > 220) {
    a2Status = 'WARNING';
  }
  const a2Summary = `Vacuum ${params.vacuumPa} Pa (windage ${windageW.toFixed(0)} W; ${params.vacuumPa > 1000 ? 'LOSS OF VACUUM — trip spin-down!' : '1–10 Pa nominal'}). AMB PID peak orbit ${ambPeakUm.toFixed(1)} µm in 500 µm air gap (${ambTouchdownDetected ? 'TOUCHDOWN CONTACT EVENT' : 'levitated'}).`;

  // Thresholds: balance (G1.0 PASS, G2.5 WARN, G6.3 CRIT), overspeed (<=100% PASS, <=110% WARN, >110% CRIT)
  if (params.balanceGrade === 'G6.3' || overspeedPct > 110 || shaftShearMPa > allowShearMPa) {
    a3Status = 'CRITICAL';
  } else if (params.balanceGrade === 'G2.5' || overspeedPct > 100 || shaftShearMPa > allowShearMPa * 0.8) {
    a3Status = 'WARNING';
  }
  const a3Summary = `ISO 21940-11 ${params.balanceGrade} (e_per = ${ePermUm.toFixed(2)} µm, U_per = ${uPermGmm.toFixed(0)} g·mm). RK4 droop DC bus ${advanced.minDcBusV.toFixed(0)} V on +${params.stepLoadKw} kW step; 10-yr survival ${advanced.reliability.tenYearSurvivalProbabilityPct.toFixed(1)}% (B10 ${(advanced.reliability.b10LifeHours / 1000).toFixed(1)} kh).`;

  const statuses = [a1Status, a2Status, a3Status];
  const overallStatus = statuses.includes('CRITICAL')
    ? 'CRITICAL'
    : statuses.includes('WARNING')
      ? 'WARNING'
      : 'NOMINAL';

  const thermalRatio = Math.min(
    1,
    Math.max(
      hoopDiscMPa / mat.limitMPa,
      Math.min(1, params.vacuumPa / 1200),
      (overspeedPct / 115) * 0.85,
    ),
  );

  return {
    system: 'fly',
    systemLabel: 'Grid-KineticGuard 3D · Kinetic Flywheel UPS Rotor (Design Example)',
    presetName: preset.name,
    presetBasis: preset.basis,
    sourceNote: preset.sourceNote,
    overallStatus,
    metrics: [
      {
        id: 'storedE',
        label: 'STORED ENERGY',
        value: energyMaxMJ.toFixed(2),
        unit: `MJ (${energyMaxKWh.toFixed(2)} kWh)`,
        basis: 'Worked Example',
      },
      {
        id: 'rideTime',
        label: 'RIDE-THROUGH',
        value: rideThroughS.toFixed(1),
        unit: `s @ ${params.loadKw} kW`,
        basis: 'Worked Example',
      },
      {
        id: 'hoopDisc',
        label: 'DISC / RING σ',
        value: `${hoopDiscMPa.toFixed(0)} / ${hoopRingMPa.toFixed(0)}`,
        unit: 'MPa',
        basis: 'Worked Example',
        highlight: a1Status === 'CRITICAL' ? 'critical' : a1Status === 'WARNING' ? 'warning' : 'normal',
      },
      {
        id: 'burstSf',
        label: 'BURST MARGIN',
        value: burstMarginSF.toFixed(2),
        unit: '× SF',
        basis: 'Design Assumption',
        highlight: burstMarginSF < 1.5 ? 'critical' : burstMarginSF < 2.0 ? 'warning' : 'normal',
      },
    ],
    agents: [
      {
        id: 'a1',
        title: '01. Material Limits & Burst Margin',
        status: a1Status,
        summary: a1Summary,
        reference: 'AISI 4340 / T700S / Cast Iron · Burst SF ≥ 2.0 pass (assumption)',
      },
      {
        id: 'a2',
        title: '02. AMB PID, Touchdown & Vacuum Windage',
        status: a2Status,
        summary: a2Summary,
        reference: 'GridKineticEngine AMB PID & windage solver · 0.5 mm air gap (assumptions)',
      },
      {
        id: 'a3',
        title: '03. RK4 Droop, ISO Balance & Weibull MC',
        status: a3Status,
        summary: a3Summary,
        reference: 'RK4 transient + 1,000-trial Weibull · verify UL 1778 & IEC 62040-3',
      },
    ],
    assumptions: [
      'Active Power, Vycon, and Beacon Power sources omit rotor dimensions, bearing gaps, and chamber vacuum; geometry and thresholds are explicit design assumptions.',
      '10,000 RPM 350 kg steel disc (r = 0.30 m, I = 15.75 kg·m², 8.63 MJ, ~314 m/s) is a worked sizing example, not a vendor part.',
      'RK4 transient, thermal windage, AMB PID, and Weibull Monte Carlo parameters are design assumptions requiring test-rig validation.',
      'Verify burst containment, overspeed trips, and touchdown tolerances against UL 1778 and IEC 62040-3.',
    ],
    criticalPartMatch: overallStatus === 'CRITICAL' ? /rotor|disc|vacuum|bearing|shaft/i : null,
    thermalRatio,
  };
}

export interface FlywheelAdvancedAnalysis {
  specs: IFlywheelSpecs;
  transient: ITransientStepPoint[];
  minDcBusV: number;
  endRpm: number;
  thermalHistory: IThermalWindageState[];
  thermalSteady: IThermalWindageState;
  ambHistory: IAMBControlState[];
  ambPeakExcursionMm: number;
  ambTouchdownLatched: boolean;
  ambNaturalFreqHz: number;
  ambDampingRatio: number;
  reliability: IMonteCarloResult;
}

export function runFlywheelAdvancedSuite(params: FlywheelOperatingParams): FlywheelAdvancedAnalysis {
  const preset = FLYWHEEL_PRESETS[0];
  const mat = FLYWHEEL_MATERIALS[params.materialId];
  const effectiveMassKg = preset.massKg * (mat.densityKgM3 / 7850);
  const safeMinRpm = Math.min(params.minRpm, Math.max(1000, params.maxRpm - 500));
  const specs: IFlywheelSpecs = {
    massKg: effectiveMassKg,
    radiusM: preset.radiusM,
    lengthM: 0.16,
    ratedRpm: Math.max(params.maxRpm, 6000),
    minRpm: safeMinRpm,
    ratedPowerKW: Math.max(500, params.loadKw + params.stepLoadKw * 0.5),
    dcBusNominalV: 750,
    dcBusCapacitanceF: 0.02,
    converterEfficiency: 0.97,
  };

  const plant = new KineticFlywheelPlant(specs);
  const transient = plant.simulateLoadStep(params.loadKw, params.stepLoadKw, 5.0, 0.05, 0.25, params.maxRpm);
  let minDcBusV = specs.dcBusNominalV;
  for (const pt of transient) {
    if (pt.dcBusVoltage < minDcBusV) minDcBusV = pt.dcBusVoltage;
  }
  const endRpm = transient[transient.length - 1]?.rpm ?? params.maxRpm;

  const pressureMbar = Math.max(0.001, params.vacuumPa / 100);
  const thermalSolver = new ThermalWindageSolver(specs);
  const totalElectricalW = (params.loadKw + params.stepLoadKw) * 1000;
  const omega = rpmToRadPerSec(params.maxRpm);
  const thermalHistory = thermalSolver.integrate(omega, totalElectricalW, pressureMbar, 3600, 120);
  const thermalSteady = thermalHistory[thermalHistory.length - 1] ?? thermalSolver.evaluate(0, omega, totalElectricalW, pressureMbar, 25, 25);

  const amb = new ActiveMagneticBearingPID({ massKg: effectiveMassKg });
  const initialOffsetM = params.touchdownEvents > 0 ? 0.28e-3 : 8e-6;
  amb.reset(initialOffsetM, 0);
  const balanceG = params.balanceGrade === 'G1.0' ? 1.0 : params.balanceGrade === 'G2.5' ? 2.5 : 6.3;
  // Amplify unbalance slightly when user flags touchdown events to illustrate mechanical contact latch
  const eccentricityM = ((9549 * balanceG) / Math.max(1000, params.maxRpm)) * 1e-6 * (params.touchdownEvents > 0 ? 18 : 1);
  const ambHistory = amb.simulate(omega, eccentricityM, 0.12, 0.001);
  const ambLast = ambHistory[ambHistory.length - 1];

  const reliability = new MonteCarloReliabilityEngine(DEFAULT_WEIBULL_PARAMS, params.mcSeed).runSimulation(
    1000,
    87600,
  );

  return {
    specs,
    transient,
    minDcBusV,
    endRpm,
    thermalHistory,
    thermalSteady,
    ambHistory,
    ambPeakExcursionMm: (ambLast?.peakExcursionM ?? 0) * 1000,
    ambTouchdownLatched: Boolean(ambLast?.touchdownEngaged),
    ambNaturalFreqHz: amb.naturalFrequencyRadS / (2 * Math.PI),
    ambDampingRatio: amb.dampingRatio,
    reliability,
  };
}

export function evaluateOrv3(params: Orv3OperatingParams, partCount: number): ValidationEvaluation {
  const preset = ORV3_PRESETS.find((p) => p.id === params.presetId) ?? ORV3_PRESETS[0];

  const shelfCapacityKw = params.activeModules * preset.modulePowerKw;
  const outputPowerKw = shelfCapacityKw * (params.loadPct / 100);
  const busVoltageV = params.busMode === 'ac-50v' ? preset.busVoltageAcMode : preset.busVoltageBbuMode;
  const busCurrentA = (outputPowerKw * 1000) / busVoltageV;

  // Interpolate documented ORv3 efficiency curve (peak 97.5% around 40-55% load, 96.5% at 100% w/ fan)
  const loadFrac = params.loadPct / 100;
  const effPct =
    loadFrac <= 0.5
      ? 95.8 + (preset.peakEfficiencyPct - 95.8) * (loadFrac / 0.5)
      : preset.peakEfficiencyPct - (preset.peakEfficiencyPct - preset.fullLoadEfficiencyPct) * ((loadFrac - 0.5) / 0.5);

  const inputPowerKw = effPct > 0 ? outputPowerKw / (effPct / 100) : 0;
  const heatLossW = (inputPowerKw - outputPowerKw) * 1000;

  // Documented measured PF at 240 VAC (0.9965 @ 40%, 0.9992 @ 100%) and 277 VAC (0.9932 @ 40%, 0.9987 @ 100%)
  let measuredPf = 0.98;
  if (params.acFeedTopology === 'delta-240') {
    measuredPf = 0.9965 + (0.9992 - 0.9965) * Math.max(0, Math.min(1, (params.loadPct - 40) / 60));
  } else {
    measuredPf = 0.9932 + (0.9987 - 0.9932) * Math.max(0, Math.min(1, (params.loadPct - 40) / 60));
  }
  if (params.loadPct < 30) measuredPf = Math.max(0.95, measuredPf - 0.025);

  let a1Status: AgentStatus = partCount >= 5 ? 'PASS' : 'WARNING';
  let a2Status: AgentStatus = 'PASS';
  let a3Status: AgentStatus = 'PASS';

  const a1Summary = `${partCount} ORv3 shelf/rectifier layers. ${params.activeModules}× 3.0 kW modules (${shelfCapacityKw.toFixed(1)} kW shelf; corrected from unverified 3.3 kW claim). Bus: ${busVoltageV.toFixed(0)} V DC (${params.busMode === 'ac-50v' ? 'AC narrow-range' : 'BBU'}).`;

  const feedLabel =
    params.acFeedTopology === 'delta-240'
      ? '3-phase Delta 180–305 VAC (240 V nominal)'
      : '3-phase Wye 360–528 VAC (277 V L-N nominal)';
  if (measuredPf < preset.pfLimit) a2Status = 'WARNING';
  if (params.loadPct > 95 && params.activeModules < 6) a2Status = 'WARNING';
  const a2Summary = `${feedLabel}. Measured PF = ${measuredPf.toFixed(4)} (limit ≥ ${preset.pfLimit}; Artesyn ≥ 0.95 at 10–30% load). Bus current ${busCurrentA.toFixed(0)} A.`;

  if (params.ambientC > 45 || heatLossW > 900) a3Status = 'CRITICAL';
  else if (params.ambientC > 38 || heatLossW > 650) a3Status = 'WARNING';
  const a3Summary = `Conversion eff. ${effPct.toFixed(2)}% (97.5% peak / 96.5% full-load w/ fan; no 80 PLUS Titanium claim in source). Shelf heat rejection ${heatLossW.toFixed(0)} W @ ${params.ambientC} °C ambient.`;

  const statuses = [a1Status, a2Status, a3Status];
  const overallStatus = statuses.includes('CRITICAL')
    ? 'CRITICAL'
    : statuses.includes('WARNING')
      ? 'WARNING'
      : 'NOMINAL';

  return {
    system: 'orv3',
    systemLabel: 'OCP ORv3 3 kW Power Shelf & Rectifier',
    presetName: preset.name,
    presetBasis: preset.basis,
    sourceNote: preset.sourceNote,
    overallStatus,
    metrics: [
      { id: 'outKw', label: 'DC OUTPUT', value: outputPowerKw.toFixed(2), unit: 'kW', basis: 'Datasheet' },
      { id: 'eff', label: 'EFFICIENCY', value: effPct.toFixed(2), unit: '%', basis: 'Datasheet' },
      {
        id: 'pf',
        label: 'POWER FACTOR',
        value: measuredPf.toFixed(4),
        unit: 'PF',
        basis: 'Datasheet',
        highlight: measuredPf < preset.pfLimit ? 'warning' : 'normal',
      },
      {
        id: 'loss',
        label: 'HEAT REJECTION',
        value: heatLossW.toFixed(0),
        unit: 'W',
        basis: 'Datasheet',
        highlight: heatLossW > 900 ? 'critical' : heatLossW > 650 ? 'warning' : 'normal',
      },
    ],
    agents: [
      {
        id: 'a1',
        title: '01. Shelf Topology & 3 kW Module Audit',
        status: a1Status,
        summary: a1Summary,
        reference: 'Advanced Energy / Artesyn ORv3 3 kW datasheet (50 V AC / 48 V BBU)',
      },
      {
        id: 'a2',
        title: '02. AC Feed & Power Factor Compliance',
        status: a2Status,
        summary: a2Summary,
        reference: '3-phase Δ 180–305V / Y 360–528V (no 380V HVDC in sources)',
      },
      {
        id: 'a3',
        title: '03. Rectifier Efficiency & Thermal Loss',
        status: a3Status,
        summary: a3Summary,
        reference: '97.5% peak / 96.5% full-load w/ fan · ambient derating',
      },
    ],
    assumptions: [
      'Corrected from brief: 3 kW modules (not 3.3 kW) and 3-phase Δ/Y AC inputs (380 V HVDC is not in sources).',
      '80 PLUS Titanium is not mentioned in sources; 97.5% peak and 96.5% full-load (with fan) are documented.',
      'Output bus is fixed 50 V under narrow-range concept (48 V on battery backup); earlier overview cites 42–58 V adjustable.',
    ],
    criticalPartMatch: overallStatus === 'CRITICAL' ? /heatsink|fan|rectifier/i : null,
    thermalRatio: Math.min(1, Math.max(0, heatLossW / 1000)),
  };
}

export function evaluatePem(params: PemOperatingParams, partCount: number): ValidationEvaluation {
  // 2-cell PEM electrochemical polarization proxy
  const currentA = params.currentDensityACm2 * params.activeAreaCm2;
  const ocvPerCell = 1.02;
  const ohmicDropPerCell = 0.22 * params.currentDensityACm2;
  const actLossPerCell = 0.08 * Math.log1p(params.currentDensityACm2 * 4);
  const cellVoltageV = Math.max(0.45, ocvPerCell - ohmicDropPerCell - actLossPerCell + 0.02 * (params.h2PressureBar - 1));
  const stackVoltageV = cellVoltageV * params.cellCount;
  const netPowerW = stackVoltageV * currentA;

  // Faraday's law: H2 molar rate = I * n_cells / (2 * F) -> SLPM (22.414 L/mol * 60 s/min)
  const h2Slpm = ((currentA * params.cellCount) / (2 * 96485)) * 22.414 * 60;
  // LHV thermoneutral voltage basis: 1.253 V (HHV basis is 1.481 V)
  const thermalWasteW = Math.max(0, (1.253 * params.cellCount - stackVoltageV) * currentA);

  let a1Status: AgentStatus = partCount >= 16 ? 'PASS' : 'WARNING';
  let a2Status: AgentStatus = 'PASS';
  let a3Status: AgentStatus = 'PASS';

  if (params.bipolarMaterial === 'uncoated-steel') {
    a1Status = 'CRITICAL';
  }
  const a1Summary = `${partCount} modeled PEM stack groups (${params.cellCount}-cell architecture, ${params.activeAreaCm2} cm² active area). Bipolar plates: ${
    params.bipolarMaterial === 'graphite-ti'
      ? 'Graphite & Coated Titanium (corrosion-resistant)'
      : 'Uncoated Steel (ion leaching poisons Pt/C catalyst!)'
  }.`;

  if (params.tieRodTorqueNm < 18 || params.tieRodTorqueNm > 38) {
    a2Status = params.tieRodTorqueNm < 12 || params.tieRodTorqueNm > 42 ? 'CRITICAL' : 'WARNING';
  }
  const a2Summary = `4× M10 tie-rod clamping torque ${params.tieRodTorqueNm} N·m (18–38 N·m target to seal Viton/EPDM ports without crushing carbon-cloth GDL). Air stoich λ = ${params.airStoich.toFixed(1)}.`;

  if (params.stackTempC > 85 || params.airStoich < 1.5) {
    a3Status = 'CRITICAL';
  } else if (params.stackTempC > 75 || params.stackTempC < 55) {
    a3Status = 'WARNING';
  }
  const a3Summary = `Stack temp ${params.stackTempC} °C (>85 °C dehydrates PEM membrane and collapses proton conductivity). Output ${netPowerW.toFixed(0)} W DC (${stackVoltageV.toFixed(2)} V @ ${currentA.toFixed(0)} A); heat load ${thermalWasteW.toFixed(0)} W.`;

  const statuses = [a1Status, a2Status, a3Status];
  const overallStatus = statuses.includes('CRITICAL')
    ? 'CRITICAL'
    : statuses.includes('WARNING')
      ? 'WARNING'
      : 'NOMINAL';

  return {
    system: 'pem',
    systemLabel: `HydroGuard 3D · ${params.cellCount}-Cell PEM Fuel Cell Stack`,
    presetName: `${params.cellCount}-Cell PEM Stack Workstation`,
    presetBasis: 'Worked Example',
    sourceNote: `Diagram-accurate ${params.cellCount}-cell PEM architecture · End plate, insulation coating, Cu current collectors, GDL, sub-gasket, Pt/C catalyst, H⁺ bridge & external e⁻ loop`,
    overallStatus,
    metrics: [
      { id: 'dcPower', label: 'NET DC POWER', value: netPowerW.toFixed(0), unit: 'W', basis: 'Worked Example' },
      { id: 'stackV', label: 'STACK VOLTAGE', value: stackVoltageV.toFixed(2), unit: 'V', basis: 'Worked Example' },
      {
        id: 'h2Flow',
        label: 'H₂ DEMAND',
        value: h2Slpm.toFixed(2),
        unit: 'SLPM',
        basis: 'Worked Example',
      },
      {
        id: 'temp',
        label: 'STACK TEMP',
        value: params.stackTempC.toFixed(0),
        unit: '°C',
        basis: 'Design Assumption',
        highlight: params.stackTempC > 85 ? 'critical' : params.stackTempC > 75 ? 'warning' : 'normal',
      },
    ],
    agents: [
      {
        id: 'a1',
        title: '01. Bipolar Plate & Catalyst Audit',
        status: a1Status,
        summary: a1Summary,
        reference: 'Graphite / coated Ti bipolar plates · Pt/C catalyst MEA',
      },
      {
        id: 'a2',
        title: '02. Tie-Rod Compression & Sealing',
        status: a2Status,
        summary: a2Summary,
        reference: '4× M10 tie rods · Viton anode / EPDM cathode gaskets · GDL',
      },
      {
        id: 'a3',
        title: '03. Membrane Hydration & Thermal Window',
        status: a3Status,
        summary: a3Summary,
        reference: 'PEM operating limit ≤ 85 °C · Faraday H₂ stoichiometry',
      },
    ],
    assumptions: [
      'Conceptual 2-cell PEM workstation model; polarization curve uses illustrative ohmic/activation coefficients.',
      'Operating above 85 °C dehydrates the polymer electrolyte membrane; uncoated steel plates leach ions into Pt catalyst.',
      'Tie-rod torque bounds (18–38 N·m) are conceptual assembly targets requiring physical GDL compression validation.',
    ],
    criticalPartMatch: overallStatus === 'CRITICAL' ? /membrane|mea|bipolar|gasket/i : null,
    thermalRatio: Math.min(1, Math.max(0, (params.stackTempC - 40) / 55)),
  };
}

export function exportValidationHtmlReport(
  evalResult: ValidationEvaluation,
  operatingSummary: Array<{ label: string; value: string }>,
): void {
  const rows = (items: Array<{ label: string; value: string; extra?: string }>) =>
    items
      .map(
        (r) =>
          `<tr><td>${escapeHtml(r.label)}</td><td><strong>${escapeHtml(r.value)}</strong></td>${
            r.extra !== undefined ? `<td>${escapeHtml(r.extra)}</td>` : ''
          }</tr>`,
      )
      .join('');

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>OCP-TwinGuard 3D — Engineering Validation Report</title>
<style>
  body { font: 14px/1.55 "Segoe UI", Arial, sans-serif; color: #162436; max-width: 920px; margin: 36px auto; padding: 0 24px; }
  h1 { margin: 0 0 4px; color: #0b2c52; font-size: 24px; }
  h2 { margin: 24px 0 10px; color: #143d6b; font-size: 16px; border-bottom: 1px solid #cbd8e6; padding-bottom: 4px; }
  .meta { color: #4e657e; font-size: 12px; margin-bottom: 18px; }
  table { border-collapse: collapse; width: 100%; margin: 12px 0; }
  th, td { border: 1px solid #c3d1e0; padding: 8px 10px; text-align: left; }
  th { background: #f0f5fa; font-size: 12px; text-transform: uppercase; letter-spacing: 0.04em; color: #36506b; }
  .notice { background: #fff7e6; border: 1px solid #e7c074; padding: 12px 14px; margin-top: 20px; font-size: 13px; }
  @media print { button { display: none; } }
</style>
</head>
<body>
  <h1>OCP-TwinGuard 3D, HydroGuard 3D &amp; Grid-KineticGuard 3D — Engineering Validation Report</h1>
  <div class="meta">
    Generated: ${escapeHtml(new Date().toLocaleString())} &middot;
    System: ${escapeHtml(evalResult.systemLabel)} &middot;
    Baseline: ${escapeHtml(evalResult.presetName)} (${escapeHtml(evalResult.presetBasis)}) &middot;
    Overall Verdict: <strong>${escapeHtml(evalResult.overallStatus)}</strong>
  </div>
  <p><strong>Baseline Reference:</strong> ${escapeHtml(evalResult.sourceNote)}</p>

  <h2>Operating Inputs</h2>
  <table>
    <tr><th>Parameter</th><th>Configured Value</th></tr>
    ${rows(operatingSummary)}
  </table>

  <h2>Computed Engineering Telemetry</h2>
  <table>
    <tr><th>Metric</th><th>Value</th><th>Basis</th></tr>
    ${rows(evalResult.metrics.map((m) => ({ label: m.label, value: `${m.value} ${m.unit}`, extra: m.basis })))}
  </table>

  <h2>Multi-Agent Validation Verdicts</h2>
  <table>
    <tr><th>Agent</th><th>Status</th><th>Finding</th></tr>
    ${rows(evalResult.agents.map((a) => ({ label: a.title, value: a.status, extra: a.summary })))}
  </table>

  <h2>Explicit Design Assumptions &amp; Source Corrections</h2>
  <ul>
    ${evalResult.assumptions.map((a) => `<li>${escapeHtml(a)}</li>`).join('')}
  </ul>

  <div class="notice">
    <strong>Engineering Screening Notice:</strong> This report summarizes deterministic analytical screening equations and vendor-reported specifications.
    Validate material allowables, wetted BOMs, bearing life, tolerance stacks, and thermal resistance empirically on hardware prototypes before production release.
  </div>
  <p style="margin-top: 18px;"><button onclick="window.print()">Print / Save PDF</button></p>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `TwinGuard-${evalResult.system}-Validation-Report.html`;
  anchor.click();
  URL.revokeObjectURL(url);
}

function escapeHtml(str: string): string {
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
