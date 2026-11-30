import { describe, expect, it } from 'vitest';
import {
  circuitErrorSummary, drawGateFault, gateErrorRates, noisyProbabilities, type GateErrorRates,
} from '../src/physics/gateNoise';
import { DEFAULT_ERROR_INPUTS, munizErrorBudget } from '../src/physics/munizGateErrors';
import { CIRCUITS, createMachineRun, DEFAULT_MACHINE_CONFIG, machineExport, machineFrame } from '../src/physics/quantumComputer';
import { importMachineRun } from '../src/physics/machineRunImport';
import { MUNIZ_DEMO_PROFILE } from '../src/data/machineProfile';

const bell = CIRCUITS.find(circuit => circuit.id === 'bell')!;
const rates = (patch: Partial<GateErrorRates>): GateErrorRates => ({
  model: 'muniz-measured', czInfidelity: 0, czLeakage: 0, czLoss: 0, czDepolarizing: 0, hInfidelity: 0, hDepolarizing: 0, ...patch,
});

describe('门误差的密度矩阵采样', () => {
  it('误差为零时与理想概率相同', () => {
    for (const circuit of CIRCUITS) {
      for (const basis of ['Z', 'X'] as const) {
        const ideal = createMachineRun({ ...DEFAULT_MACHINE_CONFIG, circuit: circuit.id, basis, shots: 1 });
        const noisy = noisyProbabilities(circuit.qubits, [...circuit.gates, ...ideal.analysisGates], rates({}));
        noisy.forEach((p, i) => expect(p).toBeCloseTo(ideal.outcomes[i].idealProbability, 12));
      }
    }
  });

  it('Bell 电路中 CZ 去极化 p 使 01 与 10 各得 p/4', () => {
    const p = 0.08;
    const [p00, p01, p10, p11] = noisyProbabilities(2, bell.gates, rates({ czDepolarizing: p }));
    expect(p01).toBeCloseTo(p / 4, 12);
    expect(p10).toBeCloseTo(p / 4, 12);
    expect(p00).toBeCloseTo((1 - p) / 2 + p / 4, 12);
    expect(p11).toBeCloseTo(p00, 12);
  });

  it('|++⟩ 的 X 基读出中每个 H 使 Bloch 矢量缩短 1 − p', () => {
    const p = 0.1;
    const circuit = CIRCUITS.find(item => item.id === 'superposition')!;
    const gates = [...circuit.gates, { name: 'H' as const, qubits: [0] }, { name: 'H' as const, qubits: [1] }];
    const [p00] = noisyProbabilities(2, gates, rates({ hDepolarizing: p }));
    expect(p00).toBeCloseTo(((1 + (1 - p) ** 2) / 2) ** 2, 12);
  });
});

describe('门误差模型的参数', () => {
  it('理想门不产生误差，实测与预算按平均门不保真度换算去极化概率', () => {
    expect(gateErrorRates('ideal')).toBeNull();
    const measured = gateErrorRates('muniz-measured')!;
    expect(measured.czDepolarizing).toBeCloseTo(4 / 3 * 2.8e-3, 12);
    expect([measured.czLeakage, measured.czLoss, measured.czInfidelity]).toEqual([1.4e-3, 1.2e-3, 6.0e-3]);
    expect(measured.hDepolarizing).toBeCloseTo(2 * 3.7e-4, 12);
    const budget = gateErrorRates('muniz-budget')!;
    const { totals } = munizErrorBudget();
    expect(budget.czLeakage + budget.czLoss).toBeCloseTo(totals.leakage + totals.loss, 15);
    expect(budget.czDepolarizing * 3 / 4).toBeCloseTo(totals.infidelity - totals.leakage - totals.loss, 15);
  });

  it('每个 CZ 固定抽两次随机数，只记录第一次泄漏或丢失', () => {
    const draws = [0.9, 0.2, 0.0005, 0.7, 0.0001, 0.1];
    let calls = 0;
    const random = () => draws[calls++];
    const ghz = CIRCUITS.find(item => item.id === 'ghz')!;
    const fault = drawGateFault([...ghz.gates, { name: 'CZ', qubits: [0, 1] }], rates({ czLoss: 0.001, czLeakage: 0.001 }), random);
    expect(fault).toEqual({ gate: 5, kind: 'loss', qubit: 2 });
    expect(calls).toBe(6);
    expect(drawGateFault(bell.gates, rates({ czLeakage: 1 }), () => 0.3)).toEqual({ gate: 2, kind: 'leakage', qubit: 0 });
  });

  it('电路摘要连乘门保真度并给出泄漏或丢失的概率', () => {
    const summary = circuitErrorSummary(bell.gates, gateErrorRates('muniz-measured')!);
    expect(summary.fidelity).toBeCloseTo((1 - 6e-3) * (1 - 3.7e-4) ** 3, 12);
    expect(summary.faultProbability).toBeCloseTo(2.6e-3, 12);
  });
});

