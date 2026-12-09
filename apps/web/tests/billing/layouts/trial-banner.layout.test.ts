import type { Locator, Page } from '@playwright/test'

import { ROUTES } from '../../../src/constants/routes'
import { BILLING_PROFILE } from '../../fixtures/billing-module-fixture'
import { establishmentSettingsJson } from '../../fixtures/identity-data-fixtures'
import type { IdentityModuleFixture } from '../../fixtures/identity-module-fixture'
import { expect, test } from '../../playwright'

const NOW = new Date('2026-06-08T15:00:00.000Z')
const MINUTE_IN_MS = 60 * 1000
const HOUR_IN_MS = 60 * MINUTE_IN_MS
const DAY_IN_MS = 24 * HOUR_IN_MS

const trialEndingIn = (durationInMs: number) => ({
  trialEndsAt: new Date(NOW.getTime() + durationInMs),
})

async function mockShopSettings(page: Page) {
  const requests: URL[] = []

  await page.route('**/establishments/current', async (route) => {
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

function trialBanner(page: Page) {
  return page.getByRole('status').filter({ hasText: 'Seu teste termina' })
}

async function box(locator: Locator) {
  const boundingBox = await locator.boundingBox()
  if (!boundingBox) throw new Error('The element has no layout box.')

  return boundingBox
}

async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow).toBeLessThanOrEqual(0)
}

async function expectBannerInFlow(page: Page) {
  const banner = trialBanner(page)
  const header = await box(page.getByRole('banner'))
  const bannerBox = await box(banner)
  const content = await box(page.getByRole('main'))

  expect(bannerBox.y).toBeGreaterThanOrEqual(header.y + header.height - 0.5)
  expect(content.y).toBeGreaterThanOrEqual(bannerBox.y + bannerBox.height - 0.5)
  await expect(banner).toHaveCSS('position', 'static')
}

async function expectKeyboardFocus(page: Page, action: Locator) {
  await page.getByRole('button', { name: /Manager Browser/ }).focus()
  await page.keyboard.press('Tab')
  await expect(action).toBeFocused()
  await expect(action).toHaveCSS('outline-style', 'solid')
}

test.describe('TrialBanner', () => {
  test.use({ timezoneId: 'Asia/Tokyo' })

  test('stays out of the shell while 8 days are left', async ({
    page,
    identityFixture,
    billingFixture,
  }) => {
    await page.clock.setFixedTime(NOW)
    await signInManager(identityFixture)
    await billingFixture.mockTrial(trialEndingIn(8 * DAY_IN_MS))
    const settingsRequests = await mockShopSettings(page)

    await page.goto(ROUTES.account)

    await expect.poll(() => billingFixture.summaryRequests.length).toBeGreaterThan(0)
    await expect(
      page.getByRole('button', { name: 'Sair deste dispositivo' }),
    ).toBeVisible()
    await expect(trialBanner(page)).toHaveCount(0)
    expect(settingsRequests).toHaveLength(0)
  })

  test('announces the last 7 days and opens Subscription', async ({
    page,
    identityFixture,
    billingFixture,
  }) => {
    await page.clock.setFixedTime(NOW)
    await signInManager(identityFixture)
    await billingFixture.mockTrial(trialEndingIn(7 * DAY_IN_MS))
    billingFixture.mockBillingProfile(BILLING_PROFILE)
    const settingsRequests = await mockShopSettings(page)

    await page.goto(ROUTES.account)

    await expect(trialBanner(page)).toContainText(
      'Seu teste termina em 7 dias, em 15 de junho de 2026.',
    )
    expect(billingFixture.summaryRequests[0]?.pathname).toBe('/subscriptions/current')
    expect(settingsRequests[0]?.pathname).toBe('/establishments/current')

    const action = trialBanner(page).getByRole('link', { name: 'Assinar agora' })
    await expect(action).toHaveAttribute('href', '/subscription?checkout=start')
    await action.click()

    await expect(page).toHaveURL(/\/subscription\/?$/)
    const summary = page.getByRole('dialog', { name: 'Confirme sua assinatura' })
    await expect(summary).toBeVisible()
    await summary.getByRole('button', { name: 'Voltar' }).click()
    await expect(summary).toHaveCount(0)
    await expect(trialBanner(page)).toBeVisible()
  })

  test('opens the checkout summary once and leaves a clean address behind', async ({
    page,
    identityFixture,
    billingFixture,
  }) => {
    await page.clock.setFixedTime(NOW)
    await signInManager(identityFixture)
    await billingFixture.mockTrial(trialEndingIn(7 * DAY_IN_MS))
    billingFixture.mockBillingProfile(BILLING_PROFILE)
    await mockShopSettings(page)
    await page.goto(ROUTES.account)

    await trialBanner(page).getByRole('link', { name: 'Assinar agora' }).click()

    const summary = page.getByRole('dialog', { name: 'Confirme sua assinatura' })
    await expect(summary).toBeVisible()
    await expect(page).toHaveURL(/\/subscription\/?$/)
    expect(new URL(page.url()).search).toBe('')
    expect(billingFixture.checkoutRequests).toHaveLength(0)
    await summary.getByRole('button', { name: 'Voltar' }).click()
    await expect(summary).toHaveCount(0)
    await expect(page.getByRole('dialog')).toHaveCount(0)

    await page.goBack()

    await expect(page).toHaveURL(/\/account\/?$/)
  })

  test('asks for the billing data first when the shop has none', async ({
    page,
    identityFixture,
    billingFixture,
  }) => {
    await page.clock.setFixedTime(NOW)
    await signInManager(identityFixture)
    await billingFixture.mockTrial(trialEndingIn(3 * DAY_IN_MS))
    billingFixture.mockBillingProfile(null)
    await mockShopSettings(page)
    await page.goto(ROUTES.account)

    await trialBanner(page).getByRole('link', { name: 'Assinar agora' }).click()

    await expect(page.getByRole('dialog', { name: 'Dados de faturamento' })).toBeVisible()
    await expect(
      page.getByRole('dialog', { name: 'Confirme sua assinatura' }),
    ).toHaveCount(0)
    await expect(page).toHaveURL(/\/subscription\/?$/)
    expect(new URL(page.url()).search).toBe('')
    expect(billingFixture.profileSaves).toHaveLength(0)
  })

  test('counts the last hours as 1 day on the shop date across shell pages', async ({
    page,
    identityFixture,
    billingFixture,
    pdvFixture,
  }) => {
    // 23h in São Paulo on 15 June, while UTC and the browser are already on 16 June.
    const trialEndsAt = new Date('2026-06-16T02:00:00.000Z')
    await page.clock.setFixedTime(
      new Date(trialEndsAt.getTime() - 2 * HOUR_IN_MS - 10 * MINUTE_IN_MS),
    )
    await signInManager(identityFixture)
    await billingFixture.mockTrial({ trialEndsAt })
    await mockShopSettings(page)
    await pdvFixture.mockSalesChannels()
    const notice = 'Seu teste termina em 1 dia, em 15 de junho de 2026.'

    await page.goto(ROUTES.salesChannels)
    await expect(trialBanner(page)).toContainText(notice)

    await page.goto(ROUTES.account)
    await expect(trialBanner(page)).toContainText(notice)
  })

  test('leaves an open session once the trial ends', async ({
    page,
    identityFixture,
    billingFixture,
    pdvFixture,
  }) => {
    await page.clock.install({ time: NOW })
    await signInManager(identityFixture)
    await billingFixture.mockTrial(trialEndingIn(2 * HOUR_IN_MS))
    await mockShopSettings(page)
    await pdvFixture.mockSalesChannels()
    await page.goto(ROUTES.account)
    await expect(trialBanner(page)).toContainText('em 1 dia')

    await page.clock.fastForward('02:01:00')

    await expect(trialBanner(page)).toHaveCount(0)

    await page.getByRole('link', { name: 'Canais de venda' }).click()
    await expect(page.getByRole('heading', { name: 'Canais de venda' })).toBeVisible()
    await expect(trialBanner(page)).toHaveCount(0)
  })

  test('keeps the shell usable when the subscription cannot be read', async ({
    page,
    identityFixture,
  }) => {
    await signInManager(identityFixture)
    let failedReads = 0
    await page.route('**/subscriptions/current', async (route) => {
      failedReads += 1
      await route.fulfill({
        contentType: 'application/json',
        status: 500,
        body: JSON.stringify({ statusCode: 500, message: 'Assinatura indisponível.' }),
      })
    })

    await page.goto(ROUTES.account)

    await expect.poll(() => failedReads).toBeGreaterThan(0)
    await expect(
      page.getByRole('button', { name: 'Sair deste dispositivo' }),
    ).toBeEnabled()
    await expect(page.getByRole('link', { name: 'Assinatura' })).toBeVisible()
    await expect(trialBanner(page)).toHaveCount(0)
  })

  test('shows no billing to an Operator', async ({
    page,
    identityFixture,
    billingFixture,
    pdvFixture,
  }) => {
    await page.clock.setFixedTime(NOW)
    await identityFixture.mockOperatorSession()
    await identityFixture.mockOperatorAccount()
    await billingFixture.mockTrial(trialEndingIn(3 * DAY_IN_MS))
    const settingsRequests = await mockShopSettings(page)
    await pdvFixture.mockSalesChannels()

    await page.goto(ROUTES.salesChannels)

    await expect(page.getByRole('heading', { name: 'Canais de venda' })).toBeVisible()
    await expect(trialBanner(page)).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Assinar agora' })).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Assinatura' })).toHaveCount(0)
    await expect(page.getByText('R$ 99,90')).toHaveCount(0)
    expect(billingFixture.summaryRequests).toHaveLength(0)
    expect(settingsRequests).toHaveLength(0)

    await page.goto(ROUTES.subscription)

    await expect(page).toHaveURL(/\/access-denied$/)
    await expect(trialBanner(page)).toHaveCount(0)
    expect(billingFixture.summaryRequests).toHaveLength(0)
  })

  test('sits between header and content without covering desktop navigation', async ({
    page,
    identityFixture,
    billingFixture,
    pdvFixture,
  }) => {
    const consoleErrors: string[] = []
    page.on('console', (message) => {
      if (message.type() === 'error') consoleErrors.push(message.text())
    })
    page.on('pageerror', (error) => consoleErrors.push(error.message))
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.clock.setFixedTime(NOW)
    await signInManager(identityFixture)
    await billingFixture.mockTrial(trialEndingIn(3 * DAY_IN_MS))
    await mockShopSettings(page)
    await pdvFixture.mockSalesChannels()

    await page.goto(ROUTES.salesChannels)
    await expect(trialBanner(page)).toBeVisible()

    await expectBannerInFlow(page)
    await expectNoHorizontalScroll(page)
    const sidebar = await box(page.getByRole('complementary'))
    expect((await box(trialBanner(page))).x).toBeGreaterThanOrEqual(
      sidebar.x + sidebar.width,
    )
    await page.getByRole('link', { name: 'Assinatura' }).click({ trial: true })
    await page.getByRole('button', { name: 'Novo canal' }).click({ trial: true })
    await expectKeyboardFocus(
      page,
      trialBanner(page).getByRole('link', { name: 'Assinar agora' }),
    )
    expect(consoleErrors).toEqual([])
  })

  for (const width of [390, 320]) {
    test(`stacks without covering the menu or page actions at ${width}px`, async ({
      page,
      identityFixture,
      billingFixture,
      pdvFixture,
    }) => {
      const consoleErrors: string[] = []
      page.on('console', (message) => {
        if (message.type() === 'error') consoleErrors.push(message.text())
      })
      page.on('pageerror', (error) => consoleErrors.push(error.message))
      await page.setViewportSize({ width, height: 844 })
      await page.clock.setFixedTime(NOW)
      await signInManager(identityFixture)
      await billingFixture.mockTrial(trialEndingIn(3 * DAY_IN_MS))
      await mockShopSettings(page)
      await pdvFixture.mockSalesChannels()

      await page.goto(ROUTES.salesChannels)
      const action = trialBanner(page).getByRole('link', { name: 'Assinar agora' })
      await expect(action).toBeVisible()

      await expectBannerInFlow(page)
      await expectNoHorizontalScroll(page)
      const actionBox = await box(action)
      expect(actionBox.height).toBeGreaterThanOrEqual(44)
      expect(actionBox.width).toBeGreaterThanOrEqual(width - 33)
      await page.getByRole('button', { name: 'Novo canal' }).click({ trial: true })
      await expectKeyboardFocus(page, action)

      await page.getByRole('button', { name: 'Abrir menu' }).click()
      await expect(page.getByRole('dialog', { name: 'Menu principal' })).toBeVisible()
      expect(consoleErrors).toEqual([])
    })
  }
})
