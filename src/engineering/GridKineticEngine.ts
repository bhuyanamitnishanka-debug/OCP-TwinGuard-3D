/**
 * GridKineticEngine.ts
 * Grid-KineticGuard 3D - Data Center Kinetic Flywheel UPS Validation Lab.
 *
 * Pure TypeScript, zero external dependencies. SI units unless a name says otherwise
 * (kW, kWh, rpm, mbar, degC and hours appear only where the name states them).
 *
 * Modules:
 *  1. Interfaces & constants      - Strictly typed specs, telemetry & reliability reports
 *  2. KineticFlywheelPlant        - RK4 load-step response, DC-bus droop, ride-through energy
 *  3. ThermalWindageSolver        - Vacuum windage, I^2R, eddy loss, rotor/housing thermal ODE
 *  4. ActiveMagneticBearingPID    - Linearized AMB (F = ki*ic + kx*x), PID, touchdown contact latch
 *  5. MonteCarloReliabilityEngine - Reproducible Weibull inverse-transform series reliability
 *
 * Engineering note: Default values below are design assumptions for the 500 kW, 350 kg,
 * 10,000 rpm worked example. Validate against measured flywheel, AMB, converter, vacuum,
 * and component-life test data before relying on outputs for qualification.
 */

/* ------------------------------------------------------------------ */
/* Shared types and numerics                                          */
/* ------------------------------------------------------------------ */

/** Plain numeric state vector used by the RK4 helpers. */
type Vec = number[];

/** Clamp `v` to [lo, hi]. */
const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** Convert rpm to rad/s. */
export const rpmToRadPerSec = (rpm: number): number => (rpm * 2 * Math.PI) / 60;

/** Convert rad/s to rpm. */
export const radPerSecToRpm = (omega: number): number => (omega * 60) / (2 * Math.PI);

/** Joules per kilowatt-hour. */
const J_PER_KWH = 3.6e6;

/**
 * One classical 4th-order Runge-Kutta step.
 * @param f Derivative function f(tau, state), tau in s measured from the step start.
 * @param s State at the step start.
 * @param h Step size in s.
 * @returns State after h seconds.
 */
function rk4(f: (tau: number, s: Vec) => Vec, s: Vec, h: number): Vec {
  const axpy = (a: Vec, b: Vec, k: number): Vec => a.map((v, i) => v + k * (b[i] ?? 0));
  const k1 = f(0, s);
  const k2 = f(h / 2, axpy(s, k1, h / 2));
  const k3 = f(h / 2, axpy(s, k2, h / 2));
  const k4 = f(h, axpy(s, k3, h));
  return s.map(
    (v, i) => v + (h / 6) * ((k1[i] ?? 0) + 2 * (k2[i] ?? 0) + 2 * (k3[i] ?? 0) + (k4[i] ?? 0)),
  );
}

/** Throw a RangeError unless `ok` is true. */
function require_(ok: boolean, message: string): void {
  if (!ok) throw new RangeError(message);
}

/* ------------------------------------------------------------------ */
/* Module 1: Interfaces                                               */
/* ------------------------------------------------------------------ */

/** Mechanical and electrical description of the flywheel system. */
export interface IFlywheelSpecs {
  /** Rotor mass [kg]. */
  massKg: number;
  /** Rotor outer radius [m]. */
  radiusM: number;
  /** Rotor axial length [m]. */
  lengthM: number;
  /** Rated (maximum) speed [rpm]. */
  ratedRpm: number;
  /** Minimum usable speed; below this the converter stops extracting rotor energy [rpm]. */
  minRpm: number;
  /** Rated electrical output power [kW]. */
  ratedPowerKW: number;
  /** Nominal DC-bus voltage [V]. */
  dcBusNominalV: number;
  /** DC-bus capacitance [F]. */
  dcBusCapacitanceF: number;
  /** Machine + inverter efficiency, mechanical-to-DC (0..1] [-]. */
  converterEfficiency: number;
  /** Moment of inertia override [kg*m^2]. Default: solid disc 0.5*m*r^2. */
  inertiaKgM2?: number;
  /** Constant parasitic spin-down loss (bearings, core, residual drag) [W]. Default 2000. */
  parasiticLossW?: number;
  /** DC-bus voltage droop gain: converter power added per volt of droop [W/V]. Default: rated power per 5% droop. */
  droopGainWPerV?: number;
}

/** One sample of the transient load-step response. */
export interface ITransientStepPoint {
  /** Time since start [s]. */
  t: number;
  /** Rotor angular velocity [rad/s]. */
  omega: number;
  /** Rotor speed [rpm]. */
  rpm: number;
  /** DC-bus voltage [V]. */
  dcBusVoltage: number;
  /** Stored DC-bus capacitor energy 0.5 * C * Vdc^2 [kJ]. */
  dcBusEnergyKJ: number;
  /** Remaining usable kinetic ride-through energy above minRpm [kWh]. */
  storedEnergyKWh: number;
  /** Converter electrical output power delivered to the DC bus [kW]. */
  generatorPowerKW: number;
  /** Parasitic mechanical/core drag loss [kW]. */
  parasiticLossKW: number;
  /** Rack load power [kW]. */
  loadKW: number;
  /** True when converter hits Pmax or rotor has depleted usable energy down to minRpm. */
  converterSaturated: boolean;
  /** True when rotor speed has reached minRpm and energy extraction is halted. */
  speedFloorReached: boolean;
}

