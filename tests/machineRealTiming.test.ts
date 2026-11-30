import { describe, expect, it } from 'vitest';
import { MUNIZ_DEMO_PROFILE } from '../src/data/machineProfile';
import { equipmentIds } from '../src/data/machineEquipment';
import { equipmentParameters, parameterSources } from '../src/data/equipmentParameters';
import { atomComputingMilestones } from '../src/data/platformTimeline';
import { postCheckStages } from '../src/physics/machineProtocol';
import {
  batchRealDurationS, CZ_DURATION_S, IMAGE_CYCLE_S, realCycleTiming, realElapsedS, timingCategories, timingSources,
  type CycleTiming,
} from '../src/physics/machineRealTiming';
import { clockCompositeDurationS, ramanHalfPiDurationS } from '../src/physics/munizGateDynamics';
import { createMachineRun, DEFAULT_MACHINE_CONFIG, machineFrame, type MachineStageId } from '../src/physics/quantumComputer';

const ms = 1e-3;
const stage = (timing: CycleTiming, id: MachineStageId) => timing.stages.find(item => item.stageId === id)!;
const bell = createMachineRun(DEFAULT_MACHINE_CONFIG);
const replenishment = (patch = {}) =>
  createMachineRun({ ...DEFAULT_MACHINE_CONFIG, shots: 256, ...patch }, MUNIZ_DEMO_PROFILE, 'bell-replenishment');

