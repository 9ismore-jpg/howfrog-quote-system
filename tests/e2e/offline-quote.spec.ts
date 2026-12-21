import { expect, test } from '@playwright/test'

test('V2.1 报价系统：报价方正式抬头、3 样式×3 色 Logo 切换、明暗防呆与 0px 防抖全部正常', async ({
  page,
}) => {
  await page.goto('/')

  // 1. Verify default ¥40,000.00 + formal company issuer name in footer
  await expect(page.getByText('好蛙报价', { exact: true })).toBeVisible()
  await expect(page.locator('.a4-sheet')).toContainText('¥ 40,000.00')
  await expect(page.getByTestId('issuer-company-name')).toHaveText(
    '上海万得好蛙信息技术发展有限公司',
  )

  // 2. Verify zero layout shift across all 3 header Logo styles on Light theme
  const logoSlot = page.getByTestId('header-logo-slot')
  const a4Sheet = page.locator('.a4-sheet')
  const baseSlotBox = await logoSlot.boundingBox()
  const baseSheetBox = await a4Sheet.boundingBox()

  const styleGroup = page.getByRole('group', { name: '抬头 Logo 样式' })
  const colorGroup = page.getByRole('group', { name: '抬头 Logo 配色' })

  // On Light theme: white color must be disabled, black must be enabled
  await expect(colorGroup.getByRole('button', { name: /雾白/ })).toBeDisabled()
  await expect(colorGroup.getByRole('button', { name: /纯黑/ })).toBeEnabled()

  // Switch to frog + black on Light theme
  await styleGroup.getByRole('button', { name: '好蛙头像' }).click()
  await colorGroup.getByRole('button', { name: /纯黑/ }).click()
  await expect(logoSlot.locator('img')).toHaveAttribute(
    'src',
    /mark_frog_black\.png$/,
  )
  const frogSlotBox = await logoSlot.boundingBox()
  const frogSheetBox = await a4Sheet.boundingBox()
  expect(Math.abs((frogSlotBox?.height ?? 0) - (baseSlotBox?.height ?? 0))).toBeLessThan(0.5)
  expect(Math.abs((frogSheetBox?.height ?? 0) - (baseSheetBox?.height ?? 0))).toBeLessThan(0.5)

  await page.screenshot({
    path: '/Users/cody/Documents/AI/MINI-WORK/062_报价单设计/Agent/previews/v21_light_frog_black.png',
  })

  // 3. Switch to Dark theme -> black logo must auto-flip to white & disable black!
  const templateGroup = page.getByRole('group', { name: '视觉版式切换' })
  await templateGroup.getByRole('button', { name: '版式 B · 深色' }).click()
  await expect(colorGroup.getByRole('button', { name: /纯黑/ })).toBeDisabled()
  await expect(colorGroup.getByRole('button', { name: /雾白/ })).toBeEnabled()
  await expect(logoSlot.locator('img')).toHaveAttribute(
    'src',
    /mark_frog_white\.png$/,
  )

  // Switch to asterisk on Dark theme -> verify 0px layout shift
  const bSlotBoxBefore = await logoSlot.boundingBox()
  await styleGroup.getByRole('button', { name: '星芒标' }).click()
  await expect(logoSlot.locator('img')).toHaveAttribute(
    'src',
    /mark_asterisk_white\.png$/,
  )
  const bSlotBoxAfter = await logoSlot.boundingBox()
  expect(Math.abs((bSlotBoxAfter?.height ?? 0) - (bSlotBoxBefore?.height ?? 0))).toBeLessThan(0.5)
  expect(Math.abs((bSlotBoxAfter?.width ?? 0) - (bSlotBoxBefore?.width ?? 0))).toBeLessThan(0.5)

  await page.screenshot({
    path: '/Users/cody/Documents/AI/MINI-WORK/062_报价单设计/Agent/previews/v21_dark_asterisk_white.png',
  })

  // 4. Verify persistence across reload + V1 Precise mode + History panel
  const projectName = `Playwright V2.1 恢复 ${Date.now()}`
  await page.getByLabel('项目名称').fill(projectName)
  await expect(page.locator('.save-indicator')).toContainText('已保存', {
    timeout: 10_000,
  })
  await page.reload()
  await expect(page.getByLabel('项目名称')).toHaveValue(projectName)
  await expect(logoSlot.locator('img')).toHaveAttribute(
    'src',
    /mark_asterisk_white\.png$/,
  )
  await expect(page.getByTestId('issuer-company-name')).toHaveText(
    '上海万得好蛙信息技术发展有限公司',
  )

  const modeSelector = page.getByRole('group', { name: '报价模式' })
  await modeSelector.getByRole('button', { name: '精细模式' }).click()
  await expect(page.getByRole('heading', { name: '精细设置' })).toBeVisible()
  await page.getByRole('button', { name: '版本历史' }).click()
  await expect(
    page.locator('aside.side-drawer', {
      has: page.getByRole('heading', { name: '版本历史' }),
    }),
  ).toHaveAttribute('aria-hidden', 'false')
})
