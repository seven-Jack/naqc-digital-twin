import { describe, expect, it } from 'vitest';
import { abs2, munizModelCz } from '../src/physics/munizGateDynamics';
import {
  clockPulse, czAverageFidelity, czProcess, DEFAULT_ERROR_INPUTS, ERROR_INPUT_RANGES, munizErrorBudget, munizTable2,
  munizTable2Totals, normalizeErrorInputs, resonantClockUnitary, type ErrorSourceId,
} from '../src/physics/munizGateErrors';

describe('钟光复合脉冲的数值传播子', () => {
  it('无失谐时与解析的 YXY 一致，即 −iX，并记录 130 µs 的钟态停留', () => {
    const { unitary, clockTimeS } = clockPulse();
    const analytic = resonantClockUnitary(1);
    for (const [i, j] of [[0, 0], [0, 1], [1, 0], [1, 1]] as const) {
      expect(unitary[i][j][0]).toBeCloseTo(analytic[i][j][0], 10);
      expect(unitary[i][j][1]).toBeCloseTo(analytic[i][j][1], 10);
    }
    expect(abs2(unitary[1][0])).toBeCloseTo(1, 12);
    expect(unitary[1][0][1]).toBeCloseTo(-1, 10);
    expect(clockTimeS * 1e6).toBeCloseTo(130, 6);
  });

  it('有失谐和光移时传播子仍保持幺正', () => {
    for (const options of [{ detuningHz: 57 }, { lightShiftPeakHz: 125 }, { detuningHz: -40, areaScale: 0.95 }]) {
      const [[a, b], [c, d]] = clockPulse(options).unitary;
      expect(abs2(a) + abs2(c)).toBeCloseTo(1, 10);
      expect(abs2(b) + abs2(d)).toBeCloseTo(1, 10);
      expect(a[0] * b[0] + a[1] * b[1] + c[0] * d[0] + c[1] * d[1]).toBeCloseTo(0, 10);
    }
  });
});

describe('两原子 CZ 过程', () => {
  it('理想钟光时给出 diag(1, −a01, −a01, a11)，无泄漏，保真度与紫外单步相同', () => {
    const clock = clockPulse().unitary;
    const uv = munizModelCz();
    const process = czProcess(clock, clock, { single: uv.a01, pair: uv.a11 });
    const expected = [[1, 0], [-uv.a01[0], -uv.a01[1]], [-uv.a01[0], -uv.a01[1]], uv.a11];
    process.map.forEach((row, i) => row.forEach((value, j) => {
      expect(value[0]).toBeCloseTo(i === j ? expected[i][0] : 0, 10);
      expect(value[1]).toBeCloseTo(i === j ? expected[i][1] : 0, 10);
    }));
    process.leakage.forEach(value => expect(value).toBeCloseTo(0, 12));
    const alpha = -Math.atan2(process.map[1][1][1], process.map[1][1][0]);
    expect(czAverageFidelity(process.map, alpha)).toBeCloseTo(uv.fidelity, 12);
  });
});

