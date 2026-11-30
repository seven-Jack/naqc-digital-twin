/**
 * Real durations of one experimental cycle on the Atom Computing ¹⁷¹Yb platform, mapped onto the stages
 * of the illustrative replay. Each operation cites the paper and section its figure comes from. A step that
 * the papers describe without a duration keeps `durationS: null` instead of a guess. Durations are in seconds.
 *
 * The gate experiment (Muniz et al. 2025, Appendix A) refers to Norcia et al. 2023 and 2024 for its apparatus,
 * so those papers set the loading, imaging and move figures. The move-compilation latency comes from a later
 * zoned configuration of the same platform (Muniz et al. 2025, ancilla reuse).
 */
import { clockCompositeDurationS, munizRydbergPublished, ramanHalfPiDurationS } from './munizGateDynamics';
import { postCheckStages } from './machineProtocol';
import type { MachineFrame, MachineMove, MachineRun, MachineStageId } from './quantumComputer';

export type TimingSourceId = 'norcia2023' | 'norcia2024' | 'muniz2025gates' | 'muniz2025ancilla' | 'toric2026';

export interface TimingSource {
  readonly label: string;
  readonly url: string;
  /** How the paper relates to the gate experiment the replay follows. */
  readonly relation: string;
}

export const timingSources: Readonly<Record<TimingSourceId, TimingSource>> = {
  norcia2023: { label: 'Norcia 等 2023 · PRX 13, 041034', url: 'https://doi.org/10.1103/PhysRevX.13.041034', relation: '门实验引用的本装置论文' },
  norcia2024: { label: 'Norcia 等 2024 · PRX Quantum 5, 030316', url: 'https://doi.org/10.1103/PRXQuantum.5.030316', relation: '门实验引用的本装置论文' },
  muniz2025gates: { label: 'Muniz 等 2025 · PRX Quantum 6, 020334', url: 'https://doi.org/10.1103/PRXQuantum.6.020334', relation: '本页参考的门实验' },
  muniz2025ancilla: { label: 'Muniz 等 2025 · PRX 15, 041040', url: 'https://doi.org/10.1103/v7ny-fg31', relation: '同平台分区装置' },
  toric2026: { label: 'Atom Computing 等 2026 · arXiv:2606.04079', url: 'https://arxiv.org/abs/2606.04079', relation: '同平台分区装置，预印本' },
};

export type TimingCategory = 'load' | 'image' | 'move' | 'prepare' | 'transfer' | 'gate';
export const timingCategories: readonly TimingCategory[] = ['load', 'image', 'move', 'prepare', 'transfer', 'gate'];

/**
 * reported: the cited section states this duration. derived: computed from reported figures and this
 * attempt's moves or gates. unreported: the step is described without a duration. skipped: not run this attempt.
 */
export type TimingKind = 'reported' | 'derived' | 'unreported' | 'skipped';

export interface TimingCitation {
  readonly source: TimingSourceId;
  readonly section: string;
}

export interface TimedOperation {
  readonly label: string;
  readonly category: TimingCategory;
  /** null when the cited paper describes the step without giving its duration. */
  readonly durationS: number | null;
  readonly kind: TimingKind;
  readonly citations: readonly TimingCitation[];
}

export interface StageTiming {
  readonly stageId: MachineStageId;
  readonly operations: readonly TimedOperation[];
  /** Sum of the known durations. */
  readonly durationS: number;
}

export interface CycleTiming {
  readonly stages: readonly StageTiming[];
  readonly totalS: number;
  /** Known time per category, in seconds. */
  readonly byCategory: Readonly<Record<TimingCategory, number>>;
  /** Steps that have no published duration and count as zero. */
  readonly unreportedSteps: number;
}

const ms = 1e-3;
/** Norcia 2023, Appendix B: a 5 ms exposure and 21 ms of camera readout, 26 ms per image. */
export const IMAGE_CYCLE_S = 26 * ms;
/** Norcia 2023, Sec. IV: 1 ms for each handoff to and from the moving tweezer and 1 ms per site spacing moved. */
const tweezerHandoffS = 1 * ms;
const perSiteS = 1 * ms;
/** Muniz 2025 ancilla reuse, Appendix B: move compilation stays below 10 ms for typical circuits. */
const compileLatencyS = 10 * ms;
/** Shelve (260 µs composite clock pulse), Rydberg pulse (136 ns), unshelve (260 µs). */
export const CZ_DURATION_S = 2 * clockCompositeDurationS + munizRydbergPublished.durationS;