describe('一轮实验的真实时序', () => {
  it('标准 Bell 按论文时长串行共 320.83 ms，装载与成像占九成以上', () => {
    const timing = realCycleTiming(bell);
    expect(bell.moves.map(move => move.path.length - 1)).toEqual([1, 1]);
    // MOT 80 ms, lattice transport 100 ms, 1 + 1 ms lattice-to-tweezer handoff (Norcia 2024, Appendixes A–B).
    expect(stage(timing, 'cooling').durationS).toBeCloseTo(182 * ms, 12);
    // 10 ms reservoir translation with light-assisted collisions, then one 26 ms image.
    expect(stage(timing, 'loading').durationS).toBeCloseTo(36 * ms, 12);
    // Two moves of one site each: 10 ms compilation bound, two 1 ms handoffs per move, 1 ms per site.
    expect(stage(timing, 'rearrangement').durationS).toBeCloseTo(16 * ms, 12);
    expect(stage(timing, 'preparation').durationS).toBeCloseTo(4.1 * ms, 12);
    expect(stage(timing, 'transfer').durationS).toBeCloseTo(2 * ms, 12);
    expect(CZ_DURATION_S).toBeCloseTo(2 * 260e-6 + 136e-9, 15);
    expect(clockCompositeDurationS).toBeCloseTo(260e-6, 15);
    expect(stage(timing, 'gates').durationS).toBeCloseTo(3 * ramanHalfPiDurationS() + CZ_DURATION_S, 15);
    expect(stage(timing, 'analysis').durationS).toBe(0);
    expect(stage(timing, 'readout').durationS).toBeCloseTo(3 * IMAGE_CYCLE_S + 0.1 * ms, 12);
    expect(timing.totalS / ms).toBeCloseTo(320.827, 3);
    expect(timing.unreportedSteps).toBe(1);

    const categoryTotal = timingCategories.reduce((total, category) => total + timing.byCategory[category], 0);
    expect(categoryTotal).toBeCloseTo(timing.totalS, 15);
    expect(timing.byCategory.load / timing.totalS).toBeCloseTo(192 / 320.827, 4);
    expect(timing.byCategory.image / timing.totalS).toBeCloseTo(104 / 320.827, 4);
    expect(timing.byCategory.gate / timing.totalS).toBeCloseTo(0.001955, 5);
  });

  it('GHZ 的 X 基多两个 H 和一个 CZ，测量前再并行一次 H', () => {
    const run = createMachineRun({ ...DEFAULT_MACHINE_CONFIG, circuit: 'ghz', basis: 'X' });
    const timing = realCycleTiming(run);
    expect(stage(timing, 'gates').durationS).toBeCloseTo(5 * ramanHalfPiDurationS() + 2 * CZ_DURATION_S, 15);
    expect(stage(timing, 'analysis').durationS).toBeCloseTo(ramanHalfPiDurationS(), 15);
    expect(stage(timing, 'rearrangement').durationS).toBeCloseTo((10 + 3 * 2 + 3) * ms, 12);
    expect(timing.totalS / ms).toBeCloseTo(324.455, 3);
  });

  it('补位协议按记录计入补位前后的成像与补位搬运', () => {
    const run = replenishment();
    const index = run.records.findIndex(record => record.move && record.initialMoves?.length === 1);
    expect(index).toBeGreaterThanOrEqual(0);
    const timing = realCycleTiming(run, index);
    expect(stage(timing, 'occupancy-check').durationS).toBeCloseTo(IMAGE_CYCLE_S, 12);
    expect(stage(timing, 'occupancy-recheck').durationS).toBeCloseTo(IMAGE_CYCLE_S, 12);
    const moved = run.records[index].move!.path.length - 1;
    expect(stage(timing, 'replenishment').durationS).toBeCloseTo((10 + 2 + moved) * ms, 12);

    const filled = run.records.findIndex(record => record.decisions[0].result === 'continue');
    expect(filled).toBeGreaterThanOrEqual(0);
    const direct = realCycleTiming(run, filled);
    for (const id of ['replenishment', 'occupancy-recheck'] as const) {
      expect(stage(direct, id).durationS).toBe(0);
      expect(stage(direct, id).operations.map(step => step.kind)).toEqual(['skipped']);
    }
  });

  it('未填满的寄存器跳过制备、门和读出，丢失原子的读出仍计入成像', () => {
    const empty = createMachineRun({ ...DEFAULT_MACHINE_CONFIG, loadProbability: 0 });
    const unassembled = realCycleTiming(empty);
    for (const id of postCheckStages) {
      expect(stage(unassembled, id).durationS).toBe(0);
      expect(stage(unassembled, id).operations[0].label).toBe('重排后仍有空位，本次跳过');
    }
    expect(unassembled.totalS / ms).toBeCloseTo(182 + 36, 9);

    const sparse = replenishment({ loadProbability: 0.05 });
    const vacant = sparse.records.findIndex(record => record.decisions.at(-1)?.result === 'skip');
    expect(vacant).toBeGreaterThanOrEqual(0);
    const skipped = realCycleTiming(sparse, vacant);
    for (const id of postCheckStages) expect(stage(skipped, id).operations[0].kind).toBe('skipped');

    const lossy = replenishment({ atomLossProbability: 1 });
    const lost = lossy.attempts.findIndex(attempt => attempt.status === 'atom-lost');
    expect(lost).toBeGreaterThanOrEqual(0);
    expect(lossy.records[lost].events.find(event => event.stageId === 'readout')?.reason).toBe('atom-lost');
    expect(stage(realCycleTiming(lossy, lost), 'readout').durationS).toBeCloseTo(3 * IMAGE_CYCLE_S + 0.1 * ms, 12);
  });

  it('回放位置换算为真实时间，单调增加并在末帧等于本轮总时长', () => {
    const timing = realCycleTiming(bell);
    expect(realElapsedS(timing, machineFrame(bell, 0))).toBe(0);
    expect(realElapsedS(timing, machineFrame(bell, 7731)) / ms).toBeCloseTo(240.492, 3);
    for (const [index, item] of bell.plan.timeline.stages.entries()) {
      const before = timing.stages.slice(0, index).reduce((total, entry) => total + entry.durationS, 0);
      expect(realElapsedS(timing, machineFrame(bell, item.startMs))).toBeCloseTo(before, 12);
    }
    let previous = -1;
    for (let time = 0; time <= bell.durationMs; time += 37) {
      const elapsed = realElapsedS(timing, machineFrame(bell, time));
      expect(elapsed).toBeGreaterThanOrEqual(previous);
      previous = elapsed;
    }
    expect(realElapsedS(timing, machineFrame(bell, bell.durationMs))).toBe(timing.totalS);
  });

  it('整批时长为各次尝试之和', () => {
    const expected = bell.attempts.reduce((total, _, index) => total + realCycleTiming(bell, index).totalS, 0);
    expect(batchRealDurationS(bell)).toBeCloseTo(expected, 9);
    expect(batchRealDurationS(bell) / bell.attempts.length).toBeCloseTo(realCycleTiming(bell).totalS, 2);
    const run = replenishment({ shots: 64 });
    const sum = run.records.reduce((total, _, index) => total + realCycleTiming(run, index).totalS, 0);
    expect(batchRealDurationS(run)).toBeCloseTo(sum, 12);
  });

  it('每步写明依据：有时长的步骤带章节，未报告的步骤不计时', () => {
    const runs = [bell, replenishment({ shots: 16 }), createMachineRun({ ...DEFAULT_MACHINE_CONFIG, circuit: 'superposition', basis: 'X' })];
    for (const run of runs) {
      for (const step of realCycleTiming(run).stages.flatMap(item => item.operations)) {
        expect(step.durationS === null).toBe(step.kind === 'unreported');
        if (step.kind === 'skipped') {
          expect(step.durationS).toBe(0);
          expect(step.citations).toHaveLength(0);
        } else {
          expect(step.citations.length).toBeGreaterThan(0);
          for (const citation of step.citations) {
            expect(timingSources[citation.source]).toBeDefined();
            expect(citation.section).not.toBe('');
          }
        }
      }
    }
    for (const source of Object.values(timingSources)) expect(source.url).toMatch(/^https:\/\//);
  });
});

describe('平台进展与设备公开参数', () => {
  it('里程碑按时间排序，并区分期刊、预印本与公告', () => {
    expect(atomComputingMilestones).toHaveLength(8);
    const keys = atomComputingMilestones.map(item => {
      const [year, month = '13'] = /^(\d{4})(?:-(\d{2}))?/.exec(item.date)!.slice(1);
      return Number(year) * 100 + Number(month);
    });
    expect([...keys].sort((a, b) => a - b)).toEqual(keys);
    for (const item of atomComputingMilestones) {
      expect(['期刊论文', '预印本', '公司公告', '官方博客']).toContain(item.kind);
      expect(item.source.url).toMatch(/^https:\/\//);
    }
    expect(atomComputingMilestones.filter(item => item.kind === '期刊论文')).toHaveLength(4);
  });

  it('每台设备都有带出处的参数', () => {
    for (const id of equipmentIds) {
      expect(equipmentParameters[id].length).toBeGreaterThan(0);
      for (const parameter of equipmentParameters[id]) {
        expect(parameterSources[parameter.source].url).toMatch(/^https:\/\//);
        expect(parameter.section).not.toBe('');
      }
    }
    expect(equipmentParameters.vacuum.map(parameter => parameter.value).join()).toContain('518 G');
    expect(equipmentParameters.source.map(parameter => parameter.value).join()).toContain('80 ms');
  });
});
