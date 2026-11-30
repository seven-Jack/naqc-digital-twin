/**
 * CZ error budget of Muniz et al., PRX Quantum 6, 020334 (2025), Appendix G and Table II, recomputed
 * with the pulse model of munizGateDynamics.ts from the paper's measured inputs. SI units throughout.
 *
 * Errors are reported as decreases of the average gate fidelity (Pedersen et al.) of the 4 × 4
 * qubit-subspace map, and as the probability, averaged over |00⟩, |01⟩, |10⟩ and |11⟩, that at least
 * one atom leaves the qubit subspace (leakage into |c⟩ or loss).
 */
import {
  BLACKMAN_MEAN, blackman, clockComposite, clockPeakRabiHz, munizClockPublished, munizModelRydberg, munizRydbergPublished,
  rotate, simulateRydbergCz, type Complex, type RydbergPulseParameters,
} from './munizGateDynamics';

const TAU = 2 * Math.PI;

type Matrix2 = [[Complex, Complex], [Complex, Complex]];

const add = (a: Complex, b: Complex): Complex => [a[0] + b[0], a[1] + b[1]];
const mul = (a: Complex, b: Complex): Complex => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
const scale = (a: Complex, s: number): Complex => [a[0] * s, a[1] * s];
const expi = (phase: number): Complex => [Math.cos(phase), Math.sin(phase)];
const abs2 = (a: Complex) => a[0] * a[0] + a[1] * a[1];
const arg = (a: Complex) => Math.atan2(a[1], a[0]);
const ZERO: Complex = [0, 0];
const ONE: Complex = [1, 0];

function matmul(a: Matrix2, b: Matrix2): Matrix2 {
  return [
    [add(mul(a[0][0], b[0][0]), mul(a[0][1], b[1][0])), add(mul(a[0][0], b[0][1]), mul(a[0][1], b[1][1]))],
    [add(mul(a[1][0], b[0][0]), mul(a[1][1], b[1][0])), add(mul(a[1][0], b[0][1]), mul(a[1][1], b[1][1]))],
  ];
}

/** Mean of the squared Blackman window: 0.42² + 0.5²/2 + 0.08²/2. */
export const BLACKMAN_SQUARE_MEAN = BLACKMAN_MEAN ** 2 + 0.5 ** 2 / 2 + 0.08 ** 2 / 2;

/**
 * exp(−iH dt) for H = −δ|c⟩⟨c| + (Ω/2)(e^{iφ}|c⟩⟨1| + h.c.) on the basis (|1⟩, |c⟩).
 * Writing H = −(δ/2)I + M with M traceless, the propagator is e^{iδdt/2}[cos λdt − i sin(λdt)/λ · M].
 */
function stepPropagator(omega: number, phase: number, detuning: number, dt: number): Matrix2 {
  const c = scale(expi(phase), omega / 2);
  const lambda = Math.hypot(detuning / 2, omega / 2);
  const cos = Math.cos(lambda * dt);
  const sinc = lambda * dt < 1e-12 ? dt : Math.sin(lambda * dt) / lambda;
  const global = expi(detuning * dt / 2);
  // M = [[δ/2, c*], [c, −δ/2]].
  const m00: Complex = [cos, -sinc * detuning / 2];
  const m11: Complex = [cos, sinc * detuning / 2];
  const m01 = mul([0, -sinc], [c[0], -c[1]]);
  const m10 = mul([0, -sinc], c);
  return [[mul(global, m00), mul(global, m01)], [mul(global, m10), mul(global, m11)]];
}

export interface ClockPulseOptions {
  /** Static laser detuning δ/2π from the |1⟩ ↔ |c⟩ resonance. */
  readonly detuningHz?: number;
  /** Factor on every element's Rabi rate, e.g. a Debye–Waller reduction. */
  readonly areaScale?: number;
  /** Differential light shift at peak intensity; the time-averaged shift is calibrated away. */
  readonly lightShiftPeakHz?: number;
  /** Integration steps in the 130 µs X(π) element; the π/2 elements use half. */
  readonly stepsPerPi?: number;
}

