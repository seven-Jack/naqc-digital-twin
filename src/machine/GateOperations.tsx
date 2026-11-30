import { useState } from 'react';
import { ExternalLink, Pause, Play, Zap } from 'lucide-react';
import { PlaybackSpeed } from '../components/PlaybackSpeed';
import { machineFrame, type MachineFrame, type MachineGate, type MachineRun } from '../physics/quantumComputer';
import {
  clockCompositeDurationS, clockEnvelope, clockPeakRabiHz, MUNIZ_GATE_PAPER, munizClockPublished, munizModelRydberg,
  munizRamanPublished, munizRydbergPublished,
} from '../physics/munizGateDynamics';
import { openEquipment } from '../scene/equipmentNavigation';
import { gateClip, gatePulses, pulseDetails, pulseProgress, type GatePulse } from '../scene/gateSequence';
import { GatePulseTrace } from './GatePulseTrace';
import { czSummary, formatDuration, formatSigned, pulseDurationS, pulseTrace, type CzInput, type HInput } from './gatePulseTraces';
import './gate-operations.css';

const gatePaper = 'https://harvest.aps.org/v2/journals/articles/10.1103/PRXQuantum.6.020334/fulltext';

const pulseAccent: Record<GatePulse, string> = {
  raman: 'var(--gate-rose)', 'clock-shelve': 'var(--gate-gold)', rydberg: 'var(--gate-violet)', 'clock-return': 'var(--gate-gold)',
};

export interface GatePlayback {
  run: MachineRun;
  frame: MachineFrame;
  playing: boolean;
  speed: number;
  setSpeed: (speed: number) => void;
  seek: (time: number) => void;
  playRange: (start: number, end: number) => void;
  pause: () => void;
}

function GateLevels({ gate, pulse }: { gate: MachineGate['name']; pulse: GatePulse | null }) {
  const cz = gate === 'CZ';
  const clock = pulse === 'clock-shelve' || pulse === 'clock-return';
  const returning = pulse === 'clock-return';
  return <figure className="gate-levels">
    <figcaption><b>¹⁷¹Yb 能级</b><span>间距示意</span></figcaption>
    <svg viewBox="0 0 340 169" role="img"
      aria-label={`${gate} 门能级示意，${pulse ? pulseDetails[pulse].label + '，' + pulseDetails[pulse].transition : '计划耦合通道'}`}>
      <g className="gate-level-lines">
        <path d="M20 133h72 M153 133h65" />
        <text x="20" y="154">|0⟩ · ¹S₀</text><text x="228" y="138">|1⟩ · ¹S₀</text>
        {cz && <><path d="M153 77h65 M153 18h65" />
          <text x="228" y="82">|c⟩ · ³P₀</text><text x="228" y="23">|r⟩ · 65 ³S₁</text></>}
      </g>
      {cz ? <>
        <g className="gate-coupling" data-tone="gold" data-lit={clock || undefined}>
          <text x="139" y="110" textAnchor="end">{pulseDetails['clock-shelve'].light}</text>
          <path d="M185 82v46" />
          <path d={returning ? 'M181 123l4 5 4-5' : 'M181 87l4-5 4 5'} />
        </g>
        <g className="gate-coupling" data-tone="violet" data-lit={pulse === 'rydberg' || undefined}>
          <text x="139" y="52" textAnchor="end">{pulseDetails.rydberg.light}</text>
          <path d="M185 23v49 M181 28l4-5 4 5 M181 67l4 5 4-5" />
        </g>
      </> : <g>
        <g className="gate-level-lines">
          <path d="M78 30h93" /><text x="182" y="35">³P₁ · F = ½</text>
          <path strokeDasharray="3 4" d="M78 67h93" /><text x="182" y="71">虚能级</text>
          <text className="gate-detuning" x="182" y="54">红失谐 5 GHz</text>
        </g>
        <g className="gate-coupling" data-tone="rose" data-lit={pulse === 'raman' || undefined}>
          <path d="M58 128L108 73 M101 74l7-1-1 7 M140 73l45 55 M178 126l7 2-1-7" />
          <text x="121" y="113" textAnchor="middle">Raman</text>
        </g>
      </g>}
    </svg>
  </figure>;
}

const czBranches = {
  '00': { shelved: '|00⟩', uv: '|00⟩ 保持在基态', output: '|00⟩' },
  '01': { shelved: '|0c⟩', uv: '|0c⟩ ↔ |0r⟩', output: '|01⟩' },
  '10': { shelved: '|c0⟩', uv: '|c0⟩ ↔ |r0⟩', output: '|10⟩' },
  '11': { shelved: '|cc⟩', uv: '|cc⟩ ↔ (|cr⟩ + |rc⟩)/√2', output: '−|11⟩' },
} as const;

