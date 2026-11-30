import { describe, expect, it } from 'vitest';
import {
  abs2, blackman, blackmanIntegral, clockComposite, clockCompositeDurationS, clockEnvelope, clockPeakRabiHz,
  clockState, munizClockPublished, munizModelCz, munizModelRydberg, munizRydbergPublished, ramanHadamardState,
  ramanHalfPiDurationS, rydbergDecayLossPerPair, simulateRydbergCz, singleClockPiTransfer, type RydbergPulseParameters,
} from '../src/physics/munizGateDynamics';

describe('Muniz 钟跃迁复合脉冲', () => {
  it('Blackman 包络两端为零、峰值为一，面积为持续时间的 0.42 倍', () => {
    expect(blackman(0)).toBe(0);
    expect(blackman(1)).toBe(0);
    expect(blackman(0.5)).toBeCloseTo(1, 12);
    expect(blackmanIntegral(1)).toBeCloseTo(0.42, 12);
    expect(blackmanIntegral(0.5)).toBeCloseTo(0.21, 12);
  });

  it('按 130 µs π 脉冲推得峰值 Rabi 9.158 kHz，三段为 65 + 130 + 65 µs，总长与论文的 260 µs 一致', () => {
    expect(clockPeakRabiHz).toBeCloseTo(9157.5, 1);
    expect(clockComposite.map(element => [element.axis, element.durationS * 1e6])).toEqual([['Y', 65], ['X', 130], ['Y', 65]]);
    expect(clockCompositeDurationS).toBeCloseTo(munizClockPublished.compositeDurationS, 15);
    for (const element of clockComposite) {
      expect(2 * Math.PI * clockPeakRabiHz * 0.42 * element.durationS).toBeCloseTo(element.areaRad, 12);
    }
    expect(clockEnvelope(32.5e-6)).toMatchObject({ element: 0, axis: 'Y' });
    expect(clockEnvelope(32.5e-6).envelope).toBeCloseTo(1, 12);
    expect(clockEnvelope(130e-6)).toMatchObject({ element: 1, axis: 'X' });
    expect(clockEnvelope(130e-6).envelope).toBeCloseTo(1, 12);
    expect(clockEnvelope(195e-6).envelope).toBeCloseTo(0, 12);
  });

  it('YXY 把 |1⟩ 完全转入 |c⟩ 并可逆返回，X(π) 期间布居停在 1/2', () => {
    expect(abs2(clockState(clockCompositeDurationS, 'ground')[1])).toBeCloseTo(1, 12);
    expect(abs2(clockState(clockCompositeDurationS, 'clock')[0])).toBeCloseTo(1, 12);
    for (const tS of [65e-6, 100e-6, 130e-6, 170e-6, 195e-6]) {
      expect(abs2(clockState(tS, 'ground')[1])).toBeCloseTo(0.5, 12);
    }
    expect(abs2(clockState(0, 'ground')[1])).toBe(0);
  });

  it('面积误差对复合脉冲为四阶、对单个 π 脉冲为二阶，±5% 时误差相差 160 倍以上', () => {
    const single = (error: number) => 1 - singleClockPiTransfer(1 + error);
    const composite = (error: number) => 1 - abs2(clockState(clockCompositeDurationS, 'ground', 1 + error)[1]);
    for (const error of [0.05, -0.05]) {
      expect(single(error)).toBeCloseTo(6.156e-3, 6);
      expect(composite(error)).toBeCloseTo(3.789e-5, 8);
      expect(single(error) / composite(error)).toBeGreaterThan(160);
    }
    expect(single(0.02) / single(0.01)).toBeCloseTo(4, 1);
    expect(composite(0.02) / composite(0.01)).toBeCloseTo(16, 0);
  });
});

describe('Muniz 局域拉曼 H 门', () => {
  it('Ω/2π ≈ 7 kHz 的方波 X(π/2) 长 35.7 µs，配合虚拟 Z 得到 H', () => {
    const tS = ramanHalfPiDurationS();
    expect(tS * 1e6).toBeCloseTo(35.714, 3);
    const zero = ramanHadamardState(tS, '0');
    const one = ramanHadamardState(tS, '1');
    for (const [amplitude, expected] of [[zero[0], [Math.SQRT1_2, 0]], [zero[1], [Math.SQRT1_2, 0]],
      [one[0], [Math.SQRT1_2, 0]], [one[1], [-Math.SQRT1_2, 0]]] as const) {
      expect(amplitude[0]).toBeCloseTo(expected[0], 12);
      expect(amplitude[1]).toBeCloseTo(expected[1], 12);
    }
    expect(abs2(ramanHadamardState(tS / 2, '0')[1])).toBeCloseTo(Math.sin(Math.PI / 8) ** 2, 12);
  });
});

