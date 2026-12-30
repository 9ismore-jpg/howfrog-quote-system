import { expect, test } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'

function countPdfPages(pdfBuffer: Buffer): number {
  return (pdfBuffer.toString('latin1').match(/\/Type\s*\/Page\b/g) || []).length
}

const PDF_OUT_DIR =
  '/Users/cody/.gemini/antigravity/brain/bf2e4248-e1ea-4c4a-b746-029d3bd28b30/scratch/cloud_external_pdfs'

test('V4.0 云端三层账号闭环：站长初始化+3001数据迁移+邀请码成员(含好蛙Logo)+外部用户(无Logo禁上传+6版式严格1页A4)', async ({
  page,
}) => {
  fs.mkdirSync(PDF_OUT_DIR, { recursive: true })
  await page.setViewportSize({ width: 1440, height: 960 })
  await page.goto('/')

  // ===== 1. Owner First-Time Bootstrap =====
  await expect(page.getByRole('tab', { name: '首次初始化站长' })).toBeVisible()
  await page.getByLabel('站长初始化口令').fill('E2E-OWNER-KEY-2026')
  await page.getByLabel('用户名').fill('cody')
  await page.getByLabel('昵称').fill('Cody 站长')
  await page.getByLabel('密码', { exact: true }).fill('cody-pass-2026')
  await page.getByLabel('确认密码').fill('cody-pass-2026')
  await page.getByRole('button', { name: '初始化站长账号并进入' }).click()

  await expect(page.locator('.a4-sheet')).toBeVisible({ timeout: 10_000 })
  await expect(page.getByTestId('issuer-company-name')).toHaveText(
    '上海万得好蛙信息技术发展有限公司',
  )
  await expect(page.getByTestId('header-logo-slot')).toBeVisible()

  // Edit Owner's private quote so we can verify ZERO leakage to other tiers
  await page.getByLabel('项目名称').fill('Cody 机密动画大单')
  await expect(page.locator('.save-indicator')).toContainText('已同步', {
    timeout: 10_000,
  })

  // Seed legacy local 3001 IndexedDB inside browser & verify Owner 1-click backup + migration!
  await page.evaluate(async () => {
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.open('frog-quote-offline')
      req.onupgradeneeded = () => {
        const db = req.result
        if (!db.objectStoreNames.contains('projects')) {
          db.createObjectStore('projects', { keyPath: 'id' })
        }
        if (!db.objectStoreNames.contains('quotes')) {
          db.createObjectStore('quotes', { keyPath: 'id' })
        }
        if (!db.objectStoreNames.contains('versions')) {
          db.createObjectStore('versions', { keyPath: 'id' })
        }
      }
      req.onerror = () => reject(req.error)
      req.onsuccess = () => {
        const db = req.result
        const tx = db.transaction(['projects', 'quotes'], 'readwrite')
        const now = '2026-12-29T10:00:00.000Z'
        tx.objectStore('projects').put({
          id: 'project_legacy_3001',
          name: '旧版3001历史项目',
          customerName: '阶跃老客户',
          createdAt: now,
          updatedAt: now,
        })
        tx.objectStore('quotes').put({
          schemaVersion: 1,
          id: 'quote_legacy_3001',
          folderId: 'project_legacy_3001',
          quoteTitle: '3001 归档终稿',
          mode: 'items',
          status: 'confirmed',
          templateId: 'v2-a-light',
          metadata: {
            projectName: '旧版3001历史项目',
            customerName: '阶跃老客户',
            issuerName: '上海万得好蛙信息技术发展有限公司',
            quoteNumber: 'HF-LEGACY-3001',
            quoteDate: '2026-12-29',
            validUntil: '2027-01-03',
            currency: 'CNY',
            notes: '',
          },
          totalCents: 6_820_000,
          moneyBasis: 'tax-inclusive',
          taxRateBps: 100,
          phaseWeights: { early: 1800, middle: 5700, late: 2500 },
          creativeBias: 0,
          compensationScope: 'all',
          roundingUnitYuan: 1,
          categories: [],
          lineItems: [
            {
              id: 'line_legacy_1',
              titleZh: '15 秒三维片头',
              titleEn: '15s 3D Opener',
              qty: 1,
              unit: '条',
              unitPriceCents: 6_752_475,
            },
          ],
          terms: [],
          createdAt: now,
          updatedAt: now,
        })
        tx.oncomplete = () => {
          db.close()
          resolve()
        }
        tx.onerror = () => reject(tx.error)
      }
    })
  })

  // Open Owner Account & Admin drawer
  await page.getByTestId('open-account-btn').click()
  const accountDrawer = page.locator('aside.account-drawer')
  await expect(accountDrawer).toBeVisible()
  await expect(page.getByTestId('legacy-migration-card')).toContainText(
    '检测到本机旧版（3001）离线报价库',
  )

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    accountDrawer.getByRole('button', { name: '备份并一键导入云端' }).click(),
  ])
  expect(download.suggestedFilename()).toContain('HOWFROG_local_3001_backup_')
  await expect(page.locator('.toast')).toContainText('已自动下载本地备份并导入云端')

  // Generate 1-use invite code for Tier 2 studio_member
  await accountDrawer.getByRole('tab', { name: '邀请码与用户管理' }).click()
  await accountDrawer.getByLabel('邀请码备注').fill('合作制片小王')
  await accountDrawer.getByRole('button', { name: '生成' }).click()
  const inviteCodeEl = accountDrawer.locator('.invite-code').first()
  await expect(inviteCodeEl).toBeVisible()
  const inviteCode = (await inviteCodeEl.innerText()).trim()
  expect(inviteCode).toMatch(/^HF-/)

  // Close drawer & verify migrated 3001 project exists in Owner's project folders
  await accountDrawer.getByRole('button', { name: '关闭面板' }).click()
  await page
    .getByRole('button', { name: '项目文件夹（查看/切换项目与报价迭代）' })
    .click()
  const projectDrawer = page.locator('aside.project-drawer')
  await projectDrawer.getByRole('tab', { name: /全部项目/ }).click()
  await expect(projectDrawer).toContainText('旧版3001历史项目')
  await expect(page.locator('.a4-sheet')).toContainText('Cody 机密动画大单')
  await page.locator('.drawer-backdrop.is-open').click()

  // Logout Owner
  await page.getByRole('button', { name: '退出登录' }).click()
  await expect(page.getByRole('tab', { name: '登录' })).toBeVisible()
  // Bootstrap tab must be permanently gone!
  await expect(page.getByRole('tab', { name: '首次初始化站长' })).toHaveCount(0)

  // ===== 2. Tier 2: Invited Studio Member (HAS HOWFROG Logo, ZERO Owner Data) =====
  await page.getByRole('tab', { name: '注册账号' }).click()
  await page.getByLabel('用户名').fill('wang_producer')
  await page.getByLabel('密码', { exact: true }).fill('member-pass-123')
  await page.getByLabel('确认密码').fill('member-pass-123')
  await page.getByLabel('好蛙邀请码').fill(inviteCode)
  await expect(page.getByTestId('register-role-preview')).toContainText(
    '好蛙成员',
  )
  await page.getByRole('button', { name: '创建我的独立报价空间' }).click()

  await expect(page.locator('.a4-sheet')).toBeVisible({ timeout: 10_000 })
  // MUST have HOWFROG Logo & 3x3 picker
  await expect(page.getByTestId('header-logo-slot')).toBeVisible()
  await expect(page.getByRole('group', { name: '抬头 Logo 样式' })).toBeVisible()
  // MUST NOT see ANY of Cody's private projects!
  await expect(page.locator('.a4-sheet')).not.toContainText('Cody 机密动画大单')
  await expect(page.locator('.a4-sheet')).not.toContainText('旧版3001历史项目')
  await page
    .getByRole('button', { name: '项目文件夹（查看/切换项目与报价迭代）' })
    .click()
  await expect(projectDrawer).not.toContainText('Cody 机密动画大单')
  await expect(projectDrawer).not.toContainText('旧版3001历史项目')
  await page.locator('.drawer-backdrop.is-open').click()

  // Logout Member
  await page.getByRole('button', { name: '退出登录' }).click()

  // ===== 3. Tier 3: External User (NO Invite Code -> Clean, NO HOWFROG Logo, NO Logo Upload, 6-Template 1-Page PDF) =====
  await page.getByRole('tab', { name: '注册账号' }).click()
  await page.getByLabel('用户名').fill('galaxy_guest')
  await page.getByLabel('密码', { exact: true }).fill('guest-pass-123')
  await page.getByLabel('确认密码').fill('guest-pass-123')
  await page.getByLabel('默认公司抬头').fill('星河视觉设计工作室')
  await expect(page.getByTestId('register-role-preview')).toContainText(
    '外部用户',
  )
  await page.getByRole('button', { name: '创建我的独立报价空间' }).click()

  await expect(page.locator('.a4-sheet')).toBeVisible({ timeout: 10_000 })
  // TopBar must be neutral (no HOWFROG)
  await expect(page.getByTestId('neutral-topbar-brand')).toBeVisible()
  // Brand panel must be text-only with NO file upload input and NO HOWFROG logo picker!
  const brandSection = page.getByLabel('报价方抬头设置')
  await expect(brandSection).toBeVisible()
  await expect(brandSection.locator('input[type="file"]')).toHaveCount(0)
  await expect(page.getByRole('group', { name: '抬头 Logo 样式' })).toHaveCount(0)
  await expect(page.getByLabel('报价方公司抬头')).toHaveValue('星河视觉设计工作室')

  // Must see ZERO of Cody's quotes & ZERO HOWFROG images on the quotation sheet!
  await expect(page.locator('.a4-sheet')).not.toContainText('Cody 机密动画大单')
  await expect(page.locator('.a4-sheet')).not.toContainText('上海万得好蛙')
  await expect(page.locator('.a4-sheet')).not.toContainText('HOWFROG')
  await expect(page.locator('.a4-sheet img[alt="HOWFROG"]')).toHaveCount(0)
  await expect(page.locator('.a4-sheet img[alt="Howfrog"]')).toHaveCount(0)
  await expect(page.getByTestId('external-header-title')).toContainText(
    '星河视觉设计工作室',
  )
  await expect(page.getByTestId('issuer-company-name')).toHaveText(
    '星河视觉设计工作室',
  )

  // Verify ALL 6 templates for External User: ZERO HOWFROG images + STRICTLY 1 PAGE A4 PDF!
  const templateGroup = page.getByRole('group', { name: '视觉版式切换' })
  const templates: Array<[string, string | null]> = [
    ['版式 A · 浅色', 'ext_layout_a_light.pdf'],
    ['版式 A · 深色', null],
    ['版式 B · 浅色', 'ext_layout_b_light.pdf'],
    ['版式 B · 深色', null],
    ['版式 C · 复古', 'ext_layout_c_vintage.pdf'],
    ['版式 D · 代码', 'ext_layout_d_retro.pdf'],
  ]

  for (const [label, saveName] of templates) {
    await templateGroup.getByRole('button', { name: label }).click()
    await expect(page.locator('.a4-sheet img[alt="HOWFROG"]')).toHaveCount(0)
    await expect(page.locator('.a4-sheet img[alt="Howfrog"]')).toHaveCount(0)
    await expect(page.locator('.a4-sheet')).not.toContainText('HOWFROG')
    await expect(page.locator('.a4-sheet')).not.toContainText('万得好蛙')

    const pdfCss = await page.pdf({
      printBackground: true,
      preferCSSPageSize: true,
    })
    expect(countPdfPages(pdfCss), `External ${label} (CSS page)`).toBe(1)

    const pdfA4 = await page.pdf({
      printBackground: true,
      format: 'A4',
    })
    expect(countPdfPages(pdfA4), `External ${label} (A4)`).toBe(1)

    if (saveName) {
      fs.writeFileSync(path.join(PDF_OUT_DIR, saveName), pdfCss)
    }
  }
})