function BasisBranch({ pulse, bits, onChange }: { pulse: GatePulse | null; bits: CzInput; onChange: (bits: CzInput) => void }) {
  const branch = czBranches[bits];
  let caption = '理想 CZ 输出', mapping = `|${bits}⟩ → ${branch.output}`;
  if (pulse === 'clock-shelve') {
    caption = '首个钟脉冲';
    mapping = `|${bits}⟩ → ${branch.shelved}`;
  } else if (pulse === 'rydberg') {
    caption = '紫外耦合';
    mapping = branch.uv;
  } else if (pulse === 'clock-return') {
    caption = '返回并补偿单比特相位后';
    mapping = branch.output;
  }
  return <div className="gate-branch">
    <label>理想输入分量<select value={bits} onChange={event => onChange(event.currentTarget.value as CzInput)}>
      {Object.keys(czBranches).sort().map(input => <option key={input} value={input}>|{input}⟩</option>)}
    </select></label>
    <output aria-label="选定分量的理想演化"><small>{caption}</small><b>{mapping}</b></output>
  </div>;
}

/** Small drive icon drawn from the pulse model: three Blackman elements or a square pulse. */
function waveformPath(pulse: GatePulse) {
  if (pulse === 'rydberg' || pulse === 'raman') return 'M1 12h6V2h36v10h6';
  const points = Array.from({ length: 49 }, (_, i) => {
    const t = i / 48;
    return `${(1 + t * 48).toFixed(1)},${(12 - 10 * clockEnvelope(t * clockCompositeDurationS).envelope).toFixed(2)}`;
  });
  return `M${points.join(' L')}`;
}

const superscripts: Record<string, string> = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };

/** Two significant figures, e.g. 1.5 × 10⁶. */
function formatFactor(value: number) {
  if (value < 1000) return value.toFixed(0);
  const exponent = Math.floor(Math.log10(value));
  const mantissa = value / 10 ** exponent;
  return `${mantissa.toFixed(1)} × 10${String(exponent).split('').map(digit => superscripts[digit]).join('')}`;
}

function TimeScale({ pulse, replayMs, speed }: { pulse: GatePulse; replayMs: number; speed: number }) {
  const durationS = pulseDurationS(pulse);
  const wallS = replayMs / 1000 / speed;
  return <p className="gate-timescale" data-testid="gate-timescale">
    实际脉冲 <b>{formatDuration(durationS)}</b> · 本步回放 <b>{wallS >= 1 ? `${wallS.toFixed(2)} s` : `${(wallS * 1000).toFixed(0)} ms`}</b>
    （{speed}×）· 放慢约 <b>{formatFactor(wallS / durationS)}</b> 倍
  </p>;
}

function CzSummary() {
  const summary = czSummary();
  return <p className="gate-summary" data-testid="gate-cz-summary">
    整门模型：纠缠相位 φ₁₁ − 2φ₀₁ = <b>{summary.entanglingPhaseRad.toFixed(3)} rad</b>
    （π {summary.entanglingPhaseRad < Math.PI ? '−' : '+'} {Math.abs(Math.PI - summary.entanglingPhaseRad).toFixed(3)}）·
    理想幺正保真度 <b>{(summary.fidelity * 100).toFixed(3)}%</b> · 里德堡衰减估计 <b>{(summary.decayLossPerPair * 100).toFixed(3)}%</b>/对
    （论文 {(munizRydbergPublished.decayLossPerPair * 100).toFixed(3)}%）· <a href="#machine/error-budget">按论文输入的逐项误差预算</a>
  </p>;
}

const mhz = (hz: number) => `${Number((hz / 1e6).toPrecision(4))} MHz`;