export interface ClockPulse {
  /** Propagator of the YXY composite on (|1⟩, |c⟩); column 0 is the image of |1⟩. */
  readonly unitary: Matrix2;
  /** ∫ P(|c⟩) dt during the composite for an atom starting in |1⟩. */
  readonly clockTimeS: number;
}

/** Blackman Y(π/2)–X(π)–Y(π/2) composite with optional detuning, light shift and area scale. */
export function clockPulse({ detuningHz = 0, areaScale = 1, lightShiftPeakHz = 0, stepsPerPi = 1300 }: ClockPulseOptions = {}): ClockPulse {
  let unitary: Matrix2 = [[ONE, ZERO], [ZERO, ONE]];
  let ground: Complex = ONE;
  let clock: Complex = ZERO;
  let clockTimeS = 0;
  for (const element of clockComposite) {
    const steps = Math.max(3, Math.round(stepsPerPi * element.durationS / munizClockPublished.piDurationS));
    const dt = element.durationS / steps;
    const phase = element.axis === 'X' ? 0 : Math.PI / 2;
    for (let k = 0; k < steps; k++) {
      // The midpoint sum of the Blackman window is exact, so each element keeps its nominal area.
      const envelope = blackman((k + 0.5) / steps);
      const omega = TAU * clockPeakRabiHz * areaScale * envelope;
      const detuning = TAU * (detuningHz + lightShiftPeakHz * (envelope ** 2 - BLACKMAN_SQUARE_MEAN));
      const step = stepPropagator(omega, phase, detuning, dt);
      const before = abs2(clock);
      [ground, clock] = [add(mul(step[0][0], ground), mul(step[0][1], clock)), add(mul(step[1][0], ground), mul(step[1][1], clock))];
      clockTimeS += (before + abs2(clock)) * dt / 2;
      unitary = matmul(step, unitary);
    }
  }
  return { unitary, clockTimeS };
}

/** Resonant composite with every area scaled, from exact rotations. */
export function resonantClockUnitary(areaScale: number): Matrix2 {
  const apply = (spinor: [Complex, Complex]) => clockComposite.reduce<[Complex, Complex]>(
    (state, element) => rotate(state, element.axis, element.areaRad * areaScale), spinor);
  const [g0, c0] = apply([ONE, ZERO]);
  const [g1, c1] = apply([ZERO, ONE]);
  return [[g0, g1], [c0, c1]];
}

export interface UvAmplitudes {
  /** Return amplitude of an atom in |c⟩ next to an uncoupled atom. */
  readonly single: Complex;
  /** Return amplitude of |cc⟩. */
  readonly pair: Complex;
}

export interface CzProcess {
  /** V[out][in] on |00⟩, |01⟩, |10⟩, |11⟩. */
  readonly map: Complex[][];
  /** Population left in |c⟩ for each input. */
  readonly leakage: readonly number[];
  /** Population removed by the UV pulse for each input. */
  readonly loss: readonly number[];
}

const inputs = [[0, 0], [0, 1], [1, 0], [1, 1]] as const;

/**
 * Shelve → UV → unshelve for two atoms with levels (|0⟩, |1⟩, |c⟩). The clock pulses act on (|1⟩, |c⟩);
 * the UV pulse multiplies components by the return amplitude of the number of atoms in |c⟩.
 */