/** Instantaneous state of the radial AMB control loop. */
export interface IAMBControlState {
  /** Simulation time [s]. */
  t: number;
  /** Radial displacement, x axis [m]. */
  x: number;
  /** Radial displacement, y axis [m]. */
  y: number;
  /** Radial velocity, x axis [m/s]. */
  vx: number;
  /** Radial velocity, y axis [m/s]. */
  vy: number;
  /** Control current, x axis [A]. */
  icX: number;
  /** Control current, y axis [A]. */
  icY: number;
  /** PID integral state, x axis [m*s]. */
  integralX: number;
  /** PID integral state, y axis [m*s]. */
  integralY: number;
  /** Radial excursion sqrt(x^2 + y^2) [m]. */
  radialExcursionM: number;
  /** Largest radial excursion since reset [m]. */
  peakExcursionM: number;
  /**
   * Latched true once excursion exceeds the touchdown threshold.
   * Represents a mechanical contact event (requires bearing inspection), not safe levitation.
   */
  touchdownEngaged: boolean;
  /** True while either axis coil current is clamped at iMaxA. */
  currentSaturated: boolean;
}

/** Thermal and loss state of the rotor hub and vacuum housing. */
export interface IThermalWindageState {
  /** Time since start [s]. */
  t: number;
  /** Chamber pressure [mbar]. */
  vacuumPressureMbar: number;
  /** Residual gas density [kg/m^3]. */
  rhoAir: number;
  /** Vacuum windage drag loss [W]. */
  windageLossW: number;
  /** Stator copper I^2R loss, three phases [W]. */
  statorCopperLossW: number;
  /** Rotor eddy-current loss [W]. */
  rotorEddyLossW: number;
  /** Sum of the three losses [W]. */
  totalLossW: number;
  /** Net radiative heat flow rotor -> housing [W]. */
  rotorToHousingW: number;
  /** Rotor hub temperature [degC]. */
  rotorTempC: number;
  /** Vacuum housing / stator temperature [degC]. */
  housingTempC: number;
}

/** Per-subsystem reliability statistics. */
export interface IComponentReliabilityStat {
  /** Subsystem name. */
  name: string;
  /** Sampled 10th-percentile life [h]. */
  b10Hours: number;
  /** Sampled mean life [h]. */
  meanLifeHours: number;
  /** Share of trials in which this subsystem failed first [%]. */
  limitingTrialsPct: number;
}

/** Result of a Monte Carlo reliability run (non-repairable series system). */
export interface IMonteCarloResult {
  /** Number of trials. */
  trials: number;
  /** Mission length [h]. */
  missionHours: number;
  /** Deterministic seed used for reproducible sampling. */
  seed: number;
  /** System B10 life: 10th percentile of time to first failure [h]. */
  b10LifeHours: number;
  /** Mean time to first system failure (series non-repairable expectation) [h]. */
  meanTimeToFirstFailureHours: number;
  /** Alias preserved for interface compatibility (equals meanTimeToFirstFailureHours). */
  systemMTBFHours: number;
  /** Probability that no subsystem fails within 10 years (87,600 h) [%]. */
  tenYearSurvivalProbabilityPct: number;
  /** Probability that no subsystem fails within missionHours [%]. */
  missionSurvivalProbabilityPct: number;
  /** Subsystem that most often causes the first failure within the mission. */
  dominantFailureBottleneck: string;
  /** Per-subsystem statistics. */
  components: IComponentReliabilityStat[];
}

/** Design-example flywheel: 350 kg forged-steel disc, 0.30 m radius, 10,000 rpm, 500 kW. */
export const DEFAULT_FLYWHEEL_SPECS: Readonly<IFlywheelSpecs> = {
  massKg: 350,
  radiusM: 0.3,
  lengthM: 0.16,
  ratedRpm: 10000,
  minRpm: 5000,
  ratedPowerKW: 500,
  dcBusNominalV: 750,
  dcBusCapacitanceF: 0.02,
  converterEfficiency: 0.97,
};

/* ------------------------------------------------------------------ */
/* Module 2: Transient Load-Step Solver                               */
/* ------------------------------------------------------------------ */

/**
 * Flywheel + converter + DC-bus plant.
 *
 * States: omega [rad/s] and Vdc [V].
 *   J * omega * d(omega)/dt = -(Pgen / eta + Ploss)    when omega > omegaMin
 *   C * Vdc  * d(Vdc)/dt    =  Pgen - Pload
 *   Pgen = clamp(Pref + kDroop * (Vnom - Vdc), 0, Pmax), forced to 0 at or below minRpm.
 *
 * When omega reaches omegaMin, converter power extraction halts cleanly while the DC bus
 * capacitor continues to discharge into the load so undervoltage collapse is accurately modeled.
 */
export class KineticFlywheelPlant {
  private readonly specs: IFlywheelSpecs;
  private readonly inertia: number;
  private readonly omegaMin: number;
  private readonly omegaRated: number;
  private readonly kDroop: number;
  private readonly pMaxW: number;
  private readonly pLossW: number;