describe('整机批次接入门误差', () => {
  const config = { ...DEFAULT_MACHINE_CONFIG, shots: 4096, readoutError: 0 };

  it('默认仍为理想门，结果与未设置时相同', () => {
    expect(DEFAULT_MACHINE_CONFIG.gateErrors).toBe('ideal');
    const { gateErrors: _ignored, ...legacy } = DEFAULT_MACHINE_CONFIG;
    expect(createMachineRun(legacy)).toEqual(createMachineRun(DEFAULT_MACHINE_CONFIG));
  });

  it('实测模型下 4096 次 Bell 有 12 次门致泄漏或丢失，位串分布含 01 与 10', () => {
    const ideal = createMachineRun(config);
    const run = createMachineRun({ ...config, gateErrors: 'muniz-measured' });
    const faults = run.attempts.filter(attempt => attempt.gateFault);
    expect(faults.map(attempt => attempt.gateFault!.kind).sort()).toEqual([
      'leakage', 'leakage', 'leakage', 'loss', 'loss', 'loss', 'loss', 'loss', 'loss', 'loss', 'loss', 'loss']);
    for (const attempt of faults) {
      expect(attempt.status).toBe('atom-lost');
      expect(attempt.gateFault!.gate).toBe(2);
      expect(attempt.lostQubits).toContain(attempt.gateFault!.qubit);
    }
    expect(run.lostShots).toBe(12);
    expect(run.outcomes.map(outcome => outcome.count)).toEqual([1974, 11, 4, 2095]);
    expect(run.outcomes.map(outcome => outcome.readoutProbability)).toEqual(
      [0.49870, 0.00130, 0.00130, 0.49870].map(value => expect.closeTo(value, 5)));
    // Loading, assembly and readout draws are unchanged; only the faulted attempts lose their bitstring.
    run.attempts.forEach((attempt, index) => {
      expect(attempt.loadedCount).toBe(ideal.attempts[index].loadedCount);
      if (!attempt.gateFault) expect(attempt.status).toBe(ideal.attempts[index].status);
    });
    expect(machineFrame(run, run.durationMs).visibleGateFaults).toEqual({ leakage: 3, loss: 9 });
  });

  it('Bell 补位协议可选中门致泄漏的那一轮，读出被跳过', () => {
    const run = createMachineRun({ ...config, shots: 1024, gateErrors: 'muniz-measured' }, MUNIZ_DEMO_PROFILE, 'bell-replenishment');
    const faulted = run.attempts.findIndex(attempt => attempt.gateFault);
    expect(faulted).toBeGreaterThan(0);
    const frame = machineFrame(run, run.durationMs, faulted);
    expect(frame.representativeGateFault).toEqual(run.attempts[faulted].gateFault);
    expect(frame.representativeBitstring).toBeNull();
    expect(run.records[faulted].events.find(event => event.stageId === 'readout')).toMatchObject({ status: 'skipped', reason: 'atom-lost' });
    expect(machineFrame(run, 0, faulted).representativeGateFault).toBeNull();
  });

  it('误差预算模型按配置中的附录 G 输入采样：τ 由 65 µs 降到 20 µs 后门致故障由 12 增至 19', () => {
    const budget = { ...DEFAULT_MACHINE_CONFIG, shots: 4096, gateErrors: 'muniz-budget' as const };
    const faults = (rydbergLifetimeS: number) => createMachineRun({ ...budget, errorInputs: { ...DEFAULT_ERROR_INPUTS, rydbergLifetimeS } })
      .attempts.filter(attempt => attempt.gateFault).map(attempt => attempt.gateFault!.kind);
    expect(faults(65e-6).length).toBe(12);
    const short = faults(20e-6);
    expect([short.length, short.filter(kind => kind === 'loss').length]).toEqual([19, 13]);
    // Inputs do not change the ideal and measured models.
    const measured = createMachineRun({ ...budget, gateErrors: 'muniz-measured' });
    const varied = createMachineRun({ ...budget, gateErrors: 'muniz-measured', errorInputs: { ...DEFAULT_ERROR_INPUTS, rydbergLifetimeS: 20e-6 } });
    expect(varied.attempts).toEqual(measured.attempts);
    expect(varied.outcomes).toEqual(measured.outcomes);
  });

  it('导出再导入保留误差模型和逐轮门故障，篡改或缺少模型时拒绝', () => {
    const run = createMachineRun({ ...config, shots: 1024, gateErrors: 'muniz-budget' });
    const saved = JSON.parse(JSON.stringify(machineExport(run)));
    expect(saved.config.gateErrors).toBe('muniz-budget');
    const imported = importMachineRun(JSON.stringify(saved));
    expect(JSON.parse(JSON.stringify(machineExport(imported)))).toEqual(saved);
    const index = saved.attempts.findIndex((attempt: { gateFault?: unknown }) => attempt.gateFault);
    expect(index).toBeGreaterThanOrEqual(0);
    const onH = structuredClone(saved);
    onH.attempts[index].gateFault.gate = 0;
    expect(() => importMachineRun(JSON.stringify(onH))).toThrow(/gateFault/);
    const asIdeal = structuredClone(saved);
    asIdeal.config.gateErrors = 'ideal';
    expect(() => importMachineRun(JSON.stringify(asIdeal))).toThrow(/gateFault/);
    const legacy = structuredClone(JSON.parse(JSON.stringify(machineExport(createMachineRun({ ...config, shots: 16 })))));
    delete legacy.config.gateErrors;
    expect(importMachineRun(JSON.stringify(legacy)).config.gateErrors).toBe('ideal');
    const unknown = structuredClone(saved);
    unknown.config.gateErrors = 'noisy';
    expect(() => importMachineRun(JSON.stringify(unknown))).toThrow(/config.gateErrors/);
    expect(saved.config.errorInputs).toEqual(DEFAULT_ERROR_INPUTS);
    const outOfRange = structuredClone(saved);
    outOfRange.config.errorInputs.rydbergLifetimeS = 1;
    expect(() => importMachineRun(JSON.stringify(outOfRange))).toThrow(/config.errorInputs.rydbergLifetimeS/);
    delete legacy.config.errorInputs;
    expect(importMachineRun(JSON.stringify(legacy)).config.errorInputs).toEqual(DEFAULT_ERROR_INPUTS);
    const adjusted = createMachineRun({ ...config, shots: 512, gateErrors: 'muniz-budget', errorInputs: { ...DEFAULT_ERROR_INPUTS, clockDriftHz: 80 } });
    const adjustedSaved = JSON.parse(JSON.stringify(machineExport(adjusted)));
    expect(JSON.parse(JSON.stringify(machineExport(importMachineRun(JSON.stringify(adjustedSaved)))))).toEqual(adjustedSaved);
  });
});
