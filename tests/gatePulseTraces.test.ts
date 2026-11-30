import { describe, expect, it } from 'vitest';
import { formatDuration, pulseDurationS, pulseTrace, sampleAt, czSummary } from '../src/machine/gatePulseTraces';

describe('门操作面板的脉冲曲线', () => {
  it('按 ns、µs 和三位有效数字显示实际时长', () => {
    expect(formatDuration(136e-9)).toBe('136 ns');
    expect(formatDuration(260e-6)).toBe('260 µs');
    expect(formatDuration(pulseDurationS('raman'))).toBe('35.7 µs');
    expect(formatDuration(67.83e-9)).toBe('67.8 ns');
    expect(formatDuration(0)).toBe('0.00 ns');
  });

  it.each(['clock-shelve', 'rydberg', 'clock-return'] as const)('%s 的两原子布居在每个采样点之和为 1', pulse => {
    for (const input of ['00', '01', '10', '11'] as const) {
      const trace = pulseTrace(pulse, input);
      expect(trace.xs[0]).toBe(0);
      expect(trace.xs.at(-1)).toBe(1);
      trace.xs.forEach((_, i) => {
        expect(trace.series.reduce((total, series) => total + series.values[i], 0)).toBeCloseTo(1, 9);
      });
    }
  });

  it('转存与返回互为逆过程，|11⟩ 经里德堡脉冲回到 |cc⟩', () => {
    const shelve = pulseTrace('clock-shelve', '11');
    const back = pulseTrace('clock-return', '11');
    expect(shelve.series.map(series => series.label)).toEqual(['|11⟩', '|1c⟩ + |c1⟩', '|cc⟩']);
    expect(back.series.map(series => series.label)).toEqual(['|cc⟩', '|1c⟩ + |c1⟩', '|11⟩']);
    expect(sampleAt(shelve.series[2].values, 1)).toBeCloseTo(1, 12);
    expect(sampleAt(back.series[2].values, 1)).toBeCloseTo(1, 12);
    expect(sampleAt(shelve.series[1].values, 0.5)).toBeCloseTo(0.5, 12);
    expect(shelve.segments.map(segment => segment.label)).toEqual(['Y(π/2)', 'X(π)', 'Y(π/2)']);
    const uv = pulseTrace('rydberg', '11');
    expect(uv.series.map(series => series.label)).toEqual(['|cc⟩', '|W⟩', '|rr⟩']);
    expect(sampleAt(uv.series[0].values, 1)).toBeGreaterThan(0.9999);
    expect(Math.max(...uv.series[2].values)).toBeLessThan(0.002);
    expect(pulseTrace('rydberg', '10').series.map(series => series.label)).toEqual(['|c0⟩', '|r0⟩']);
    expect(uv.laserPhase?.length).toBe(uv.xs.length);
  });

  it('H 门曲线从 |0⟩ 出发在 X(π/2) 末端达到等幅叠加', () => {
    const trace = pulseTrace('raman', '0');
    expect(trace.markers.map(marker => marker.label)).toEqual(['Z(π/2)', 'Z(π/2)']);
    expect(sampleAt(trace.series[1].values, 1)).toBeCloseTo(0.5, 12);
    expect(sampleAt(trace.series[1].values, 0.5)).toBeCloseTo(Math.sin(Math.PI / 8) ** 2, 4);
  });

  it('整门摘要给出纠缠相位、模型保真度和衰减估计', () => {
    const summary = czSummary();
    expect(summary.entanglingPhaseRad).toBeCloseTo(3.1259, 3);
    expect(summary.fidelity).toBeGreaterThan(0.9999);
    expect(summary.decayLossPerPair).toBeCloseTo(7.96e-4, 5);
  });
});
