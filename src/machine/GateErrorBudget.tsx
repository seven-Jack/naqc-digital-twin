import { useDeferredValue, useEffect, useMemo, useState, type CSSProperties } from 'react';
import { ExternalLink, Gauge, RotateCcw } from 'lucide-react';
import { MUNIZ_GATE_PAPER } from '../physics/munizGateDynamics';
import {
  DEFAULT_ERROR_INPUTS, ERROR_INPUT_RANGES, munizErrorBudget, munizMeasuredGates, munizTable2Totals, type ErrorInputs,
} from '../physics/munizGateErrors';
import './gate-error-budget.css';

const percent = (value: number, digits = 3) => `${(value * 100).toFixed(digits)}%`;
// Bars share one scale; the largest row of Table II is 0.126%. Longer bars are clipped and flagged.
const fullScale = 1.3e-3;
const width = (value: number) => `${Math.min(100, value / fullScale * 100)}%`;

const controls: readonly { key: keyof ErrorInputs; label: string; unit: string; scale: number; digits: number }[] = [
  { key: 'clockDriftHz', label: '钟光漂移 σ', unit: 'Hz', scale: 1, digits: 0 },
  { key: 'meanPhonons', label: '钟光方向 n̄', unit: '', scale: 1, digits: 2 },
  { key: 'rydbergLifetimeS', label: '里德堡寿命 τ', unit: 'µs', scale: 1e6, digits: 0 },
  { key: 'rydbergT2StarS', label: '里德堡 T₂*', unit: 'µs', scale: 1e6, digits: 1 },
  { key: 'uvAreaVariation', label: '紫外面积 σ', unit: '%', scale: 100, digits: 2 },
];

const shown = (value: number, scale: number) => Number((value * scale).toPrecision(10));

function InputControls({ inputs, onChange, disabled }: {
  inputs: ErrorInputs; onChange: (patch: Partial<ErrorInputs>) => void; disabled: boolean;
}) {
  const changed = controls.some(({ key }) => inputs[key] !== DEFAULT_ERROR_INPUTS[key]);
  return <fieldset className="md-budget-inputs" disabled={disabled}>
    <legend>附录 G 输入</legend>
    {controls.map(({ key, label, unit, scale, digits }) => {
      const [minimum, maximum, step] = ERROR_INPUT_RANGES[key];
      const value = shown(inputs[key], scale);
      const fill = (inputs[key] - minimum) / (maximum - minimum);
      return <label className="md-range" key={key} data-input={key} data-changed={inputs[key] !== DEFAULT_ERROR_INPUTS[key] || undefined}>
        <span>{label} <output>{value.toFixed(digits)}{unit && ` ${unit}`}</output></span>
        <input type="range" aria-label={label} min={shown(minimum, scale)} max={shown(maximum, scale)} step={shown(step, scale)} value={value}
          style={{ '--md-fill': `${fill * 100}%` } as CSSProperties}
          onChange={event => onChange({ [key]: Number(event.currentTarget.value) / scale })} />
      </label>;
    })}
    <button type="button" className="md-budget-reset" disabled={!changed} onClick={() => onChange(DEFAULT_ERROR_INPUTS)}>
      <RotateCcw size={13} aria-hidden="true" />恢复论文值
    </button>
  </fieldset>;
}