export function czProcess(clockA: Matrix2, clockB: Matrix2, uv: UvAmplitudes, gapPhase: Complex = ONE): CzProcess {
  const shelved = (u: Matrix2, bit: number): Complex[] => bit === 0 ? [ONE, ZERO, ZERO] : [ZERO, u[0][0], u[1][0]];
  const unshelve = (u: Matrix2, amplitudes: Complex[]): Complex[] => [
    amplitudes[0],
    add(mul(u[0][0], amplitudes[1]), mul(u[0][1], amplitudes[2])),
    add(mul(u[1][0], amplitudes[1]), mul(u[1][1], amplitudes[2])),
  ];
  const map = inputs.map(() => inputs.map(() => ZERO));
  const leakage: number[] = [];
  const loss: number[] = [];
  inputs.forEach(([bitA, bitB], column) => {
    const a = shelved(clockA, bitA);
    const b = shelved(clockB, bitB);
    let state = a.map((x, i) => b.map((y, j) => {
      const amplitude = mul(x, y);
      const clocks = Number(i === 2) + Number(j === 2);
      if (clocks === 0) return amplitude;
      const uvAmplitude = clocks === 1 ? uv.single : uv.pair;
      return mul(mul(amplitude, uvAmplitude), clocks === 1 ? gapPhase : mul(gapPhase, gapPhase));
    }));
    const before = a.reduce((s, x) => s + abs2(x), 0) * b.reduce((s, y) => s + abs2(y), 0);
    const afterUv = state.flat().reduce((s, x) => s + abs2(x), 0);
    loss.push(before - afterUv);
    state = state.map(row => unshelve(clockB, row));
    const columns = [0, 1, 2].map(j => unshelve(clockA, state.map(row => row[j])));
    state = [0, 1, 2].map(i => columns.map(column => column[i]));
    inputs.forEach(([outA, outB], row) => { map[row][column] = state[outA][outB]; });
    leakage.push(afterUv - inputs.reduce((s, [outA, outB]) => s + abs2(state[outA][outB]), 0));
  });
  return { map, leakage, loss };
}

/** Average gate fidelity against diag(1, 1, 1, −1) after Z(α) on both qubits. */
export function czAverageFidelity(map: readonly Complex[][], alpha: number) {
  const correction = [0, alpha, alpha, 2 * alpha];
  const sign = [1, 1, 1, -1];
  let frobenius = 0;
  let trace: Complex = ZERO;
  map.forEach((row, i) => row.forEach((value, j) => {
    frobenius += abs2(value);
    if (i === j) trace = add(trace, scale(mul(value, expi(correction[i])), sign[i]));
  }));
  return (frobenius + abs2(trace)) / 20;
}

const mean = (values: readonly number[]) => values.reduce((s, v) => s + v, 0) / values.length;

/** Three-point Gauss–Hermite rule: exact for Gaussian averages of polynomials up to fifth order. */
const gaussian3 = [[0, 2 / 3], [Math.sqrt(3), 1 / 6], [-Math.sqrt(3), 1 / 6]] as const;

/** Inputs of Muniz Appendix G that stay fixed on the page. */
export const munizFixedErrorInputs = {
  lambDicke: 0.26,
  clockLightShiftHz: 125,
  clockStateLifetimeS: 1.06,
  atomLifetimeS: 5,
} as const;

/** Inputs of Muniz Appendix G that the visitor may vary; SI units. */
export interface ErrorInputs {
  /** σ of the Gaussian static clock detuning, in Hz. */
  readonly clockDriftHz: number;
  /** Mean motional quantum number along the clock beam. */
  readonly meanPhonons: number;
  /** Rydberg-state lifetime τ. */
  readonly rydbergLifetimeS: number;
  /** Rydberg T₂*; the static UV detuning has σ = 1/T₂* in rad/s. */
  readonly rydbergT2StarS: number;
  /** Relative σ of the UV pulse area from shot to shot. */
  readonly uvAreaVariation: number;
}

export const DEFAULT_ERROR_INPUTS: ErrorInputs = {
  clockDriftHz: 33,
  meanPhonons: 0.25,
  rydbergLifetimeS: munizRydbergPublished.lifetimeS,
  rydbergT2StarS: 3.4e-6,
  uvAreaVariation: 0.004,
};

/** Allowed ranges [minimum, maximum, step] for the adjustable inputs. */
export const ERROR_INPUT_RANGES: Record<keyof ErrorInputs, readonly [number, number, number]> = {
  clockDriftHz: [0, 100, 1],
  meanPhonons: [0, 2, 0.05],
  rydbergLifetimeS: [10e-6, 200e-6, 1e-6],
  rydbergT2StarS: [1e-6, 20e-6, 0.1e-6],
  uvAreaVariation: [0, 0.02, 0.0005],
};

/** Clamps every input into its range; missing or non-finite values take the paper's value. */
export function normalizeErrorInputs(input: Partial<ErrorInputs> = {}): ErrorInputs {
  const entries = (Object.keys(DEFAULT_ERROR_INPUTS) as (keyof ErrorInputs)[]).map(key => {
    const [minimum, maximum] = ERROR_INPUT_RANGES[key];
    const value = input[key];
    return [key, typeof value === 'number' && Number.isFinite(value) ? Math.min(maximum, Math.max(minimum, value)) : DEFAULT_ERROR_INPUTS[key]];
  });
  return Object.fromEntries(entries) as unknown as ErrorInputs;
}