  constructor(specs: IFlywheelSpecs = DEFAULT_FLYWHEEL_SPECS) {
    require_(
      Number.isFinite(specs.massKg) && specs.massKg > 0 && Number.isFinite(specs.radiusM) && specs.radiusM > 0,
      'mass and radius must be finite and positive',
    );
    require_(
      Number.isFinite(specs.minRpm) &&
        Number.isFinite(specs.ratedRpm) &&
        specs.minRpm >= 0 &&
        specs.minRpm < specs.ratedRpm,
      'need 0 <= minRpm < ratedRpm',
    );
    require_(
      Number.isFinite(specs.converterEfficiency) && specs.converterEfficiency > 0 && specs.converterEfficiency <= 1,
      'efficiency must be in (0, 1]',
    );
    require_(
      Number.isFinite(specs.dcBusCapacitanceF) &&
        specs.dcBusCapacitanceF > 0 &&
        Number.isFinite(specs.dcBusNominalV) &&
        specs.dcBusNominalV > 0,
      'DC-bus C and V must be positive',
    );
    require_(Number.isFinite(specs.ratedPowerKW) && specs.ratedPowerKW > 0, 'ratedPowerKW must be positive');
    this.specs = specs;
    this.inertia = specs.inertiaKgM2 ?? 0.5 * specs.massKg * specs.radiusM * specs.radiusM;
    this.omegaMin = rpmToRadPerSec(specs.minRpm);
    this.omegaRated = rpmToRadPerSec(specs.ratedRpm);
    this.pMaxW = specs.ratedPowerKW * 1000;
    this.kDroop = specs.droopGainWPerV ?? this.pMaxW / (0.05 * specs.dcBusNominalV);
    this.pLossW = specs.parasiticLossW ?? 2000;
    require_(this.inertia > 0 && this.kDroop > 0 && this.pLossW >= 0, 'invalid inertia, droop, or parasitic loss');
  }

  /** Rotor moment of inertia [kg*m^2]. */
  get inertiaKgM2(): number {
    return this.inertia;
  }

  /** Total kinetic energy [kWh]. */
  totalEnergyKWh(omega: number): number {
    return (0.5 * this.inertia * omega * omega) / J_PER_KWH;
  }

  /** Usable ride-through energy between omega and minRpm [kWh], never negative. */
  usableEnergyKWh(omega: number): number {
    return Math.max(0, (0.5 * this.inertia * (omega * omega - this.omegaMin * this.omegaMin)) / J_PER_KWH);
  }

  /** Analytic ride-through estimate at constant load, ignoring parasitic loss [s]. */
  rideThroughSec(loadKW: number, fromRpm: number = this.specs.ratedRpm): number {
    require_(Number.isFinite(loadKW) && loadKW > 0, 'loadKW must be positive');
    return (
      (this.usableEnergyKWh(rpmToRadPerSec(fromRpm)) * J_PER_KWH * this.specs.converterEfficiency) /
      (loadKW * 1000)
    );
  }

  /** Converter output power command [W] for a given bus voltage and speed. */
  private generatorPowerW(omega: number, vdc: number, pRefW: number): number {
    if (omega <= this.omegaMin + 1e-6) return 0;
    return clamp(pRefW + this.kDroop * (this.specs.dcBusNominalV - vdc), 0, this.pMaxW);
  }

  /** State derivative [d(omega)/dt, d(Vdc)/dt] for the RK4 integrator. */
  private derivative(s: Vec, loadW: number, pRefW: number): Vec {
    const [omega = 0, vdc = 0] = s;
    const atFloor = omega <= this.omegaMin + 1e-6;
    const pGen = this.generatorPowerW(omega, vdc, pRefW);
    const wSafe = Math.max(omega, 1);
    const vSafe = Math.max(vdc, 0.05 * this.specs.dcBusNominalV);
    // Stop extracting kinetic energy at minRpm; DC-bus continues discharging if load > 0
    const dOmega = atFloor
      ? 0
      : -(pGen / this.specs.converterEfficiency + this.pLossW) / (this.inertia * wSafe);
    const dVdc = vdc <= 0 && pGen <= loadW ? 0 : (pGen - loadW) / (this.specs.dcBusCapacitanceF * vSafe);
    return [dOmega, dVdc];
  }

