import {
  abs2, clockComposite, clockCompositeDurationS, clockEnvelope, clockState, munizModelCz, munizModelRydberg,
  ramanHadamardState, ramanHalfPiDurationS, rydbergDecayLossPerPair,
} from '../physics/munizGateDynamics';
import type { GatePulse } from '../scene/gateSequence';

export type CzInput = '00' | '01' | '10' | '11';
export type HInput = '0' | '1';
export type TraceTone = 'ground' | 'mixed' | 'clock' | 'rydberg' | 'double';

export interface TraceSeries {
  readonly key: string;
  readonly label: string;
  readonly tone: TraceTone;
  readonly values: readonly number[];
}

export interface PulseTrace {
  readonly pulse: GatePulse;
  readonly durationS: number;
  /** Evenly spaced sample positions on [0, 1] of the pulse duration. */
  readonly xs: readonly number[];
  /** Drive amplitude relative to its peak. */
  readonly envelope: readonly number[];
  /** Laser phase φ(t) in rad, for the phase-modulated UV pulse only. */
  readonly laserPhase: readonly number[] | null;
  readonly segments: readonly { readonly start: number; readonly end: number; readonly label: string }[];
  readonly markers: readonly { readonly at: number; readonly label: string }[];
  readonly series: readonly TraceSeries[];
}

const samples = (count: number) => Array.from({ length: count }, (_, i) => i / (count - 1));

/** Formats a duration in seconds with three significant figures in ns, µs or ms. */
export function formatDuration(seconds: number) {
  const [scale, unit] = seconds < 1e-6 ? [1e9, 'ns'] : seconds < 1e-3 ? [1e6, 'µs'] : [1e3, 'ms'];
  const value = seconds * scale;
  return `${value >= 100 ? value.toFixed(0) : value >= 10 ? value.toFixed(1) : value.toFixed(2)} ${unit}`;
}

/** Fixed or shortest decimal text with a typographic minus sign; zero keeps no sign. */
export function formatSigned(value: number, digits?: number) {
  const text = digits === undefined ? String(Math.abs(value)) : Math.abs(value).toFixed(digits);
  return Number(text) === 0 ? text : `${value < 0 ? '−' : ''}${text}`;
}

export function pulseDurationS(pulse: GatePulse) {
  if (pulse === 'raman') return ramanHalfPiDurationS();
  if (pulse === 'rydberg') return munizModelRydberg.durationS;
  return clockCompositeDurationS;
}

const constant = (xs: readonly number[], value: number) => xs.map(() => value);

function clockTrace(pulse: 'clock-shelve' | 'clock-return', input: CzInput): PulseTrace {
  const durationS = clockCompositeDurationS;
  const xs = samples(241);
  const start = pulse === 'clock-shelve' ? 'ground' : 'clock';
  const atoms = xs.map(x => clockState(x * durationS, start));
  const pGround = atoms.map(state => abs2(state[0]));
  const pClock = atoms.map(state => abs2(state[1]));
  const ket = (bit0: string, bit1: string) => `|${bit0}${bit1}⟩`;
  let series: TraceSeries[];
  if (input === '00') {
    series = [{ key: '00', label: '|00⟩', tone: 'ground', values: constant(xs, 1) }];
  } else if (input === '11') {
    series = [
      { key: '11', label: '|11⟩', tone: 'ground', values: pGround.map(p => p * p) },
      { key: 'mixed', label: '|1c⟩ + |c1⟩', tone: 'mixed', values: pGround.map((p, i) => 2 * p * pClock[i]) },
      { key: 'cc', label: '|cc⟩', tone: 'clock', values: pClock.map(p => p * p) },
    ];
  } else {
    const shelvedFirst = input === '10';
    series = [
      { key: input, label: ket(input[0], input[1]), tone: 'ground', values: pGround },
      { key: 'shelved', label: shelvedFirst ? ket('c', '0') : ket('0', 'c'), tone: 'clock', values: pClock },
    ];
  }
  if (pulse === 'clock-return') series.reverse();
  let cursor = 0;
  const segments = clockComposite.map(element => {
    const start = cursor;
    cursor += element.durationS / durationS;
    return { start, end: cursor, label: `${element.axis}(${element.areaRad === Math.PI ? 'π' : 'π/2'})` };
  });
  return {
    pulse, durationS, xs, envelope: xs.map(x => clockEnvelope(x * durationS).envelope), laserPhase: null,
    segments, markers: [], series,
  };
}