export type ErrorSourceId = 'clock-static-detuning' | 'clock-phase-noise' | 'clock-temperature' | 'clock-scattering'
  | 'clock-loss' | 'clock-light-shift' | 'uv-t1' | 'uv-t2star' | 'uv-repeatability';

export interface ErrorBudgetItem {
  readonly id: ErrorSourceId;
  readonly label: string;
  readonly operation: 'clock' | 'uv';
  /** 'model': recomputed here; 'paper': taken from Table II because the input spectrum is not public. */
  readonly method: 'model' | 'paper';
  readonly input: string;
  readonly infidelity: number;
  readonly leakage: number;
  readonly loss: number;
  readonly paper: { readonly infidelity: number; readonly leakageOrLoss: number };
}

/** Table II of Muniz et al., in fractions. */
export const munizTable2: Record<ErrorSourceId, { infidelity: number; leakageOrLoss: number }> = {
  'clock-static-detuning': { infidelity: 1.26e-3, leakageOrLoss: 7e-5 },
  'clock-phase-noise': { infidelity: 1.16e-3, leakageOrLoss: 8.8e-4 },
  'clock-temperature': { infidelity: 1.3e-4, leakageOrLoss: 1.3e-4 },
  'clock-scattering': { infidelity: 1.9e-4, leakageOrLoss: 8e-5 },
  'clock-loss': { infidelity: 5e-5, leakageOrLoss: 5e-5 },
  'clock-light-shift': { infidelity: 9e-5, leakageOrLoss: 9e-5 },
  'uv-t1': { infidelity: 7.5e-4, leakageOrLoss: 7.5e-4 },
  'uv-t2star': { infidelity: 7e-5, leakageOrLoss: 1e-5 },
  'uv-repeatability': { infidelity: 7e-5, leakageOrLoss: 5e-5 },
};

export const munizTable2Totals = { infidelity: 3.75e-3, leakageOrLoss: 2.11e-3 } as const;

/** Table I, two-qubit Clifford RB per CZ, corrected for single-qubit errors; and the 1Q Clifford RB. */
export const munizMeasuredGates = {
  cz: { preselectedInfidelity: 6.0e-3, postselectedInfidelity: 2.8e-3, leakage: 1.4e-3, loss: 1.2e-3 },
  singleQubitCliffordInfidelity: 1 - 0.99963,
} as const;

export interface ErrorBudget {
  readonly inputs: ErrorInputs;
  readonly items: readonly ErrorBudgetItem[];
  readonly totals: { readonly infidelity: number; readonly leakage: number; readonly loss: number };
  /** Ideal-model reference that every row is measured against. */
  readonly reference: { readonly infidelity: number; readonly loss: number };
  /** One shelving pulse on one thermal atom, for comparison with the paper's temperature row. */
  readonly singlePulseThermalTransferError: number;
}

const uvSteps = 2400;

function uvAmplitudes(params: RydbergPulseParameters, lifetimeS = Infinity): UvAmplitudes {
  const result = simulateRydbergCz(params, { steps: uvSteps, samples: 2, lifetimeS });
  return { single: result.a01, pair: result.a11 };
}

function thermalRabiScales(eta: number, meanPhonons: number, maximum = 30) {
  // Debye–Waller factor e^{−η²/2} L_n(η²); the pulse area is calibrated on the thermal average.
  const x = eta ** 2;
  const laguerre = [1, 1 - x];
  for (let n = 1; n < maximum; n++) laguerre.push(((2 * n + 1 - x) * laguerre[n] - n * laguerre[n - 1]) / (n + 1));
  const weights = laguerre.map((_, n) => meanPhonons ** n / (1 + meanPhonons) ** (n + 1));
  const total = weights.reduce((s, w) => s + w, 0);
  const rabi = laguerre.map(value => Math.exp(-x / 2) * value);
  const average = rabi.reduce((s, r, n) => s + r * weights[n], 0) / total;
  return rabi.map((r, n) => ({ weight: weights[n] / total, scale: r / average }));
}