  /**
   * Simulate a sudden GPU-rack load step while the flywheel carries the whole load.
   * Handles non-integer durationSec/dt ratios cleanly by integrating the final partial step.
   */
  simulateLoadStep(
    baseLoadKW: number,
    stepLoadKW: number,
    durationSec: number,
    dt: number,
    stepTimeSec = 0.1,
    initialRpm: number = this.specs.ratedRpm,
  ): ITransientStepPoint[] {
    require_(Number.isFinite(baseLoadKW) && baseLoadKW >= 0, 'baseLoadKW must be finite and >= 0');
    require_(Number.isFinite(stepLoadKW) && stepLoadKW >= 0, 'stepLoadKW must be finite and >= 0');
    require_(Number.isFinite(durationSec) && durationSec >= 0, 'durationSec must be finite and >= 0');
    require_(Number.isFinite(dt) && dt > 0, 'dt must be finite and positive');
    require_(Number.isFinite(stepTimeSec) && stepTimeSec >= 0, 'stepTimeSec must be finite and >= 0');
    require_(
      Number.isFinite(initialRpm) && initialRpm > 0 && initialRpm <= this.specs.ratedRpm * 1.25,
      'initialRpm out of range',
    );

    const vNom = this.specs.dcBusNominalV;
    const tauBus = (this.specs.dcBusCapacitanceF * vNom) / this.kDroop;
    let state: Vec = [Math.max(this.omegaMin, rpmToRadPerSec(initialRpm)), vNom];
    const out: ITransientStepPoint[] = [];

    const pushSample = (t: number) => {
      const omega = Math.max(this.omegaMin, state[0] ?? 0);
      const vdc = Math.max(0, state[1] ?? 0);
      const loadKW = t >= stepTimeSec ? baseLoadKW + stepLoadKW : baseLoadKW;
      const pGenW = this.generatorPowerW(omega, vdc, baseLoadKW * 1000);
      const speedFloorReached = omega <= this.omegaMin + 1e-6;
      out.push({
        t,
        omega,
        rpm: radPerSecToRpm(omega),
        dcBusVoltage: vdc,
        dcBusEnergyKJ: (0.5 * this.specs.dcBusCapacitanceF * vdc * vdc) / 1000,
        storedEnergyKWh: this.usableEnergyKWh(omega),
        generatorPowerKW: pGenW / 1000,
        parasiticLossKW: speedFloorReached ? 0 : this.pLossW / 1000,
        loadKW,
        converterSaturated: pGenW >= this.pMaxW - 1e-6 || speedFloorReached,
        speedFloorReached,
      });
    };

    const advance = (tStart: number, stepLen: number) => {
      const nSub = Math.max(1, Math.ceil(stepLen / (0.25 * tauBus)));
      const h = stepLen / nSub;
      const pRefW = baseLoadKW * 1000;
      for (let k = 0; k < nSub; k++) {
        const t0 = tStart + k * h;
        state = rk4(
          (tau, s) =>
            this.derivative(
              s,
              (t0 + tau >= stepTimeSec ? baseLoadKW + stepLoadKW : baseLoadKW) * 1000,
              pRefW,
            ),
          state,
          h,
        );
        state[0] = Math.max(this.omegaMin, state[0] ?? 0);
        state[1] = Math.max(0, state[1] ?? 0);
      }
    };

    let t = 0;
    pushSample(0);
    while (t < durationSec - 1e-12) {
      const stepLen = Math.min(dt, durationSec - t);
      advance(t, stepLen);
      t = Math.min(durationSec, t + stepLen);
      pushSample(t);
    }

    return out;
  }

  /** Rated angular velocity [rad/s]. */
  get ratedOmega(): number {
    return this.omegaRated;
  }
}

/* ------------------------------------------------------------------ */
/* Module 3: Thermal and Windage Solver                               */
/* ------------------------------------------------------------------ */

/** Tunable thermal and electrical constants. */
export interface IThermalConfig {
  statorPhaseResistance20COhm: number;
  copperTempCoeffPerK: number;
  phaseVoltageV: number;
  powerFactor: number;
  polePairs: number;
  rotorEddyCoeff: number;
  rippleFluxAtRatedT: number;
  gasViscosityPaS: number;
  gasConstant: number;
  cfMax: number;
  rotorCp: number;
  rotorEmissivity: number;
  housingMassKg: number;
  housingCp: number;
  housingAreaM2: number;
  housingHConv: number;
  ambientC: number;
}

/** Windage, I^2R and eddy losses with a coupled rotor/housing thermal ODE model. */
export class ThermalWindageSolver {
  private static readonly SIGMA = 5.670374419e-8;
  private readonly specs: IFlywheelSpecs;
  private readonly cfg: IThermalConfig;
  private readonly rotorAreaM2: number;

  constructor(specs: IFlywheelSpecs = DEFAULT_FLYWHEEL_SPECS, overrides: Partial<IThermalConfig> = {}) {
    this.specs = specs;
    this.cfg = {
      statorPhaseResistance20COhm: 0.004,
      copperTempCoeffPerK: 0.00393,
      phaseVoltageV: 300,
      powerFactor: 0.95,
      polePairs: 5,
      rotorEddyCoeff: 0.58,
      rippleFluxAtRatedT: 0.05,
      gasViscosityPaS: 1.85e-5,
      gasConstant: 287.05,
      cfMax: 0.01,
      rotorCp: 477,
      rotorEmissivity: 0.3,
      housingMassKg: 1500,
      housingCp: 490,
      housingAreaM2: 14,
      housingHConv: 12,
      ambientC: 25,
      ...overrides,
    };
    require_(
      this.cfg.phaseVoltageV > 0 &&
        this.cfg.powerFactor > 0 &&
        this.cfg.powerFactor <= 1 &&
        this.cfg.rotorCp > 0 &&
        this.cfg.housingMassKg > 0 &&
        this.cfg.housingCp > 0 &&
        this.cfg.housingAreaM2 > 0 &&
        this.cfg.gasConstant > 0 &&
        this.cfg.gasViscosityPaS > 0,
      'invalid physical thermal configuration parameters',
    );
    this.rotorAreaM2 =
      2 * Math.PI * specs.radiusM * specs.lengthM + 2 * Math.PI * specs.radiusM * specs.radiusM;
  }

  /** Residual gas density from the ideal gas law [kg/m^3]. */
  airDensity(pressureMbar: number, gasTempC: number): number {
    require_(Number.isFinite(pressureMbar) && pressureMbar >= 0, 'pressureMbar must be >= 0');
    require_(Number.isFinite(gasTempC) && gasTempC > -273.15, 'gasTempC must exceed absolute zero');
    return (pressureMbar * 100) / (this.cfg.gasConstant * (gasTempC + 273.15));
  }

