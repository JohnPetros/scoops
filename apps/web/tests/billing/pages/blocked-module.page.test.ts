import type { Page } from '@playwright/test'

import { type BlockedModule, ROUTES } from '../../../src/constants/routes'
import { establishmentSettingsJson } from '../../fixtures/identity-data-fixtures'
import type { IdentityModuleFixture } from '../../fixtures/identity-module-fixture'
import { expect, test } from '../../playwright'

const ENDED_TRIAL = {
  trialStartedAt: '2026-05-20T15:00:00.000Z',
  trialEndsAt: '2026-06-03T15:00:00.000Z',
}
const FEATURES = 'Pedidos, Nova venda, Produtos, Canais de venda, Descontos e Dashboard'
const PREPARING_TITLE = 'Estamos preparando seu período de teste'

const GATED_PATHS: readonly [string, BlockedModule][] = [
  [ROUTES.products, 'mrp'],
  [ROUTES.newProduct, 'mrp'],
  [`${ROUTES.products}/product-1`, 'mrp'],
  [ROUTES.accompanimentTypes, 'mrp'],
  [ROUTES.newSale, 'pdv'],
  [ROUTES.orders, 'pdv'],
  [`${ROUTES.orders}/order-1`, 'pdv'],
  [ROUTES.salesChannels, 'pdv'],
  [ROUTES.discounts, 'pdv'],
  [ROUTES.newDiscount, 'pdv'],
  [`${ROUTES.discounts}/discount-1`, 'pdv'],
  [ROUTES.app, 'analytics'],
]

async function mockShopSettings(page: Page) {
  const requests: URL[] = []

  await page.route(/\/establishments\/current(\?.*)?$/, async (route) => {
    if (!['fetch', 'xhr'].includes(route.request().resourceType())) {
      await route.fallback()
      return
    }

    requests.push(new URL(route.request().url()))
    await route.fulfill({
      contentType: 'application/json',
      status: 200,
      body: JSON.stringify(establishmentSettingsJson()),
    })
  })

  return requests
}

async function signInManager(identityFixture: IdentityModuleFixture) {
  await identityFixture.mockManagerSession()
  await identityFixture.mockManagerAccount()
}

async function signInOperator(identityFixture: IdentityModuleFixture) {
  await identityFixture.mockOperatorSession()
  await identityFixture.mockOperatorAccount()
}

function blockedPath(module: string, returnTo: string) {
  return `${ROUTES.blockedModule}?${new URLSearchParams({ module, returnTo })}`
}

async function expectBlockedFor(page: Page, module: BlockedModule, returnTo: string) {
  await expect(page).toHaveURL((url) => {
    return (
      url.pathname.replace(/\/$/, '') === ROUTES.blockedModule &&
      url.searchParams.get('module') === module &&
      url.searchParams.get('returnTo') === returnTo
    )
  })
}

async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow).toBeLessThanOrEqual(0)
}

