import type { Page } from '@playwright/test'

import { ROUTES } from '../../../src/constants/routes'
import { establishmentSettingsJson } from '../../fixtures/identity-data-fixtures'
import type { IdentityModuleFixture } from '../../fixtures/identity-module-fixture'
import { expect, test } from '../../playwright'

const NOW = new Date('2026-06-05T15:00:00.000Z')
const TRIAL = {
  trialStartedAt: '2026-06-01T15:00:00.000Z',
  trialEndsAt: '2026-06-15T15:00:00.000Z',
}
const CHECKOUT_NOTICE = 'O checkout abre em breve. Nada é cobrado agora.'

async function mockShopSettings(page: Page) {
  await page.route(/\/establishments\/current(\?.*)?$/, async (route) => {
    if (!['fetch', 'xhr'].includes(route.request().resourceType())) {
      await route.fallback()
      return
    }

    await route.fulfill({
      contentType: 'application/json',
      status: 200,
      body: JSON.stringify(establishmentSettingsJson()),
    })
  })
}

async function signInManager(identityFixture: IdentityModuleFixture) {
  await identityFixture.mockManagerSession()
  await identityFixture.mockManagerAccount()
}

async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow).toBeLessThanOrEqual(0)
}

async function expectKeyboardFocusOnSubscribe(page: Page) {
  const button = page.getByRole('main').getByRole('button', { name: 'Assinar agora' })
  await button.focus()
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Tab')
  await expect(button).toBeFocused()
  await expect(button).not.toHaveCSS('box-shadow', 'none')
  const bounds = await button.boundingBox()
  expect(bounds?.height).toBeGreaterThanOrEqual(44)
}