  /** Skin-friction coefficient from rotational Reynolds number, capped for the rarefied regime. */
  skinFrictionCoefficient(omega: number, rhoAir: number): number {
    const re = (rhoAir * omega * this.specs.radiusM * this.specs.radiusM) / this.cfg.gasViscosityPaS;
    if (!(re > 0)) return this.cfg.cfMax;
    return Math.min(this.cfg.cfMax, 0.0725 * Math.pow(re, -0.2));
  }

  /** Windage drag loss: P = Cf * pi * rho * omega^3 * r^4 * L [W]. */
  windageLossW(omega: number, pressureMbar: number, gasTempC: number): number {
    const rhoAir = this.airDensity(pressureMbar, gasTempC);
    const cf = this.skinFrictionCoefficient(omega, rhoAir);
    return (
      cf * Math.PI * rhoAir * Math.pow(omega, 3) * Math.pow(this.specs.radiusM, 4) * this.specs.lengthM
    );
  }

  /** RMS phase current for a given electrical power [A]. */
  phaseCurrentA(electricalPowerW: number): number {
    return Math.abs(electricalPowerW) / (3 * this.cfg.phaseVoltageV * this.cfg.powerFactor);
  }

  /** Stator copper loss: P = 3 * I^2 * R(T) [W]. */
  statorCopperLossW(phaseCurrentA: number, statorTempC: number): number {
    const r =
      this.cfg.statorPhaseResistance20COhm * (1 + this.cfg.copperTempCoeffPerK * (statorTempC - 20));
    return 3 * phaseCurrentA * phaseCurrentA * r;
  }

  /** Rotor eddy loss: P = k * (B * f)^2 [W]. */
  rotorEddyLossW(omega: number, phaseCurrentA: number): number {
    const ratedI = (this.specs.ratedPowerKW * 1000) / (3 * this.cfg.phaseVoltageV * this.cfg.powerFactor);
    const b = this.cfg.rippleFluxAtRatedT * (phaseCurrentA / ratedI);
    const f = (this.cfg.polePairs * omega) / (2 * Math.PI);
    return this.cfg.rotorEddyCoeff * b * b * f * f;
  }

  /** Lumped thermal derivative: dT/dt = (totalLossW - h*A*(T - Tref)) / (m*cp) [K/s]. */
  static thermalDerivative(
    totalLossW: number,
    hConv: number,
    areaM2: number,
    tempC: number,
    refTempC: number,
    massKg: number,
    cp: number,
  ): number {
    return (totalLossW - hConv * areaM2 * (tempC - refTempC)) / (massKg * cp);
  }

  private radiativeH(rotorC: number, housingC: number): number {
    const tm = (rotorC + housingC) / 2 + 273.15;
    return 4 * this.cfg.rotorEmissivity * ThermalWindageSolver.SIGMA * tm * tm * tm;
  }

  /** Evaluate all losses and heat flows at one operating point. */
  evaluate(
    t: number,
    omega: number,
    electricalPowerW: number,
    pressureMbar: number,
    rotorC: number,
    housingC: number,
  ): IThermalWindageState {
    const i = this.phaseCurrentA(electricalPowerW);
    const windageLossW = this.windageLossW(omega, pressureMbar, housingC);
    const statorCopperLossW = this.statorCopperLossW(i, housingC);
    const rotorEddyLossW = this.rotorEddyLossW(omega, i);
    return {
      t,
      vacuumPressureMbar: pressureMbar,
      rhoAir: this.airDensity(pressureMbar, housingC),
      windageLossW,
      statorCopperLossW,
      rotorEddyLossW,
      totalLossW: windageLossW + statorCopperLossW + rotorEddyLossW,
      rotorToHousingW: this.radiativeH(rotorC, housingC) * this.rotorAreaM2 * (rotorC - housingC),
      rotorTempC: rotorC,
      housingTempC: housingC,
    };
  }

  /**
   * Integrate rotor and housing temperatures at constant operating conditions (RK4).
   * Handles non-exact durationSec / dt by taking an accurate final partial step.
   */
  integrate(
    omega: number,
    electricalPowerW: number,
    pressureMbar: number,
    durationSec: number,
    dt: number,
    initialRotorC: number = this.cfg.ambientC,
    initialHousingC: number = this.cfg.ambientC,
  ): IThermalWindageState[] {
    require_(Number.isFinite(dt) && dt > 0, 'dt must be finite and > 0');
    require_(Number.isFinite(durationSec) && durationSec >= 0, 'durationSec must be finite and >= 0');
    require_(Number.isFinite(omega) && omega >= 0, 'omega must be >= 0');
    require_(Number.isFinite(initialRotorC) && Number.isFinite(initialHousingC), 'initial temperatures must be finite');

    const c = this.cfg;
    const rotorMassKg = this.specs.massKg;
    const f = (_tau: number, s: Vec): Vec => {
      const [tr = 0, th = 0] = s;
      const p = this.evaluate(0, omega, electricalPowerW, pressureMbar, tr, th);
      const hRad = this.radiativeH(tr, th);
      const dTr = ThermalWindageSolver.thermalDerivative(
        p.windageLossW + p.rotorEddyLossW,
        hRad,
        this.rotorAreaM2,
        tr,
        th,
        rotorMassKg,
        c.rotorCp,
      );
      const dTh = ThermalWindageSolver.thermalDerivative(
        p.statorCopperLossW + p.rotorToHousingW,
        c.housingHConv,
        c.housingAreaM2,
        th,
        c.ambientC,
        c.housingMassKg,
        c.housingCp,
      );
      return [dTr, dTh];
    };

    let s: Vec = [initialRotorC, initialHousingC];
    const out: IThermalWindageState[] = [
      this.evaluate(0, omega, electricalPowerW, pressureMbar, initialRotorC, initialHousingC),
    ];

    let t = 0;
    while (t < durationSec - 1e-12) {
      const h = Math.min(dt, durationSec - t);
      s = rk4(f, s, h);
      t = Math.min(durationSec, t + h);
      out.push(this.evaluate(t, omega, electricalPowerW, pressureMbar, s[0] ?? 0, s[1] ?? 0));
    }
    return out;
  }
}