const cite = (source: TimingSourceId, section: string): TimingCitation => ({ source, section });
const operation = (kind: TimingKind) =>
  (category: TimingCategory, label: string, durationS: number | null, ...citations: TimingCitation[]): TimedOperation =>
    ({ kind, category, label, durationS, citations });
const reported = operation('reported');
const derived = operation('derived');
const unreported = (category: TimingCategory, label: string, ...citations: TimingCitation[]) =>
  operation('unreported')(category, label, null, ...citations);
const skipped = (category: TimingCategory, label: string) => operation('skipped')(category, label, 0);

const stageCategories: Record<MachineStageId, TimingCategory> = {
  cooling: 'load', loading: 'load', rearrangement: 'move', 'occupancy-check': 'image', replenishment: 'move',
  'occupancy-recheck': 'image', preparation: 'prepare', transfer: 'transfer', gates: 'gate', analysis: 'gate',
  return: 'transfer', readout: 'image',
};

type SkipReason = 'filled' | 'vacant' | 'no-source' | 'unassembled';
const skipLabels: Record<SkipReason, string> = {
  filled: '初检已填满，本次跳过',
  'no-source': '储备区没有可用原子，未补位',
  vacant: '复查仍有空位，本次跳过',
  unassembled: '重排后仍有空位，本次跳过',
};

function skipReason(run: MachineRun, stageId: MachineStageId, attemptIndex: number): SkipReason | null {
  const record = run.records[attemptIndex];
  if (record) {
    // A lost atom still goes through the readout images that detect the loss.
    const event = record.events.find(item => item.stageId === stageId && item.status === 'skipped' && item.reason !== 'atom-lost');
    return event ? (event.reason as Exclude<SkipReason, 'unassembled'>) : null;
  }
  const attempt = run.attempts[attemptIndex];
  return attempt && attempt.activeQubits < run.circuit.qubits && postCheckStages.includes(stageId) ? 'unassembled' : null;
}

function moveOperations(moves: readonly MachineMove[], what: string): TimedOperation[] {
  if (!moves.length) return [skipped('move', `本次无需${what}`)];
  const sites = moves.reduce((total, move) => total + move.path.length - 1, 0);
  return [
    reported('move', '实时识别空位并编译搬运（上限）', compileLatencyS, cite('muniz2025ancilla', '附录 B')),
    derived('move', `${moves.length} 次搬运，每次进出移动光镊各交接 1 ms`, moves.length * 2 * tweezerHandoffS, cite('norcia2023', '第 IV 节')),
    derived('move', `共移动 ${sites} 个阱距，每个阱距 1 ms`, sites * perSiteS, cite('norcia2023', '第 IV 节')),
  ];
}

function gateOperations(run: MachineRun): TimedOperation[] {
  const hadamards = run.circuit.gates.filter(gate => gate.name === 'H').length;
  const controlledZ = run.circuit.gates.length - hadamards;
  const operations: TimedOperation[] = [];
  if (hadamards) {
    operations.push(derived('gate', `${hadamards} 个 H，各按 Ω/2π ≈ 7 kHz 的拉曼 X(π/2) 推算`,
      hadamards * ramanHalfPiDurationS(), cite('muniz2025gates', '附录 B')));
  }
  if (controlledZ) {
    operations.push(derived('gate', `${controlledZ} 个 CZ，各为 260 µs 钟光转存、136 ns 紫外、260 µs 钟光返回`,
      controlledZ * CZ_DURATION_S, cite('muniz2025gates', '第 IV 节、附录 C、E')));
  }
  return operations;
}

