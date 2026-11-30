/**
 * Milestones of the Atom Computing ¹⁷¹Yb nuclear-spin platform that the machine replay follows.
 * Each entry keeps its evidence kind so peer-reviewed results, preprints and announcements stay apart.
 */
export type MilestoneKind = '期刊论文' | '预印本' | '公司公告' | '官方博客';

export interface PlatformMilestone {
  readonly date: string;
  readonly title: string;
  readonly figure: string;
  readonly detail: string;
  readonly kind: MilestoneKind;
  readonly source: { readonly label: string; readonly url: string };
}

export const atomComputingMilestones: readonly PlatformMilestone[] = [
  {
    date: '2023-10', title: '千位点阵列', figure: '1,225 个阵列位点 · 装入 1,180 个量子比特',
    detail: '下一代平台的原子阵列。公司称这是通用门型系统首次超过 1,000 个量子比特。', kind: '公司公告',
    source: { label: 'Atom Computing 新闻稿 · The Quantum Insider 转载', url: 'https://thequantuminsider.com/2023/10/24/quantum-startup-atom-computing-first-to-exceed-1000-qubits/' },
  },
  {
    date: '2023-11', title: '中途测量与补位', figure: '窄线无损成像 · 数据比特以光移避开成像光',
    detail: '用 ³P₁ 窄线成像做态选择、位点选择的无损探测。局域光移让其余比特避开成像光，再按结果补充丢失的辅助比特。', kind: '期刊论文',
    source: { label: 'Norcia 等 · PRX 13, 041034', url: 'https://doi.org/10.1103/PhysRevX.13.041034' },
  },
  {
    date: '2024-07', title: '腔增强晶格迭代装配', figure: '1,225 个位点 · 每位点约 99% 占据',
    detail: '储备区反复装载并经腔增强光晶格成像，近乎确定地填满目标阵列。', kind: '期刊论文',
    source: { label: 'Norcia 等 · PRX Quantum 5, 030316', url: 'https://doi.org/10.1103/PRXQuantum.5.030316' },
  },
  {
    date: '2024-11', title: '容错逻辑计算', figure: '256 个原子 · 24 个逻辑比特纠缠',
    detail: '与 Microsoft 合作，把主要误差转换为可成像检测的原子丢失。48 个原子编码的 24 个逻辑比特完成纠缠，平均纠正 1.8 个丢失原子；Bernstein–Vazirani 算法在 112 个原子上用到 28 个逻辑比特。', kind: '预印本',
    source: { label: 'Reichardt 等 · arXiv:2411.11822', url: 'https://arxiv.org/abs/2411.11822' },
  },
  {
    date: '2025-05', title: '高保真通用门', figure: 'CZ 99.72(3)% · 单比特 99.963(2)%',
    detail: '钟态转存加里德堡激发的 CZ，本页门操作、脉冲模型和误差预算都以此为依据。', kind: '期刊论文',
    source: { label: 'Muniz 等 · PRX Quantum 6, 020334', url: 'https://doi.org/10.1103/PRXQuantum.6.020334' },
  },
  {
    date: '2025-12', title: '辅助比特重复使用', figure: '重复码 41 轮综合征提取',
    detail: '分区阵列中测量、重置并按需替换部分原子，其余原子保持相干。还演示了在电路中途经磁光阱补充新原子。', kind: '期刊论文',
    source: { label: 'Muniz 等 · PRX 15, 041040', url: 'https://doi.org/10.1103/v7ny-fg31' },
  },
  {
    date: '2026-06', title: '环面码纠错', figure: '最多 90 轮 · [[16,1,(4,3)]] 与 [[32,1,(6,4)]]',
    detail: '中途测量、替换丢失比特并补装储备区，逻辑信息经多轮补装仍可保留；8 轮以内较大码距的逻辑错误率更低。', kind: '预印本',
    source: { label: 'Atom Computing 等 · arXiv:2606.04079', url: 'https://arxiv.org/abs/2606.04079' },
  },
  {
    date: '2027 初（计划）', title: 'Magne', figure: '1,200 个以上物理比特 · Level 2',
    detail: '与 Microsoft 合建、由丹麦 QuNorth 运营的逻辑比特机器，2025 年 7 月宣布。公开报道称约 50 个逻辑比特。', kind: '官方博客',
    source: { label: 'Microsoft Quantum 博客 · 2026-08-03', url: 'https://quantum.microsoft.com/en-us/insights/blogs/from-research-to-product-engineering-logical-qubit-demonstrations-shaping-microsoft-utility-scale-quantum-software-platform' },
  },
];
