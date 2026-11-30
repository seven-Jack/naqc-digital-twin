import { type CSSProperties } from 'react';
import { Timer } from 'lucide-react';
import {
  timingCategories, timingSources, type CycleTiming, type TimedOperation, type TimingCategory, type TimingCitation,
  type TimingKind, type TimingSourceId,
} from '../physics/machineRealTiming';
import type { MachineFrame, MachineRun } from '../physics/quantumComputer';
import { formatDuration } from './gatePulseTraces';
import './real-timing.css';

export const categoryLabels: Record<TimingCategory, string> = {
  load: '装载', image: '成像', move: '搬运', prepare: '冷却与抽运', transfer: '阱间交接', gate: '量子门',
};

const kindLabels: Record<TimingKind, string> = { reported: '论文值', derived: '推算', unreported: '未报告', skipped: '跳过' };

const shortSource: Record<TimingSourceId, string> = {
  norcia2023: 'Norcia 2023', norcia2024: 'Norcia 2024', muniz2025gates: 'Muniz 2025 门实验',
  muniz2025ancilla: 'Muniz 2025 复用', toric2026: '环面码 2026',
};

/** Milliseconds with one decimal, for clocks and totals. */
export const realMs = (seconds: number) => `${(seconds * 1e3).toFixed(1)} ms`;
const duration = (seconds: number | null) => seconds === null ? '—' : seconds === 0 ? '0' : formatDuration(seconds);
const share = (value: number) => `${(value * 100).toFixed(value < 0.01 ? 2 : 1)}%`;
const batchTime = (seconds: number) => seconds < 120 ? `${seconds.toFixed(0)} s` : `${(seconds / 60).toFixed(1)} min`;

function Citation({ citation }: { citation: TimingCitation }) {
  const source = timingSources[citation.source];
  return <a href={source.url} target="_blank" rel="noreferrer" title={`${source.label} · ${source.relation}`}>
    {shortSource[citation.source]} · {citation.section}
  </a>;
}

function Operation({ step }: { step: TimedOperation }) {
  return <li data-kind={step.kind} data-category={step.category}>
    <span className="md-rt-op">{step.label}</span>
    <code>{duration(step.durationS)}</code>
    <small><em>{kindLabels[step.kind]}</em>{step.citations.map(citation =>
      <Citation key={citation.source + citation.section} citation={citation} />)}</small>
  </li>;
}

const notes: readonly { text: string; citations: readonly TimingCitation[] }[] = [
  { text: 'Norcia 2023 的宽线磁光阱典型装载 200 ms。Norcia 2024 改用核壳磁光阱，约 80 ms 即可填满储备阵列，并可与科学区的其他操作重叠。本页按 80 ms 串行计入。',
    citations: [{ source: 'norcia2023', section: '第 V 节' }, { source: 'norcia2024', section: '附录 A' }] },
  { text: '1,225 个位点的阵列重排典型约 150 ms，时长随搬运次数和距离变化。本页的寄存器只有 2–3 个比特。',
    citations: [{ source: 'norcia2024', section: '附录 D' }] },
  { text: '辅助比特复用实验让磁光阱与电路并行运行。中途补装除磁光阱外约需 300 ms，其中晶格输运 120 ms。',
    citations: [{ source: 'muniz2025ancilla', section: '第 VI 节、附录 D' }] },
  { text: '环面码实验把磁光阱与输运压到约 60 ms，放在 80–150 ms 的综合征提取电路期间。一次中途测量块 33.7 ms，含两幅 12.6 ms 的图像（曝光 5 ms、缓冲 1.3 ms、冷却 6 ms、光抽运 0.3 ms）。补装平均约 90 ms，含约 20 ms 缓冲。',
    citations: [{ source: 'toric2026', section: '扩展数据图 S1、补充材料 SI' }] },
];

