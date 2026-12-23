import { expect, test, type Page } from '@playwright/test'

async function unlockWorkspace(page: Page, passcode = '3001') {
  await page.getByLabel('访问密码', { exact: true }).fill(passcode)
  await page.getByRole('button', { name: '进入报价系统' }).click()
  await expect(page.locator('.a4-sheet')).toBeVisible({ timeout: 10_000 })
}

test('V2.2 访问密码门禁：拦截未解锁、3001 解锁、刷新保持、右上角一键锁定', async ({
  page,
}) => {
  await page.goto('/')

  // 1. Locked by default; main workspace must NOT mount
  await expect(page.getByRole('heading', { name: '好蛙报价系统' })).toBeVisible()
  await expect(page.locator('.a4-sheet')).toHaveCount(0)

  await page.screenshot({
    path: '/Users/cody/Documents/AI/MINI-WORK/062_报价单设计/Agent/previews/v22_passcode_gate.png',
  })

  // 2. Wrong passcode shows error and stays locked
  await page.getByLabel('访问密码', { exact: true }).fill('9999')
  await page.getByRole('button', { name: '进入报价系统' }).click()
  await expect(page.getByRole('alert')).toContainText('访问密码不正确')
  await expect(page.locator('.a4-sheet')).toHaveCount(0)

  // 3. Correct passcode 3001 unlocks workspace
  await unlockWorkspace(page, '3001')
  await expect(page.locator('.a4-sheet')).toContainText('¥ 40,000.00')

  // 4. Reload stays unlocked (7-day remember)
  await page.reload()
  await expect(page.locator('.a4-sheet')).toBeVisible({ timeout: 10_000 })

  // 5. Clicking top-right lock icon locks immediately
  await page.getByRole('button', { name: '锁定系统（需重新输入密码）' }).click()
  await expect(page.getByRole('heading', { name: '好蛙报价系统' })).toBeVisible()
  await expect(page.locator('.a4-sheet')).toHaveCount(0)
})

test('V2.2 项目文件夹：新建项目文件夹、文件夹内多份报价迭代与命名、跨项目隔离', async ({
  page,
}) => {
  await page.goto('/')
  await unlockWorkspace(page, '3001')

  // 1. Click right-side "新建项目文件夹" icon
  await page.getByRole('button', { name: '新建项目文件夹' }).click()
  const drawer = page.locator('aside.project-drawer')
  await expect(drawer).toHaveClass(/is-open/)

  await drawer.getByPlaceholder('如：阶跃 · 动态影像与视觉海报').fill('阶跃 · 视觉企划')
  await drawer.getByPlaceholder('如：阶跃', { exact: true }).fill('阶跃')
  await drawer.getByPlaceholder('初版报价').fill('一轮初版报价')
  await drawer.getByRole('button', { name: '创建文件夹并开始报价' }).click()

  // Drawer enters the new folder detail view with 1 quote
  await expect(drawer.getByRole('heading', { name: '阶跃 · 视觉企划' })).toBeVisible()
  await expect(drawer).toContainText('一轮初版报价')
  await expect(drawer).toContainText('共 1 份报价单')

  // 2. Iterate a 2nd named quote inside the same folder
  await drawer.getByRole('button', { name: '迭代一份新报价' }).click()
  await drawer
    .getByPlaceholder('如：V2 降预算版 / 含3D延展方案 / 最终确认版')
    .fill('二轮含3D加项版')
  await drawer.getByRole('button', { name: '确认创建并打开' }).click()

  // Top bar should now show 2 份 and active quote name
  await expect(page.locator('.brand-context-btn')).toContainText('阶跃 · 视觉企划')
  await expect(page.locator('.brand-context-btn')).toContainText('2 份')
  await expect(page.locator('.brand-context-btn')).toContainText('二轮含3D加项版')

  // Wait for auto-save, then reopen project folder drawer and verify 2 quotes inside
  await expect(page.locator('.save-indicator')).toContainText('已保存', {
    timeout: 10_000,
  })
  await page
    .getByRole('button', { name: '项目文件夹（查看/切换项目与报价迭代）' })
    .click()
  await expect(drawer).toContainText('共 2 份报价单')
  await expect(drawer).toContainText('一轮初版报价')
  await expect(drawer).toContainText('二轮含3D加项版')

  await page.screenshot({
    path: '/Users/cody/Documents/AI/MINI-WORK/062_报价单设计/Agent/previews/v22_folder_detail.png',
  })

  // 3. Inline rename the 2nd quote inside the folder
  const secondQuoteCard = drawer
    .locator('.folder-quote-entry')
    .filter({ hasText: '二轮含3D加项版' })
  await secondQuoteCard.getByRole('button', { name: '重命名这份报价单' }).click()
  await drawer.getByLabel('报价单命名').fill('最终确认版')
  await drawer.getByRole('button', { name: '保存名称' }).click()
  await expect(drawer).toContainText('最终确认版')

  // 4. Switch to All Projects tab & create a 2nd isolated folder
  await drawer.getByRole('tab', { name: /全部项目/ }).click()
  await drawer.getByRole('button', { name: '新建项目', exact: true }).click()
  await drawer.getByPlaceholder('如：阶跃 · 动态影像与视觉海报').fill('B站跨年短片')
  await drawer.getByPlaceholder('如：阶跃', { exact: true }).fill('哔哩哔哩')
  await drawer.getByRole('button', { name: '创建文件夹并开始报价' }).click()

  await drawer.getByRole('tab', { name: /全部项目/ }).click()
  await expect(drawer.locator('.folder-card', { hasText: '阶跃 · 视觉企划' })).toContainText(
    '2 份报价',
  )
  await expect(drawer.locator('.folder-card', { hasText: 'B站跨年短片' })).toContainText(
    '1 份报价',
  )

  await page.screenshot({
    path: '/Users/cody/Documents/AI/MINI-WORK/062_报价单设计/Agent/previews/v22_folder_list.png',
  })
})