function rydbergTrace(input: CzInput): PulseTrace {
  const result = munizModelCz();
  const xs = result.samples.map(sample => sample.tS / result.parameters.durationS);
  const pick = (read: (index: number) => number) => xs.map((_, i) => read(i));
  const s = result.samples;
  let series: TraceSeries[];
  if (input === '00') {
    series = [{ key: '00', label: '|00⟩', tone: 'ground', values: constant(xs, 1) }];
  } else if (input === '11') {
    series = [
      { key: 'cc', label: '|cc⟩', tone: 'clock', values: pick(i => s[i].pcc) },
      { key: 'w', label: '|W⟩', tone: 'rydberg', values: pick(i => s[i].pw) },
      { key: 'rr', label: '|rr⟩', tone: 'double', values: pick(i => s[i].prr) },
    ];
  } else {
    const first = input === '10';
    series = [
      { key: 'clock', label: first ? '|c0⟩' : '|0c⟩', tone: 'clock', values: pick(i => s[i].p0c) },
      { key: 'rydberg', label: first ? '|r0⟩' : '|0r⟩', tone: 'rydberg', values: pick(i => s[i].p0r) },
    ];
  }
  return {
    pulse: 'rydberg', durationS: result.parameters.durationS, xs,
    envelope: constant(xs, 1), laserPhase: s.map(sample => sample.laserPhaseRad),
    segments: [], markers: [], series,
  };
}

function ramanTrace(input: HInput): PulseTrace {
  const durationS = ramanHalfPiDurationS();
  const xs = samples(121);
  const states = xs.map(x => ramanHadamardState(x * durationS, input));
  return {
    pulse: 'raman', durationS, xs, envelope: constant(xs, 1), laserPhase: null,
    segments: [{ start: 0, end: 1, label: 'X(π/2)' }],
    markers: [{ at: 0, label: 'Z(π/2)' }, { at: 1, label: 'Z(π/2)' }],
    series: [
      { key: '0', label: '|0⟩', tone: 'ground', values: states.map(state => abs2(state[0])) },
      { key: '1', label: '|1⟩', tone: 'double', values: states.map(state => abs2(state[1])) },
    ],
  };
}

const cache = new Map<string, PulseTrace>();

export function pulseTrace(pulse: GatePulse, input: CzInput | HInput): PulseTrace {
  const key = `${pulse}:${input}`;
  let trace = cache.get(key);
  if (!trace) {
    if (pulse === 'raman') trace = ramanTrace(input === '1' ? '1' : '0');
    else {
      const cz = (input.length === 2 ? input : '11') as CzInput;
      trace = pulse === 'rydberg' ? rydbergTrace(cz) : clockTrace(pulse, cz);
    }
    cache.set(key, trace);
  }
  return trace;
}

/** Linear interpolation of an evenly sampled series at x ∈ [0, 1]. */
export function sampleAt(values: readonly number[], x: number) {
  const position = Math.min(1, Math.max(0, x)) * (values.length - 1);
  const i = Math.min(values.length - 2, Math.floor(position));
  const f = position - i;
  return values[i] * (1 - f) + values[i + 1] * f;
}

/** Whole-gate figures of the model CZ pulse used by the page. */
export function czSummary() {
  const result = munizModelCz();
  return {
    phi01Rad: result.phi01Rad,
    phi11Rad: result.phi11Rad,
    entanglingPhaseRad: result.entanglingPhaseRad,
    fidelity: result.fidelity,
    decayLossPerPair: rydbergDecayLossPerPair(result),
  };
}