/** The replay's cycle at the durations reported for this platform, synced to the replay position. */
export function RealTimingPanel({ run, frame, timing, elapsedS, batchS, seek }: {
  run: MachineRun;
  frame: MachineFrame;
  timing: CycleTiming;
  elapsedS: number;
  /** Serial time for the whole batch. */
  batchS: number;
  seek: (timeMs: number) => void;
}) {
  const { stages } = run.plan.timeline;
  const gatesS = timing.byCategory.gate;
  const gateStage = stages.find(stage => stage.id === 'gates')!;
  const cursor = timing.totalS > 0 ? Math.min(1, elapsedS / timing.totalS) : 0;
  const segments = timing.stages.flatMap((stage, stageIndex) => stage.operations
    .filter(step => (step.durationS ?? 0) > 0)
    .map((step, index) => ({ step, stageIndex, first: index === 0, key: `${stage.stageId}-${index}` })));
  const stripLabel = `本次尝试的真实时序，共 ${realMs(timing.totalS)}：${timingCategories
    .filter(category => timing.byCategory[category] > 0)
    .map(category => `${categoryLabels[category]} ${share(timing.byCategory[category] / timing.totalS)}`).join('，')}`;
  return <section id="machine/timing" tabIndex={-1} className="md-panel md-real-timing" aria-labelledby="real-timing-heading"
    data-testid="real-timing" data-total-ms={(timing.totalS * 1e3).toFixed(3)}>
    <div className="md-panel-header">
      <h2 id="real-timing-heading"><Timer size={16} strokeWidth={1.7} />真实时序</h2>
      <span className="md-panel-hint">第 {frame.attemptIndex + 1} 次尝试 · 各步串行</span>
    </div>
    <div className="md-rt-body">
      <p className="md-rt-lede">回放为便于观看，给量子门分配了 {share(gateStage.durationMs / run.durationMs)} 的演示时间。
        按同一平台论文报告的时长，这次尝试约 {realMs(timing.totalS)}，量子门只占 {share(gatesS / timing.totalS)}，大部分时间用于装载原子和成像。</p>
      <dl className="md-rt-summary">
        <div><dt>本次真实时长</dt><dd data-testid="real-timing-total">{realMs(timing.totalS)}</dd>
          <small>{timing.unreportedSteps ? `${timing.unreportedSteps} 步未报告时长，按 0 计` : '各步均有时长'}</small></div>
        <div><dt>回放位置</dt><dd data-testid="real-timing-elapsed">{realMs(elapsedS)}</dd>
          <small>演示 {(frame.elapsedMs / 1000).toFixed(1)} s · {frame.stage.label}</small></div>
        <div><dt>量子门</dt><dd>{duration(gatesS)}</dd><small>占本次 {share(gatesS / timing.totalS)}</small></div>
        <div><dt>整批串行估计</dt><dd data-testid="real-timing-batch">{batchTime(batchS)}</dd>
          <small>{run.attempts.length} 次尝试，每次重新装载</small></div>
      </dl>
      <div className="md-rt-strip" role="img" aria-label={stripLabel}>
        {segments.map(({ step, stageIndex, first, key }) => <i key={key} data-category={step.category}
          data-stage-start={first || undefined} data-current={stageIndex === frame.stageIndex || undefined}
          style={{ flexGrow: (step.durationS ?? 0) / timing.totalS * 100 } as CSSProperties} />)}
        <b className="md-rt-cursor" aria-hidden="true" style={{ left: `${cursor * 100}%` }} />
      </div>
      <ul className="md-rt-legend" aria-label="按类别的耗时">
        {timingCategories.map(category => <li key={category} data-category={category}>
          <i aria-hidden="true" /><span>{categoryLabels[category]}</span>
          <b>{share(timing.byCategory[category] / timing.totalS)}</b><small>{duration(timing.byCategory[category])}</small>
        </li>)}
      </ul>
      <ol className="md-rt-stages" aria-label="各阶段操作与依据"
        style={{ '--rt-columns': timing.stages.length % 4 === 0 ? 4 : 3 } as CSSProperties}>
        {timing.stages.map((stage, index) => {
          const replay = stages[index];
          const current = index === frame.stageIndex;
          return <li key={stage.stageId} data-stage-id={stage.stageId} aria-current={current ? 'step' : undefined}>
            <button type="button" onClick={() => seek(replay.startMs)} title="在回放中跳到这一阶段">
              <span>{String(index + 1).padStart(2, '0')}</span><b>{replay.label}</b>
              <code>{duration(stage.durationS)}</code><small>演示 {(replay.durationMs / 1000).toFixed(2)} s</small>
            </button>
            <ul>{stage.operations.map((step, stepIndex) => <Operation key={stepIndex} step={step} />)}</ul>
          </li>;
        })}
      </ol>
      <section className="md-rt-notes" aria-labelledby="real-timing-notes">
        <h3 id="real-timing-notes">同平台其他实验的时序</h3>
        <ul>{notes.map(note => <li key={note.text}>{note.text}
          {note.citations.map(citation => <Citation key={citation.source + citation.section} citation={citation} />)}</li>)}</ul>
      </section>
      <p className="md-rt-footnote">「论文值」为所引章节给出的时长，「推算」由论文数值乘以本次的搬运或门数，「未报告」的步骤按 0 计。
        门实验附录 A 指出装置的主要部分见 Norcia 2023 与 2024，因此装载、成像与搬运按这两篇取值，搬运编译延迟取自同平台后来的分区装置。
        各门的脉冲细节见<a href="#machine/gates">门操作</a>。</p>
    </div>
  </section>;
}
