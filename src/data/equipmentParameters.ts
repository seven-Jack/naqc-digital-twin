/**
 * Published parameters of each device on the Atom Computing ¹⁷¹Yb platform, with the paper and section they
 * come from. `relation` separates the gate experiment the replay follows, the earlier papers it cites for
 * its apparatus, and later zoned configurations of the same platform. All values are reported figures.
 */
import type { EquipmentId } from './machineEquipment';

const papers = {
  gates: { label: 'Muniz 等 · PRX Quantum 6, 020334', url: 'https://doi.org/10.1103/PRXQuantum.6.020334', relation: '门实验' },
  midcircuit: { label: 'Norcia 等 · PRX 13, 041034', url: 'https://doi.org/10.1103/PhysRevX.13.041034', relation: '门实验引用的本装置论文' },
  assembly: { label: 'Norcia 等 · PRX Quantum 5, 030316', url: 'https://doi.org/10.1103/PRXQuantum.5.030316', relation: '门实验引用的本装置论文' },
  ancilla: { label: 'Muniz 等 · PRX 15, 041040', url: 'https://doi.org/10.1103/v7ny-fg31', relation: '同平台分区装置' },
} as const;

export type ParameterSource = keyof typeof papers;
export const parameterSources = papers;

export interface EquipmentParameter {
  readonly name: string;
  readonly value: string;
  readonly source: ParameterSource;
  readonly section: string;
}