/* ------------------------------------------------------------------ */
/* Module 4: Active Magnetic Bearing (AMB) Control                    */
/* ------------------------------------------------------------------ */

export interface IAMBConfig {
  massKg: number;
  kiNPerA: number;
  kxNPerM: number;
  kp: number;
  kiGain: number;
  kd: number;
  iMaxA: number;
  airGapM: number;
  touchdownThresholdM: number;
  contactStiffnessNPerM: number;
  contactDampingNsPerM: number;
}

/**
 * Radial AMB with linearized actuator F = ki*ic + kx*x and a PID controller per axis.
 * Rotating unbalance force m*e*omega^2 drives both axes.
 */
export class ActiveMagneticBearingPID {
  private readonly cfg: IAMBConfig;
  /** [x, y, vx, vy, Ix, Iy]. */
  private s: Vec = [0, 0, 0, 0, 0, 0];
  private t = 0;
  private phaseRad = 0;
  private peak = 0;
  private touchdown = false;
  private saturated = false;
  private static readonly MAX_SUBSTEP_S = 2e-4;

  constructor(overrides: Partial<IAMBConfig> = {}) {
    this.cfg = {
      massKg: 350,
      kiNPerA: 200,
      kxNPerM: 1.5e6,
      kp: 3e4,
      kiGain: 1.5e5,
      kd: 280,
      iMaxA: 20,
      airGapM: 0.5e-3,
      touchdownThresholdM: 0.35e-3,
      contactStiffnessNPerM: 5e8,
      contactDampingNsPerM: 2e4,
      ...overrides,
    };
    require_(this.cfg.kxNPerM > 0, 'kx must be positive (destabilizing open-loop magnetic pull)');
    require_(
      this.cfg.massKg > 0 && this.cfg.kiNPerA > 0 && this.cfg.iMaxA > 0,
      'mass, ki and iMax must be positive',
    );
    require_(
      this.cfg.kp >= 0 && this.cfg.kiGain >= 0 && this.cfg.kd >= 0,
      'PID gains must be non-negative',
    );
    require_(
      this.cfg.airGapM > 0 &&
        this.cfg.touchdownThresholdM > 0 &&
        this.cfg.touchdownThresholdM < this.cfg.airGapM,
      'need 0 < touchdownThresholdM < airGapM',
    );
  }

  /** Closed-loop stiffness ki*Kp - kx [N/m]; must be > 0 for stability. */
  get closedLoopStiffnessNPerM(): number {
    return this.cfg.kiNPerA * this.cfg.kp - this.cfg.kxNPerM;
  }

  /** True when the proportional loop overcomes the destabilizing magnetic pull kx. */
  get isLinearlyStable(): boolean {
    return this.closedLoopStiffnessNPerM > 0 && this.cfg.kd > 0;
  }

  /** Closed-loop natural frequency [rad/s]. */
  get naturalFrequencyRadS(): number {
    return this.closedLoopStiffnessNPerM > 0
      ? Math.sqrt(this.closedLoopStiffnessNPerM / this.cfg.massKg)
      : NaN;
  }

  /** Closed-loop damping ratio [-]. */
  get dampingRatio(): number {
    const wn = this.naturalFrequencyRadS;
    return Number.isFinite(wn) && wn > 0
      ? (this.cfg.kiNPerA * this.cfg.kd) / (2 * this.cfg.massKg * wn)
      : NaN;
  }

  /** Rotating unbalance force magnitude F = m * e * omega^2 [N]. */
  unbalanceForceN(eccentricityM: number, omega: number): number {
    return this.cfg.massKg * eccentricityM * omega * omega;
  }

  /** Reset to a centered (or offset) rotor with cleared touchdown latch. */
  reset(x0 = 0, y0 = 0): void {
    this.s = [x0, y0, 0, 0, 0, 0];
    this.t = 0;
    this.phaseRad = 0;
    this.peak = Math.hypot(x0, y0);
    this.touchdown = this.peak > this.cfg.touchdownThresholdM;
    this.saturated = false;
  }

  private control(pos: number, vel: number, integral: number): { u: number; ic: number; sat: boolean } {
    const err = 0 - pos;
    const dErr = 0 - vel;
    const u = this.cfg.kp * err + this.cfg.kiGain * integral + this.cfg.kd * dErr;
    const ic = clamp(u, -this.cfg.iMaxA, this.cfg.iMaxA);
    return { u, ic, sat: Math.abs(u) > this.cfg.iMaxA };
  }

