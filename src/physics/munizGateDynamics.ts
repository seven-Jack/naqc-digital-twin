/**
 * Pulse-level dynamics of the ¹⁷¹Yb nuclear-spin gate set of Muniz et al.,
 * PRX Quantum 6, 020334 (2025), https://doi.org/10.1103/PRXQuantum.6.020334.
 *
 * SI units: seconds, Hz for cyclic frequencies, rad/s for angular frequencies
 * and rad for phases. Variables ending in `Hz` hold f = ω / (2π).
 */

const TAU = 2 * Math.PI;

export type Complex = readonly [re: number, im: number];

export const MUNIZ_GATE_PAPER = {
  label: 'Muniz 等 · PRX Quantum 6, 020334 (2025)',
  url: 'https://doi.org/10.1103/PRXQuantum.6.020334',
} as const;

/** Section III and Appendix B. The pulse shape is not reported. */
export const munizRamanPublished = {
  rabiHz: 7e3,
  singlePhotonDetuningHz: -5e9,
  qubitFrequencyHz: 388.9e3,
} as const;

/** Section IV A and Appendix C: Blackman-shaped Y(π/2) − X(π) − Y(π/2) composite pulse. */
export const munizClockPublished = {
  piDurationS: 130e-6,
  compositeDurationS: 260e-6,
  typicalRabiHz: 7e3,
} as const;

/**
 * Section IV B, Appendices D, E and G. φ(t) = A cos(ωt − θ) + Δt with a square pulse of length T.
 * The values were calibrated on the apparatus; the paper notes that its unitary simulation does not
 * include laser rise time, decay or decoherence and cannot predict the optimum directly.
 */
export const munizRydbergPublished = {
  amplitudeRad: 0.733,
  modulationHz: 9.72e6,
  phaseOffsetRad: -0.625,
  durationS: 136e-9,
  detuningHz: -649e3,
  interactionHz: 160e6,
  lifetimeS: 65e-6,
  /** Appendix G: Rydberg decay during the CZ gate, loss probability per pair. */
  decayLossPerPair: 7.5e-4,
  /** Appendix G: 1 − F ≈ 2.9 (δ/Ω)² for a static detuning error δ. */
  staticDetuningCoefficient: 2.9,
} as const;

export interface RydbergPulseParameters {
  /** Ω_ryd / (2π). */
  readonly rabiHz: number;
  /** A in φ(t) = A cos(ωt − θ) + Δt. */
  readonly amplitudeRad: number;
  /** ω / (2π). */
  readonly modulationHz: number;
  /** θ. */
  readonly phaseOffsetRad: number;
  /** Δ / (2π). Enters as −Δ per Rydberg excitation, Muniz Appendix E. */
  readonly detuningHz: number;
  readonly durationS: number;
  /** U / h. */
  readonly interactionHz: number;
}

/**
 * Model pulse for the ideal unitary of Muniz Appendix E. T, ω and U keep the published values.
 * Δ = 0 because the model has no light shift. Ω, A and θ maximise the CZ fidelity
 * (scipy DOP853, rtol 1e-12; see references/knowledge/muniz-cz-pulse-dynamics.md).
 */
export const munizModelRydberg: RydbergPulseParameters = {
  rabiHz: 8.915082e6,
  amplitudeRad: 0.657101,
  modulationHz: munizRydbergPublished.modulationHz,
  phaseOffsetRad: -0.559455,
  detuningHz: 0,
  durationS: munizRydbergPublished.durationS,
  interactionHz: munizRydbergPublished.interactionHz,
};

export const BLACKMAN_MEAN = 0.42;

/** Blackman window on x ∈ [0, 1]; zero at both ends, one at the centre. */
export function blackman(x: number) {
  if (x <= 0 || x >= 1) return 0;
  return BLACKMAN_MEAN - 0.5 * Math.cos(TAU * x) + 0.08 * Math.cos(2 * TAU * x);
}

/** ∫₀ˣ blackman(u) du for x ∈ [0, 1]. */
export function blackmanIntegral(x: number) {
  const u = Math.min(1, Math.max(0, x));
  return BLACKMAN_MEAN * u - 0.5 * Math.sin(TAU * u) / TAU + 0.08 * Math.sin(2 * TAU * u) / (2 * TAU);
}

export type RotationAxis = 'X' | 'Y';

export interface ClockElement {
  readonly axis: RotationAxis;
  readonly areaRad: number;
  readonly startS: number;
  readonly durationS: number;
}

