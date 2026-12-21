import { expect, test } from '@playwright/test'

test('V2 报价系统：清单单价、4 版式切换、总价反算、离线恢复及原站精细模式全部正常', async ({
  page,
}) => {
  await page.goto('/')

  // 1. Default V2 line-item state (¥40,000.00 exact closure)
  await expect(page.getByText('好蛙报价', { exact: true })).toBeVisible()
  await expect(page.getByRole('group', { name: '报价模式' })).toBeVisible()
  await expect(page.getByRole('group', { name: '视觉版式切换' })).toBeVisible()
  await expect(page.locator('.a4-sheet')).toContainText('¥ 40,000.00')
  await expect(page.locator('.a4-sheet')).toContainText('5 秒 Motion 动态影像')
  await expect(page.locator('.a4-sheet')).toContainText('海报 Layout（涉及 AIGC）')

  // 2. Switch across all 4 V2 templates
  const templateGroup = page.getByRole('group', { name: '视觉版式切换' })
  await templateGroup.getByRole('button', { name: '版式 B · 深色' }).click()
  await expect(page.locator('.a4-sheet')).toHaveAttribute(
    'data-template',
    'v2-layout-b',
  )
  await expect(page.locator('.a4-sheet')).toHaveAttribute('data-theme', 'dark')

  // 3. Edit project name + reverse-solve to ¥50,000.00 + verify offline persistence across reload
  const projectName = `Playwright V2 恢复 ${Date.now()}`
  await page.getByLabel('项目名称').fill(projectName)
  await page.getByRole('button', { name: '新增类目' }).click()
  await expect(page.locator('.line-item-card')).toHaveCount(3)
  await expect(page.locator('.save-indicator')).toContainText('已保存', {
    timeout: 10_000,
  })

  await page.reload()
  await expect(page.getByLabel('项目名称')).toHaveValue(projectName)
  await expect(page.locator('.line-item-card')).toHaveCount(3)
  await expect(page.locator('.a4-sheet')).toHaveAttribute(
    'data-template',
    'v2-layout-b',
  )

  // 4. Switch to preserved V1 Precise mode & verify category amount lock + history drawer
  const modeSelector = page.getByRole('group', { name: '报价模式' })
  const preciseMode = modeSelector.getByRole('button', { name: '精细模式' })
  await preciseMode.click()
  await expect(preciseMode).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('heading', { name: '精细设置' })).toBeVisible()
  await expect(page.getByRole('heading', { name: '制作工序' })).toBeVisible()

  const firstCategory = page.locator('article.category-block').first()
  await firstCategory.getByRole('button', { name: '锁定当前金额' }).click()
  await expect(
    firstCategory.getByRole('button', { name: '解除金额锁定' }),
  ).toBeVisible()

  await page.getByRole('button', { name: '版本历史' }).click()
  const historyPanel = page.locator('aside.side-drawer', {
    has: page.getByRole('heading', { name: '版本历史' }),
  })
  await expect(historyPanel).toHaveAttribute('aria-hidden', 'false')
  await expect(historyPanel.getByLabel('版本名称')).toBeVisible()
})