type Row = { infidelity: number; leakage: number; loss: number };

let nominal: {
  clock: ClockPulse; uv: UvAmplitudes; alpha: number; fidelity: number; loss: number;
} | null = null;

function reference() {
  if (nominal) return nominal;
  const clock = clockPulse();
  const uv = uvAmplitudes(munizModelRydberg);
  const process = czProcess(clock.unitary, clock.unitary, uv);
  const alpha = -arg(process.map[1][1]);
  nominal = { clock, uv, alpha, fidelity: czAverageFidelity(process.map, alpha), loss: mean(process.loss) };
  return nominal;
}

// Differences below 10⁻¹² are rounding; populations cannot go negative.
const positive = (value: number) => value < 1e-12 ? 0 : value;

function row(process: CzProcess): Row {
  const base = reference();
  return {
    infidelity: base.fidelity - czAverageFidelity(process.map, base.alpha),
    leakage: positive(mean(process.leakage)),
    loss: positive(mean(process.loss) - base.loss),
  };
}

function gaussianAverage(make: (z: number) => CzProcess): Row {
  return gaussian3.reduce((sum, [z, weight]) => {
    const value = row(make(z));
    return { infidelity: sum.infidelity + weight * value.infidelity, leakage: sum.leakage + weight * value.leakage, loss: sum.loss + weight * value.loss };
  }, { infidelity: 0, leakage: 0, loss: 0 });
}

// Each row depends on one input, so moving one slider recomputes one row.
const rowCache = new Map<string, Row>();
function cachedRow(key: string, compute: () => Row): Row {
  let value = rowCache.get(key);
  if (!value) {
    if (rowCache.size > 2000) rowCache.clear();
    value = compute();
    rowCache.set(key, value);
  }
  return value;
}

function staticDetuningRow(driftHz: number) {
  return cachedRow(`drift:${driftHz}`, () => {
    const { uv } = reference();
    return gaussianAverage(z => {
      const detuningHz = z * driftHz;
      const clock = clockPulse({ detuningHz }).unitary;
      return czProcess(clock, clock, uv, expi(TAU * detuningHz * munizModelRydberg.durationS));
    });
  });
}

function thermalRows(meanPhonons: number) {
  const thermal = thermalRabiScales(munizFixedErrorInputs.lambDicke, meanPhonons);
  const clocks = thermal.map(({ scale: s }) => resonantClockUnitary(s));
  const singlePulse = thermal.reduce((s, { weight }, n) => s + weight * abs2(clocks[n][0][0]), 0);
  const value = cachedRow(`thermal:${meanPhonons}`, () => {
    const { uv } = reference();
    const total: Row = { infidelity: 0, leakage: 0, loss: 0 };
    thermal.forEach((a, i) => thermal.forEach((b, j) => {
      const weight = a.weight * b.weight;
      if (weight < 1e-15) return;
      const value = row(czProcess(clocks[i], clocks[j], uv));
      total.infidelity += weight * value.infidelity;
      total.leakage += weight * value.leakage;
      total.loss += weight * value.loss;
    }));
    return total;
  });
  return { value, singlePulse };
}

function uvRow(key: string, params: RydbergPulseParameters, lifetimeS = Infinity) {
  return cachedRow(key, () => {
    const { clock } = reference();
    return row(czProcess(clock.unitary, clock.unitary, uvAmplitudes(params, lifetimeS)));
  });
}

const budgetCache = new Map<string, ErrorBudget>();

const trim = (value: number, digits: number) => String(Number(value.toFixed(digits)));

/**
 * Recomputes the rows of Table II that follow from the given inputs; the rest are quoted. The default
 * inputs are those measured in Muniz Appendix G.
 */