/** Peak Rabi rate that gives a Blackman π pulse of the published 130 µs. */
export const clockPeakRabiHz = 1 / (2 * BLACKMAN_MEAN * munizClockPublished.piDurationS);

// Equal peak Rabi rates make each π/2 element half as long as the π element: 65 + 130 + 65 = 260 µs.
export const clockComposite: readonly ClockElement[] = (() => {
  const piS = munizClockPublished.piDurationS;
  const plan = [['Y', Math.PI / 2, piS / 2], ['X', Math.PI, piS], ['Y', Math.PI / 2, piS / 2]] as const;
  let startS = 0;
  return plan.map(([axis, areaRad, durationS]) => {
    const element = { axis, areaRad, startS, durationS };
    startS += durationS;
    return element;
  });
})();

export const clockCompositeDurationS = clockComposite.reduce((total, element) => total + element.durationS, 0);

/** Square X(π/2) pulse: Ω t = π/2. */
export function ramanHalfPiDurationS(rabiHz: number = munizRamanPublished.rabiHz) {
  return 1 / (4 * rabiHz);
}

type Spinor = [Complex, Complex];

const add = (a: Complex, b: Complex): Complex => [a[0] + b[0], a[1] + b[1]];
const mul = (a: Complex, b: Complex): Complex => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
const scale = (a: Complex, s: number): Complex => [a[0] * s, a[1] * s];
const conj = (a: Complex): Complex => [a[0], -a[1]];
const expi = (phase: number): Complex => [Math.cos(phase), Math.sin(phase)];
export const abs2 = (a: Complex) => a[0] * a[0] + a[1] * a[1];
export const arg = (a: Complex) => Math.atan2(a[1], a[0]);

/**
 * Resonant rotation exp[−i θ/2 (cos φ σx + sin φ σy)] on the basis (lower, upper).
 * X has φ = 0 and Y has φ = π/2, as in Rx(π/2) and Ry(π/2) of the Bloch sphere.
 */
export function rotate([lower, upper]: Spinor, axis: RotationAxis, angle: number): Spinor {
  const c = Math.cos(angle / 2);
  const s = Math.sin(angle / 2);
  const coupling = expi(axis === 'X' ? 0 : Math.PI / 2);
  // −i s e^{−iφ} couples upper → lower, −i s e^{iφ} couples lower → upper.
  const toLower = mul([0, -s], conj(coupling));
  const toUpper = mul([0, -s], coupling);
  return [add(scale(lower, c), mul(toLower, upper)), add(mul(toUpper, lower), scale(upper, c))];
}

function clampTime(tS: number, durationS: number) {
  return Math.min(durationS, Math.max(0, tS));
}

/** Composite element active at tS and its envelope Ω(t) / Ω_peak. */
export function clockEnvelope(tS: number) {
  const t = clampTime(tS, clockCompositeDurationS);
  const index = clockComposite.findIndex(element => t < element.startS + element.durationS);
  const element = clockComposite[index === -1 ? clockComposite.length - 1 : index];
  const x = (t - element.startS) / element.durationS;
  return { element: clockComposite.indexOf(element), axis: element.axis, envelope: blackman(x) };
}

/**
 * One atom on |1⟩ ↔ |c⟩ during the YXY composite clock pulse, starting in |1⟩ ('ground')
 * or |c⟩ ('clock'). `areaScale` multiplies every element area to test pulse-area errors.
 * Returns amplitudes ordered (|1⟩, |c⟩). The drive is resonant; the trap and motion are not modelled.
 */
export function clockState(tS: number, start: 'ground' | 'clock', areaScale = 1): Spinor {
  const t = clampTime(tS, clockCompositeDurationS);
  let state: Spinor = start === 'ground' ? [[1, 0], [0, 0]] : [[0, 0], [1, 0]];
  for (const element of clockComposite) {
    if (t <= element.startS) break;
    const x = Math.min(1, (t - element.startS) / element.durationS);
    const area = element.areaRad * areaScale * blackmanIntegral(x) / BLACKMAN_MEAN;
    state = rotate(state, element.axis, area);
  }
  return state;
}

/** A single Blackman π pulse with the same peak Rabi rate, for comparison with the composite. */
export function singleClockPiTransfer(areaScale: number) {
  const [, clock] = rotate([[1, 0], [0, 0]], 'X', Math.PI * areaScale);
  return abs2(clock);
}