  private derivative(tau: number, s: Vec, omega: number, e: number): Vec {
    const [x = 0, y = 0, vx = 0, vy = 0, ix = 0, iy = 0] = s;
    const c = this.cfg;
    const cx = this.control(x, vx, ix);
    const cy = this.control(y, vy, iy);
    const theta = this.phaseRad + omega * tau;
    const fu = c.massKg * e * omega * omega;
    let fx = c.kiNPerA * cx.ic + c.kxNPerM * x + fu * Math.cos(theta);
    let fy = c.kiNPerA * cy.ic + c.kxNPerM * y + fu * Math.sin(theta);
    const r = Math.hypot(x, y);
    if (r > c.touchdownThresholdM) {
      const vr = r > 0 ? (x * vx + y * vy) / r : 0;
      const fc = Math.max(
        0,
        c.contactStiffnessNPerM * (r - c.touchdownThresholdM) + c.contactDampingNsPerM * vr,
      );
      fx -= (fc * x) / r;
      fy -= (fc * y) / r;
    }
    const dIx = cx.sat && Math.sign(-x) === Math.sign(cx.u) ? 0 : -x;
    const dIy = cy.sat && Math.sign(-y) === Math.sign(cy.u) ? 0 : -y;
    return [vx, vy, fx / c.massKg, fy / c.massKg, dIx, dIy];
  }

  /** Advance the loop by dt (sub-stepped internally for stiff touchdown contact). */
  step(omega: number, eccentricityM: number, dt: number): IAMBControlState {
    require_(
      Number.isFinite(dt) &&
        dt > 0 &&
        Number.isFinite(omega) &&
        omega >= 0 &&
        Number.isFinite(eccentricityM) &&
        eccentricityM >= 0,
      'need finite dt > 0, omega >= 0, e >= 0',
    );
    const n = Math.max(1, Math.ceil(dt / ActiveMagneticBearingPID.MAX_SUBSTEP_S));
    const h = dt / n;
    const iLim = this.cfg.kiGain > 0 ? this.cfg.iMaxA / this.cfg.kiGain : 0;
    for (let k = 0; k < n; k++) {
      this.s = rk4((tau, s) => this.derivative(tau, s, omega, eccentricityM), this.s, h);
      this.s[4] = iLim > 0 ? clamp(this.s[4] ?? 0, -iLim, iLim) : 0;
      this.s[5] = iLim > 0 ? clamp(this.s[5] ?? 0, -iLim, iLim) : 0;
      this.t += h;
      this.phaseRad = (this.phaseRad + omega * h) % (2 * Math.PI);
      const r = Math.hypot(this.s[0] ?? 0, this.s[1] ?? 0);
      if (r > this.peak) this.peak = r;
      if (r > this.cfg.touchdownThresholdM) this.touchdown = true;
    }
    return this.snapshot();
  }

  /** Run a fixed-speed simulation from the current state, including final partial step. */
  simulate(omega: number, eccentricityM: number, durationSec: number, dt: number): IAMBControlState[] {
    require_(Number.isFinite(dt) && dt > 0 && Number.isFinite(durationSec) && durationSec >= 0, 'invalid dt/durationSec');
    const out: IAMBControlState[] = [this.snapshot()];
    let t = 0;
    while (t < durationSec - 1e-12) {
      const h = Math.min(dt, durationSec - t);
      out.push(this.step(omega, eccentricityM, h));
      t += h;
    }
    return out;
  }

  /** Current state without advancing time. */
  snapshot(): IAMBControlState {
    const [x = 0, y = 0, vx = 0, vy = 0, ix = 0, iy = 0] = this.s;
    const cx = this.control(x, vx, ix);
    const cy = this.control(y, vy, iy);
    this.saturated = cx.sat || cy.sat;
    return {
      t: this.t,
      x,
      y,
      vx,
      vy,
      icX: cx.ic,
      icY: cy.ic,
      integralX: ix,
      integralY: iy,
      radialExcursionM: Math.hypot(x, y),
      peakExcursionM: this.peak,
      touchdownEngaged: this.touchdown,
      currentSaturated: this.saturated,
    };
  }
}

/* ------------------------------------------------------------------ */
/* Module 5: Monte Carlo Reliability Engine                           */
/* ------------------------------------------------------------------ */

export interface IWeibullParams {
  name: string;
  etaHours: number;
  beta: number;
}

/** Default subsystem Weibull parameters (design assumptions, not field data). */
export const DEFAULT_WEIBULL_PARAMS: ReadonlyArray<IWeibullParams> = [
  { name: 'Touchdown Ball Bearings', etaHours: 350000, beta: 1.4 },
  { name: 'Vacuum Chamber Seals', etaHours: 160000, beta: 2.0 },
  { name: 'Inverter IGBT Modules', etaHours: 130000, beta: 2.5 },
  { name: 'Rotor Cyclic Fatigue', etaHours: 600000, beta: 4.0 },
];

/**
 * Non-repairable series-system Monte Carlo reliability engine:
 * the system fails at the minimum first failure time across all subsystems.
 */
export class MonteCarloReliabilityEngine {
  private static readonly TEN_YEARS_H = 87600;
  private readonly params: ReadonlyArray<IWeibullParams>;
  private readonly initialSeed: number;
  private rngState: number;

  constructor(params: ReadonlyArray<IWeibullParams> = DEFAULT_WEIBULL_PARAMS, seed = 42) {
    require_(params.length > 0, 'at least one subsystem is required');
    params.forEach((p) =>
      require_(
        Number.isFinite(p.etaHours) && p.etaHours > 0 && Number.isFinite(p.beta) && p.beta > 0,
        `invalid Weibull parameters for ${p.name}`,
      ),
    );
    this.params = params;
    this.initialSeed = seed >>> 0;
    this.rngState = this.initialSeed;
  }

