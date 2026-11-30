import type { MachineGate } from '../physics/quantumComputer';
import type { MachineStage } from '../data/machineProfile';
import { munizEvidence } from '../data/hardwareEvidence';

// Muniz et al., Fig. 3a. Each pulse takes an equal share of the replay clock; the traces in the gate
// panel map that share onto the pulse's own duration (src/physics/munizGateDynamics.ts).
const sequences = {
  H: ['raman'],
  CZ: ['clock-shelve', 'rydberg', 'clock-return'],
} as const;

export type GatePulse = typeof sequences[keyof typeof sequences][number];

export const pulseDetails = {
  raman: {
    label: '局域拉曼旋转', light: '双光子 Raman', transition: '|0⟩ ↔ |1⟩',
    description: '两束局域光经虚能级耦合 ¹S₀ 的两个核自旋态，双光子 Rabi 频率约 2π × 7 kHz。一次拉曼 X(π/2) 旋转配合前后的虚拟 Z(π/2) 旋转实现 H 门。虚拟 Z 只更新后续脉冲的相位，不占用时间。',
  },
  'clock-shelve': {
    label: '钟跃迁转存', light: `${munizEvidence.shelvingNm} nm`, transition: '|1⟩ → |c⟩',
    description: '对参与的两个比特同时施加 578 nm 钟光。Blackman 整形的 Y(π/2) → X(π) → Y(π/2) 复合脉冲共 260 µs，把 |1⟩ 转入亚稳钟态 |c⟩，|0⟩ 留在基态。中段 X(π) 期间 Bloch 矢量沿转轴，布居停在 1/2。复合脉冲对面积误差只有四阶响应。',
  },
  rydberg: {
    label: '里德堡激发与阻塞', light: `${munizEvidence.rydbergNm} nm`, transition: '|c⟩ ↔ |r⟩',
    description: '136 ns 的方波紫外脉冲耦合 |c⟩ 和 |r⟩，相位按 A cos(ωt − θ) 调制。|0c⟩ 经 |0r⟩ 绕一圈回到原态。阻塞使 |cc⟩ 主要耦合到对称单激发态 |W⟩，并多积累约 π 的条件相位。',
  },
  'clock-return': {
    label: '钟跃迁返回', light: `${munizEvidence.shelvingNm} nm`, transition: '|c⟩ → |1⟩',
    description: '第二个 260 µs 复合钟脉冲将 |c⟩ 送回 |1⟩。用虚拟 Z 旋转补偿单比特相位后，CZ 使 |11⟩ 变为 −|11⟩，其余三个计算基分量的系数保持原值。',
  },
} as const satisfies Record<GatePulse, { label: string; light: string; transition: string; description: string }>;

export function gatePulses(gate: MachineGate['name']) {
  return sequences[gate];
}

/** Active pulse and its own progress on [0, 1] at a given progress through the whole gate. */
export function pulseProgress(gate: MachineGate['name'], gateProgress: number) {
  const pulses = gatePulses(gate);
  const position = Math.max(0, Math.min(1, gateProgress)) * pulses.length;
  const index = Math.min(pulses.length - 1, Math.floor(position));
  return { pulse: pulses[index] as GatePulse, index, progress: Math.min(1, position - index) };
}

export function pulseAt(gate: MachineGate['name'], gateProgress: number) {
  return pulseProgress(gate, gateProgress).pulse;
}

/** Inclusive whole-millisecond interval on the existing, half-open machine timeline. */
export function gateClip(stage: MachineStage, gateCount: number, gateIndex: number, stepIndex = 0, stepCount = 1) {
  const intervals = gateCount * stepCount;
  const position = gateIndex * stepCount + stepIndex;
  const boundary = (i: number) => stage.startMs + Math.ceil(stage.durationMs * i / intervals);
  return { startMs: boundary(position), endMs: boundary(position + 1) - 1 };
}