/**
 * H = i Rz(π/2) Rx(π/2) Rz(π/2). The Z rotations are frame updates without duration, applied at the
 * start and end of the Raman pulse. The pulse is taken as square because its shape is not reported.
 * Returns amplitudes ordered (|0⟩, |1⟩).
 */
export function ramanHadamardState(tS: number, input: '0' | '1', rabiHz: number = munizRamanPublished.rabiHz): Spinor {
  const durationS = ramanHalfPiDurationS(rabiHz);
  const t = clampTime(tS, durationS);
  const z = (state: Spinor): Spinor => [mul(state[0], expi(-Math.PI / 4)), mul(state[1], expi(Math.PI / 4))];
  let state: Spinor = input === '0' ? [[1, 0], [0, 0]] : [[0, 0], [1, 0]];
  state = z(state);
  state = rotate(state, 'X', TAU * rabiHz * t);
  if (t >= durationS) state = z(state);
  const global = expi(Math.PI / 2);
  return [mul(global, state[0]), mul(global, state[1])];
}

export interface RydbergSample {
  readonly tS: number;
  readonly laserPhaseRad: number;
  /** Sector |0c⟩ ↔ |0r⟩, by symmetry also |c0⟩ ↔ |r0⟩. */
  readonly p0c: number;
  readonly p0r: number;
  /** Sector |cc⟩ ↔ |W⟩ ↔ |rr⟩ with |W⟩ = (|cr⟩ + |rc⟩)/√2. */
  readonly pcc: number;
  readonly pw: number;
  readonly prr: number;
}

export interface RydbergCzResult {
  readonly parameters: RydbergPulseParameters;
  readonly samples: readonly RydbergSample[];
  /** Final amplitudes of |0c⟩ and |cc⟩ relative to |00⟩. */
  readonly a01: Complex;
  readonly a11: Complex;
  readonly phi01Rad: number;
  readonly phi11Rad: number;
  /** φ11 − φ01 − φ10 wrapped to (−π, π]. An ideal CZ gives ±π. */
  readonly entanglingPhaseRad: number;
  /** Average gate fidelity after removing the single-qubit phase φ01 on both qubits. */
  readonly fidelity: number;
  /** ∫ P(|0r⟩) dt and ∫ ⟨n_r⟩ dt for the |cc⟩ sector, in seconds. */
  readonly rydbergTimeS: { readonly single: number; readonly pair: number };
  /** Norm left in each sector at the end; below 1 only when the Rydberg state decays. */
  readonly remaining: { readonly single: number; readonly pair: number };
}

export function laserPhase(params: RydbergPulseParameters, tS: number) {
  return params.amplitudeRad * Math.cos(TAU * params.modulationHz * tS - params.phaseOffsetRad);
}

type Vector = Complex[];

function derivative(params: RydbergPulseParameters, tS: number, psi: Vector, decayRate: number): Vector {
  const omega = TAU * params.rabiHz;
  const detuning = TAU * params.detuningHz;
  const coupling = expi(laserPhase(params, tS));
  // A Rydberg excitation decays at rate Γ; the non-Hermitian term −iΓ/2 removes the decayed population.
  const single: Complex = [-detuning, -decayRate / 2];
  if (psi.length === 2) {
    // H01 = −Δ|0r⟩⟨0r| + (Ω/2)(e^{iφ}|0r⟩⟨0c| + h.c.), Muniz Appendix E.
    const c = scale(coupling, omega / 2);
    const h0 = mul(conj(c), psi[1]);
    const h1 = add(mul(c, psi[0]), mul(single, psi[1]));
    return [[h0[1], -h0[0]], [h1[1], -h1[0]]];
  }
  // H11 = −Δ|W⟩⟨W| + (U − 2Δ)|rr⟩⟨rr| + (Ω/√2)[e^{iφ}(|W⟩⟨cc| + |rr⟩⟨W|) + h.c.].
  const c = scale(coupling, omega / Math.SQRT2);
  const double: Complex = [TAU * params.interactionHz - 2 * detuning, -decayRate];
  const h0 = mul(conj(c), psi[1]);
  const h1 = add(add(mul(c, psi[0]), mul(single, psi[1])), mul(conj(c), psi[2]));
  const h2 = add(mul(c, psi[1]), mul(double, psi[2]));
  return [[h0[1], -h0[0]], [h1[1], -h1[0]], [h2[1], -h2[0]]];
}