  /** Reset RNG to its seed for reproducible runs. */
  resetSeed(seed: number = this.initialSeed): void {
    this.rngState = seed >>> 0;
  }

  private uniform(): number {
    this.rngState = (this.rngState + 0x6d2b79f5) | 0;
    let t = Math.imul(this.rngState ^ (this.rngState >>> 15), 1 | this.rngState);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Inverse-transform Weibull sample: T = eta * (-ln(1 - U))^(1/beta). */
  sampleWeibull(etaHours: number, beta: number, u: number): number {
    require_(etaHours > 0 && beta > 0, 'etaHours and beta must be positive');
    const safeU = clamp(u, 0, 1 - 1e-12);
    return etaHours * Math.pow(-Math.log(1 - safeU), 1 / beta);
  }

  private static percentile(sorted: number[], p: number): number {
    const pos = clamp(p, 0, 1) * (sorted.length - 1);
    const lo = Math.floor(pos);
    const hi = Math.ceil(pos);
    const a = sorted[lo] ?? 0;
    const b = sorted[hi] ?? a;
    return a + (b - a) * (pos - lo);
  }

  /** Run the seeded non-repairable series-system Monte Carlo simulation. */
  runSimulation(trials = 1000, missionHours = 87600): IMonteCarloResult {
    require_(Number.isInteger(trials) && trials > 0, 'trials must be a positive integer');
    require_(Number.isFinite(missionHours) && missionHours > 0, 'missionHours must be positive');
    this.resetSeed(this.initialSeed);

    const m = this.params.length;
    const perComponent: number[][] = this.params.map(() => []);
    const systemLife: number[] = [];
    const limitingCount: number[] = new Array<number>(m).fill(0);
    const limitingInMission: number[] = new Array<number>(m).fill(0);
    let failedInMission = 0;
    let survivedTenYears = 0;
    let survivedMission = 0;

    for (let i = 0; i < trials; i++) {
      let minLife = Infinity;
      let minIdx = 0;
      this.params.forEach((p, j) => {
        const life = this.sampleWeibull(p.etaHours, p.beta, this.uniform());
        perComponent[j]?.push(life);
        if (life < minLife) {
          minLife = life;
          minIdx = j;
        }
      });
      systemLife.push(minLife);
      limitingCount[minIdx] = (limitingCount[minIdx] ?? 0) + 1;
      if (minLife <= missionHours) {
        failedInMission++;
        limitingInMission[minIdx] = (limitingInMission[minIdx] ?? 0) + 1;
      } else {
        survivedMission++;
      }
      if (minLife > MonteCarloReliabilityEngine.TEN_YEARS_H) survivedTenYears++;
    }

    const sortedSystem = [...systemLife].sort((a, b) => a - b);
    const counts = failedInMission > 0 ? limitingInMission : limitingCount;
    let dom = 0;
    counts.forEach((c, j) => {
      if (c > (counts[dom] ?? 0)) dom = j;
    });

    const mttf = systemLife.reduce((acc, v) => acc + v, 0) / trials;

    const components: IComponentReliabilityStat[] = this.params.map((p, j) => {
      const lives = [...(perComponent[j] ?? [])].sort((a, b) => a - b);
      return {
        name: p.name,
        b10Hours: MonteCarloReliabilityEngine.percentile(lives, 0.1),
        meanLifeHours: lives.reduce((acc, v) => acc + v, 0) / trials,
        limitingTrialsPct: ((limitingCount[j] ?? 0) / trials) * 100,
      };
    });

    return {
      trials,
      missionHours,
      seed: this.initialSeed,
      b10LifeHours: MonteCarloReliabilityEngine.percentile(sortedSystem, 0.1),
      meanTimeToFirstFailureHours: mttf,
      systemMTBFHours: mttf,
      tenYearSurvivalProbabilityPct: (survivedTenYears / trials) * 100,
      missionSurvivalProbabilityPct: (survivedMission / trials) * 100,
      dominantFailureBottleneck: this.params[dom]?.name ?? 'n/a',
      components,
    };
  }
}

/* ------------------------------------------------------------------ */
/* Convenience entry point                                            */
/* ------------------------------------------------------------------ */

export function runGridKineticDemo(seed = 42): {
  transient: ITransientStepPoint[];
  thermal: IThermalWindageState[];
  amb: IAMBControlState[];
  reliability: IMonteCarloResult;
} {
  const specs = DEFAULT_FLYWHEEL_SPECS;
  const plant = new KineticFlywheelPlant(specs);
  const transient = plant.simulateLoadStep(250, 200, 5, 0.001);

  const solver = new ThermalWindageSolver(specs);
  const thermal = solver.integrate(rpmToRadPerSec(specs.ratedRpm), 450000, 0.05, 3600, 10);

  const amb = new ActiveMagneticBearingPID();
  amb.reset(5e-6, 0);
  const eccentricity = ((9549 * 2.5) / specs.ratedRpm) * 1e-6;
  const ambHistory = amb.simulate(rpmToRadPerSec(specs.ratedRpm), eccentricity, 0.2, 0.0005);

  const reliability = new MonteCarloReliabilityEngine(DEFAULT_WEIBULL_PARAMS, seed).runSimulation(
    1000,
    87600,
  );
  return { transient, thermal, amb: ambHistory, reliability };
}