test('V2.1 回归：报价方正式抬头、3×3 Logo 切换、明暗防呆与 0px 防抖全部正常', async ({
  page,
}) => {
  await page.goto('/')
  await unlockWorkspace(page, '3001')

  await expect(page.locator('.a4-sheet')).toContainText('¥ 40,000.00')
  await expect(page.getByTestId('issuer-company-name')).toHaveText(
    '上海万得好蛙信息技术发展有限公司',
  )

  const logoSlot = page.getByTestId('header-logo-slot')
  const a4Sheet = page.locator('.a4-sheet')
  const baseSlotBox = await logoSlot.boundingBox()
  const baseSheetBox = await a4Sheet.boundingBox()

  const styleGroup = page.getByRole('group', { name: '抬头 Logo 样式' })
  const colorGroup = page.getByRole('group', { name: '抬头 Logo 配色' })

  await expect(colorGroup.getByRole('button', { name: /雾白/ })).toBeDisabled()
  await expect(colorGroup.getByRole('button', { name: /纯黑/ })).toBeEnabled()

  await styleGroup.getByRole('button', { name: '好蛙头像' }).click()
  await colorGroup.getByRole('button', { name: /纯黑/ }).click()
  await expect(logoSlot.locator('img')).toHaveAttribute(
    'src',
    /mark_frog_black\.png$/,
  )
  const frogSlotBox = await logoSlot.boundingBox()
  const frogSheetBox = await a4Sheet.boundingBox()
  expect(
    Math.abs((frogSlotBox?.height ?? 0) - (baseSlotBox?.height ?? 0)),
  ).toBeLessThan(0.5)
  expect(
    Math.abs((frogSheetBox?.height ?? 0) - (baseSheetBox?.height ?? 0)),
  ).toBeLessThan(0.5)

  const templateGroup = page.getByRole('group', { name: '视觉版式切换' })
  await templateGroup.getByRole('button', { name: '版式 B · 深色' }).click()
  await expect(colorGroup.getByRole('button', { name: /纯黑/ })).toBeDisabled()
  await expect(colorGroup.getByRole('button', { name: /雾白/ })).toBeEnabled()
  await expect(logoSlot.locator('img')).toHaveAttribute(
    'src',
    /mark_frog_white\.png$/,
  )

  const projectName = `Playwright V2.2 恢复 ${Date.now()}`
  await page.getByLabel('项目名称').fill(projectName)
  await expect(page.locator('.save-indicator')).toContainText('已保存', {
    timeout: 10_000,
  })
  await page.reload()
  await expect(page.getByLabel('项目名称')).toHaveValue(projectName)

  const modeSelector = page.getByRole('group', { name: '报价模式' })
  await modeSelector.getByRole('button', { name: '精细模式' }).click()
  await expect(page.getByRole('heading', { name: '精细设置' })).toBeVisible()
  await page.getByRole('button', { name: '当前报价快照' }).click()
  await expect(
    page.locator('aside.side-drawer', {
      has: page.getByRole('heading', { name: '当前报价快照' }),
    }),
  ).toHaveAttribute('aria-hidden', 'false')
})