function rk4Step(params: RydbergPulseParameters, tS: number, dt: number, psi: Vector, decayRate: number): Vector {
  const shift = (base: Vector, k: Vector, factor: number) => base.map((value, i) => add(value, scale(k[i], factor)));
  const k1 = derivative(params, tS, psi, decayRate);
  const k2 = derivative(params, tS + dt / 2, shift(psi, k1, dt / 2), decayRate);
  const k3 = derivative(params, tS + dt / 2, shift(psi, k2, dt / 2), decayRate);
  const k4 = derivative(params, tS + dt, shift(psi, k3, dt), decayRate);
  return psi.map((value, i) => add(value, scale(add(add(k1[i], scale(k2[i], 2)), add(scale(k3[i], 2), k4[i])), dt / 6)));
}

const wrap = (phase: number) => {
  const wrapped = phase - TAU * Math.floor((phase + Math.PI) / TAU);
  return wrapped === -Math.PI ? Math.PI : wrapped;
};

/** Average CZ fidelity (Pedersen et al.) for diag(1, a01, a01, a11) after virtual Z on both qubits. */
export function czFidelity(a01: Complex, a11: Complex) {
  const corrected = mul(a11, expi(-2 * arg(a01)));
  const trace: Complex = [1 + 2 * Math.sqrt(abs2(a01)) - corrected[0], -corrected[1]];
  return (abs2(trace) + 1 + 2 * abs2(a01) + abs2(a11)) / 20;
}

/**
 * Integrates both coupled sectors of the Rydberg pulse with fourth-order Runge–Kutta.
 * `samples` evenly spaced points include both ends. A finite `lifetimeS` lets Rydberg population
 * decay out of the computation; the amplitudes then lose norm by the decayed probability.
 */
export function simulateRydbergCz(params: RydbergPulseParameters = munizModelRydberg,
  { steps = 4800, samples = 241, lifetimeS = Infinity } = {}): RydbergCzResult {
  const decayRate = 1 / lifetimeS;
  const dt = params.durationS / steps;
  let single: Vector = [[1, 0], [0, 0]];
  let pair: Vector = [[1, 0], [0, 0], [0, 0]];
  const every = steps / (samples - 1);
  if (!Number.isInteger(every)) throw new Error('steps must be a multiple of samples − 1');
  const record: RydbergSample[] = [];
  let singleTime = 0;
  let pairTime = 0;
  const excitations = (s: Vector, p: Vector) => [abs2(s[1]), abs2(p[1]) + 2 * abs2(p[2])];
  for (let step = 0; step <= steps; step++) {
    const tS = step * dt;
    if (step % every === 0) {
      record.push({
        tS, laserPhaseRad: laserPhase(params, tS),
        p0c: abs2(single[0]), p0r: abs2(single[1]),
        pcc: abs2(pair[0]), pw: abs2(pair[1]), prr: abs2(pair[2]),
      });
    }
    if (step === steps) break;
    const [s0, p0] = excitations(single, pair);
    single = rk4Step(params, tS, dt, single, decayRate);
    pair = rk4Step(params, tS, dt, pair, decayRate);
    const [s1, p1] = excitations(single, pair);
    singleTime += (s0 + s1) * dt / 2;
    pairTime += (p0 + p1) * dt / 2;
  }
  const a01 = single[0];
  const a11 = pair[0];
  const phi01Rad = arg(a01);
  const phi11Rad = arg(a11);
  return {
    parameters: params,
    samples: record,
    a01, a11, phi01Rad, phi11Rad,
    remaining: { single: abs2(single[0]) + abs2(single[1]), pair: abs2(pair[0]) + abs2(pair[1]) + abs2(pair[2]) },
    entanglingPhaseRad: wrap(phi11Rad - 2 * phi01Rad),
    fidelity: czFidelity(a01, a11),
    rydbergTimeS: { single: singleTime, pair: pairTime },
  };
}

/** Loss from Rydberg decay, averaged over |00⟩, |01⟩, |10⟩ and |11⟩, if every decay is lost. */
export function rydbergDecayLossPerPair(result: RydbergCzResult, lifetimeS: number = munizRydbergPublished.lifetimeS) {
  return (2 * result.rydbergTimeS.single + result.rydbergTimeS.pair) / (4 * lifetimeS);
}

let modelCz: RydbergCzResult | null = null;

/** Cached model pulse used by the page. */
export function munizModelCz() {
  modelCz ??= simulateRydbergCz(munizModelRydberg);
  return modelCz;
}
