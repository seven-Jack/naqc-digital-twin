# 整机数字孪生演示发布执行清单

本页记录网站部署、科研资料归档及同装置实测收件。483/460 nm 为演示光路，正式装置配置待定。[网站交付清单](WHOLE_MACHINE_DELIVERY.md) · [科研项目清单](PROJECT_CHECKLIST.md)

## 整机网站 v0.7.0

| 交付检查 | 回执 |
| --- | --- |
| 真实时序 | 默认 Bell 一次尝试按论文时长串行为 320.8 ms，量子门 627 µs，占 0.20%。演示 7.731 s 对应真实 240.5 ms，4,096 次尝试的整批估计为 21.9 min。每步标明论文值、推算、未报告或跳过，并链接到章节。[验收记录](VALIDATION.md#真实时序与平台资料v070) · [逐项出处](../references/knowledge/atom-computing-cycle-timing.md) |
| 平台资料 | 「真机实验依据」列出同一平台的八个进展节点并标明证据类别，设备详情列出带章节的公开参数。 |
| 构建分块 | three.js 与 React 各成一块，应用分块 224 kB（gzip 86 kB），原单个脚本为 1,003 kB（gzip 297 kB）。 |
| 候选构建 | 合并提交 `87ade44`，标签 `v0.7.0`。285 项单元测试、59 项生产浏览器用例和生产构建通过。[合并记录 #27](https://github.com/seven-Jack/naqc-digital-twin/pull/27) |
| 线上发布 | GitHub Pages 部署运行 `46449725156`。北京时间 2026-11-30 23:24 核对应用版本 0.7.0 及 17/17 个静态文件的 SHA-256，12/12 项公网 Chromium 交互通过。[部署记录](https://github.com/seven-Jack/naqc-digital-twin/actions/runs/46449725156) · [逐文件回执](https://github.com/seven-Jack/naqc-digital-twin/releases/download/v0.7.0/live-static.json) · [线上交互回执](https://github.com/seven-Jack/naqc-digital-twin/releases/download/v0.7.0/browser-acceptance.json) |
| 发布包 | `neutral-atom-digital-twin-v0.7.0.zip` 的 SHA-256 为 `d0e6d33249879c1dcb14fc11beae9fa72b1d2d92a5b49f37014fa78a3dfaa0c0`。[GitHub v0.7.0](https://github.com/seven-Jack/naqc-digital-twin/releases/tag/v0.7.0) |

公网交互在 v0.6.0 的九项之外，新增真实时序的换算与依据、平台进展与真空腔公开参数，以及 390 px 直达真实时序。静态文件由 15 个增至 17 个，是三个脚本分块所致。各步时长来自同一平台不同年份的配置，组合结果不是论文报告的单次周期。Senoo 同装置双曝光 CAL 继续收件，冻结后再开启独立 VAL。[六项科研依赖](WHOLE_MACHINE_DELIVERY.md#正式定量验收仍需六项证据)

## 整机网站 v0.6.0

| 交付检查 | 回执 |
| --- | --- |
| 可调误差输入 | 五个附录 G 输入可拖动，每行按物理标度变化。τ = 20 µs 时衰减 0.258%、合计 0.567%，误差预算模式的 4,096 次 Bell 为 6 次泄漏、13 次丢失，回放位置不变。[验收记录](VALIDATION.md#可调误差输入与窄屏标签v060) |
| 窄屏标签 | 宽度不超过 550 px 时场景标签显示短名，读屏名称保持全称。 |
| 候选构建 | 合并提交 `0007d4f`，标签 `v0.6.0`。276 项单元测试、56 项生产浏览器用例和生产构建通过。[合并记录 #26](https://github.com/seven-Jack/naqc-digital-twin/pull/26) |
| 线上发布 | GitHub Pages 部署运行 `46431208133`。北京时间 2026-11-30 21:44 核对应用版本 0.6.0 及 15/15 个静态文件的 SHA-256，9/9 项公网 Chromium 交互通过。[部署记录](https://github.com/seven-Jack/naqc-digital-twin/actions/runs/46431208133) · [逐文件回执](https://github.com/seven-Jack/naqc-digital-twin/releases/download/v0.6.0/live-static.json) · [线上交互回执](https://github.com/seven-Jack/naqc-digital-twin/releases/download/v0.6.0/browser-acceptance.json) |
| 发布包 | `neutral-atom-digital-twin-v0.6.0.zip` 的 SHA-256 为 `4fed8c3a9d3066016a6090e18580a0192ad8d32f263d87afb0efa39eeae2088b`。[GitHub v0.6.0](https://github.com/seven-Jack/naqc-digital-twin/releases/tag/v0.6.0) |

公网交互在 v0.5.0 的七项之外，新增拖动里德堡寿命重算预算与批次，以及 390 px 短名标签。Senoo 同装置双曝光 CAL 继续收件，冻结后再开启独立 VAL。[六项科研依赖](WHOLE_MACHINE_DELIVERY.md#正式定量验收仍需六项证据)

## 整机网站 v0.5.0

| 交付检查 | 回执 |
| --- | --- |
| CZ 误差预算 | 七项按附录 G 输入重算，两项引用论文。合计 0.388%，泄漏或丢失 0.225%；论文为 0.375% 和 0.211%。独立 scipy 复算与浏览器结果相差小于 2%。[验收记录](VALIDATION.md#整机门误差预算v050) · [逐项复算](../references/knowledge/muniz-cz-pulse-dynamics.md#附录-g-误差预算的重算) |
| 整机门误差 | 实测模型下种子 171、4,096 次 Bell 得 3 次 CZ 致泄漏、9 次 CZ 致丢失和 4,084 个有效位串。默认理想门的批次与导出不变，旧记录按理想门导入。 |
| 候选构建 | 合并提交 `cc39be8`，标签 `v0.5.0`。272 项单元测试、54 项生产浏览器用例和生产构建通过。[合并记录 #25](https://github.com/seven-Jack/naqc-digital-twin/pull/25) |
| 线上发布 | GitHub Pages 部署运行 `46426518073`。北京时间 2026-11-30 21:16 核对应用版本 0.5.0 及 15/15 个静态文件的 SHA-256，7/7 项公网 Chromium 交互通过。[部署记录](https://github.com/seven-Jack/naqc-digital-twin/actions/runs/46426518073) · [逐文件回执](https://github.com/seven-Jack/naqc-digital-twin/releases/download/v0.5.0/live-static.json) · [线上交互回执](https://github.com/seven-Jack/naqc-digital-twin/releases/download/v0.5.0/browser-acceptance.json) |
| 发布包 | `neutral-atom-digital-twin-v0.5.0.zip` 的 SHA-256 为 `6e79343ab6db8872fc18b9ec843f31f1b495699d85eec9df54e9d52db13bb57f`。[GitHub v0.5.0](https://github.com/seven-Jack/naqc-digital-twin/releases/tag/v0.5.0) |

公网交互在 v0.4.0 的五项之外，新增误差预算与实测门误差计数，以及补位协议第 369 轮的 CZ 泄漏提示。钟光相位噪声和阱光散射两项为引用值，去极化近似不保留相干误差的相位结构。Senoo 同装置双曝光 CAL 继续收件，冻结后再开启独立 VAL。[六项科研依赖](WHOLE_MACHINE_DELIVERY.md#正式定量验收仍需六项证据)

## 整机网站 v0.4.0

| 交付检查 | 回执 |
| --- | --- |
| 门脉冲动力学 | 钟光 260 µs、紫外 136 ns、拉曼 X(π/2) 35.7 µs 的曲线跟随整机时间轴。紫外 CZ 模型保真度 99.995%，衰减丢失 0.080%/对，静态失谐曲率 2.79，论文附录 G 为 0.075%/对和 2.9。[验收记录](VALIDATION.md#整机门脉冲动力学v040) · [模型与复核](../references/knowledge/muniz-cz-pulse-dynamics.md) |
| 候选构建 | 合并提交 `641caa9`，标签 `v0.4.0`。255 项单元测试、52 项生产浏览器用例和生产构建通过。[合并记录 #24](https://github.com/seven-Jack/naqc-digital-twin/pull/24) |
| 线上发布 | GitHub Pages 部署运行 `46418926436`。北京时间 2026-11-30 20:29 核对应用版本 0.4.0 及 15/15 个静态文件的 SHA-256，5/5 项公网 Chromium 交互通过。[部署记录](https://github.com/seven-Jack/naqc-digital-twin/actions/runs/46418926436) · [逐文件回执](https://github.com/seven-Jack/naqc-digital-twin/releases/download/v0.4.0/live-static.json) · [线上交互回执](https://github.com/seven-Jack/naqc-digital-twin/releases/download/v0.4.0/browser-acceptance.json) |
| 发布包 | `neutral-atom-digital-twin-v0.4.0.zip` 的 SHA-256 为 `1bca31d4e30b09023ded40ce15e3029ffc6584dd23c58ca3505a486841d11458`。[GitHub v0.4.0](https://github.com/seven-Jack/naqc-digital-twin/releases/tag/v0.4.0) |

公网交互覆盖首页版本、门操作的紫外步与钟光步、真空腔深链和 390 px 门操作曲线。曲线为理想幺正演化，批次采样仍按理想门矩阵计算。Senoo 同装置双曝光 CAL 继续收件，冻结后再开启独立 VAL。[六项科研依赖](WHOLE_MACHINE_DELIVERY.md#正式定量验收仍需六项证据)

## 整机网站 v0.3.0

| 交付检查 | 回执 |
| --- | --- |
| 点选与拆解 | 8 个设备、25 个部件。真实浏览器比较了合拢与完全拆开时的模型像素、部件选中、鼠标拾取和触摸拖动。禁用 WebGL 时核对八种二维图的实际位移和阵列占位。[设备清单与工业参考](EQUIPMENT_EXPLORER.md) |
| 保留原运行 | 固定 Bell 一次补位协议、64 次尝试。第 3 轮停在 13,279 ms，有效读出 4/64。逐件拆解并返回后，原轮号、时间、分母、原子布局和相机姿态均通过复核。[浏览器用例](../tests/equipment-explorer.spec.ts) |
| 候选构建 | GitHub 功能提交 `0837b6f6acf2`，Sites 源提交 `ddd7623192f1312c1ea19565eb1d61b19f1ba888`。36 个站点文件逐字节一致。228 项项目单测、222 项托管候选单测、47 项完整生产浏览器回归通过。[合并记录 #22](https://github.com/seven-Jack/naqc-digital-twin/pull/22) |
| 线上发布 | Sites v8，部署 `appgdep_6b00cabc66ac8191bcfca464aef9f35b`。北京时间 2026-11-21 06:34 核对应用版本、HTML 入口与其余 35/35 个静态资源的 SHA-256，9/9 项公网 Chromium 回归通过。[在线真空腔](https://naqc-digital-twin.stonynote14.chatgpt.site/#machine/equipment/vacuum) · [逐文件回执](https://github.com/seven-Jack/naqc-digital-twin/releases/download/v0.3.0/live-static.json) · [线上交互回执](https://github.com/seven-Jack/naqc-digital-twin/releases/download/v0.3.0/browser-acceptance.json) |
| 发布包 | `neutral-atom-digital-twin-v0.3.0.zip` 的 SHA-256 为 `0e270588aa862c99710c539535d4d464945203dfe887509f51b6c64eb835490a`。[GitHub v0.3.0](https://github.com/seven-Jack/naqc-digital-twin/releases/tag/v0.3.0) |

首次公网比较中，SLM 标签返回前后同为 (274, 346) 像素，引线长度相差约 5.5 × 10⁻¹⁴ 像素。复核改为八个投影标签的像素坐标严格相等，引线长度与角度分别按 10⁻⁸ 像素及弧度容差比较。该用例在公开站点另行连续复测 5/5 通过。

装配以演示光路和已有几何为依据。尺寸与拆解位移属于结构示意。Senoo 同装置双曝光 CAL 继续收件，冻结后再开启独立 VAL。[六项科研依赖](WHOLE_MACHINE_DELIVERY.md#正式定量验收仍需六项证据)

## 整机网站 v0.2.0

| 验收项 | 核对结果 |
| --- | --- |
| 版本与来源 | 网站应用 v0.2.0。GitHub 功能提交 `0c7bcd2`、Sites 源提交 `be5f489ca6e3b64263f35fbe880aebdcb5af9dd4` 生成的 36 份站点文件逐字节一致。[合并记录 #21](https://github.com/seven-Jack/naqc-digital-twin/pull/21) · [v0.2.0 发布页](https://github.com/seven-Jack/naqc-digital-twin/releases/tag/v0.2.0) |
| 回放与交互 | 220 项项目单元测试、41 项本机生产浏览器用例通过。托管候选的 214 项单元测试通过。窄屏旧锚点至证据页的 Tab 焦点回跳已修复，独立验证连续通过 8 次。 |
| 托管部署 | Sites v7，部署 ID `appgdep_6b006773f2e48191bf9191486ad58402`。托管包共 37 个文件，含托管配置。公开部署保留原网址。[网站](https://naqc-digital-twin.stonynote14.chatgpt.site/) |
| 公网验证 | 北京时间 2026-11-20 23:30 经 HTTP 核对 HTML 版本、模块入口和样式，其他 35/35 个站点文件与发布包 SHA-256 一致。Chromium 在线验证整机光路与读出回退、证据筛选与 Senoo 深链，以及窄屏钟跃迁导航，3/3 项通过。[逐文件校验回执](https://github.com/seven-Jack/naqc-digital-twin/releases/download/v0.2.0/live-static.json) |
| 静态发布包 | `neutral-atom-digital-twin-v0.2.0.zip` 的 SHA-256 为 `6f2841e0e19dc09a7fc26b18b77135ea8b8cf9968a7fe0b4108c1c7da29f7d02`。解压后从目录启动静态 HTTP 服务即可使用。 |

P19 的 22 个判据分别与 7,200 个位点帧日志完全吻合，两帧全空，入选组 0/0 不可估计。本批用于跨装置对照。Senoo CAL 继续收件，冻结后再开独立 VAL。[P19 知识库](../references/knowledge/knottnerus-s23-p19-holdout.md)

## 2026-11-19 的 Sites v6 发布顺序

- [x] 核对已上线版本和原有访问权限。现有公开站点部署为 Sites v5，源提交为 `817e91c6cd8faa893caaabc22f7cd176076cd0e5`。
- [x] 在独立的 Sites 源副本冻结候选，提交 `3e4b1e742a2d9d0f6c4b206c672d210d0209f99f`。归档有 26 个文件，仅含托管配置与构建产物。上传前压缩包 SHA-256 为 `0de7c506bd6b66574d0ab30c78a304a828469fbbd366110f66c275eea7912795`。
- [x] 通过本机 214 项单元测试、候选 212 项单元测试和生产构建。原子图谱的 2 项本地核对单独保留。线上包使用 578 nm T3 的参考数值及其来源、版本和不确定度。
- [x] 在本地生产预览用 Chromium 核对三个入口，检查整机时间轴回退、Senoo 单原子及双原子显示和钟跃迁频率补偿。
- [x] 完成候选产物的 38 项端到端复核。生产预览并行运行通过 37 项，钟跃迁三维用例等待页面时超时；同一构建的该用例单独运行通过，覆盖拖动、选点、截图和频率补偿。
- [x] 保存 Sites v6 候选。服务器接收 26 个归档文件，源提交与候选一致。
- [x] 将 Sites v6 部署至现有公开站点。北京时间 2026-11-19 10:10 发布成功，部署 ID 为 `appgdep_6afe5a6eb25c8191ba6952880a56a78f`。 [公开演示](https://naqc-digital-twin.stonynote14.chatgpt.site/)
- [x] 在公开地址用 Chromium 验证 `#machine`、`#senoo`、`#clock`。三个入口均返回 HTTP 200，交互检查通过。HTML 引用与候选一致，实际加载的 12 个 JS/CSS 文件逐字节一致。

## Kim 公开双帧专题结项

2026-11-19 完成 Kim ⁸⁷Rb Exp34／Exp33 的跨装置对照归档。将 Exp34 的 X1／X2 中心和阈值原样用于 Exp33 时，8,810 / 1,115,928 个有序双帧位点对与作者归档有差异。改用 Exp33 分件中心后，ROI 留出帧仍有 2,817 / 1,673,892 个位点帧判决不同。固定计数、只切换为 Exp33 重算阈值，可逐个解释全部 2,817 个差异。按作者 70 箱规则重算的 198 个阈值全部落在归档值的 `1e-9 counts` 以内，5,636 轮的 1,115,928 个有序位点对全部匹配。该阈值使用了全部 Exp33 帧，零差异只用于同批复现。 [结项报告、分母和差异明细](../references/knowledge/kim-exp33-cross-batch.md)

五次 Taiyi 作业的 5 份结果摘要、22 个输出文件、5 份计算脚本和 7 个输入或原件校验记录已汇入 SHA-256 清单，39/39 项复核通过。保有本地资料库时，可在项目根目录运行下列命令。清单收录了原始 TIFF 的校验记录，大文件留在既有归档位置。 [校验清单](../references/knowledge/data/kim-exp33-exp34-final.sha256)

```sh
shasum -a 256 -c references/knowledge/data/kim-exp33-exp34-final.sha256
```

## GitHub 阶段版本 v0.1.0

此版本收录整机流程、Senoo 文献回放、合成验收、采集模板及跨装置复算。Knottnerus ⁸⁸Sr P1 的 100 轮含 7,200 个首末帧位点判决。固定 `P1ROIs.dat` 坐标和候选阈值 `>6436 counts` 后，中心 3×3 像素和使原先 26 个差异减少到 1 个，首帧入选的 40 轮与日志名单一致。唯一待核的是 P1_58 首帧 ROI 3。 [逐轮对照、分母和适用条件](../references/knowledge/knottnerus-p1-threshold-roi.md#固定窗口追查剩余-26-处)

GitHub 仓库保留程序、测试、数值明细、来源索引和复算脚本。论文原件、大型原始图像与作业回执按资料库既有规则保存在本地 `references/library/`，复查原件可从资料索引定位公开来源。 [资料库](../references/README.md) · [公开演示](https://naqc-digital-twin.stonynote14.chatgpt.site/)

## GitHub 阶段版本 v0.1.1

补入 Knottnerus ⁸⁸Sr 的跨装置对照记录、Taiyi 复算结果和校验回执。P1_58 首帧 ROI 3 的固定窗口和为 6,480 counts，周围九个候选窗口均超过 6,436 counts，在线日志判空。`>6436` 保留为候选阈值，在线判空原因仍待核实。Senoo 正式 CAL／VAL 继续暂缓。 [知识库追溯与复算材料](../references/knowledge/knottnerus-p1-58-online-decision.md)

## GitHub 阶段版本 v0.1.2

收录 Knottnerus ⁸⁸Sr S23/P2 同序列留出对照、两份首帧入选名单、Taiyi 复算与独立核验脚本及回执。沿用 P1 的固定 3×3 窗口和候选判据 `>6436 counts`，首帧有 4/3,600 处差异，末帧有 1/3,600 处差异。末帧目标位差异为 0/1,600。首帧复算新增 P2_2 和 P2_16 两轮，满阵列轮数为筛选前 46/100、按日志入选 46/51、按复算入选 46/53。该结果为跨装置对照，五处在线判空原因仍待核实。Senoo 正式 CAL／VAL 继续暂缓。 [五处差异、完整名单及分母](../references/knowledge/knottnerus-s23-p2-holdout.md)

## GitHub 阶段版本 v0.1.3

收录 Knottnerus ⁸⁸Sr 的同序列留出、跨装置对照。Taiyi 将 P1 给出的 71 个整数阈值逐一用于 P2，并从原图独立核验。**6,499–6,519 counts 为 P2 日志相容区间**。实际在线阈值仍待核实，保留 `sum > 6436 counts` 为候选判据。P2_2、P2_16 分别从 T=6,482、6,499 起退出，满阵列由 46/53 变为 46/52、46/51。Senoo 正式 CAL／VAL 继续暂缓。 [原五处差异、三处新增差异及各阈值的筛选分母](../references/knowledge/knottnerus-s23-p2-threshold-sweep.md)

## GitHub 阶段版本 v0.1.4

Knottnerus S23/P3 是同序列留出，归入 ⁸⁸Sr 对 Senoo ¹⁷¹Yb 的跨装置对照。固定 P1 的 3×3 窗口后，候选判据 `sum > 6436 counts` 重现全部 7,200 个 P3 日志位。6499–6519 仅标为 P2 日志相容区间，其中 6499–6507 在 P3 全部吻合。更高的受检阈值依次在 P3_97 首帧、P3_51 末帧、P3_65 末帧出现差异。日志和所有受检阈值选中相同的 55/100 轮，末帧目标填充为 864/880，满阵列为 42/55。实际在线阈值待核实，Senoo 正式 CAL／VAL 继续暂缓。[55 轮名单、筛选前后分母与 Taiyi 复算回执](../references/knowledge/knottnerus-s23-p3-holdout.md)

## GitHub 阶段版本 v0.1.5

Knottnerus ⁸⁸Sr S23/P4 是同序列留出，对 Senoo ¹⁷¹Yb 属于跨装置对照。固定 P1 的 3×3 窗口和候选判据 `sum > 6436 counts` 后，7,200 个日志位中有一处差异。P4_81 末帧 ROI 14 的像素和为 6460 counts，日志判空、复算判占。该轮首帧仅有 13 个占位，已排除。6499–6519 仅标为 P2 日志相容区间，21 个整数阈值在 P4 分别重现全部日志位，其中 6499–6507 在 P3 也全部吻合。所有判据与日志均选中相同的 53/100 轮，筛选后的目标填充为 833/848，满阵列为 38/53。Senoo CAL 继续收件，冻结规则后再开启独立 VAL。[53 轮名单、筛选分母和 Taiyi 回执](../references/knowledge/knottnerus-s23-p4-holdout.md)

## GitHub 阶段版本 v0.1.6

Knottnerus ⁸⁸Sr S23/P5 是同序列留出，对 Senoo ¹⁷¹Yb 属于跨装置对照。固定 P1 的 3×3 窗口后，候选判据 `sum > 6436 counts` 和 P2 日志相容区间 6499–6519 的 21 个整数阈值在 P5 均为 0/7,200 处差异。其中 6499–6507 的 9 个整数阈值在 P3、P4、P5 都全部吻合。日志和全部 22 个判据均选中相同的 60/100 轮。筛选前目标填充为 953/1,600，入选后为 947/960，满阵列分别为 48/100 和 48/60。实际在线阈值仍待核实。Senoo CAL 继续收件，冻结规则后再开启独立 VAL。[60 轮名单、筛选分母与 Taiyi 复算回执](../references/knowledge/knottnerus-s23-p5-holdout.md)

## GitHub 阶段版本 v0.1.7

Knottnerus ⁸⁸Sr S23/P6 是同序列留出，对 Senoo ¹⁷¹Yb 属于跨装置对照。固定 P1 的 3×3 窗口后，候选判据 `sum > 6436 counts` 和 P2 日志相容区间 6499–6519 的 21 个整数阈值在 P6 各有 0/7,200 处差异。其中 6499–6507 在 P3 至 P6 均逐位吻合。实际在线阈值仍待核实。日志与全部 22 个判据均选中相同的 56/100 轮。筛选前目标填充为 891/1,600，入选后为 889/896，满阵列分别为 49/100 和 49/56。Senoo CAL 继续收件，冻结规则后再开启独立 VAL。[56 轮名单、筛选分母与 Taiyi 复算回执](../references/knowledge/knottnerus-s23-p6-holdout.md)

## GitHub 阶段版本 v0.1.8

Knottnerus ⁸⁸Sr S23/P7 为同序列留出，对 Senoo ¹⁷¹Yb 属于跨装置对照。沿用 P1 的 3×3 窗口，`sum > 6436 counts` 为候选判据，6499–6519 仅为 P2 日志相容区间。6499–6513 的 15 个整数阈值在 P7 各有 0/7,200 处差异，其中 6499–6507 在 P3 至 P7 均逐位吻合。候选判据下 P7_35 首帧多判一个位点，仍然入选。6514–6519 各在 P7_17 首帧少判一个位点，该轮退出，入选名单从 51 轮变为 50 轮。筛选前末帧目标填充为 808/1,600，两份入选名单下分别为 807/816、792/800。实际在线阈值仍待核实。Senoo CAL 继续收件，冻结规则后再开启独立 VAL。[两处差异、完整名单、筛选分母与 Taiyi 回执](../references/knowledge/knottnerus-s23-p7-holdout.md)

## GitHub 阶段版本 v0.1.9

Knottnerus ⁸⁸Sr S23/P8 为同序列留出，对 Senoo ¹⁷¹Yb 属于跨装置对照。`sum > 6436 counts` 保留为候选判据，6499–6519 仅为 P2 日志相容区间。这 21 个整数阈值在 P8 各有 0/7,200 处差异，其中 6499–6507 在 P3 至 P8 均逐位吻合。候选判据在 P8_23 首帧和 P8_34 末帧各多判一个占位。入选名单仍为相同的 54 轮，P8_34 使入选目标填充由 850/864 变为 851/864，入选满阵列由 41/54 变为 42/54。实际在线阈值仍待核实。Senoo CAL 继续收件，冻结规则后再开启独立 VAL。[54 轮完整名单、各项分母和 Taiyi 复核回执](../references/knowledge/knottnerus-s23-p8-holdout.md)

## GitHub 阶段版本 v0.1.10

Knottnerus ⁸⁸Sr S23/P9 为同序列留出，对 Senoo ¹⁷¹Yb 属于跨装置对照。`sum > 6436 counts` 保留为候选判据，6499–6519 仅为 P2 日志相容区间。在受检阈值中，仅 6499 和 6500 在 P3 至 P9 均逐位吻合。P9 的差异均在首帧，涉及 P9_12、P9_21 和 P9_54。T=6507–6519 时，P9_54 退出，入选名单从 54 轮减至 53 轮。满阵列保留 45 轮，入选满阵列比例从 45/54 变为 45/53。实际在线阈值仍待核实。Senoo CAL 继续收件，冻结规则后再开启独立 VAL。[差异轮号、两份名单、筛选分母和 Taiyi 回执](../references/knowledge/knottnerus-s23-p9-holdout.md)

## GitHub 阶段版本 v0.1.11

Knottnerus ⁸⁸Sr S23/P10 为同序列留出，对 Senoo ¹⁷¹Yb 属于跨装置对照。6499–6519 仅为 P2 日志相容区间，其中 6499–6508 在 P10 各有 0/7,200 处差异。仅 6499 和 6500 在 P3 至 P10 均逐位吻合。候选判据 `sum > 6436 counts` 使 P10_37 新增入选，入选末帧目标填充由 1,011/1,024 变为 1,011/1,040，满阵列比例由 51/64 变为 51/65。实际在线阈值仍待核实。Senoo CAL 继续收件，冻结规则后再开启独立 VAL。[P10 报告、64 轮及 65 轮名单与作业回执](../references/knowledge/knottnerus-s23-p10-holdout.md)

## GitHub 阶段版本 v0.1.12

Knottnerus ⁸⁸Sr S23/P11 为同序列留出，对 Senoo ¹⁷¹Yb 属于跨装置对照。候选判据 `sum > 6436 counts` 在 P11_6、P11_44 首帧各多判一个占位，6508–6519 在 P11_25 首帧各少判一个占位。全部 22 个判据选中相同的 47 轮，满阵列数在筛选前为 36/100，入选组为 36/47，排除组为 0/53。6499–6519 仅为 P2 日志相容区间。6499–6507 在 P11 逐位吻合，受检阈值中仅 6499、6500 在 P3 至 P11 均吻合。实际在线阈值待核实。Senoo CAL 继续收件，冻结规则后再开启独立 VAL。[P11 报告、入选名单、分母与 Taiyi 脚本及回执](../references/knowledge/knottnerus-s23-p11-holdout.md)

## GitHub 阶段版本 v0.1.13

Knottnerus ⁸⁸Sr S23/P12 同序列留出的 100 轮双帧全部判空。22 个受检判据各有 0/7,200 处差异，入选名单为空。筛选前和排除组各含同一批 100 轮，末帧满阵列均为 0/100。入选组的目标填充率与满阵列率均为 0/0，不可估计。本批无占位阳性样本可区分阈值。`sum > 6436 counts` 保留为候选判据，6499–6519 仅为 P2 日志相容区间。仅 6499、6500 在 P3 至 P12 每批均逐位吻合。本结果属于相对 Senoo ¹⁷¹Yb 的跨装置对照。Senoo CAL 继续收件，冻结规则后再开独立 VAL。[P12 计数范围、筛选分母、Taiyi 脚本与回执](../references/knowledge/knottnerus-s23-p12-holdout.md)

## GitHub 阶段版本 v0.1.14

Knottnerus ⁸⁸Sr S23/P13 同序列留出的 100 轮双帧日志均判空。首帧 ROI 计数为 3,326–5,551 counts，末帧为 3,365–5,467 counts。22 个判据各有 0/7,200 处差异，首帧入选名单为空。筛选前和排除组均为同一批 100 轮，末帧满阵列为 0/100。入选组的目标填充率与满阵列率均为 0/0，不可估计。本批无占位阳性样本可区分阈值。`sum > 6436 counts` 保留为候选判据，6499–6519 仅为 P2 日志相容区间，受检值中仅 6499、6500 在 P3 至 P13 每批均吻合。本批属于相对 Senoo ¹⁷¹Yb 的跨装置对照。Senoo CAL 继续收件，冻结读出规则后再开独立 VAL。[P13 报告、筛选分母与 Taiyi 脚本及回执](../references/knowledge/knottnerus-s23-p13-holdout.md)

## GitHub 阶段版本 v0.1.15

Knottnerus ⁸⁸Sr S23/P14 为同序列留出，对 Senoo ¹⁷¹Yb 属于跨装置对照。P14 的 100 轮双帧日志均判空，22 个判据各有 0/7,200 处差异。首帧入选名单为空，筛选前与排除组的末帧满阵列均为 0/100。入选组的目标填充率与满阵列率均为 0/0、不可估计。P12 至 P14 都没有可区分阈值的占位阳性样本。`sum > 6436 counts` 保留为候选判据，6499–6519 仅为 P2 日志相容区间。受检值中仅 6499、6500 在 P3 至 P14 每批均与日志逐位吻合。Senoo CAL 继续收件，冻结读出规则后再开独立 VAL。[P14 计数范围、名单、分母与 Taiyi 回执](../references/knowledge/knottnerus-s23-p14-holdout.md)

## GitHub 阶段版本 v0.1.16

Knottnerus ⁸⁸Sr S23/P15 为同序列留出，对 Senoo ¹⁷¹Yb 属于跨装置对照。100 轮双帧日志均判空，22 个判据各有 0/7,200 处差异。首帧入选名单为空。筛选前和排除组均为同一批 100 轮，末帧满阵列均为 0/100。入选组的目标填充率和满阵列率均为 0/0、不可估计。P12 至 P15 均无占位阳性样本可区分阈值。`sum > 6436 counts` 保留为候选判据，6499–6519 仅为 P2 日志相容区间。受检阈值中，仅 6499、6500 在 P3 至 P15 每批均逐位吻合。Senoo CAL 继续收件，冻结读出规则后再开独立 VAL。[P15 计数范围、筛选分母与 Taiyi 脚本及回执](../references/knowledge/knottnerus-s23-p15-holdout.md)

## GitHub 阶段版本 v0.1.17

Knottnerus ⁸⁸Sr S23/P16 同序列留出的唯一占位阳性为 P16_40 末帧 ROI 2（零基，6,708 counts），位于中央目标阵列之外。22 个判据各有 0/7,200 处差异。首帧入选名单为 `[]`，筛选前满阵列为 0/100，入选组为 0/0、不可估计。`sum > 6436 counts` 仍为候选判据，6499–6519 仅为 P2 日志相容区间。受检值中只有 6499、6500 在 P3 至 P16 各批均与日志逐位吻合。对 Senoo ¹⁷¹Yb，本批属于跨装置对照。Senoo CAL 继续收件，读出规则冻结后再开独立 VAL。[P16 留出报告、筛选分母与 Taiyi 回执](../references/knowledge/knottnerus-s23-p16-holdout.md)

## GitHub 阶段版本 v0.1.18

Knottnerus ⁸⁸Sr S23/P17 是同序列留出，对 Senoo ¹⁷¹Yb 属于跨装置对照。首帧计数为 3,348–5,847 counts，末帧为 3,331–6,025 counts，两帧日志均判空。22 个判据各有 0/7,200 处差异。首帧入选名单为 `[]`，筛选前满阵列为 0/100，入选组为 0/0、不可估计。`sum > 6436 counts` 保留为候选判据，6499–6519 仅为 P2 日志相容区间。受检值中仅 6499、6500 在 P3 至 P17 每批均与日志吻合。Senoo CAL 继续收件，冻结读出规则后再开独立 VAL。[P17 双帧计数、筛选分母与 Taiyi 回执](../references/knowledge/knottnerus-s23-p17-holdout.md)

## GitHub 阶段版本 v0.1.19

Knottnerus ⁸⁸Sr S23/P18 的 100 轮双帧日志全部判空。首帧计数为 3,339–5,524 counts，末帧为 3,325–5,635 counts。22 个判据各有 0/7,200 处差异，首帧入选名单均为 `[]`。筛选前末帧满阵列为 0/100，入选组为 0/0、不可估计。`sum > 6436 counts` 仍为候选判据，6499–6519 仅为 P2 日志相容区间。受检值中仅 6499、6500 在 P3 至 P18 每批均与日志逐位吻合。本批为同序列留出，对 Senoo ¹⁷¹Yb 属于跨装置对照。Senoo CAL 继续收件，冻结读出规则后再开独立 VAL。[P18 双帧结果、筛选分母与 Taiyi 回执](../references/knowledge/knottnerus-s23-p18-holdout.md)

## 正式科研验收顺序

项目清单当前 22/28 项完成，以下六项均待正式证据。Senoo 双曝光读出已恢复收件。2026-11-19 核查项目内四份 XLSX，通用、CAL、VAL 三份模板的实测数据表均为空，另一份仅含 SYN-CAL／SYN-VAL 合成记录。已核对 CAL 先导排程的 300 个唯一轮号，m₁、m₀、空位各 100 轮。当前等待同装置已填工作簿和可回溯的相机、控制日志。[先导核对与收件入口](SENOO_READOUT_ACQUISITION.md#核对先导轮号和分母)

| 待验事项 | 到件时先做什么 | 哪些结果用于正式验收 |
| --- | --- | --- |
| 同装置装载与输运 | 导入同装置的占位帧索引、几何标定、时钟和搬运日志。逐轮回查缺帧、未知存活与原始引用，收到独立批次后再核对两次运行。 | 对照原帧和控制器记录还原路径与终态，分别列出装载、目标装配、搬运存活的分子、有效分母和未判明数，再与独立批次比较。 [日志核对](SENOO_TRANSPORT_ACQUISITION.md) |
| 两原子 CZ | 关联同门版本的波形、独立响应及 gRB 三份 JSON 和两份已填排程。核对驱动、失谐、相位、相互作用标定及运行 ID。 | 用独立门响应检验冻结预测，再核对三种筛选下的 gRB 和两种丢失，保留误差及各自的原子对或位点分母。 [交付核对命令](SENOO_CZ_ACQUISITION.md#5-本地交付核对) |
| 扩展数据图 4f 选频 | 收到公开的原拟合输入、时标和绘图设置后，对齐 2.4 µm 下的 60 点和四个时窗，复核权重、相位约束和选解。 | 用原拟合流程追溯刊版 4.49 MHz 的选解依据。同工况独立扫描只回答两个频率能否区分，单独记录。当前并列保留 4.24242 MHz 与 4.49 MHz。 [接收字段与两种结论](../references/knowledge/senoo-ed4f-author-data-intake.md) |
| 整机 Bell 独立验证 | 在查看留出观测前冻结预测、容差与最低轮次。收到实测后关联 ZZ、+π/4、−π/4 三组的实际相位标定、原始双帧、筛选和经独立验证的读出版本。 | 验明与模型开发及读出批次的独立性，分别报告三组分母、布居、相干、目标态重叠及其残差与联合区间。 [独立采集与导入](SENOO_BELL_ACQUISITION.md) |
| 双曝光读出 CAL（先导待实测） | 按先导排程核对实测轮号和组别、原始双帧配对、曝光时标、仪器实际阈值与筛选分母，列明异常轮号。 | 先导通过后采完 CAL，用该批选取并冻结阈值、比较符、筛选及适用条件，保存版本和原件哈希。 [采集方案](SENOO_READOUT_ACQUISITION.md) |
| 双曝光读出 VAL（待 CAL 冻结） | CAL 冻结后开启独立运行。核对工况、批次独立性、原始帧、时标和冻结规则。 | 以冻结规则复算错标、判丢失和歧义，按各自分母及预设判据出具可重算的独立报告。 [验证与留出](SENOO_CALIBRATION.md#标定冻结和独立验证) |

两份 CZ 排程共 72 轮，独立 Bell 排程 9,000 轮，实测字段为空。输运已取得 Senoo 图 1d（扩展数据）的聚合源表和 ⁸⁸Sr 另一装置的逐轮公开记录。Senoo 同装置逐轮输运证据待补。读出工作流已用合成记录验收。图 4f 已归档论文源表，待作者拟合记录。 [项目总清单](PROJECT_CHECKLIST.md) · [入件核查](VALIDATION.md) · [所需证据](SENOO_CALIBRATION.md#六项验收所需证据)