describe('Muniz 附录 G 误差预算的重算', () => {
  const budget = munizErrorBudget();
  const row = (id: ErrorSourceId) => budget.items.find(item => item.id === id)!;
  // scripts/audit-muniz-cz-error-budget.py: scipy DOP853 for the UV pulse and 21-node Gaussian averages.
  const prototype: Partial<Record<ErrorSourceId, [number, number]>> = {
    'clock-static-detuning': [1.202e-3, 4.2e-5],
    'clock-temperature': [2.54e-4, 2.50e-4],
    'clock-light-shift': [8.1e-5, 8.1e-5],
    'uv-t1': [7.96e-4, 7.96e-4],
    'uv-t2star': [7.6e-5, 1.4e-5],
    'uv-repeatability': [6.9e-5, 5.5e-5],
  };

  it('参照为模型脉冲本身：1 − F = 5.18 × 10⁻⁵，残余里德堡丢失 1.5 × 10⁻⁵', () => {
    expect(budget.reference.infidelity).toBeCloseTo(5.18e-5, 6);
    expect(budget.reference.loss).toBeCloseTo(1.49e-5, 6);
  });

  it('六项模型计算与独立的 scipy 复算一致', () => {
    for (const [id, [infidelity, leakageOrLoss]] of Object.entries(prototype) as [ErrorSourceId, [number, number]][]) {
      const item = row(id);
      expect(item.method).toBe('model');
      expect(Math.abs(item.infidelity / infidelity - 1)).toBeLessThan(0.02);
      expect(Math.abs((item.leakage + item.loss) / leakageOrLoss - 1)).toBeLessThan(0.05);
    }
    expect(row('clock-loss').infidelity).toBeCloseTo(260.136e-6 / 5, 9);
  });

  it('与论文 Table II 逐项对照：七项在 20% 以内，温度项按单次脉冲相符', () => {
    for (const id of ['clock-static-detuning', 'clock-loss', 'clock-light-shift', 'uv-t1', 'uv-t2star', 'uv-repeatability'] as const) {
      expect(Math.abs(row(id).infidelity / munizTable2[id].infidelity - 1)).toBeLessThan(0.2);
    }
    expect(row('clock-temperature').infidelity / munizTable2['clock-temperature'].infidelity).toBeCloseTo(1.95, 1);
    expect(Math.abs(budget.singlePulseThermalTransferError / munizTable2['clock-temperature'].infidelity - 1)).toBeLessThan(0.05);
    for (const id of ['clock-phase-noise', 'clock-scattering'] as const) {
      expect(row(id).method).toBe('paper');
      expect(row(id).infidelity).toBe(munizTable2[id].infidelity);
      expect(row(id).leakage).toBe(munizTable2[id].leakageOrLoss);
    }
  });

  it('合计 0.388% 与论文 0.375% 相差 4%，泄漏或丢失 0.225% 对照 0.211%', () => {
    expect(budget.totals.infidelity).toBeCloseTo(3.881e-3, 5);
    expect(budget.totals.leakage + budget.totals.loss).toBeCloseTo(2.250e-3, 5);
    expect(Math.abs(budget.totals.infidelity / munizTable2Totals.infidelity - 1)).toBeLessThan(0.05);
    expect(Math.abs((budget.totals.leakage + budget.totals.loss) / munizTable2Totals.leakageOrLoss - 1)).toBeLessThan(0.1);
    for (const item of budget.items) {
      expect(item.leakage).toBeGreaterThanOrEqual(0);
      expect(item.loss).toBeGreaterThanOrEqual(0);
      // Leakage lowers the average fidelity by about its own probability; cross terms with the
      // reference pulse's residual error shift the difference by well under 1%.
      expect(item.leakage + item.loss).toBeLessThanOrEqual(item.infidelity * 1.01);
    }
  });
});

describe('可调的附录 G 输入', () => {
  it('缺失或越界的输入回到论文值或范围边界', () => {
    expect(normalizeErrorInputs()).toEqual(DEFAULT_ERROR_INPUTS);
    expect(normalizeErrorInputs({ clockDriftHz: 500, meanPhonons: -1, rydbergLifetimeS: Number.NaN })).toEqual({
      ...DEFAULT_ERROR_INPUTS, clockDriftHz: ERROR_INPUT_RANGES.clockDriftHz[1], meanPhonons: 0,
    });
  });

  it('各行按物理标度随输入变化：失谐与面积按平方，寿命按倒数，T₂* 按倒数平方', () => {
    const rows = (inputs: Partial<typeof DEFAULT_ERROR_INPUTS>) => Object.fromEntries(
      munizErrorBudget({ ...DEFAULT_ERROR_INPUTS, ...inputs }).items.map(item => [item.id, item.infidelity]));
    const base = rows({});
    const doubled = rows({ clockDriftHz: 66, uvAreaVariation: 0.008, rydbergLifetimeS: 32.5e-6, rydbergT2StarS: 1.7e-6, meanPhonons: 0.5 });
    expect(doubled['clock-static-detuning'] / base['clock-static-detuning']).toBeCloseTo(4, 1);
    expect(doubled['uv-repeatability'] / base['uv-repeatability']).toBeCloseTo(4, 1);
    expect(doubled['uv-t1'] / base['uv-t1']).toBeCloseTo(2, 1);
    expect(doubled['uv-t2star'] / base['uv-t2star']).toBeCloseTo(4, 1);
    expect(doubled['clock-temperature']).toBeGreaterThan(3.5 * base['clock-temperature']);
    for (const fixed of ['clock-phase-noise', 'clock-scattering', 'clock-loss', 'clock-light-shift'] as const) {
      expect(doubled[fixed]).toBe(base[fixed]);
    }
    const none = rows({ clockDriftHz: 0, meanPhonons: 0, uvAreaVariation: 0 });
    expect([none['clock-static-detuning'], none['clock-temperature'], none['uv-repeatability']]).toEqual([0, 0, 0]);
  });

  it('同一组输入返回同一份预算，输入写在各行说明中', () => {
    const inputs = { ...DEFAULT_ERROR_INPUTS, rydbergLifetimeS: 20e-6 };
    const budget = munizErrorBudget(inputs);
    expect(munizErrorBudget({ ...inputs })).toBe(budget);
    expect(budget.items.find(item => item.id === 'uv-t1')!.input).toBe('τ = 20 µs');
    expect(budget.items.find(item => item.id === 'uv-t1')!.infidelity).toBeCloseTo(2.587e-3, 5);
  });
});
