import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test('CZ 误差预算逐项对照论文，门误差进入整机计数并随 JSON 往返', async ({ page }) => {
  await page.goto('/');
  const budget = page.getByTestId('cz-error-budget');
  await expect(budget.getByTestId('budget-model-total')).toContainText('0.388%');
  await expect(budget.getByTestId('budget-model-total')).toContainText('泄漏或丢失 0.225%');
  await expect(budget.locator('li[data-method=paper]')).toHaveCount(2);
  await expect(budget.locator('li[data-source=uv-t1]')).toContainText(/0\.080%\s*论文 0\.075%/);
  await expect(budget.locator('li[data-source=clock-static-detuning]')).toContainText(/0\.120%\s*论文 0\.126%/);

  const gateErrors = page.getByLabel('门误差', { exact: true });
  await expect(gateErrors).toHaveValue('ideal');
  await expect(page.getByTestId('machine-gate-faults')).toHaveCount(0);
  await gateErrors.selectOption('muniz-measured');
  await expect(page.getByTestId('gate-error-note')).toContainText('泄漏 0.140%、丢失 0.120%');
  await page.getByLabel('尝试次数', { exact: true }).selectOption('4096');
  const timeline = page.getByRole('slider', { name: '演示时间轴' });
  await timeline.fill('12000');
  const faults = page.getByTestId('machine-gate-faults');
  await expect(faults).toHaveAttribute('data-leakage', '3');
  await expect(faults).toHaveAttribute('data-loss', '9');
  await expect(faults).toContainText('99.29%');
  await expect(page.getByTestId('machine-lost')).toHaveAttribute('data-count', '12');
  await expect(page.getByTestId('machine-shots')).toHaveAttribute('data-completed-shots', '4084');
  await timeline.fill('10500');
  await expect(faults).not.toHaveAttribute('data-loss', '9');

  await timeline.fill('12000');
  const downloadStarted = page.waitForEvent('download');
  await page.getByRole('button', { name: '导出运行数据' }).click();
  const content = await readFile((await (await downloadStarted).path())!);
  const saved = JSON.parse(content.toString());
  expect(saved.config.gateErrors).toBe('muniz-measured');
  expect(saved.attempts.filter((attempt: { gateFault?: unknown }) => attempt.gateFault)).toHaveLength(12);

  await gateErrors.selectOption('ideal');
  await page.getByLabel('导入运行 JSON', { exact: true }).setInputFiles({ name: 'noisy-bell.json', mimeType: 'application/json', buffer: content });
  await expect(page.getByTestId('machine-record-source')).toContainText('noisy-bell.json');
  await expect(gateErrors).toHaveValue('muniz-measured');
  await expect(gateErrors).toBeDisabled();
  await timeline.fill('12000');
  await expect(faults).toHaveAttribute('data-leakage', '3');
  await expect(faults).toHaveAttribute('data-loss', '9');
});

test('Bell 补位协议中选中 CZ 泄漏的一轮，提示该原子滞留在钟态并跳过读出', async ({ page }) => {
  await page.goto('/#machine');
  await page.getByLabel('实验协议', { exact: true }).selectOption('bell-replenishment');
  await page.getByLabel('门误差', { exact: true }).selectOption('muniz-measured');
  await page.getByLabel('尝试次数', { exact: true }).selectOption('1024');
  await page.getByRole('spinbutton', { name: '回放尝试编号' }).fill('369');
  await page.getByRole('slider', { name: '演示时间轴' }).fill('15200');
  await expect(page.locator('.md-playback-note')).toContainText('第 369 次尝试的第 3 个门（CZ）使 q0 滞留在钟态 |c⟩');
  await expect(page.getByTestId('machine-gate-faults')).toHaveAttribute('data-leakage', '1');
  await expect(page.getByTestId('machine-gate-faults')).toHaveAttribute('data-loss', '4');
  await page.getByRole('spinbutton', { name: '回放尝试编号' }).fill('429');
  await expect(page.locator('.md-playback-note')).toContainText('使 q0 丢失');
});

test('拖动附录 G 输入实时重算预算，误差预算批次随之改变并保持回放位置，导入后输入锁定', async ({ page }) => {
  await page.goto('/');
  const budget = page.getByTestId('cz-error-budget');
  const total = budget.getByTestId('budget-model-total');
  const reset = budget.getByRole('button', { name: '恢复论文值' });
  await expect(total).toContainText('0.388%');
  await expect(reset).toBeDisabled();
  await page.getByLabel('门误差', { exact: true }).selectOption('muniz-budget');
  await expect(page.getByTestId('budget-sampling')).toHaveAttribute('data-active', 'true');
  await page.getByLabel('尝试次数', { exact: true }).selectOption('4096');
  const timeline = page.getByRole('slider', { name: '演示时间轴' });
  await timeline.fill('12000');
  const faults = page.getByTestId('machine-gate-faults');
  await expect(faults).toHaveAttribute('data-leakage', '7');
  await expect(faults).toHaveAttribute('data-loss', '5');

  await budget.getByRole('slider', { name: '里德堡寿命 τ' }).fill('20');
  await expect(budget.locator('li[data-source=uv-t1]')).toContainText(/τ = 20 µs[\s\S]*0\.258%/);
  await expect(budget.locator('li[data-source=uv-t1]')).toHaveAttribute('data-clipped', 'true');
  await expect(total).toContainText('0.567%');
  await expect(timeline).toHaveValue('12000');
  await expect(faults).toHaveAttribute('data-loss', '13');
  await expect(faults).toHaveAttribute('data-leakage', '6');
  await expect(page.getByTestId('gate-error-note')).toContainText('丢失 0.270%');
  await reset.click();
  await expect(total).toContainText('0.388%');
  await expect(faults).toHaveAttribute('data-loss', '5');
  await expect(reset).toBeDisabled();

  await budget.getByRole('slider', { name: '钟光漂移 σ' }).fill('80');
  await expect(budget.locator('li[data-source=clock-static-detuning]')).toContainText('高斯漂移 σ = 80 Hz');
  await timeline.fill('12000');
  const downloadStarted = page.waitForEvent('download');
  await page.getByRole('button', { name: '导出运行数据' }).click();
  const content = await readFile((await (await downloadStarted).path())!);
  expect(JSON.parse(content.toString()).config.errorInputs.clockDriftHz).toBe(80);
  await reset.click();
  await page.getByLabel('导入运行 JSON', { exact: true }).setInputFiles({ name: 'drift-80.json', mimeType: 'application/json', buffer: content });
  await expect(page.getByTestId('machine-record-source')).toContainText('drift-80.json');
  const drift = budget.getByRole('slider', { name: '钟光漂移 σ' });
  await expect(drift).toHaveValue('80');
  await expect(drift).toBeDisabled();
  await expect(page.getByTestId('budget-sampling')).toContainText('导入记录保留采样时的输入');
});