test('V2.2 预览区真正适应窗口放大 + 历史快照一键存为项目内独立报价', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1920, height: 1200 })
  await page.goto('/')
  await unlockWorkspace(page, '3001')

  // 1. On 1920x1200 viewport, Fit-to-Window must scale ABOVE 100% to fill right preview box!
  const readout = page.getByTestId('preview-zoom-readout')
  const frame = page.getByTestId('preview-sheet-frame')
  await expect(readout).toBeVisible()
  const widePercent = Number((await readout.innerText()).replace('%', ''))
  expect(widePercent).toBeGreaterThan(115)

  const wideBox = await frame.boundingBox()
  expect(wideBox?.width ?? 0).toBeGreaterThan(680)
  expect(wideBox?.height ?? 0).toBeGreaterThan(960)

  await page.screenshot({
    path: '/Users/cody/Documents/AI/MINI-WORK/062_报价单设计/Agent/previews/v22_wide_fit_zoom.png',
  })

  // 2. Shrinking window dynamically reduces fit scale
  await page.setViewportSize({ width: 1200, height: 760 })
  await expect
    .poll(async () => Number((await readout.innerText()).replace('%', '')))
    .toBeLessThan(widePercent)

  // 3. Explicit 150% preset works
  await page.getByRole('button', { name: '150%' }).click()
  await expect(readout).toHaveText('150%')

  // 4. Save a manual snapshot, then promote it into an independent quote inside the project folder
  await page.getByRole('button', { name: '当前报价快照' }).click()
  const historyDrawer = page.locator('aside.side-drawer', {
    has: page.getByRole('heading', { name: '当前报价快照' }),
  })
  await historyDrawer.getByPlaceholder(/版本/).fill('10-15S片子报价')
  await historyDrawer.getByRole('button', { name: '保存当前版本' }).click()
  await expect(historyDrawer).toContainText('10-15S片子报价')

  await historyDrawer.getByRole('button', { name: '存为项目内报价' }).first().click()
  await expect(page.locator('.brand-context-btn')).toContainText('2 份')
  await expect(page.locator('.brand-context-btn')).toContainText('10-15S片子报价')
})