test.describe('Subscription route', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(NOW)
    await mockShopSettings(page)
  })

  test('allows a Manager to open the page', async ({ page, identityFixture }) => {
    await signInManager(identityFixture)
    await page.goto(ROUTES.subscription)
    await expect(page).toHaveURL(/\/subscription\/?$/)
    await expect(page.getByRole('heading', { name: 'Assinatura' })).toBeVisible()
  })

  test('redirects anonymous visitors to login', async ({ page }) => {
    await page.goto(ROUTES.subscription)
    await expect(page).toHaveURL(/\/login\?returnTo=%2Fsubscription/)
  })

  test('denies Operators direct access without showing billing', async ({
    page,
    identityFixture,
    billingFixture,
  }) => {
    await identityFixture.mockOperatorSession()
    await identityFixture.mockOperatorAccount()
    await page.goto(ROUTES.subscription)
    await expect(page).toHaveURL(/\/access-denied$/)
    await expect(page.getByRole('heading', { name: 'Acesso negado' })).toBeVisible()
    await expect(page.getByText('R$ 99,90')).toHaveCount(0)
    expect(billingFixture.summaryRequests).toHaveLength(0)
  })

  test('shows the running trial without payment or history cards', async ({
    page,
    identityFixture,
    billingFixture,
  }) => {
    await signInManager(identityFixture)
    await billingFixture.mockTrial(TRIAL)
    await page.goto(ROUTES.subscription)

    const main = page.getByRole('main')
    await expect(main.getByText('Em teste até 15 de junho')).toBeVisible()
    await expect(main.getByRole('heading', { name: 'Scoops Completo' })).toBeVisible()
    await expect(main.getByText('R$ 99,90')).toBeVisible()
    await expect(
      main.getByText(
        'Todos os recursos · usuários, produtos, pedidos e movimentações ilimitados',
      ),
    ).toBeVisible()
    await expect(
      main.getByText(
        'Mensal · impostos inclusos · sem taxa de adesão, cancelamento ou por usuário',
      ),
    ).toBeVisible()
    await expect(main.getByText(/Teste iniciado em\s+1 jun/)).toBeVisible()
    await expect(main.getByText(/10 dias restantes/)).toBeVisible()
    await expect(main.getByText('15 de junho de 2026')).toBeVisible()
    await expect(main.getByText('Nada é cobrado até você assinar.')).toBeVisible()
    await expect(
      main.getByRole('progressbar', { name: 'Progresso do teste' }),
    ).toHaveAttribute('value', '29')
    await expect(
      main.getByText(/Forma de pagamento|Dados de faturamento|Histórico de cobranças/),
    ).toHaveCount(0)
  })

  test('answers Assinar agora without navigating or sending a request', async ({
    page,
    identityFixture,
    billingFixture,
  }) => {
    await signInManager(identityFixture)
    await billingFixture.mockTrial(TRIAL)
    await page.goto(ROUTES.subscription)
    const subscribe = page.getByRole('main').getByRole('button', {
      name: 'Assinar agora',
    })
    await expect(subscribe).toBeEnabled()
    await page.waitForLoadState('networkidle')
    const requests: string[] = []
    page.on('request', (request) => requests.push(request.url()))

    await subscribe.click()

    await expect(
      page.getByRole('status').filter({ hasText: CHECKOUT_NOTICE }),
    ).toBeVisible()
    await expect(page).toHaveURL(/\/subscription\/?$/)
    expect(requests).toEqual([])
  })

  test('explains a block after the trial', async ({
    page,
    identityFixture,
    billingFixture,
  }) => {
    await signInManager(identityFixture)
    await billingFixture.mockBlockedAfterTrial({
      trialStartedAt: '2026-05-20T15:00:00.000Z',
      trialEndsAt: '2026-06-03T15:00:00.000Z',
    })
    await page.goto(ROUTES.subscription)

    const main = page.getByRole('main')
    await expect(main.getByRole('alert')).toContainText(
      'O teste terminou em 3 de junho de 2026 sem pagamento confirmado',
    )
    await expect(main.getByRole('alert')).toContainText(
      'Pedidos, Nova venda, Produtos, Canais de venda, Descontos e Dashboard estão bloqueados. Seus dados continuam guardados.',
    )
    await expect(main.getByText('Bloqueada', { exact: true })).toBeVisible()
    await expect(main.getByText('R$ 99,90')).toBeVisible()
    await expect(main.getByText('Continuam disponíveis: Minha conta.')).toBeVisible()
    await expect(main.getByText(/retenção|exclu[ií]/i)).toHaveCount(0)
    await main.getByRole('button', { name: 'Assinar agora' }).click()
    await expect(main.getByText(CHECKOUT_NOTICE)).toBeVisible()
  })

  test('explains a block caused by a reused email', async ({
    page,
    identityFixture,
    billingFixture,
  }) => {
    await signInManager(identityFixture)
    await billingFixture.mockBlockedEmailUsed()
    await page.goto(ROUTES.subscription)

    await expect(page.getByRole('main').getByRole('alert')).toContainText(
      'Este e-mail já usou o período de teste. Assine para liberar a loja.',
    )
    await expect(page.getByRole('main').getByText('R$ 99,90')).toBeVisible()
  })

  test('switches from preparing to the trial without a reload', async ({
    page,
    identityFixture,
    billingFixture,
  }) => {
    await signInManager(identityFixture)
    await billingFixture.mockPendingThenTrial({ pendingReads: 1, ...TRIAL })
    await page.goto(ROUTES.subscription)

    const preparing = page.getByRole('status').filter({
      hasText: 'Estamos preparando seu período de teste',
    })
    await expect(preparing).toBeVisible()
    await expect(page.getByRole('link', { name: 'Minha conta' })).toBeVisible()
    await page.evaluate(() => {
      Reflect.set(window, 'loadedOnce', true)
    })

    await expect(
      page.getByRole('main').getByText('Em teste até 15 de junho'),
    ).toBeVisible({ timeout: 15_000 })
    await expect(preparing).toHaveCount(0)
    expect(await page.evaluate(() => Reflect.get(window, 'loadedOnce'))).toBe(true)
    expect(billingFixture.accessRequests.length).toBeGreaterThanOrEqual(2)
  })

  for (const width of [320, 390]) {
    test(`keeps trial, preparing and blocked states usable at ${width} px`, async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await page.setViewportSize({ width, height: 844 })
      await signInManager(identityFixture)
      await billingFixture.mockTrial(TRIAL)
      await page.goto(ROUTES.subscription)
      await expect(page.getByRole('main').getByText('15 de junho de 2026')).toBeVisible()
      await expectNoHorizontalScroll(page)
      await expectKeyboardFocusOnSubscribe(page)

      await billingFixture.mockPending()
      await page.reload()
      const account = page.getByRole('main').getByRole('link', { name: 'Minha conta' })
      await expect(account).toBeVisible()
      await expectNoHorizontalScroll(page)
      await account.focus()
      await page.keyboard.press('Shift+Tab')
      await page.keyboard.press('Tab')
      await expect(account).toBeFocused()
      await expect(account).not.toHaveCSS('box-shadow', 'none')

      await billingFixture.mockBlockedAfterTrial()
      await page.reload()
      await expect(page.getByRole('main').getByRole('alert')).toBeVisible()
      await expectNoHorizontalScroll(page)
      await expectKeyboardFocusOnSubscribe(page)
    })
  }
})
