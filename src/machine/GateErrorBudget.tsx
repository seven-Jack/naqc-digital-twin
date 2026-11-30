import { useEffect, useState } from 'react';
import { ExternalLink, Gauge } from 'lucide-react';
import { MUNIZ_GATE_PAPER } from '../physics/munizGateDynamics';
import { munizErrorBudget, munizMeasuredGates, munizTable2Totals, type ErrorBudget } from '../physics/munizGateErrors';
import './gate-error-budget.css';

const percent = (value: number, digits = 3) => `${(value * 100).toFixed(digits)}%`;
// Bars share one scale; the largest row of Table II is 0.126%.
const fullScale = 1.3e-3;
const width = (value: number) => `${Math.min(100, value / fullScale * 100)}%`;

/** Table II of Muniz et al. recomputed with the page's pulse model, next to the paper's values. */
export function GateErrorBudget() {
  const [budget, setBudget] = useState<ErrorBudget | null>(null);
  useEffect(() => {
    // About 60 ms of pulse integration; let the page paint first.
    const handle = window.setTimeout(() => setBudget(munizErrorBudget()), 0);
    return () => window.clearTimeout(handle);
  }, []);
  const measured = munizMeasuredGates.cz;
  return <section id="machine/error-budget" tabIndex={-1} className="md-panel md-error-budget" aria-label="CZ 误差预算"
    data-testid="cz-error-budget" aria-busy={!budget}>
    <div className="md-panel-header">
      <h2><Gauge size={16} strokeWidth={1.7} />CZ 误差预算</h2>
      <span className="md-panel-hint">论文输入 · 本页重算</span>
    </div>
    <div className="md-budget-body">
      <p className="md-budget-lede">用门操作中的脉冲模型，代入 Muniz 等附录 G 测得的输入，重算每项使 CZ 平均门保真度下降的量。条形深色部分为至少一个原子泄漏到 |c⟩ 或丢失的概率，竖线为论文 Table II。</p>
      {budget ? <>
        <ol className="md-budget-rows">
          {budget.items.map(item => <li key={item.id} data-source={item.id} data-method={item.method} data-operation={item.operation}>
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
        <p className="md-budget-note">钟光相位噪声和阱光散射需要未公开的噪声谱和跳变模型，直接引用论文。温度项含转存与返回两次脉冲，单原子单次脉冲为 {percent(budget.singlePulseThermalTransferError, 4)}，与论文的 0.013% 相符。论文把钟光光移写作 125 Hz，按峰值解读与其 0.009% 相符，按时间平均解读约为 0.087%。预算比实测小约 0.2 个百分点，论文认为与钟光泄漏偏大、阱内里德堡丢失偏大等尚未表征的来源有关。
          {' '}<a href={MUNIZ_GATE_PAPER.url} target="_blank" rel="noreferrer">附录 G、Table I–II<ExternalLink size={11} aria-hidden="true" /></a></p>
      </> : <p className="md-budget-lede">正在计算误差预算…</p>}
    </div>
  </section>;
}