test('V3 版式 C（照片上传、自由拖拽与缩放）与版式 D（5 款 ASCII 切换 + 固定槽位 0px 防抖）', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1680, height: 1050 })
  await page.goto('/')
  await unlockWorkspace(page, '3001')

  const templateGroup = page.getByRole('group', { name: '视觉版式切换' })

  // 1. Switch to Layout C · Vintage Ledger
  await templateGroup.getByRole('button', { name: '版式 C · 复古' }).click()
  await expect(page.locator('.a4-layout-c')).toBeVisible()
  await expect(page.getByLabel('版式 C 参考照片设置')).toBeVisible()
  // Top HOWFROG wordmark removed; only 报价单 remains at top
  await expect(
    page.locator('.a4-layout-c img[src*="wordmark_dark"]'),
  ).toHaveCount(0)

  // Verify browser tab favicon points to bright-green asterisk (no FF)
  await expect(page.locator('link[rel="icon"][type="image/svg+xml"]')).toHaveAttribute(
    'href',
    /hf-favicon\.svg/,
  )

  // Verify placeholder scales BOTH width AND height proportionally even before uploading!
  const placeholderBox1 = await page.getByTestId('vintage-photo-layer').boundingBox()
  await page.getByLabel('照片等比缩放大小').fill('130')
  const placeholderBox2 = await page.getByTestId('vintage-photo-layer').boundingBox()
  expect((placeholderBox2?.width ?? 0)).toBeGreaterThan((placeholderBox1?.width ?? 0) + 40)
  expect((placeholderBox2?.height ?? 0)).toBeGreaterThan((placeholderBox1?.height ?? 0) + 25)
  await page.getByLabel('照片等比缩放大小').fill('100')

  // Upload a real local photo into Layout C photo layer
  const photoInput = page
    .getByLabel('版式 C 参考照片设置')
    .locator('input[type="file"]')
  await photoInput.setInputFiles(
    '/Users/cody/Documents/AI/MINI-WORK/062_报价单设计/062_报价单设计 Resources/ref_04_vintage_red_menu_photo.jpg',
  )
  const photoLayer = page.getByTestId('vintage-photo-layer')
  const photoImg = photoLayer.locator('img')
  await expect(photoImg).toBeVisible()

  // Hover & drag directly on the black-bg-green-text "拖拽挪位" handle!
  await photoLayer.hover()
  const dragHandle = page.getByTestId('vintage-photo-drag-handle')
  await expect(dragHandle).toBeVisible()
  const beforeDragBox = await photoLayer.boundingBox()
  const handleBox = await dragHandle.boundingBox()
  if (handleBox) {
    await page.mouse.move(
      handleBox.x + handleBox.width / 2,
      handleBox.y + handleBox.height / 2,
    )
    await page.mouse.down()
    await page.mouse.move(
      handleBox.x + handleBox.width / 2 + 70,
      handleBox.y + handleBox.height / 2 + 30,
      { steps: 6 },
    )
    await page.mouse.up()
  }
  const afterDragBox = await photoLayer.boundingBox()
  expect((afterDragBox?.x ?? 0)).toBeGreaterThan((beforeDragBox?.x ?? 0) + 40)

  // Drag bottom-right corner handle DOWNWARD/DIAGONALLY and verify BOTH width AND height scale strictly proportionally!
  const beforeResizeBox = await photoImg.boundingBox()
  const resizeHandle = page.getByTestId('vintage-photo-resize-handle')
  const rBox = await resizeHandle.boundingBox()
  if (rBox) {
    await page.mouse.move(rBox.x + rBox.width / 2, rBox.y + rBox.height / 2)
    await page.mouse.down()
    await page.mouse.move(
      rBox.x + rBox.width / 2 - 45,
      rBox.y + rBox.height / 2 - 45,
      { steps: 6 },
    )
    await page.mouse.up()
  }
  const afterResizeBox = await photoImg.boundingBox()
  expect((afterResizeBox?.width ?? 0)).toBeLessThan((beforeResizeBox?.width ?? 0) - 20)
  expect((afterResizeBox?.height ?? 0)).toBeLessThan((beforeResizeBox?.height ?? 0) - 20)
  const ratios = await photoImg.evaluate((el) => {
    const img = el as HTMLImageElement
    const r = img.getBoundingClientRect()
    return {
      natural: img.naturalWidth / img.naturalHeight,
      rendered: r.width / r.height,
    }
  })
  expect(Math.abs(ratios.natural - ratios.rendered)).toBeLessThan(0.04)

  // Verify rotation via quick preset chip (-3°)
  await page
    .getByRole('group', { name: '快捷旋转角度' })
    .getByRole('button', { name: '-3°' })
    .click()
  await expect(photoLayer).toHaveCSS('transform', /matrix/)

  // Regression: in print/PDF media, rotated photo must NOT use a blurred box-shadow
  // (Chromium Skia PDF rasterizes blurred rotated box-shadow into a gray AABB box)
  await page.emulateMedia({ media: 'print' })
  const printPhotoStyle = await photoLayer.evaluate((el) => {
    const cs = window.getComputedStyle(el)
    return { boxShadow: cs.boxShadow, outlineStyle: cs.outlineStyle }
  })
  expect(printPhotoStyle.outlineStyle).toBe('none')
  expect(printPhotoStyle.boxShadow).toMatch(/2px 3px 0px 0px/)
  await page.emulateMedia({ media: 'screen' })

  await page.screenshot({
    path: '/Users/cody/Documents/AI/MINI-WORK/062_报价单设计/Agent/previews/v3_web_layout_c.png',
  })

  // 2. Switch to Layout D · Retro Code UI & verify RMB · 1% badge removed + 0px shift on both fixed slots
  await templateGroup.getByRole('button', { name: '版式 D · 代码' }).click()
  await expect(page.locator('.a4-layout-d')).toBeVisible()
  await expect(page.locator('.a4-layout-d')).not.toContainText('RMB · 1%')

  const cardSlot = page.getByTestId('ascii-card-slot')
  const bannerSlot = page.getByTestId('ascii-banner-slot')
  const sheet = page.locator('.a4-layout-d')

  const baseCardBox = await cardSlot.boundingBox()
  const baseBannerBox = await bannerSlot.boundingBox()
  const baseSheetBox = await sheet.boundingBox()

  // Cycle through floppy, disc, horse, frame, and custom multi-line ASCII
  const cardGroup = page.getByRole('group', { name: '右上角 ASCII 图案选择' })
  for (const label of ['3.5 寸软盘', '光学碟片', '骑马序列帧', '图片符号']) {
    await cardGroup.getByRole('button', { name: label }).click()
    const nextCardBox = await cardSlot.boundingBox()
    const nextSheetBox = await sheet.boundingBox()
    expect(
      Math.abs((nextCardBox?.height ?? 0) - (baseCardBox?.height ?? 0)),
    ).toBeLessThan(0.6)
    expect(
      Math.abs((nextSheetBox?.height ?? 0) - (baseSheetBox?.height ?? 0)),
    ).toBeLessThan(0.6)
  }

  // Test horse preset visible + middle slot switched to custom text & custom ASCII with 0px shift
  await cardGroup.getByRole('button', { name: '骑马序列帧' }).click()
  await expect(cardSlot).toContainText('MOTION.SEQ')

  const bannerGroup = page.getByRole('group', { name: '中间 ASCII 槽位模式' })
  await bannerGroup.getByRole('button', { name: '纯文字槽位' }).click()
  await page
    .getByPlaceholder('输入要展示在报价明细下方的文字说明…')
    .fill('HOWFROG STUDIO // 10-15S AIGC 动态影像与视觉海报特别报价方案')
  await expect(page.getByTestId('ascii-banner-text-view')).toContainText(
    'HOWFROG STUDIO',
  )
  const textBannerBox = await bannerSlot.boundingBox()
  expect(
    Math.abs((textBannerBox?.height ?? 0) - (baseBannerBox?.height ?? 0)),
  ).toBeLessThan(0.6)

  // Switch back to dual-pole ASCII wave for crisp screenshot
  await bannerGroup.getByRole('button', { name: '双极干涉波' }).click()
  await page.screenshot({
    path: '/Users/cody/Documents/AI/MINI-WORK/062_报价单设计/Agent/previews/v3_web_layout_d.png',
  })

  // Reload persistence check (keeps Layout D + horse preset)
  await expect(page.locator('.save-indicator')).toContainText('已保存', {
    timeout: 10_000,
  })
  await page.reload()
  await expect(page.locator('.a4-layout-d')).toBeVisible()
  await expect(page.getByTestId('ascii-card-slot')).toContainText('MOTION.SEQ')
})