export function munizErrorBudget(inputs: ErrorInputs = DEFAULT_ERROR_INPUTS): ErrorBudget {
  const key = JSON.stringify(inputs);
  const cached = budgetCache.get(key);
  if (cached) return cached;
  const fixed = munizFixedErrorInputs;
  const base = reference();

  const staticDetuning = staticDetuningRow(inputs.clockDriftHz);
  const temperature = thermalRows(inputs.meanPhonons);
  const lightShift = cachedRow('light-shift', () => {
    const shifted = clockPulse({ lightShiftPeakHz: fixed.clockLightShiftHz }).unitary;
    return row(czProcess(shifted, shifted, base.uv));
  });
  // Each basis input holds on average one atom in |c⟩ for both composites.
  const clockTimeS = 2 * base.clock.clockTimeS + munizModelRydberg.durationS;
  const clockLoss = clockTimeS / fixed.atomLifetimeS;
  const uvT1 = uvRow(`t1:${inputs.rydbergLifetimeS}`, munizModelRydberg, inputs.rydbergLifetimeS);
  const uvT2 = cachedRow(`t2:${inputs.rydbergT2StarS}`, () => gaussianAverage(z => czProcess(base.clock.unitary, base.clock.unitary,
    uvAmplitudes({ ...munizModelRydberg, detuningHz: z / inputs.rydbergT2StarS / TAU }))));
  const repeatability = cachedRow(`area:${inputs.uvAreaVariation}`, () => gaussianAverage(z => czProcess(base.clock.unitary, base.clock.unitary,
    uvAmplitudes({ ...munizModelRydberg, rabiHz: munizModelRydberg.rabiHz * (1 + z * inputs.uvAreaVariation) }))));

  const quoted = (id: ErrorSourceId): Row => {
    const paper = munizTable2[id];
    return { infidelity: paper.infidelity, leakage: paper.leakageOrLoss, loss: 0 };
  };
  const make = (id: ErrorSourceId, label: string, operation: 'clock' | 'uv', method: 'model' | 'paper', input: string,
    value: Row): ErrorBudgetItem => ({ id, label, operation, method, input, ...value, paper: munizTable2[id] });
  const items: ErrorBudgetItem[] = [
    make('clock-static-detuning', '钟光静态失谐', 'clock', 'model', `高斯漂移 σ = ${trim(inputs.clockDriftHz, 1)} Hz`, staticDetuning),
    make('clock-phase-noise', '钟光相位噪声', 'clock', 'paper', '自旋锁定测得的噪声谱，未公开逐点数据', quoted('clock-phase-noise')),
    make('clock-temperature', '钟光温度效应', 'clock', 'model', `η = ${fixed.lambDicke}，n̄ = ${trim(inputs.meanPhonons, 2)}`, temperature.value),
    make('clock-scattering', '钟态阱光散射', 'clock', 'paper', `T₁ = ${fixed.clockStateLifetimeS} s，两基态各半`, quoted('clock-scattering')),
    make('clock-loss', '钟态期间丢失', 'clock', 'model', `原子寿命 ${fixed.atomLifetimeS} s`, { infidelity: clockLoss, leakage: 0, loss: clockLoss }),
    make('clock-light-shift', '钟光自身光移', 'clock', 'model', `峰值 ${fixed.clockLightShiftHz} Hz，扣除时间平均`, lightShift),
    make('uv-t1', '里德堡衰减', 'uv', 'model', `τ = ${trim(inputs.rydbergLifetimeS * 1e6, 1)} µs`, uvT1),
    make('uv-t2star', '里德堡退相', 'uv', 'model', `T₂* = ${trim(inputs.rydbergT2StarS * 1e6, 2)} µs，σ = 1/T₂*`, uvT2),
    make('uv-repeatability', '紫外脉冲面积重复性', 'uv', 'model', `面积 σ = ${trim(inputs.uvAreaVariation * 100, 3)}%`, repeatability),
  ];
  const totals = items.reduce((sum, item) => ({
    infidelity: sum.infidelity + item.infidelity, leakage: sum.leakage + item.leakage, loss: sum.loss + item.loss,
  }), { infidelity: 0, leakage: 0, loss: 0 });
  const budget: ErrorBudget = {
    inputs, items, totals, reference: { infidelity: 1 - base.fidelity, loss: base.loss },
    singlePulseThermalTransferError: temperature.singlePulse,
  };
  if (budgetCache.size > 500) budgetCache.clear();
  budgetCache.set(key, budget);
  return budget;
}
