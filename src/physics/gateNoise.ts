/**
 * Gate errors for the batch model. A CZ either removes an atom from the qubit subspace (leakage into
 * |c⟩ or loss) or applies a two-qubit depolarizing channel; an H applies a one-qubit depolarizing channel.
 * Depolarizing probabilities reproduce the average gate infidelity that remains after leakage and loss:
 * 1 − F = p (d − 1)/d, i.e. p = 4/3 (1 − F) for a pair and p = 2 (1 − F) for one qubit.
 */
import { DEFAULT_ERROR_INPUTS, munizErrorBudget, munizMeasuredGates, type ErrorInputs } from './munizGateErrors';

export type GateErrorModel = 'ideal' | 'muniz-budget' | 'muniz-measured';
export const GATE_ERROR_MODELS: readonly GateErrorModel[] = ['ideal', 'muniz-budget', 'muniz-measured'];

export interface GateErrorRates {
  readonly model: Exclude<GateErrorModel, 'ideal'>;
  /** Average CZ infidelity, leakage and loss included. */
  readonly czInfidelity: number;
  readonly czLeakage: number;
  readonly czLoss: number;
  readonly czDepolarizing: number;
  /** Average infidelity of one H, taken from single-qubit Clifford RB. */
  readonly hInfidelity: number;
  readonly hDepolarizing: number;
}

export interface GateFault {
  /** Index in the circuit's gate list. */
  readonly gate: number;
  readonly kind: 'leakage' | 'loss';
  readonly qubit: number;
}

/** Gate error probabilities of a model; the budget model uses the given Appendix G inputs. */
export function gateErrorRates(model: GateErrorModel, inputs: ErrorInputs = DEFAULT_ERROR_INPUTS): GateErrorRates | null {
  if (model === 'ideal') return null;
  const hInfidelity = munizMeasuredGates.singleQubitCliffordInfidelity;
  const single = { hInfidelity, hDepolarizing: 2 * hInfidelity };
  if (model === 'muniz-measured') {
    const cz = munizMeasuredGates.cz;
    return {
      model, czInfidelity: cz.preselectedInfidelity, czLeakage: cz.leakage, czLoss: cz.loss,
      czDepolarizing: 4 / 3 * cz.postselectedInfidelity, ...single,
    };
  }
  const { totals } = munizErrorBudget(inputs);
  const inSubspace = Math.max(0, totals.infidelity - totals.leakage - totals.loss);
  return {
    model, czInfidelity: totals.infidelity, czLeakage: totals.leakage, czLoss: totals.loss,
    czDepolarizing: 4 / 3 * inSubspace, ...single,
  };
}

interface Gate { readonly name: 'H' | 'CZ'; readonly qubits: readonly number[] }

const bit = (qubits: number, qubit: number) => 1 << (qubits - 1 - qubit);

function applyHadamard(rho: Float64Array, dim: number, mask: number) {
  const s = Math.SQRT1_2;
  for (let column = 0; column < dim; column++) {
    for (let row = 0; row < dim; row++) {
      if (row & mask) continue;
      const a = rho[row * dim + column];
      const b = rho[(row | mask) * dim + column];
      rho[row * dim + column] = (a + b) * s;
      rho[(row | mask) * dim + column] = (a - b) * s;
    }
  }
  for (let row = 0; row < dim; row++) {
    for (let column = 0; column < dim; column++) {
      if (column & mask) continue;
      const a = rho[row * dim + column];
      const b = rho[row * dim + (column | mask)];
      rho[row * dim + column] = (a + b) * s;
      rho[row * dim + (column | mask)] = (a - b) * s;
    }
  }
}

function applyCz(rho: Float64Array, dim: number, mask: number) {
  for (let row = 0; row < dim; row++) {
    for (let column = 0; column < dim; column++) {
      if (((row & mask) === mask) !== ((column & mask) === mask)) rho[row * dim + column] *= -1;
    }
  }
}

/** ρ → (1 − p)ρ + p (I_S / 2^|S|) ⊗ Tr_S ρ on the qubits in `mask`. */
function depolarize(rho: Float64Array, dim: number, mask: number, probability: number): Float64Array {
  if (probability <= 0) return rho;
  const subsets: number[] = [];
  for (let subset = mask; ; subset = (subset - 1) & mask) {
    subsets.push(subset);
    if (subset === 0) break;
  }
  const next = new Float64Array(dim * dim);
  for (let row = 0; row < dim; row++) {
    for (let column = 0; column < dim; column++) {
      let mixed = 0;
      if ((row & mask) === (column & mask)) {
        const restRow = row & ~mask;
        const restColumn = column & ~mask;
        for (const subset of subsets) mixed += rho[(restRow | subset) * dim + (restColumn | subset)];
        mixed /= subsets.length;
      }
      next[row * dim + column] = (1 - probability) * rho[row * dim + column] + probability * mixed;
    }
  }
  return next;
}

/** Computational-basis probabilities after noisy gates; q0 is the leftmost bit as in the ideal model. */
export function noisyProbabilities(qubits: number, gates: readonly Gate[], rates: GateErrorRates): number[] {
  const dim = 2 ** qubits;
  let rho: Float64Array = new Float64Array(dim * dim);
  rho[0] = 1;
  for (const gate of gates) {
    const mask = gate.qubits.reduce((total, qubit) => total | bit(qubits, qubit), 0);
    if (gate.name === 'CZ') {
      applyCz(rho, dim, mask);
      rho = depolarize(rho, dim, mask, rates.czDepolarizing);
    } else {
      applyHadamard(rho, dim, mask);
      rho = depolarize(rho, dim, mask, rates.hDepolarizing);
    }
  }
  return Array.from({ length: dim }, (_, index) => Math.max(0, rho[index * dim + index]));
}

/**
 * First leakage or loss among the CZ gates of one attempt. Two draws per CZ keep the random stream
 * aligned between attempts whatever happens.
 */
export function drawGateFault(gates: readonly Gate[], rates: GateErrorRates, random: () => number): GateFault | null {
  let fault: GateFault | null = null;
  gates.forEach((gate, index) => {
    if (gate.name !== 'CZ') return;
    const event = random();
    const which = random();
    if (fault) return;
    const kind = event < rates.czLoss ? 'loss' : event < rates.czLoss + rates.czLeakage ? 'leakage' : null;
    if (kind) fault = { gate: index, kind, qubit: gate.qubits[which < 0.5 ? 0 : 1] };
  });
  return fault;
}

/** Product of gate fidelities and the chance that no CZ leaks or loses an atom. */
export function circuitErrorSummary(gates: readonly Gate[], rates: GateErrorRates) {
  let fidelity = 1;
  let intact = 1;
  for (const gate of gates) {
    if (gate.name === 'CZ') {
      fidelity *= 1 - rates.czInfidelity;
      intact *= 1 - rates.czLeakage - rates.czLoss;
    } else {
      fidelity *= 1 - rates.hInfidelity;
    }
  }
  return { fidelity, faultProbability: 1 - intact };
}