test('V3.1 整包取整与自定义打包价覆写：一键抹零、手动输入、差额行显隐、全版式同步与刷新持久化', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 960 })
  await page.goto('/')
  await unlockWorkspace(page)

  // Modify second line item price so calculated inclusive total has ugly cents (e.g. .01 / .10)
  const posterUnitInput = page.getByLabel('海报 Layout（涉及 AIGC） 未税单价')
  await posterUnitInput.fill('4020.67')
  await posterUnitInput.blur()
  await expect(page.getByTestId('quote-grand-total-amount')).toContainText(
    '40,062.63',
  )

  // 1. One-click 抹零到百 -> overrides grand total cleanly to 40,000.00 and shows rounding adjustment
  await page
    .getByRole('group', { name: '一键整包取整' })
    .getByRole('button', { name: '抹零到百' })
    .click()
  await expect(page.getByTestId('quote-grand-total-label')).toContainText(
    '含税总价',
  )
  await expect(page.getByTestId('quote-grand-total-label')).not.toContainText(
    '打包取整',
  )
  await expect(page.getByTestId('quote-grand-total-amount')).toContainText(
    '40,000.00',
  )
  await expect(page.getByTestId('quote-package-adjustment')).toContainText(
    '-¥ 62.63',
  )

  // 2. Manual custom whole package price (e.g. 38800) overrides across all layouts
  const pkgInput = page.getByLabel('自定义整包打包价')
  await pkgInput.fill('38800')
  await page.getByRole('button', { name: '设为打包价' }).click()
  await expect(page.getByTestId('quote-grand-total-amount')).toContainText(
    '38,800.00',
  )
  await expect(page.getByTestId('package-diff-note')).toContainText('38,800.00')

  // Verify parity on Layout B, Layout C, and Layout D
  const templateGroup = page.getByRole('group', { name: '视觉版式切换' })
  for (const label of ['版式 B · 浅色', '版式 C · 复古', '版式 D · 代码']) {
    await templateGroup.getByRole('button', { name: label }).click()
    await expect(page.getByTestId('quote-grand-total-label')).toContainText(
      '含税总价',
    )
    await expect(page.getByTestId('quote-grand-total-label')).not.toContainText(
      '打包取整',
    )
    await expect(page.getByTestId('quote-grand-total-amount')).toContainText(
      '38,800.00',
    )
    await expect(page.getByTestId('quote-package-adjustment')).toBeVisible()
  }

  // 3. Toggle off adjustment row -> pure clean override without extra line, persists across reload
  await page.getByLabel('在报价单正文显示「整包取整差额」行').uncheck()
  await expect(page.getByTestId('quote-package-adjustment')).toHaveCount(0)
  await expect(page.getByTestId('quote-grand-total-amount')).toContainText(
    '38,800.00',
  )

  await expect(page.locator('.save-indicator')).toContainText('已保存', {
    timeout: 10_000,
  })
  await page.reload()
  await expect(page.getByTestId('quote-grand-total-amount')).toContainText(
    '38,800.00',
  )
  await expect(page.getByTestId('quote-package-adjustment')).toHaveCount(0)

  // 4. Reset to calculated total
  await page.getByRole('button', { name: '恢复计算价' }).click()
  await expect(page.getByTestId('quote-grand-total-label')).toContainText(
    '含税总价',
  )
  await expect(page.getByTestId('quote-grand-total-label')).not.toContainText(
    '打包取整',
  )
  await expect(page.getByTestId('quote-grand-total-amount')).toContainText(
    '40,062.63',
  )
})

