import { afterEach, describe, expect, it } from 'vitest'
import worker from './index'
import { createTestWorkerEnv, type LocalSqliteD1 } from './testHarness'

function extractSessionCookie(res: Response): string {
  const raw = res.headers.get('set-cookie') ?? ''
  const match = raw.match(/hf_session=[^;]+/)
  return match ? match[0] : ''
}

async function callApi(
  env: ReturnType<typeof createTestWorkerEnv>['env'],
  ctx: ReturnType<typeof createTestWorkerEnv>['ctx'],
  path: string,
  options: { method?: string; cookie?: string; body?: unknown } = {},
) {
  const headers: Record<string, string> = {}
  if (options.cookie) headers.cookie = options.cookie
  let body: string | undefined
  if (options.body !== undefined) {
    headers['content-type'] = 'application/json'
    body = JSON.stringify(options.body)
  }
  const req = new Request(`https://quote.howfrog.vip${path}`, {
    method: options.method ?? 'GET',
    headers,
    body,
  })
  const res = await worker.fetch(req, env, ctx)
  const json = (await res.json()) as Record<string, unknown>
  return { res, json, cookie: extractSessionCookie(res) }
}

describe('HOWFROG Quote Cloud Worker API', () => {
  const openDbs: LocalSqliteD1[] = []

  afterEach(() => {
    while (openDbs.length > 0) {
      openDbs.pop()?.close()
    }
  })

  function setup() {
    const h = createTestWorkerEnv({ ownerSetupKey: 'SETUP-SECRET-2026' })
    openDbs.push(h.db)
    return h
  }

  it('enforces one-time owner bootstrap, 3-tier roles, invite codes, and strict multi-tenant data isolation', async () => {
    const { env, ctx } = setup()

    // 1. Initially uninitialized
    const me0 = await callApi(env, ctx, '/api/auth/me')
    expect(me0.res.status).toBe(200)
    expect(me0.json.ownerInitialized).toBe(false)
    expect(me0.json.user).toBeNull()

    // Wrong setup key rejected
    const badBoot = await callApi(env, ctx, '/api/auth/bootstrap-owner', {
      method: 'POST',
      body: {
        setupKey: 'WRONG',
        username: 'cody',
        password: 'cody-strong-password',
      },
    })
    expect(badBoot.res.status).toBe(403)

    // Valid owner bootstrap succeeds
    const ownerBoot = await callApi(env, ctx, '/api/auth/bootstrap-owner', {
      method: 'POST',
      body: {
        setupKey: 'SETUP-SECRET-2026',
        username: 'cody',
        password: 'cody-strong-password',
        displayName: 'Cody',
      },
    })
    expect(ownerBoot.res.status).toBe(201)
    expect(ownerBoot.cookie).toContain('hf_session=')
    const ownerCookie = ownerBoot.cookie
    expect((ownerBoot.json.user as { role: string }).role).toBe('owner')
    expect(
      (ownerBoot.json.user as { canUseHowfrogBrand: boolean }).canUseHowfrogBrand,
    ).toBe(true)

    // Second owner bootstrap permanently blocked
    const dupBoot = await callApi(env, ctx, '/api/auth/bootstrap-owner', {
      method: 'POST',
      body: {
        setupKey: 'SETUP-SECRET-2026',
        username: 'hijacker',
        password: 'password123',
      },
    })
    expect(dupBoot.res.status).toBe(409)

    // 2. Owner creates private project + quote + version
    const ownerProj = await callApi(env, ctx, '/api/projects', {
      method: 'POST',
      cookie: ownerCookie,
      body: { name: '阶跃机密项目', customerName: '阶跃' },
    })
    expect(ownerProj.res.status).toBe(201)
    const ownerFolderId = (ownerProj.json.project as { id: string }).id

    const ownerQuoteId = 'quote_owner_secret'
    const putQuote = await callApi(env, ctx, `/api/quotes/${ownerQuoteId}`, {
      method: 'PUT',
      cookie: ownerCookie,
      body: {
        id: ownerQuoteId,
        folderId: ownerFolderId,
        quoteTitle: '内部核心报价',
        mode: 'items',
        status: 'draft',
        totalCents: 4_000_000,
        metadata: {
          projectName: '阶跃机密项目',
          customerName: '阶跃',
          quoteNumber: 'HF-20261230-001',
          quoteDate: '2026-12-30',
          validUntil: '2027-01-04',
          currency: 'CNY',
          notes: '',
        },
      },
    })
    expect(putQuote.res.status).toBe(200)

    const verRes = await callApi(
      env,
      ctx,
      `/api/quotes/${ownerQuoteId}/versions`,
      {
        method: 'POST',
        cookie: ownerCookie,
        body: { label: 'V1 终稿' },
      },
    )
    expect(verRes.res.status).toBe(201)

    // 3. Owner creates a 1-use invite code for studio_member
    const invRes = await callApi(env, ctx, '/api/admin/invites', {
      method: 'POST',
      cookie: ownerCookie,
      body: { label: '合作制片小王', maxUses: 1 },
    })
    expect(invRes.res.status).toBe(201)
    const inviteCode = (invRes.json.invite as { code: string }).code
    expect(inviteCode).toMatch(/^HF-/)

    // 4. Invited user registers -> studio_member (HOWFROG brand enabled, ZERO access to owner data!)
    const memberReg = await callApi(env, ctx, '/api/auth/register', {
      method: 'POST',
      body: {
        username: 'producer_wang',
        password: 'member-password',
        inviteCode,
      },
    })
    expect(memberReg.res.status).toBe(201)
    const memberCookie = memberReg.cookie
    expect((memberReg.json.user as { role: string }).role).toBe('studio_member')
    expect(
      (memberReg.json.user as { canUseHowfrogBrand: boolean }).canUseHowfrogBrand,
    ).toBe(true)

    // Exhausted invite code rejected for next person
    const exhaustedReg = await callApi(env, ctx, '/api/auth/register', {
      method: 'POST',
      body: {
        username: 'late_comer',
        password: 'password123',
        inviteCode,
      },
    })
    expect(exhaustedReg.res.status).toBe(400)

    // 5. External user registers WITHOUT invite code -> external (NO HOWFROG brand!)
    const extReg = await callApi(env, ctx, '/api/auth/register', {
      method: 'POST',
      body: {
        username: 'guest_studio',
        password: 'guest-password',
      },
    })
    expect(extReg.res.status).toBe(201)
    const extCookie = extReg.cookie
    expect((extReg.json.user as { role: string }).role).toBe('external')
    expect(
      (extReg.json.user as { canUseHowfrogBrand: boolean }).canUseHowfrogBrand,
    ).toBe(false)
    expect(
      (extReg.json.user as { defaultIssuerName: string }).defaultIssuerName,
    ).toBe('')

    // 6. STRICT MULTI-TENANT ISOLATION CHECKS
    for (const otherCookie of [memberCookie, extCookie]) {
      const pList = await callApi(env, ctx, '/api/projects', {
        cookie: otherCookie,
      })
      expect(pList.json.projects).toEqual([])

      const qList = await callApi(env, ctx, '/api/quotes', {
        cookie: otherCookie,
      })
      expect(qList.json.documents).toEqual([])

      const qDirect = await callApi(env, ctx, `/api/quotes/${ownerQuoteId}`, {
        cookie: otherCookie,
      })
      expect(qDirect.res.status).toBe(404)

      const vDirect = await callApi(
        env,
        ctx,
        `/api/quotes/${ownerQuoteId}/versions`,
        { cookie: otherCookie },
      )
      expect(vDirect.json.versions).toEqual([])

      const adminBlock = await callApi(env, ctx, '/api/admin/overview', {
        cookie: otherCookie,
      })
      expect(adminBlock.res.status).toBe(403)
    }

    // 7. External user can import same quote ID without colliding with owner!
    const extImport = await callApi(env, ctx, '/api/backup/import', {
      method: 'POST',
      cookie: extCookie,
      body: {
        mode: 'merge',
        backup: {
          projects: [
            { id: ownerFolderId, name: '外部自己的项目', customerName: '客户B' },
          ],
          quotes: [
            {
              id: ownerQuoteId,
              folderId: ownerFolderId,
              quoteTitle: '外部报价单',
              mode: 'items',
              status: 'draft',
              totalCents: 1_000_000,
              metadata: {
                projectName: '外部自己的项目',
                customerName: '客户B',
                quoteNumber: 'QT-001',
                quoteDate: '2026-12-30',
                validUntil: '2027-01-04',
                currency: 'CNY',
                notes: '',
              },
            },
          ],
          versions: [],
        },
      },
    })
    expect(extImport.res.status).toBe(200)
    expect(extImport.json.quoteCount).toBe(1)

    // Verify owner's quote with the same ID is 100% untouched!
    const ownerCheck = await callApi(env, ctx, `/api/quotes/${ownerQuoteId}`, {
      cookie: ownerCookie,
    })
    expect(
      (ownerCheck.json.quote as { quoteTitle: string }).quoteTitle,
    ).toBe('内部核心报价')

    // 8. Owner can issue another invite code and external user can redeem it to unlock HOWFROG brand
    const inv2Res = await callApi(env, ctx, '/api/admin/invites', {
      method: 'POST',
      cookie: ownerCookie,
      body: { label: '升级外部成员', maxUses: 1 },
    })
    const invite2 = (inv2Res.json.invite as { code: string }).code
    const redeemRes = await callApi(env, ctx, '/api/auth/redeem-invite', {
      method: 'POST',
      cookie: extCookie,
      body: { inviteCode: invite2 },
    })
    expect(redeemRes.res.status).toBe(200)
    expect((redeemRes.json.user as { role: string }).role).toBe('studio_member')
    expect(
      (redeemRes.json.user as { canUseHowfrogBrand: boolean }).canUseHowfrogBrand,
    ).toBe(true)

    // 9. Owner admin overview sees 3 users + 2 invite codes
    const adminOverview = await callApi(env, ctx, '/api/admin/overview', {
      cookie: ownerCookie,
    })
    expect(adminOverview.res.status).toBe(200)
    expect((adminOverview.json.users as unknown[]).length).toBe(3)
    expect((adminOverview.json.invites as unknown[]).length).toBe(2)

    // 10. R2 Photo upload is strictly isolated per user
    const tinyPngBase64 =
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
    const photoRes = await callApi(env, ctx, '/api/media/photo', {
      method: 'POST',
      cookie: ownerCookie,
      body: { dataUrl: `data:image/png;base64,${tinyPngBase64}` },
    })
    expect(photoRes.res.status).toBe(201)
    const photoUrl = photoRes.json.url as string

    // Owner can fetch own photo
    const ownerPhotoFetch = await worker.fetch(
      new Request(`https://quote.howfrog.vip${photoUrl}`, {
        headers: { cookie: ownerCookie },
      }),
      env,
      ctx,
    )
    expect(ownerPhotoFetch.status).toBe(200)

    // Member CANNOT fetch owner's photo!
    const memberPhotoFetch = await worker.fetch(
      new Request(`https://quote.howfrog.vip${photoUrl}`, {
        headers: { cookie: memberCookie },
      }),
      env,
      ctx,
    )
    expect(memberPhotoFetch.status).toBe(404)
  })
})
