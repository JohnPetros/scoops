import { ROUTES } from '../../../src/constants/routes'
import { expect, test } from '../../playwright'
import { mockAnalytics } from '../../fixtures/analytics-module-fixture'
import { establishmentSettingsJson } from '../../fixtures/identity-data-fixtures'

test.describe('DashboardPage', () => {
  test('renders the Manager dashboard and changes the period', async ({
    page,
    identityFixture,
  }) => {
    await identityFixture.mockManagerSession()
    await identityFixture.mockManagerAccount()
    await mockAnalytics(page)
    await page.setViewportSize({ width: 1481, height: 1232 })
    await page.goto(ROUTES.app)

    await expect(page).toHaveURL(ROUTES.app)
    await expect(
      page.getByRole('heading', { name: 'Dashboard', exact: true }),
    ).toBeVisible()
    await expect(page.getByText('15 de ago.–13 de set.', { exact: true })).toBeVisible()
    const updatedAt = await page.evaluate(() =>
      new Intl.DateTimeFormat('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date('2026-09-13T13:00:00.000Z')),
    )
    await expect(
      page.getByText(`Atualizado em ${updatedAt}`, { exact: true }),
    ).toBeVisible()
    await expect(page.getByText('R$ 1.250,00', { exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Estoque agora' })).toBeVisible()
    await expect(page.getByRole('listitem').locator('svg')).toHaveCount(1)
    await page.getByRole('button', { name: 'Detalhes da cobertura' }).click()
    const coverageDialog = page.getByRole('dialog', {
      name: 'Detalhes da cobertura de custos',
    })
    await expect(
      coverageDialog.getByText('Custo dos produtos vendidos (CMV)'),
    ).toBeVisible()
    await expect(coverageDialog.getByText('R$ 480,00')).toBeVisible()
    await coverageDialog
      .getByRole('button', { name: 'Fechar detalhes da cobertura' })
      .click()
    await page.getByRole('button', { name: 'Ver dados em tabela' }).click()
    const salesTableDialog = page.getByRole('dialog', {
      name: 'Dados da evolução das vendas',
    })
    await expect(salesTableDialog).toBeVisible()
    await expect(salesTableDialog.getByRole('table')).toBeVisible()
    await expect(salesTableDialog.getByText('13/09')).toBeVisible()
    await salesTableDialog.getByRole('button', { name: 'Fechar tabela' }).click()
    await expect(salesTableDialog).toBeHidden()
    await page.getByRole('button', { name: '7 dias' }).click()
    await expect(page.getByRole('button', { name: '7 dias' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  test('sends a blocked Manager to the blocked Dashboard page', async ({
    page,
    identityFixture,
    billingFixture,
  }) => {
    await identityFixture.mockManagerSession()
    await identityFixture.mockManagerAccount()
    await mockAnalytics(page)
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
    await billingFixture.mockBlockedAfterTrial()

    await page.goto(ROUTES.app)

    await expect(page).toHaveURL(/\/blocked-module\?.*module=analytics/)
    await expect(page).toHaveURL(/returnTo=%2Fdashboard/)
    await expect(page.getByRole('main').getByRole('alert')).toContainText(
      'Dashboard está bloqueado',
    )
    await expect(page.getByRole('heading', { name: 'Estoque agora' })).toHaveCount(0)
  })

  test('redirects an anonymous visitor to login', async ({ page }) => {
    await page.goto(ROUTES.app)
    await expect(page).toHaveURL(/\/login\?returnTo=%2Fdashboard$/)
  })

  test('redirects an Operator from Dashboard to New Sale', async ({
    page,
    identityFixture,
  }) => {
    await identityFixture.mockOperatorSession()
    await identityFixture.mockOperatorAccount()
    await page.goto(ROUTES.app)
    await expect(page).toHaveURL(/\/sales\/new\/?$/)
    await expect(page.getByRole('heading', { name: 'Nova venda' })).toBeVisible()
  })

  test('sends a blocked Operator to New Sale, blocked as PDV and not as the Dashboard', async ({
    page,
    identityFixture,
    billingFixture,
  }) => {
    await identityFixture.mockOperatorSession()
    await identityFixture.mockOperatorAccount()
    await billingFixture.mockBlockedAfterTrial()

    await page.goto(ROUTES.app)

    await expect(page).toHaveURL(/\/blocked-module\?module=pdv&returnTo=%2Fsales%2Fnew$/)
    await expect(page).not.toHaveURL(/module=analytics/)
  })

  test('keeps the unavailable-auth boundary on the protected dashboard', async ({
    page,
    identityFixture,
  }) => {
    await identityFixture.mockSessionUnavailable()
    await page.goto(ROUTES.app)

    await expect(page).toHaveURL(ROUTES.app)
    await expect(
      page.getByRole('heading', { name: 'Acesso temporariamente indisponível' }),
    ).toBeVisible()
    await expect(page.getByRole('button', { name: 'Tentar novamente' })).toBeVisible()
  })

  test('keeps dashboard controls readable at a narrow viewport', async ({
    page,
    identityFixture,
  }) => {
    await identityFixture.mockManagerSession()
    await identityFixture.mockManagerAccount()
    await mockAnalytics(page)
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(ROUTES.app)

    await expect(
      page.getByRole('heading', { name: 'Dashboard', exact: true }),
    ).toBeVisible()
    await expect(page.getByRole('button', { name: 'Valor', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Qtd.', exact: true })).toBeVisible()
    await expect(
      page.getByRole('combobox', { name: 'Período do dashboard' }),
    ).toBeVisible()
    await expect(page.getByRole('combobox', { name: 'Buscar no Scoops' })).toBeVisible()
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(390)
    await page.setViewportSize({ width: 320, height: 720 })
    await page.waitForFunction(() => document.documentElement.scrollWidth <= 320)
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(320)
  })

  test('refetches dashboard data after a page reload', async ({
    page,
    identityFixture,
  }) => {
    await identityFixture.mockManagerSession()
    await identityFixture.mockManagerAccount()
    await mockAnalytics(page)

    let salesRequests = 0
    let stockRequests = 0
    page.on('request', (request) => {
      if (request.url().includes('/analytics/sales?period=')) salesRequests += 1
      if (request.url().endsWith('/analytics/stock-attention')) stockRequests += 1
    })

    await page.goto(ROUTES.app)
    await expect(
      page.getByRole('heading', { name: 'Dashboard', exact: true }),
    ).toBeVisible()
    await page.reload()
    await expect(
      page.getByRole('heading', { name: 'Dashboard', exact: true }),
    ).toBeVisible()

    expect(salesRequests).toBeGreaterThanOrEqual(1)
    expect(stockRequests).toBeGreaterThanOrEqual(1)
  })
})