function stageOperations(run: MachineRun, stageId: MachineStageId, attemptIndex: number): TimedOperation[] {
  const skip = skipReason(run, stageId, attemptIndex);
  if (skip) return [skipped(stageCategories[stageId], skipLabels[skip])];
  const record = run.records[attemptIndex];
  switch (stageId) {
    case 'cooling': return [
      reported('load', '核壳磁光阱装载，足以填满储备阵列', 80 * ms, cite('norcia2024', '附录 A')),
      reported('load', '532 nm 移动晶格把原子竖直输运 30 cm', 100 * ms, cite('norcia2024', '附录 B')),
      reported('load', '光镊 1 ms 内加深，晶格再用 1 ms 关闭', 2 * ms, cite('norcia2024', '附录 B')),
    ];
    case 'loading': return [
      reported('load', '储备阵列平移 10 ms，同时以光致碰撞让每个光镊留下 0 或 1 个原子', 10 * ms, cite('norcia2024', '附录 B、C')),
      reported('image', '占位成像，曝光 5 ms、相机读出 21 ms', IMAGE_CYCLE_S, cite('norcia2023', '附录 B')),
    ];
    case 'rearrangement': return moveOperations(record ? record.initialMoves ?? [] : run.moves, '重排');
    case 'occupancy-check': return [reported('image', '补位前占位成像', IMAGE_CYCLE_S, cite('norcia2023', '附录 B'))];
    case 'replenishment': return moveOperations(record?.move ? [record.move] : [], '补位');
    case 'occupancy-recheck': return [reported('image', '补位后复查成像', IMAGE_CYCLE_S, cite('norcia2023', '附录 B'))];
    case 'preparation': return [
      reported('prepare', '灰色黏团冷却到 n̄ = 0.25(10)', 4 * ms, cite('muniz2025gates', '附录 A')),
      reported('prepare', '光抽运到 |0⟩', 0.1 * ms, cite('norcia2023', '第 IV 节')),
    ];
    case 'transfer': return [reported('transfer', '483 → 460 nm 线性功率交接', 2 * ms, cite('muniz2025gates', '附录 A'))];
    case 'gates': return gateOperations(run);
    case 'analysis': return run.analysisGates.length
      ? [derived('gate', '各比特并行一次拉曼 H', ramanHalfPiDurationS(), cite('muniz2025gates', '附录 B'))]
      : [skipped('gate', 'Z 基直接读出，无需基变换')];
    case 'return': return [reported('transfer', '460 → 483 nm 线性功率交接', 2 * ms, cite('muniz2025gates', '附录 A'))];
    case 'readout': return [
      derived('image', '门后三幅态选择荧光图像，每幅按 26 ms', 3 * IMAGE_CYCLE_S, cite('muniz2025gates', '附录 A'), cite('norcia2023', '附录 B')),
      reported('prepare', '第二幅前的基态光抽运', 0.1 * ms, cite('norcia2023', '第 IV 节')),
      unreported('prepare', '第三幅前用 1388 nm 把钟态再泵浦回基态', cite('muniz2025gates', '附录 A、C')),
    ];
  }
}

/** Real-time breakdown of one attempt's cycle, with every stage run one after another. */
export function realCycleTiming(run: MachineRun, attemptIndex = 0): CycleTiming {
  const stages = run.plan.timeline.stages.map((stage): StageTiming => {
    const operations = stageOperations(run, stage.id, attemptIndex);
    return { stageId: stage.id, operations, durationS: operations.reduce((total, step) => total + (step.durationS ?? 0), 0) };
  });
  const byCategory: Record<TimingCategory, number> = { load: 0, image: 0, move: 0, prepare: 0, transfer: 0, gate: 0 };
  let unreportedSteps = 0;
  for (const step of stages.flatMap(stage => stage.operations)) {
    byCategory[step.category] += step.durationS ?? 0;
    if (step.durationS === null) unreportedSteps++;
  }
  return { stages, totalS: stages.reduce((total, stage) => total + stage.durationS, 0), byCategory, unreportedSteps };
}

/** Real time elapsed at a replay frame: earlier stages in full, the current one in proportion. */
export function realElapsedS(timing: CycleTiming, frame: MachineFrame) {
  if (frame.complete) return timing.totalS;
  return timing.stages.slice(0, frame.stageIndex).reduce((total, stage) => total + stage.durationS, 0)
    + frame.stageProgress * timing.stages[frame.stageIndex].durationS;
}

/**
 * Serial time for every attempt in the batch. Attempts without their own record (the standard protocol)
 * reuse the first attempt's moves, so their move time is approximate.
 */
export function batchRealDurationS(run: MachineRun) {
  let total = 0;
  for (let index = 0; index < run.attempts.length; index++) total += realCycleTiming(run, index).totalS;
  return total;
}
