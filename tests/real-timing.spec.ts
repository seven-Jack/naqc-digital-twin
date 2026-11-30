import { expect, test } from '@playwright/test';

test('真实时序按论文时长换算回放位置，逐步标出依据，点选阶段可跳转回放', async ({ page }) => {
  await page.goto('/');
  const timing = page.getByRole('region', { name: '真实时序' });
  await expect(timing.getByTestId('real-timing-total')).toHaveText('320.8 ms');
  await expect(timing.getByTestId('real-timing-batch')).toHaveText('82 s');
  const timeline = page.getByRole('slider', { name: '演示时间轴' });
  await timeline.fill('7731');
  await expect(page.getByTestId('real-elapsed')).toHaveText('真实 240.5 / 320.8 ms');
  await expect(timing.getByTestId('real-timing-elapsed')).toHaveText('240.5 ms');
  await expect(timing.locator('li[aria-current=step]')).toHaveAttribute('data-stage-id', 'gates');
  await expect(timing.locator('li[data-stage-id=gates]')).toContainText('627 µs');
  await expect(timing.getByRole('img', { name: /共 320\.8 ms：装载 59\.8%，成像 32\.4%.*量子门 0\.20%/ })).toBeVisible();
  await expect(timing.locator('li[data-kind=unreported]')).toHaveCount(1);
  await expect(timing.locator('li[data-kind=unreported]')).toContainText('钟态再泵浦');
  const cooling = timing.locator('li[data-stage-id=cooling]');
  await expect(cooling).toContainText('182 ms');
  await expect(cooling.getByRole('link', { name: 'Norcia 2024 · 附录 A', exact: true }))
    .toHaveAttribute('href', 'https://doi.org/10.1103/PRXQuantum.5.030316');
  await expect(timing.getByRole('region', { name: '同平台其他实验的时序' })).toContainText('33.7 ms');

  await timing.locator('li[data-stage-id=readout] button').click();
  await expect(page.getByTestId('machine-stage')).toHaveAttribute('data-stage-id', 'readout');
  await expect(timeline).toHaveValue('9950');
  await expect(page.getByTestId('real-elapsed')).toHaveText('真实 242.7 / 320.8 ms');

  await page.getByLabel('尝试次数', { exact: true }).selectOption('4096');
  await expect(timing.getByTestId('real-timing-batch')).toHaveText('21.9 min');
  await page.getByLabel('实验协议', { exact: true }).selectOption('bell-replenishment');
  await expect(timing.locator('ol > li')).toHaveCount(12);
  await expect(timing.getByTestId('real-timing-total')).toHaveText('382.8 ms');
  await expect(timing.locator('li[data-stage-id=occupancy-recheck]')).toContainText('26.0 ms');
});

test('平台进展区分期刊、预印本与公告，设备详情列出带章节的公开参数', async ({ page }) => {
  await page.goto('/');
  const milestones = page.getByRole('region', { name: '同一平台的进展' });
  await expect(milestones.getByRole('listitem')).toHaveCount(8);
  await expect(milestones.locator('li[data-kind="期刊论文"]')).toHaveCount(4);
  await expect(milestones.locator('li[data-kind="预印本"]')).toHaveCount(2);
  await expect(milestones.getByRole('listitem').last()).toContainText('Magne');
  await expect(milestones.getByRole('link', { name: /arXiv:2606\.04079/ })).toHaveAttribute('href', 'https://arxiv.org/abs/2606.04079');

  await page.getByTestId('equipment-open-vacuum').click();
  const panel = page.getByTestId('equipment-panel');
  const parameters = panel.locator('.eq-parameters');
  await expect(parameters).toContainText('518 G，沿 x 方向');
  await expect(parameters.getByRole('link', { name: 'Norcia 等 · PRX 13, 041034 · 附录 B', exact: true }))
    .toHaveAttribute('href', 'https://doi.org/10.1103/PhysRevX.13.041034');
  await panel.getByLabel('切换设备').selectOption('source');
  await expect(parameters).toContainText('约 80 ms 填满储备阵列');
  await expect(parameters).toContainText('同平台分区装置');
});

test('窄屏直达真实时序，不产生横向滚动', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#machine/timing');
  const timing = page.getByRole('region', { name: '真实时序' });
  await expect(timing).toBeFocused();
  await expect(timing.getByTestId('real-timing-total')).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('region', { name: '同一平台的进展' }).scrollIntoViewIfNeeded();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