function PulseParameters({ gate }: { gate: MachineGate['name'] }) {
  const published = munizRydbergPublished;
  const model = munizModelRydberg;
  const rows: [string, string, string][] = gate === 'CZ' ? [
    ['紫外 Ω/2π', '未单列，可达 15 MHz 以上', `${mhz(model.rabiHz)}（求解）`],
    ['相位幅度 A', `${published.amplitudeRad} rad`, `${model.amplitudeRad.toFixed(3)} rad（求解）`],
    ['调制 ω/2π', mhz(published.modulationHz), mhz(model.modulationHz)],
    ['相位偏置 θ', `${formatSigned(published.phaseOffsetRad)} rad`, `${formatSigned(model.phaseOffsetRad, 3)} rad（求解）`],
    ['失谐 Δ/2π', `${formatSigned(published.detuningHz / 1e3)} kHz`, '0（模型不含光移）'],
    ['脉冲长度 T', formatDuration(published.durationS), formatDuration(model.durationS)],
    ['阻塞 U/h', mhz(published.interactionHz), mhz(model.interactionHz)],
    ['钟光 X(π)', `Blackman ${formatDuration(munizClockPublished.piDurationS)}`, `峰值 Ω/2π ${(clockPeakRabiHz / 1e3).toFixed(2)} kHz（推算）`],
    ['复合钟脉冲', `YXY ${formatDuration(munizClockPublished.compositeDurationS)}`, '65 + 130 + 65 µs（等峰值推定）'],
  ] : [
    ['双光子 Ω/2π', `约 ${munizRamanPublished.rabiHz / 1e3} kHz`, `${munizRamanPublished.rabiHz / 1e3} kHz`],
    ['单光子失谐', `${formatSigned(munizRamanPublished.singlePhotonDetuningHz / 1e9)} GHz（³P₁ F = ½）`, '不显式建模'],
    ['X(π/2) 时长', '未刊载', `${formatDuration(pulseDurationS('raman'))}（方波推算）`],
    ['裸比特频率', `${munizRamanPublished.qubitFrequencyHz / 1e3} kHz`, '旋转坐标系中消去'],
  ];
  return <details className="gate-params">
    <summary>脉冲参数：刊载值与本页模型</summary>
    <table>
      <thead><tr><th scope="col">参数</th><th scope="col">Muniz 等刊载</th><th scope="col">本页模型</th></tr></thead>
      <tbody>{rows.map(([name, paper, page]) => <tr key={name}><th scope="row">{name}</th><td>{paper}</td><td>{page}</td></tr>)}</tbody>
    </table>
    <p>{gate === 'CZ'
      ? '刊载值来自装置上的原位标定。论文说明其简化幺正模拟不含激光上升沿、衰减与退相干，不能直接给出实验最优参数。按附录 E 的哈密顿量直接代入刊载值，扫描 Ω 的最佳保真度为 96.9%。曲线因此保留刊载的 T、ω 和 U，令 Δ = 0，再求解 Ω、A、θ。钟光按共振二能级计算，未计入运动边带与激光噪声。'
      : 'Raman 脉冲形状未刊载，本页按方波和 Ω/2π = 7 kHz 推算时长。虚拟 Z 旋转通过更新后续脉冲相位实现，不占用时间。'}
      {' '}<a href={MUNIZ_GATE_PAPER.url} target="_blank" rel="noreferrer">{MUNIZ_GATE_PAPER.label}<ExternalLink size={11} aria-hidden="true" /></a>
    </p>
  </details>;
}