function countPdfPages(pdfBuffer: Buffer): number {
  return (pdfBuffer.toString('latin1').match(/\/Type\s*\/Page\b/g) || []).length
}

test('V3.1.1 PDF 单页防溢出回归：全部 6 套版式（含整包取整行与 4 项明细）均严格导出 1 页且无空白灰页', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 960 })
  await page.goto('/')
  await unlockWorkspace(page)

  // Enable package rounding adjustment row (previously pushed Layout A to 2 pages with a blank gray Page 1)
  const posterUnitInput = page.getByLabel('海报 Layout（涉及 AIGC） 未税单价')
  await posterUnitInput.fill('4020.67')
  await posterUnitInput.blur()
  await page
    .getByRole('group', { name: '一键整包取整' })
    .getByRole('button', { name: '抹零到百' })
    .click()
  await expect(page.getByTestId('quote-package-adjustment')).toBeVisible()

  const templateGroup = page.getByRole('group', { name: '视觉版式切换' })
  const allTemplates = [
    '版式 A · 浅色',
    '版式 A · 深色',
    '版式 B · 浅色',
    '版式 B · 深色',
    '版式 C · 复古',
    '版式 D · 代码',
  ]

  for (const label of allTemplates) {
    await templateGroup.getByRole('button', { name: label }).click()
    await expect(page.getByTestId('preview-sheet-frame')).toHaveAttribute(
      'data-print-fit',
      'single',
    )

    if (label.startsWith('版式 A')) {
      const display = await page
        .locator('.a4-sheet')
        .evaluate((el) => window.getComputedStyle(el).display)
      expect(display).toBe('block')
    }

    const pdfCss = await page.pdf({
      printBackground: true,
      preferCSSPageSize: true,
    })
    expect(countPdfPages(pdfCss), `${label} (CSS page size)`).toBe(1)

    const pdfA4 = await page.pdf({
      printBackground: true,
      format: 'A4',
    })
    expect(countPdfPages(pdfA4), `${label} (A4)`).toBe(1)
  }

  // Add 2 more line items (4 items + package rounding) and verify Layout A & D still export cleanly as 1 page
  const addBtn = page.getByRole('button', { name: /新增/ }).first()
  await addBtn.click()
  await addBtn.click()

  for (const label of ['版式 A · 浅色', '版式 D · 代码']) {
    await templateGroup.getByRole('button', { name: label }).click()
    const pdfCss = await page.pdf({
      printBackground: true,
      preferCSSPageSize: true,
    })
    expect(countPdfPages(pdfCss), `${label} 4-items`).toBe(1)
  }
})