/** Table II of Muniz et al. recomputed with the page's pulse model, next to the paper's values. */
export function GateErrorBudget({ inputs, onChange, disabled, sampling }: {
  inputs: ErrorInputs;
  onChange: (patch: Partial<ErrorInputs>) => void;
  /** Imported records keep the inputs they were sampled with. */
  disabled: boolean;
  /** Whether the current batch samples gate errors from this budget. */
  sampling: boolean;
}) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    // The first budget takes about 60 ms of pulse integration; let the page paint first.
    const handle = window.setTimeout(() => setReady(true), 0);
    return () => window.clearTimeout(handle);
  }, []);
  // Slider steps recompute one row each; the deferred value keeps dragging responsive.
  const deferredInputs = useDeferredValue(inputs);
  const budget = useMemo(() => ready ? munizErrorBudget(deferredInputs) : null, [ready, deferredInputs]);
  const measured = munizMeasuredGates.cz;
  return <section id="machine/error-budget" tabIndex={-1} className="md-panel md-error-budget" aria-label="CZ 误差预算"
    data-testid="cz-error-budget" aria-busy={!budget || JSON.stringify(budget.inputs) !== JSON.stringify(inputs)}>
    <div className="md-panel-header">
      <h2><Gauge size={16} strokeWidth={1.7} />CZ 误差预算</h2>
      <span className="md-panel-hint">论文输入 · 本页重算</span>
    </div>
    <div className="md-budget-body">
      <p className="md-budget-lede">用门操作中的脉冲模型，代入 Muniz 等附录 G 测得的输入，重算每项使 CZ 平均门保真度下降的量。条形深色部分为至少一个原子泄漏到 |c⟩ 或丢失的概率，竖线为论文 Table II。拖动下方输入可查看各项如何变化。</p>
      <InputControls inputs={inputs} onChange={onChange} disabled={disabled} />
      <p className="md-budget-sampling" data-testid="budget-sampling" data-active={sampling || undefined}>
        {sampling ? '整机批次正按这组输入采样门误差。' : '在运行配置选择「门误差 · 误差预算」后，整机批次按这组输入采样。'}
        {disabled && ' 导入记录保留采样时的输入。'}
      </p>
      {budget ? <>
        <ol className="md-budget-rows">
          {budget.items.map(item => <li key={item.id} data-source={item.id} data-method={item.method} data-operation={item.operation}
            data-clipped={item.infidelity > fullScale || undefined}>
            <span className="md-budget-label"><b>{item.label}</b><small>{item.method === 'paper' ? '引用论文 · ' : ''}{item.input}</small></span>
            <span className="md-budget-bar" aria-hidden="true">
              <i style={{ width: width(item.infidelity) }}><em style={{ width: item.infidelity > 0 ? `${Math.min(100, (item.leakage + item.loss) / item.infidelity * 100)}%` : 0 }} /></i>
              <s style={{ left: width(item.paper.infidelity) }} />
            </span>
            <span className="md-budget-value"><b>{percent(item.infidelity)}</b><small>论文 {percent(item.paper.infidelity)}</small></span>
          </li>)}
        </ol>
        <dl className="md-budget-totals">
          <div><dt>本页合计</dt><dd data-testid="budget-model-total">{percent(budget.totals.infidelity)}<small>泄漏或丢失 {percent(budget.totals.leakage + budget.totals.loss)}</small></dd></div>
          <div><dt>论文合计</dt><dd>{percent(munizTable2Totals.infidelity)}<small>泄漏或丢失 {percent(munizTable2Totals.leakageOrLoss)}</small></dd></div>
          <div><dt>实测 2Q Clifford RB</dt><dd>{percent(measured.preselectedInfidelity, 2)}<small>筛选后 {percent(measured.postselectedInfidelity, 2)}</small></dd></div>
        </dl>
        <p className="md-budget-note">钟光相位噪声和阱光散射需要未公开的噪声谱和跳变模型，直接引用论文，不随输入变化。温度项含转存与返回两次脉冲，单原子单次脉冲为 {percent(budget.singlePulseThermalTransferError, 4)}，论文值为 0.013%。论文把钟光光移写作 125 Hz，按峰值解读与其 0.009% 相符，按时间平均解读约为 0.087%。论文输入下预算比实测小约 0.2 个百分点，论文认为与钟光泄漏偏大、阱内里德堡丢失偏大等尚未表征的来源有关。条形超过 0.13% 时截断。
          {' '}<a href={MUNIZ_GATE_PAPER.url} target="_blank" rel="noreferrer">附录 G、Table I–II<ExternalLink size={11} aria-hidden="true" /></a></p>
      </> : <p className="md-budget-lede">正在计算误差预算…</p>}
    </div>
  </section>;
}
