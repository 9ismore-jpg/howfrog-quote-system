import { expect, test } from '@playwright/test'

test('离线报价核心流程可加载、恢复、精细锁价并打开历史面板', async ({
  page,
}) => {
  await page.goto('/')

  await expect(page.getByText('好蛙报价', { exact: true })).toBeVisible()
  await expect(page.getByRole('group', { name: '报价模式' })).toBeVisible()
  await expect(page.getByRole('heading', { name: '制作工序' })).toBeVisible()
  await expect(page.getByRole('heading', { name: '未命名报价项目' })).toBeVisible()

  const projectName = `Playwright 离线恢复 ${Date.now()}`
  const projectNameInput = page.getByLabel('项目名称')
  await projectNameInput.fill(projectName)
  await expect(page.locator('.save-indicator')).toContainText('正在保存')
  await expect(page.locator('.save-indicator')).toContainText('已保存', {
    timeout: 10_000,
  })

  await page.reload()
  await expect(page.getByLabel('项目名称')).toHaveValue(projectName)
  await expect(page.getByRole('heading', { name: projectName })).toBeVisible()

  const modeSelector = page.getByRole('group', { name: '报价模式' })
  const preciseMode = modeSelector.getByRole('button', { name: '精细模式' })
  await preciseMode.click()
  await expect(preciseMode).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('heading', { name: '精细设置' })).toBeVisible()

  const firstCategory = page.locator('article.category-block').first()
  await firstCategory.getByRole('button', { name: '锁定当前金额' }).click()
  await expect(
    firstCategory.getByRole('button', { name: '解除金额锁定' }),
  ).toBeVisible()
  await expect(
    firstCategory.getByLabel('前期策划方案 含税金额'),
  ).toBeEnabled()

  await page.getByRole('button', { name: '版本历史' }).click()
  const historyPanel = page.locator('aside.side-drawer', {
    has: page.getByRole('heading', { name: '版本历史' }),
  })
  await expect(historyPanel).toHaveAttribute('aria-hidden', 'false')
  await expect(
    historyPanel.getByRole('heading', { name: '版本历史' }),
  ).toBeVisible()
  await expect(historyPanel.getByLabel('版本名称')).toBeVisible()
})
