import { describe, expect, it } from 'vitest';
import { createMachineRun, DEFAULT_MACHINE_CONFIG, machineFrame, type CircuitId } from '../src/physics/quantumComputer';
import { gateClip, gatePulses, pulseAt, pulseProgress } from '../src/scene/gateSequence';
import { projectMachineScene } from '../src/scene/machineSceneFrame';

describe('电路门、门操作面板与三维光路的共同时间轴', () => {
  it.each<CircuitId>(['bell', 'ghz', 'superposition'])('%s 的每个脉冲起末帧对应正确的门、寻址比特与光路', circuit => {
    const run = createMachineRun({ ...DEFAULT_MACHINE_CONFIG, circuit });
    const stage = run.plan.timeline.stages.find(item => item.id === 'gates')!;
    const gates = run.circuit.gates;
    let nextMs = stage.startMs;
    for (const [i, gate] of gates.entries()) {
      const steps = gatePulses(gate.name);
      for (const [j, step] of steps.entries()) {
        const clip = gateClip(stage, gates.length, i, j, steps.length);
        expect(clip.startMs).toBe(nextMs);
        for (const t of [clip.startMs, clip.endMs]) {
          const frame = machineFrame(run, t);
          expect(frame.gateIndex).toBe(i);
          expect(frame.activeQubits).toEqual(gate.qubits);
          expect(pulseAt(gate.name, frame.gateProgress!)).toBe(step);
          expect(projectMachineScene(frame, run.profile).activePath?.id).toBe(step);
        }
        nextMs = clip.endMs + 1;
      }
    }
    expect(nextMs).toBe(stage.endMs);
  });
});

describe('三维门光强度跟随脉冲包络', () => {
  const run = createMachineRun({ ...DEFAULT_MACHINE_CONFIG, circuit: 'bell' });
  const stage = run.plan.timeline.stages.find(item => item.id === 'gates')!;
  const czIndex = run.circuit.gates.findIndex(gate => gate.name === 'CZ');
  const gateCount = run.circuit.gates.length;
  // Machine time at a fraction of one CZ pulse.
  const at = (step: number, fraction: number) => stage.startMs + stage.durationMs * (czIndex + (step + fraction) / 3) / gateCount;
  const strengths = (time: number) => projectMachineScene(machineFrame(run, time), run.profile).strengths;

  it('pulseProgress 返回当前脉冲及其自身进度', () => {
    expect(pulseProgress('CZ', 0)).toEqual({ pulse: 'clock-shelve', index: 0, progress: 0 });
    expect(pulseProgress('CZ', 0.5)).toMatchObject({ pulse: 'rydberg', index: 1 });
    expect(pulseProgress('CZ', 0.5).progress).toBeCloseTo(0.5, 12);
    expect(pulseProgress('CZ', 1)).toEqual({ pulse: 'clock-return', index: 2, progress: 1 });
    expect(pulseProgress('H', 0.25)).toEqual({ pulse: 'raman', index: 0, progress: 0.25 });
  });

  it('钟光在 Y(π/2)、X(π)、Y(π/2) 各段中心最亮，段间熄灭；紫外方波整段恒定', () => {
    for (const step of [0, 2]) {
      expect(strengths(at(step, 0.125)).clock).toBeCloseTo(0.94, 2);
      expect(strengths(at(step, 0.5)).clock).toBeCloseTo(0.94, 2);
      expect(strengths(at(step, 0.875)).clock).toBeCloseTo(0.94, 2);
      expect(strengths(at(step, 0.25)).clock).toBeLessThan(0.08);
      expect(strengths(at(step, 0.75)).clock).toBeLessThan(0.08);
      expect(strengths(at(step, 0.5)).rydberg).toBe(0.07);
    }
    for (const fraction of [0.02, 0.5, 0.98]) {
      expect(strengths(at(1, fraction)).rydberg).toBe(0.94);
      expect(strengths(at(1, fraction)).clock).toBe(0.07);
    }
    const hadamard = strengths(stage.startMs + stage.durationMs * 0.5 / gateCount);
    expect([hadamard.clock, hadamard.rydberg]).toEqual([0.07, 0.07]);
  });
});