describe('Muniz 里德堡 CZ 的模型脉冲', () => {
  const result = munizModelCz();

  it('保留论文的 T、ω 与 U，理想幺正保真度超过 99.99%，纠缠相位在 π 附近', () => {
    expect(munizModelRydberg.durationS).toBe(munizRydbergPublished.durationS);
    expect(munizModelRydberg.modulationHz).toBe(munizRydbergPublished.modulationHz);
    expect(munizModelRydberg.interactionHz).toBe(munizRydbergPublished.interactionHz);
    expect(1 - result.fidelity).toBeCloseTo(5.18e-5, 6);
    expect(Math.abs(Math.abs(result.entanglingPhaseRad) - Math.PI)).toBeLessThan(0.02);
    expect(abs2(result.a01)).toBeGreaterThan(0.99999);
    expect(abs2(result.a11)).toBeGreaterThan(0.9999);
    expect(result.phi01Rad).toBeCloseTo(2.2245, 3);
    expect(result.phi11Rad).toBeCloseTo(1.2917, 3);
  });

  it('与独立的 scipy DOP853 积分在四个时刻的布居一致', () => {
    const at = (fraction: number) => result.samples[Math.round(fraction * (result.samples.length - 1))];
    const reference = [
      [0.25, 0.420451, 0.579549, 0.190653, 0.808099, 1.248e-3],
      [0.5, 0.123327, 0.876673, 0.604612, 0.394731, 6.566e-4],
      [0.75, 0.418727, 0.581273, 0.188712, 0.809898, 1.390e-3],
    ] as const;
    for (const [fraction, p0c, p0r, pcc, pw, prr] of reference) {
      const sample = at(fraction);
      expect(sample.tS).toBeCloseTo(fraction * munizModelRydberg.durationS, 15);
      expect(sample.p0c).toBeCloseTo(p0c, 5);
      expect(sample.p0r).toBeCloseTo(p0r, 5);
      expect(sample.pcc).toBeCloseTo(pcc, 5);
      expect(sample.pw).toBeCloseTo(pw, 5);
      expect(sample.prr).toBeCloseTo(prr, 6);
    }
    for (const sample of result.samples) {
      expect(sample.p0c + sample.p0r).toBeCloseTo(1, 9);
      expect(sample.pcc + sample.pw + sample.prr).toBeCloseTo(1, 9);
    }
  });

  it('Ω 是局部最优：偏离 ±0.5% 都会降低保真度', () => {
    for (const factor of [0.995, 1.005]) {
      const shifted = simulateRydbergCz({ ...munizModelRydberg, rabiHz: munizModelRydberg.rabiHz * factor }, { steps: 2400 });
      expect(shifted.fidelity).toBeLessThan(result.fidelity);
    }
  });

  it('里德堡衰减与静态失谐灵敏度复现论文附录 G 的两项估计', () => {
    // 2 × ∫P(0r)dt + ∫⟨n_r⟩dt over four basis states with τ = 65 µs.
    expect(result.rydbergTimeS.single / munizModelRydberg.durationS).toBeCloseTo(0.5083, 3);
    expect(result.rydbergTimeS.pair / munizModelRydberg.durationS).toBeCloseTo(0.5055, 3);
    const loss = rydbergDecayLossPerPair(result);
    expect(loss).toBeCloseTo(7.96e-4, 5);
    expect(Math.abs(loss / munizRydbergPublished.decayLossPerPair - 1)).toBeLessThan(0.1);

    const omega = 2 * Math.PI * munizModelRydberg.rabiHz;
    const ratio = 0.01;
    const detuned = (sign: number) => simulateRydbergCz({ ...munizModelRydberg, detuningHz: sign * ratio * omega / (2 * Math.PI) },
      { steps: 2400 }).fidelity;
    const curvature = ((1 - detuned(1)) + (1 - detuned(-1)) - 2 * (1 - result.fidelity)) / (2 * ratio ** 2);
    expect(curvature).toBeCloseTo(2.79, 1);
    expect(Math.abs(curvature / munizRydbergPublished.staticDetuningCoefficient - 1)).toBeLessThan(0.1);
  });

  it('按附录 E 约定直接代入刊载标定值，理想模型的最佳保真度只有 96.9%', () => {
    const published: RydbergPulseParameters = {
      rabiHz: 9e6,
      amplitudeRad: munizRydbergPublished.amplitudeRad,
      modulationHz: munizRydbergPublished.modulationHz,
      phaseOffsetRad: munizRydbergPublished.phaseOffsetRad,
      detuningHz: munizRydbergPublished.detuningHz,
      durationS: munizRydbergPublished.durationS,
      interactionHz: munizRydbergPublished.interactionHz,
    };
    let best = 0;
    let bestRabiMHz = 0;
    for (let step = 0; step <= 80; step++) {
      const rabiMHz = 8.6 + step * 0.01;
      const fidelity = simulateRydbergCz({ ...published, rabiHz: rabiMHz * 1e6 }, { steps: 1200 }).fidelity;
      if (fidelity > best) [best, bestRabiMHz] = [fidelity, rabiMHz];
    }
    // scripts/solve-muniz-cz-pulse.py: 0.96903 at Ω/2π = 8.792 MHz.
    expect(best).toBeCloseTo(0.969, 3);
    expect(bestRabiMHz).toBeCloseTo(8.79, 2);
  });
});