export function GateOperations({ run, frame, playing, speed, setSpeed, seek, playRange, pause, compact = false, onCue }:
  GatePlayback & { compact?: boolean; onCue?: () => void }) {
  const [czInput, setCzInput] = useState<CzInput>('11');
  const [hInput, setHInput] = useState<HInput>('0');
  const stage = run.plan.timeline.stages.find(item => item.id === 'gates');
  if (!stage) return null;
  const gates = run.circuit.gates;
  const inStage = frame.stage.id === 'gates';
  const skipped = inStage && (frame.stageSkipped || frame.gateIndex === null);
  const preferred = Math.max(0, gates.findIndex(gate => gate.name === 'CZ'));
  const index = inStage ? frame.gateIndex ?? Math.min(gates.length - 1, Math.floor(frame.stageProgress * gates.length)) : preferred;
  const gate = gates[index];
  const steps = gatePulses(gate.name);
  const clip = gateClip(stage, gates.length, index);
  const progress = frame.gateProgress ?? 0;
  const current = inStage && !skipped ? pulseProgress(gate.name, progress) : null;
  const active = current?.pulse ?? null;
  const focus: GatePulse = active ?? (gate.name === 'CZ' ? 'rydberg' : 'raman');
  const focusIndex = (steps as readonly GatePulse[]).indexOf(focus);
  const focusClip = gateClip(stage, gates.length, index, focusIndex, steps.length);
  const isPlaying = playing && inStage;
  const status = skipped ? '本轮已跳过' : active ? (isPlaying ? '播放中' : '已定位') : '序列预览';
  const details = active ? pulseDetails[active].description : gate.name === 'CZ'
    ? '一对比特在 460 nm 科学阱中依次接受三个脉冲。钟光转移 |1⟩ 分量，紫外光产生条件相位，末次钟光将钟态分量送回计算基。'
    : '这一步对选中的核自旋施加 Hadamard 门。局域拉曼光通过共用物镜投送到目标阱位。';

  function goTo(time: number) {
    onCue?.();
    seek(time);
  }
  function playGate() {
    if (isPlaying) { pause(); return; }
    onCue?.();
    const start = inStage && frame.elapsedMs < clip.endMs ? frame.elapsedMs : clip.startMs;
    if (!inStage) {
      const first = machineFrame(run, start, frame.attemptIndex);
      if (first.gateIndex === null || first.stageSkipped) { seek(start); return; }
    }
    playRange(start, clip.endMs);
  }

  return <section className={compact ? 'gate-workspace gate-compact' : 'gate-workspace md-panel'} id={compact ? undefined : 'machine/gates'}
    tabIndex={compact ? undefined : -1} aria-label={compact ? '设备门操作' : '门操作演示'} data-gate={gate.name}
    data-phase={active ?? undefined} data-skipped={skipped || undefined}>
    <header className="gate-heading">
      <h2><Zap size={17} aria-hidden="true" />门操作</h2><span>{run.circuit.label} · 第 {frame.attemptIndex + 1} 轮 · {status}</span>
    </header>
    <div className="gate-body">
      {!compact && <GateLevels gate={gate.name} pulse={active} />}
      <div className="gate-sequence">
        <div className="gate-toolbar">
          <label>电路中的门<select value={index} onChange={e => goTo(gateClip(stage, gates.length, Number(e.currentTarget.value)).startMs)}>
            {gates.map((item, i) => <option key={i} value={i}>{i + 1} · {item.name}（{item.qubits.map(q => 'q' + q).join('、')}）</option>)}
          </select></label>
          <div className="gate-play">
            <button type="button" disabled={skipped && !isPlaying} onClick={playGate}>
              {isPlaying ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}{isPlaying ? '暂停此门' : '播放此门'}
            </button>
            {!compact && <PlaybackSpeed value={speed} onChange={setSpeed} label="门操作播放速度" />}
          </div>
        </div>
        <div className="gate-steps" role="group" aria-label="门脉冲步骤">{steps.map((step, part) => {
          const detail = pulseDetails[step];
          const selected = active === step;
          const phaseBounds = gateClip(stage, gates.length, index, part, steps.length);
          const fill = active ? Math.max(0, Math.min(1, progress * steps.length - part)) : 0;
          return <button type="button" key={step} data-pulse={step} aria-pressed={selected} disabled={skipped}
            onClick={() => goTo(phaseBounds.startMs)}>
            <span className="gate-step-light"><small>{detail.light}</small>
              <svg viewBox="0 0 50 14" aria-hidden="true"><path d={waveformPath(step)} /></svg>
            </span><b>{detail.label}</b><span>{detail.transition}</span>
            <span className="gate-step-duration">{formatDuration(pulseDurationS(step))}</span>
            <i aria-hidden="true" style={{ transform: `scaleX(${fill})` }} />
          </button>;
        })}</div>
        {!compact && !skipped && gate.name === 'CZ' && <BasisBranch pulse={active} bits={czInput} onChange={setCzInput} />}
        {!compact && !skipped && gate.name === 'H' && <div className="gate-branch">
          <label>理想输入分量<select value={hInput} onChange={event => setHInput(event.currentTarget.value as HInput)}>
            <option value="0">|0⟩</option><option value="1">|1⟩</option>
          </select></label>
          <span>理想 H 输出</span><b>|0⟩ → (|0⟩ + |1⟩)/√2</b><b>|1⟩ → (|0⟩ − |1⟩)/√2</b>
        </div>}
        {!compact && !skipped && <>
          <GatePulseTrace trace={pulseTrace(focus, gate.name === 'CZ' ? czInput : hInput)}
            progress={current ? current.progress : null} accent={pulseAccent[focus]} />
          <TimeScale pulse={focus} replayMs={focusClip.endMs - focusClip.startMs + 1} speed={speed} />
          {gate.name === 'CZ' && <CzSummary />}
        </>}
        <p className="gate-explanation">{skipped ? '本轮未满足执行条件，门脉冲已跳过。' : details}</p>
        {!compact && !skipped && <PulseParameters gate={gate.name} />}
      </div>
    </div>
    <footer><span>{compact ? '点选步骤可暂停定位 · 各步在回放中等长，按钮标出实际脉冲时长'
      : '点选步骤可暂停定位 · 各步在回放中等长，曲线按实际脉冲时长计算'}</span>
      <div className="gate-links">
        {!compact && <button type="button" onClick={() => {
          if (!inStage) goTo(clip.startMs);
          openEquipment(gate.name === 'CZ' ? 'gate' : 'vacuum');
        }}>{gate.name === 'CZ' ? '查看门光设备' : '查看拉曼投送物镜'}</button>}
        <a href={gatePaper + (gate.name === 'CZ' ? '#page=5' : '#page=3')} target="_blank" rel="noreferrer">
        {gate.name === 'CZ' ? '实验图 3a' : '单比特寻址'}<ExternalLink size={12} aria-hidden="true" /></a>
      </div>
    </footer>
  </section>;
}