test.describe('Blocked module route', () => {
  for (const [path, module] of GATED_PATHS) {
    test(`redirects a blocked Manager from ${path}`, async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await signInManager(identityFixture)
      await mockShopSettings(page)
      await billingFixture.mockBlockedAfterTrial(ENDED_TRIAL)

      await page.goto(path)

      await expectBlockedFor(page, module, path)
    })
  }

  test('explains the block to a Manager and focuses the alert', async ({
    page,
    identityFixture,
    billingFixture,
  }) => {
    await signInManager(identityFixture)
    await mockShopSettings(page)
    await billingFixture.mockBlockedAfterTrial(ENDED_TRIAL)

    await page.goto(ROUTES.products)

    const alert = page.getByRole('main').getByRole('alert')
    await expect(page.getByRole('heading', { level: 1, name: 'Produtos' })).toBeVisible()
    await expect(alert).toContainText('Produtos está bloqueado')
    await expect(alert).toContainText(
      `O teste da sua loja terminou em 3 de junho de 2026 sem pagamento confirmado. Assine o Scoops Completo para voltar a usar ${FEATURES}. Seus dados continuam guardados.`,
    )
    await expect(alert).toContainText('Continuam disponíveis: Assinatura e Minha conta.')
    await expect(alert).toBeFocused()
    await expect(alert.getByRole('link', { name: 'Minha conta' })).toBeVisible()
    await expect(alert.getByRole('link', { name: 'Ir para o Dashboard' })).toHaveCount(0)
    await alert.getByRole('link', { name: 'Ver assinatura' }).click()
    await expect(page).toHaveURL(/\/subscription\/?$/)
  })

  test('tells a Manager when the cancelled subscription ended', async ({
    page,
    identityFixture,
    billingFixture,
  }) => {
    await signInManager(identityFixture)
    await mockShopSettings(page)
    await billingFixture.mockBlockedAfterCancellation()

    await page.goto(ROUTES.orders)

    await expectBlockedFor(page, 'pdv', ROUTES.orders)
    const alert = page.getByRole('main').getByRole('alert')
    await expect(alert).toContainText('Pedidos está bloqueado')
    await expect(alert).toContainText(
      `A assinatura da sua loja terminou em 15 de julho de 2026 após o cancelamento. Assine o Scoops Completo para voltar a usar ${FEATURES}. Seus dados continuam guardados.`,
    )
    await expect(alert).not.toContainText('O teste da sua loja terminou')
    await expect(alert).toContainText('Continuam disponíveis: Assinatura e Minha conta.')
    await expect(alert).toBeFocused()
    await alert.getByRole('link', { name: 'Ver assinatura' }).click()
    await expect(page).toHaveURL(/\/subscription\/?$/)
    await expect(page.getByRole('main').getByRole('alert')).toContainText(
      'Sua assinatura terminou em 15 de julho de 2026',
    )
  })

  test('keeps the Operator wording after a cancellation', async ({
    page,
    identityFixture,
    billingFixture,
  }) => {
    await signInOperator(identityFixture)
    await billingFixture.mockBlockedAfterCancellation()

    await page.goto(ROUTES.orders)

    await expectBlockedFor(page, 'pdv', ROUTES.orders)
    const alert = page.getByRole('main').getByRole('alert')
    await expect(alert).toContainText(
      `A assinatura da loja não está ativa, por isso ${FEATURES} estão bloqueados. Peça a um gerente para regularizar a assinatura. Os dados da loja continuam guardados.`,
    )
    await expect(alert).not.toContainText('cancelamento')
    await expect(alert).not.toContainText('15 de julho')
    expect(billingFixture.summaryRequests).toHaveLength(0)
  })

  test('gives a Manager the reused email sentence', async ({
    page,
    identityFixture,
    billingFixture,
  }) => {
    await signInManager(identityFixture)
    await billingFixture.mockBlockedEmailUsed()

    await page.goto(ROUTES.orders)

    await expect(page.getByRole('main').getByRole('alert')).toContainText(
      'Este e-mail já usou o período de teste. Assine para liberar a loja.',
    )
  })

  test('asks an Operator to find a Manager without any billing data', async ({
    page,
    identityFixture,
    billingFixture,
  }) => {
    await signInOperator(identityFixture)
    const settingsRequests = await mockShopSettings(page)
    await billingFixture.mockBlockedAfterTrial(ENDED_TRIAL)

    await page.goto(ROUTES.orders)

    await expectBlockedFor(page, 'pdv', ROUTES.orders)
    const alert = page.getByRole('main').getByRole('alert')
    await expect(alert).toContainText('Pedidos está bloqueado')
    await expect(alert).toContainText('Peça a um gerente para regularizar a assinatura.')
    await expect(alert).toBeFocused()
    await expect(page.getByText('R$ 99,90')).toHaveCount(0)
    await expect(page.getByRole('link', { name: /assina/i })).toHaveCount(0)
    expect(billingFixture.summaryRequests).toHaveLength(0)
    expect(settingsRequests).toHaveLength(0)
    await alert.getByRole('link', { name: 'Minha conta' }).click()
    await expect(page).toHaveURL(/\/account\/?$/)
  })

  test('sends a module request answered with 402 to the blocked page', async ({
    page,
    identityFixture,
    billingFixture,
  }) => {
    await signInManager(identityFixture)
    await mockShopSettings(page)
    const paymentRequired = await billingFixture.mockPaymentRequired(
      /localhost:4444\/products(\?.*)?$/,
    )

    await page.goto(ROUTES.products)

    await expectBlockedFor(page, 'mrp', ROUTES.products)
    await expect(page.getByRole('main').getByRole('alert')).toContainText(
      'Produtos está bloqueado',
    )
    expect(paymentRequired.requests.length).toBeGreaterThan(0)
  })

  test('sends a 402 from outside a module to the account page', async ({
    page,
    identityFixture,
    billingFixture,
  }) => {
    await signInManager(identityFixture)
    const paymentRequired = await billingFixture.mockPaymentRequired(
      /localhost:4444\/users(\?.*)?$/,
    )

    await page.goto(ROUTES.users)

    await expect(page).toHaveURL(/\/account\/?$/)
    expect(paymentRequired.requests.length).toBeGreaterThan(0)
  })

  for (const search of [
    '',
    '?module=unknown',
    '?returnTo=%2Fblocked-module%3Fmodule%3Dmrp',
    '?returnTo=https%3A%2F%2Fevil.example%2Forders',
  ]) {
    test(`redirects to the account page without a module: "${search}"`, async ({
      page,
      identityFixture,
    }) => {
      await signInManager(identityFixture)

      await page.goto(`${ROUTES.blockedModule}${search}`)

      await expect(page).toHaveURL(/\/account\/?$/)
    })
  }

  test('derives the module from the return path', async ({
    page,
    identityFixture,
    billingFixture,
  }) => {
    await signInManager(identityFixture)
    await mockShopSettings(page)
    await billingFixture.mockBlockedAfterTrial(ENDED_TRIAL)

    await page.goto(
      `${ROUTES.blockedModule}?returnTo=${encodeURIComponent(ROUTES.salesChannels)}`,
    )

    await expect(page.getByRole('heading', { level: 1, name: 'Pedidos' })).toBeVisible()
    await expect(page.getByRole('main').getByRole('alert')).toContainText(
      'Pedidos está bloqueado',
    )
  })

  test('derives the Dashboard module from its return path', async ({
    page,
    identityFixture,
    billingFixture,
  }) => {
    await signInManager(identityFixture)
    await mockShopSettings(page)
    await billingFixture.mockBlockedAfterTrial(ENDED_TRIAL)

    await page.goto(`${ROUTES.blockedModule}?returnTo=${encodeURIComponent(ROUTES.app)}`)

    await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible()
    await expect(page.getByRole('main').getByRole('alert')).toContainText(
      'Dashboard está bloqueado',
    )
  })

  test('returns to the original page once the trial is ready', async ({
    page,
    identityFixture,
    billingFixture,
  }) => {
    await signInManager(identityFixture)
    await billingFixture.mockPendingThenTrial({ pendingReads: 2 })

    await page.goto(ROUTES.orders)

    await expectBlockedFor(page, 'pdv', ROUTES.orders)
    const status = page.getByRole('status').filter({ hasText: PREPARING_TITLE })
    await expect(status).toContainText(
      'Esta página se atualiza sozinha e Pedidos abre assim que os 14 dias do Scoops Completo estiverem liberados.',
    )
    await expect(status).toBeFocused()
    await expect(status.getByRole('link', { name: 'Minha conta' })).toBeVisible()
    await page.evaluate(() => {
      Reflect.set(window, 'loadedOnce', true)
    })

    // The orders page appends its own default filters to the returned path.
    await expect(page).toHaveURL((url) => url.pathname === ROUTES.orders, {
      timeout: 15_000,
    })
    expect(await page.evaluate(() => Reflect.get(window, 'loadedOnce'))).toBe(true)
  })

  test('offers a preparing Operator no account action', async ({
    page,
    identityFixture,
    billingFixture,
  }) => {
    await signInOperator(identityFixture)
    await billingFixture.mockPending()

    await page.goto(blockedPath('mrp', ROUTES.products))

    const status = page.getByRole('status').filter({ hasText: PREPARING_TITLE })
    await expect(status).toBeVisible()
    await expect(page.getByRole('main').getByRole('link')).toHaveCount(0)
  })

  for (const width of [320, 390]) {
    test(`keeps the preparing page usable at ${width} px`, async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await page.setViewportSize({ width, height: 844 })
      await signInManager(identityFixture)
      await billingFixture.mockPending()
      await page.goto(blockedPath('mrp', ROUTES.products))
      const status = page.getByRole('status').filter({ hasText: PREPARING_TITLE })
      await expect(status).toBeFocused()
      await expectNoHorizontalScroll(page)

      await page.keyboard.press('Tab')
      const account = status.getByRole('link', { name: 'Minha conta' })
      await expect(account).toBeFocused()
      await expect(account).not.toHaveCSS('box-shadow', 'none')
    })

    test(`keeps the blocked page usable at ${width} px`, async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await page.setViewportSize({ width, height: 844 })
      await signInManager(identityFixture)
      await mockShopSettings(page)
      await billingFixture.mockBlockedAfterTrial(ENDED_TRIAL)
      await page.goto(blockedPath('mrp', ROUTES.products))
      const alert = page.getByRole('main').getByRole('alert')
      await expect(alert).toBeFocused()
      await expectNoHorizontalScroll(page)

      await page.keyboard.press('Tab')
      const primary = alert.getByRole('link', { name: 'Ver assinatura' })
      await expect(primary).toBeFocused()
      await expect(primary).not.toHaveCSS('box-shadow', 'none')
      expect((await primary.boundingBox())?.height).toBeGreaterThanOrEqual(48)
    })
  }
})