export const equipmentParameters: Record<EquipmentId, readonly EquipmentParameter[]> = {
  table: [
    { name: '公开资料', value: '论文未给出光学平台尺寸、隔振和布局', source: 'gates', section: '附录 A' },
  ],
  source: [
    { name: '两级磁光阱', value: '预冷原子束装入 399 nm ¹P₁ 与 556 nm ³P₁ 两级 MOT', source: 'midcircuit', section: '附录 A' },
    { name: '磁光阱装载', value: '核壳 MOT 约 1.5×10⁶ 原子/s，约 80 ms 填满储备阵列，可与科学区操作重叠', source: 'assembly', section: '附录 A' },
    { name: '竖直输运', value: '532 nm 移动晶格 100 ms 送 30 cm，典型输运存活 70%', source: 'assembly', section: '附录 B' },
    { name: '晶格交接', value: '光镊 1 ms 内加深到 250 µK，晶格再用 1 ms 关闭', source: 'assembly', section: '附录 B' },
    { name: '早期装载', value: '宽线 MOT 典型装载 200 ms', source: 'midcircuit', section: '第 V 节' },
    { name: '分区装置', value: 'MOT 与电路并行；晶格输运 120 ms 送 300 mm，交接 10 ms', source: 'ancilla', section: '附录 D' },
  ],
  slm: [
    { name: '两套固定阵列', value: '储备阱 483 nm、科学阱 460 nm，各 84 个阱位', source: 'gates', section: '附录 A' },
    { name: '径向阱频', value: '储备阱 110 kHz，科学阱 50 kHz', source: 'gates', section: '附录 A' },
    { name: '阵列间交接', value: '一路功率线性降、一路线性升，2 ms', source: 'gates', section: '附录 A' },
    { name: '单原子制备', value: '储备阱装载后，用光致碰撞和光抽运得到单个原子', source: 'gates', section: '附录 A' },
    { name: '光致碰撞时长', value: '与 10 ms 的储备阵列平移同时进行，每阱留下 0 或 1 个原子的概率约各半', source: 'assembly', section: '附录 B、C' },
    { name: '魔幻条件', value: '483 nm 对 ¹S₀↔³P₁ 成像，460 nm 对 ¹S₀↔³P₀ 钟跃迁', source: 'gates', section: '第 II 节' },
  ],
  aod: [
    { name: '搬运光镊', value: '一对正交 AOD 产生单束 483 nm 光镊', source: 'gates', section: '附录 A' },
    { name: '光镊交接', value: '搬运光镊深度在 0.4 ms 内升降', source: 'ancilla', section: '附录 A' },
    { name: '移动速度', value: '每次交接 1 ms，每个阱距 1 ms（尚未优化）', source: 'midcircuit', section: '第 IV 节' },
    { name: '实时编译延迟', value: '典型电路低于 10 ms', source: 'ancilla', section: '附录 B' },
    { name: '千位阵列重排', value: '1,225 个位点的典型重排约 150 ms', source: 'assembly', section: '附录 D' },
  ],
  vacuum: [
    { name: '两区真空', value: 'MOT 腔与科学腔经差分抽气管相连，原子由 532 nm 晶格竖直送入 30 cm', source: 'midcircuit', section: '附录 A' },
    { name: '静态磁场', value: '序列中不切换磁场，MOT 梯度约 18 G/cm 与科学区偏置场同时保持', source: 'midcircuit', section: '附录 A' },
    { name: '真空寿命', value: '背景气体限制约 30 s', source: 'midcircuit', section: '附录 B' },
    { name: '阱中基态寿命', value: '至少 5 s', source: 'gates', section: '附录 C' },
    { name: '投送物镜', value: 'NA 0.65，视场 0.5 mm', source: 'gates', section: '附录 A' },
    { name: '偏置磁场', value: '518 G，沿 x 方向', source: 'gates', section: '图 1' },
  ],
  array: [
    { name: '阵列', value: '12 行 × 7 列，共 84 个阱位', source: 'gates', section: '附录 A' },
    { name: '交互行', value: '阱心间距 3 µm，与其余各行相隔 6 µm', source: 'gates', section: '附录 A' },
    { name: '两对原子', value: '同时做两对 CZ 时，两对相隔 12 µm', source: 'gates', section: '附录 A' },
    { name: '平台规模', value: '1,225 个位点，每位点约 99% 占据', source: 'assembly', section: '摘要' },
  ],
  gate: [
    { name: '钟光 578 nm', value: '沿 x，椭圆束腰 400 µm × 35 µm，Rabi 3–15 kHz', source: 'gates', section: '附录 C' },
    { name: '紫外 301.9 nm', value: '沿 x，近圆束腰 18 µm，σ⁻ 偏振，|65 ³S₁, F = 3/2, m_F = −3/2⟩', source: 'gates', section: '附录 D' },
    { name: '里德堡性能', value: 'Ω/2π 可达 15 MHz 以上，U/h = 160 MHz，寿命 65(3) µs，T₂* = 3.4(2) µs', source: 'gates', section: '第 IV 节、附录 D' },
    { name: '局域拉曼光', value: '1/e² 半径 1.2 µm，相对 ³P₁ F = 1/2 红失谐 5 GHz，Ω/2π ≈ 7 kHz', source: 'gates', section: '附录 B' },
    { name: '灰色黏团', value: 'π 偏振光束腰 150 µm，失谐 +2.5 MHz，4 ms 后 n̄ = 0.25(10)', source: 'gates', section: '附录 A' },
  ],
  imaging: [
    { name: '态选择成像', value: '556 nm 单束沿 x，束腰 1.2 mm × 40 µm，σ⁺ 选 |1⟩、σ⁻ 选 |0⟩，曝光 5 ms', source: 'gates', section: '附录 A' },
    { name: '读出性能', value: '典型误判低于 0.2%，丢失低于 0.5%', source: 'gates', section: '附录 A' },
    { name: '光子数与读出', value: '亮原子约 30 个光子；相机读出 21 ms，每幅共 26 ms', source: 'midcircuit', section: '第 II 节、附录 B' },
    { name: '收集物镜', value: '与投送物镜相似，只收集 556 nm 散射光', source: 'gates', section: '附录 A' },
    { name: '门后图像', value: '共三幅：直接成像、光抽运后成像、钟态再泵浦后成像', source: 'gates', section: '附录 A' },
  ],
};
