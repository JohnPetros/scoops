import type { Locator, Page, Request, Route } from '@playwright/test'
import {
  BillingCheckoutStatus,
  PaymentMethodStatus,
  PaymentMethodType,
} from '@scoops/core/billing/domain/structures'

import { ROUTES } from '../../../src/constants/routes'
import {
  ASAAS_CARD_CHECKOUT_URL,
  ASAAS_PIX_CHECKOUT_URL,
  automaticPixPaymentMethod,
  BILLING_PROFILE,
  type BillingModuleFixture,
  CANCELLATION,
  CARD_PAYMENT_METHOD,
  openCheckoutAttempt,
  PAID_PERIOD,
} from '../../fixtures/billing-module-fixture'
import { establishmentSettingsJson } from '../../fixtures/identity-data-fixtures'
import type { IdentityModuleFixture } from '../../fixtures/identity-module-fixture'
import type { MrpFixture } from '../../fixtures/mrp-module-fixture'
import { expect, test } from '../../playwright'

const NOW = new Date('2026-06-05T13:00:00.000Z')
const TRIAL = {
  trialStartedAt: '2026-06-01T13:00:00.000Z',
  trialEndsAt: '2026-06-15T13:00:00.000Z',
}
const ENDED_TRIAL = {
  trialStartedAt: '2026-05-20T13:00:00.000Z',
  trialEndsAt: '2026-06-03T13:00:00.000Z',
}
const OPEN_CARD_ATTEMPT = openCheckoutAttempt({
  paymentMethod: PaymentMethodType.Card,
  expiresAt: '2026-06-05T18:05:00.000Z',
})
const OPEN_PIX_ATTEMPT = openCheckoutAttempt({
  paymentMethod: PaymentMethodType.AutomaticPix,
  expiresAt: '2026-06-05T18:05:00.000Z',
})
const PENDING_MESSAGE =
  'O pagamento de R$ 99,90 no cartão de crédito foi feito e passa por uma análise de segurança. A assinatura fica ativa assim que o Asaas confirmar. Não pague de novo.'
const PIX_NOTE =
  'Depois do primeiro Pix, autorize o débito no app do banco. Sem essa autorização, as próximas mensalidades chegam como Pix comum, para pagar a cada mês.'
const ACCEPTANCE_REQUIRED =
  'Aceite os Termos de Uso e a Política de Privacidade para continuar.'
const PIX_AUTHORIZATION_HINT =
  'Autorize o Pix Automático no app do banco ao pagar a próxima mensalidade. Sem isso, ela chega como Pix comum.'
const PIX_CANCELLED_HINT =
  'As próximas mensalidades chegam por e-mail como Pix comum, para pagar a cada mês.'
const PIX_CANCEL_WARNING =
  'O Pix Automático também será cancelado e não volta, mesmo que você retome a assinatura depois.'
const AUTO_RENEWAL = 'Renovação automática'
const DETAILS_UNAVAILABLE = 'Não foi possível salvar agora. Tente novamente em instantes.'
const DETAILS_REJECTED = 'O Asaas não aceitou esses dados. Confira e tente novamente.'

const CANCELLATION_NOW = new Date('2026-07-02T13:00:00.000Z')
const NEXT_CHARGE_HEADING = 'PRÓXIMA COBRANÇA 15 de julho de 2026'
const ACCESS_END_HEADING = 'ACESSO ATÉ 15 de julho de 2026'
const SCHEDULED_ANNOUNCEMENT =
  'Cancelamento agendado. Seu acesso continua até 15 de julho de 2026.'
const KEPT_ANNOUNCEMENT =
  'Assinatura mantida. A renovação de 15 de julho de 2026 volta a valer.'
const CANCEL_UNAVAILABLE =
  'O Asaas não respondeu. Nada foi alterado. Tente novamente em instantes.'
const CANCEL_NOT_ALLOWED = 'Esta assinatura não pode ser cancelada agora.'
const CHANGE_IN_PROGRESS =
  'Já existe uma alteração desta assinatura em andamento. Aguarde um instante e tente novamente.'
const RESUME_UNAVAILABLE =
  'O Asaas não respondeu. O cancelamento continua agendado. Tente novamente em instantes.'
const ENDED_SUBSCRIPTION_TITLE = 'Sua assinatura terminou em 15 de julho de 2026'
const REASON_LABEL = 'Por que está cancelando? (opcional)'
const REASON_LABELS = [
  'O preço não cabe no orçamento',
  'Não estou usando o suficiente',
  'Faltam recursos de que preciso',
  'Tive problemas com o Scoops',
  'Vou usar outro sistema',
  'A sorveteria vai fechar ou pausar',
  'Outro motivo',
]

type Viewport = { width: number; height: number }
type SubscriptionFixtures = {
  page: Page
  identityFixture: IdentityModuleFixture
  billingFixture: BillingModuleFixture
}

const PHONE_VIEWPORT: Viewport = { width: 390, height: 844 }
const NARROW_VIEWPORT: Viewport = { width: 320, height: 640 }
const DESKTOP_VIEWPORT: Viewport = { width: 1440, height: 700 }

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

function main(page: Page) {
  return page.getByRole('main')
}

function summaryDialog(page: Page) {
  return page.getByRole('dialog', { name: 'Confirme sua assinatura' })
}

function detailsDialog(page: Page) {
  return page.getByRole('dialog', { name: 'Dados de faturamento' })
}

function subscribeButton(page: Page) {
  return main(page).getByRole('button', { name: 'Assinar agora' })
}

function acceptanceCheckbox(dialog: Locator) {
  return dialog.getByRole('checkbox', { name: /Li e aceito/ })
}

function submitButton(dialog: Locator) {
  return dialog.getByRole('button', { name: /Ir para pagamento|Abrindo o Asaas/ })
}

function rowValue(dialog: Locator, label: string) {
  return dialog.locator('dt', { hasText: label }).locator('xpath=following-sibling::dd')
}

function returnMessage(page: Page, title: string) {
  return page
    .getByRole('status')
    .or(page.getByRole('alert'))
    .filter({ has: page.getByRole('heading', { name: title, exact: true }) })
}

async function openSummary(page: Page) {
  await subscribeButton(page).click()
  const dialog = summaryDialog(page)
  await expect(dialog).toBeVisible()

  return dialog
}

async function acceptTermsAndSubmit(dialog: Locator) {
  await acceptanceCheckbox(dialog).click()
  await submitButton(dialog).click()
}

async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow).toBeLessThanOrEqual(0)
}

async function box(locator: Locator) {
  const boundingBox = await locator.boundingBox()
  if (!boundingBox) throw new Error('The element has no layout box.')

  return boundingBox
}

async function settleAnimations(locator: Locator) {
  await locator.evaluate((element) =>
    Promise.all(element.getAnimations().map((animation) => animation.finished)),
  )
}

// A dialog that ignores a close request keeps its open state after the event is handled.
async function expectStillOpenAfterEscape(page: Page, dialog: Locator) {
  await page.keyboard.press('Escape')
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      }),
  )
  await expect(dialog).toHaveAttribute('data-open', '')
}

async function expectFieldError(
  page: Page,
  dialog: Locator,
  field: Locator,
  text: string,
) {
  await expect(field).toHaveAttribute('aria-invalid', 'true')
  const describedBy = (await field.getAttribute('aria-describedby')) ?? ''
  const errorId = describedBy.split(' ').find((id) => id.endsWith('-error'))
  expect(errorId, `${text} must be linked through aria-describedby`).toBeTruthy()
  await expect(dialog.locator(`[id="${errorId}"]`)).toHaveText(text)
  await expect(page.locator(`[id="${errorId}"]`)).toHaveAttribute('role', 'alert')
}

type DetailsValues = {
  holderName: string
  taxId: string
  billingEmail: string
  phone: string
  postalCode: string
  street: string
  number: string
  complement?: string
  neighborhood: string
  city: string
  state: string
}

const VALID_DETAILS: DetailsValues = {
  holderName: 'Sorveteria Gelato Ltda',
  taxId: '12abc34501de35',
  billingEmail: 'Financeiro@Gelato.com.br',
  phone: '11987654321',
  postalCode: '01310100',
  street: 'Avenida Paulista',
  number: 's/n',
  neighborhood: 'Bela Vista',
  city: 'São Paulo',
  state: 'SP',
}

function field(dialog: Locator, name: string | RegExp) {
  return dialog.getByRole('textbox', { name, exact: typeof name === 'string' })
}

async function selectState(page: Page, dialog: Locator, state: string) {
  await dialog.getByRole('combobox', { name: 'UF' }).click()
  await page.getByRole('option', { name: state, exact: true }).click()
}

async function fillBillingDetails(page: Page, dialog: Locator, values: DetailsValues) {
  await field(dialog, /^(Razão social|Nome completo)$/).fill(values.holderName)
  await field(dialog, /^(CNPJ|CPF)$/).pressSequentially(values.taxId)
  await field(dialog, 'E-mail de faturamento').fill(values.billingEmail)
  await field(dialog, 'Telefone').pressSequentially(values.phone)
  await field(dialog, 'CEP').pressSequentially(values.postalCode)
  await field(dialog, 'Endereço').fill(values.street)
  await field(dialog, 'Número').fill(values.number)
  if (values.complement) await field(dialog, /^Complemento/).fill(values.complement)
  await field(dialog, 'Bairro').fill(values.neighborhood)
  await field(dialog, 'Cidade').fill(values.city)
  await selectState(page, dialog, values.state)
}

const POSTAL_CODE_LOOKUP_URL = 'https://viacep.com.br/ws/01310100/json/'
const POSTAL_CODE_LOOKUP_HEADERS = { 'access-control-allow-origin': '*' }
const POSTAL_CODE_ANSWER = {
  cep: '01310-100',
  logradouro: 'Avenida Paulista',
  complemento: 'de 612 a 1510 - lado par',
  unidade: '',
  bairro: 'Bela Vista',
  localidade: 'São Paulo',
  uf: 'SP',
  estado: 'São Paulo',
  regiao: 'Sudeste',
  ibge: '3550308',
  gia: '1004',
  ddd: '11',
  siafi: '7107',
}

type PostalCodeLookup = { requests: Request[]; answered: () => number }

// The transport fixture answers every other external host with an empty 204.
async function stubPostalCodeLookup(
  page: Page,
  answer: (route: Route) => Promise<void>,
): Promise<PostalCodeLookup> {
  const requests: Request[] = []
  let answeredCount = 0
  await page.route(POSTAL_CODE_LOOKUP_URL, async (route) => {
    requests.push(route.request())
    await answer(route)
    answeredCount += 1
  })

  return { requests, answered: () => answeredCount }
}

function answerPostalCodeWith(body: unknown) {
  return (route: Route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json; charset=utf-8',
      headers: POSTAL_CODE_LOOKUP_HEADERS,
      body: JSON.stringify(body),
    })
}

// Lets the lookup answer reach the form before a test asserts that nothing changed.
async function waitForPostalCodeAnswer(page: Page, lookup: PostalCodeLookup) {
  await expect.poll(lookup.answered).toBe(1)
  await page.evaluate(() => new Promise<void>((resolve) => setTimeout(resolve, 150)))
}

async function mockProductsCatalog(mrpFixture: MrpFixture) {
  await mrpFixture.mockProducts({
    getResponse: {
      body: {
        items: [],
        page: 1,
        pageSize: 10,
        totalItems: 0,
        totalPages: 0,
        kpis: { products: 0, brands: 0, lowStock: 0 },
      },
    },
  })
}

async function setUpManager(
  { identityFixture, billingFixture }: SubscriptionFixtures,
  options: { hasProfile?: boolean } = {},
) {
  const { hasProfile = true } = options
  await signInManager(identityFixture)
  billingFixture.mockBillingProfile(hasProfile ? BILLING_PROFILE : null)
}

function cancelButton(page: Page) {
  return main(page).getByRole('button', { name: 'Cancelar assinatura' })
}

function keepButton(page: Page) {
  return main(page).getByRole('button', { name: 'Manter assinatura' })
}

function cancelDialog(page: Page) {
  const root = page.getByRole('dialog', { name: 'Cancelar assinatura?' })

  return {
    root,
    close: root.getByRole('button', { name: 'Fechar' }),
    reason: root.getByRole('combobox', { name: REASON_LABEL }),
    keep: root.getByRole('button', { name: 'Manter assinatura' }),
    confirm: root.getByRole('button', { name: /Confirmar cancelamento|Cancelando/ }),
  }
}

function heading(page: Page, name: string) {
  return main(page).getByRole('heading', { name, exact: true })
}

function announcement(page: Page, text: string) {
  return page.getByRole('status').filter({ hasText: text })
}

async function openEligibleSubscription(fixtures: SubscriptionFixtures) {
  await setUpManager(fixtures)
  await fixtures.billingFixture.mockActive(PAID_PERIOD)
  await fixtures.page.goto(ROUTES.subscription)
  await expect(heading(fixtures.page, NEXT_CHARGE_HEADING)).toBeVisible()
}

async function openScheduledCancellation(fixtures: SubscriptionFixtures) {
  await setUpManager(fixtures)
  await fixtures.billingFixture.mockScheduledCancellation()
  await fixtures.page.goto(ROUTES.subscription)
  await expect(heading(fixtures.page, ACCESS_END_HEADING)).toBeVisible()
}

async function openCancelDialog(page: Page) {
  await cancelButton(page).click()
  const dialog = cancelDialog(page)
  await expect(dialog.root).toBeVisible()

  return dialog
}

async function chooseReason(page: Page, label: string) {
  await cancelDialog(page).reason.click()
  await page.getByRole('option', { name: label, exact: true }).click()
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
    expect(billingFixture.profileReads).toHaveLength(0)
    expect(billingFixture.checkoutRequests).toHaveLength(0)
  })

  test('shows the running trial without payment or history cards', async ({
    page,
    identityFixture,
    billingFixture,
  }) => {
    await signInManager(identityFixture)
    await billingFixture.mockTrial(TRIAL)
    await page.goto(ROUTES.subscription)

    await expect(main(page).getByText('Em teste até 15 de junho')).toBeVisible()
    await expect(
      main(page).getByRole('heading', { name: 'Scoops Completo' }),
    ).toBeVisible()
    await expect(main(page).getByText('R$ 99,90')).toBeVisible()
    await expect(
      main(page).getByText(
        'Todos os recursos · usuários, produtos, pedidos e movimentações ilimitados',
      ),
    ).toBeVisible()
    await expect(
      main(page).getByText(
        'Mensal · impostos inclusos · sem taxa de adesão, cancelamento ou por usuário',
      ),
    ).toBeVisible()
    await expect(main(page).getByText(/Teste iniciado em\s+1 jun/)).toBeVisible()
    await expect(main(page).getByText(/10 dias restantes/)).toBeVisible()
    await expect(main(page).getByText('15 de junho de 2026')).toBeVisible()
    await expect(main(page).getByText('Nada é cobrado até você assinar.')).toBeVisible()
    await expect(
      main(page).getByRole('progressbar', { name: 'Progresso do teste' }),
    ).toHaveAttribute('value', '29')
    await expect(
      main(page).getByText(
        /Forma de pagamento|Dados de faturamento|Histórico de cobranças/,
      ),
    ).toHaveCount(0)
  })

  test('explains a block after the trial and offers the checkout', async ({
    page,
    identityFixture,
    billingFixture,
  }) => {
    await setUpManager({ page, identityFixture, billingFixture })
    await billingFixture.mockBlockedAfterTrial(ENDED_TRIAL)
    await page.goto(ROUTES.subscription)

    await expect(main(page).getByRole('alert')).toContainText(
      'O teste terminou em 3 de junho de 2026 sem pagamento confirmado',
    )
    await expect(main(page).getByRole('alert')).toContainText(
      'Pedidos, Nova venda, Produtos, Canais de venda, Descontos e Dashboard estão bloqueados. Seus dados continuam guardados.',
    )
    await expect(main(page).getByText('Bloqueada', { exact: true })).toBeVisible()
    await expect(main(page).getByText('R$ 99,90')).toBeVisible()
    await expect(
      main(page).getByText('Continuam disponíveis: Minha conta.'),
    ).toBeVisible()
    await expect(main(page).getByText(/retenção|exclu[ií]/i)).toHaveCount(0)
    await expect(subscribeButton(page)).toBeVisible()
    await expect(page.getByText('O checkout abre em breve')).toHaveCount(0)
  })

  test('explains a block caused by a reused email', async ({
    page,
    identityFixture,
    billingFixture,
  }) => {
    await signInManager(identityFixture)
    await billingFixture.mockBlockedEmailUsed()
    await page.goto(ROUTES.subscription)

    await expect(main(page).getByRole('alert')).toContainText(
      'Este e-mail já usou o período de teste. Assine para liberar a loja.',
    )
    await expect(main(page).getByText('R$ 99,90')).toBeVisible()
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

    await expect(main(page).getByText('Em teste até 15 de junho')).toBeVisible({
      timeout: 15_000,
    })
    await expect(preparing).toHaveCount(0)
    expect(await page.evaluate(() => Reflect.get(window, 'loadedOnce'))).toBe(true)
    expect(billingFixture.accessRequests.length).toBeGreaterThanOrEqual(2)
  })

  test.describe('billing details dialog', () => {
    test('asks for the holder first, with a company selected and empty fields', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await setUpManager({ page, identityFixture, billingFixture }, { hasProfile: false })
      await billingFixture.mockTrial(TRIAL)
      await page.goto(ROUTES.subscription)

      await subscribeButton(page).click()

      const dialog = detailsDialog(page)
      await expect(dialog).toBeVisible()
      await expect(summaryDialog(page)).toHaveCount(0)
      await expect(
        dialog.getByText(
          'Informe o titular da assinatura. Você revisa tudo antes de pagar.',
        ),
      ).toBeVisible()
      await expect(dialog.getByRole('radio', { name: 'Pessoa jurídica' })).toBeChecked()
      await expect(dialog.getByRole('radio', { name: 'Pessoa física' })).not.toBeChecked()
      for (const label of ['Razão social', 'CNPJ', 'E-mail de faturamento', 'Telefone']) {
        await expect(field(dialog, label)).toHaveValue('')
      }
      await expect(
        dialog.getByText('Recebe cobranças e comprovantes. Não dá acesso ao Scoops.'),
      ).toBeVisible()
      await expect(
        dialog.getByText(
          'Esses dados identificam o titular nas cobranças do Asaas e nas notas fiscais do Scoops.',
        ),
      ).toBeVisible()
      await expect(dialog.getByRole('button', { name: 'Cancelar' })).toBeEnabled()
      await expect(dialog.getByRole('button', { name: 'Continuar' })).toBeEnabled()
      expect(billingFixture.profileSaves).toHaveLength(0)
    })

    test('relabels the holder fields for an individual', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await setUpManager({ page, identityFixture, billingFixture }, { hasProfile: false })
      await billingFixture.mockTrial(TRIAL)
      await page.goto(ROUTES.subscription)
      await subscribeButton(page).click()

      const dialog = detailsDialog(page)
      await dialog.getByRole('radio', { name: 'Pessoa física' }).click()

      await expect(dialog.getByRole('radio', { name: 'Pessoa física' })).toBeChecked()
      await expect(field(dialog, 'Nome completo')).toBeVisible()
      await expect(field(dialog, 'CPF')).toBeVisible()
      await field(dialog, 'CPF').pressSequentially('12345678909')
      await expect(field(dialog, 'CPF')).toHaveValue('123.456.789-09')
    })

    test('saves the data without punctuation, then shows the summary and the formatted values', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await setUpManager({ page, identityFixture, billingFixture }, { hasProfile: false })
      await billingFixture.mockTrial(TRIAL)
      await page.goto(ROUTES.subscription)
      await subscribeButton(page).click()
      const dialog = detailsDialog(page)

      await fillBillingDetails(page, dialog, VALID_DETAILS)

      await expect(field(dialog, 'CNPJ')).toHaveValue('12.ABC.345/01DE-35')
      await expect(field(dialog, 'Telefone')).toHaveValue('(11) 98765-4321')
      await expect(field(dialog, 'CEP')).toHaveValue('01310-100')
      await dialog.getByRole('button', { name: 'Continuar' }).click()

      const summary = summaryDialog(page)
      await expect(summary).toBeVisible()
      await expect(detailsDialog(page)).toHaveCount(0)
      expect(billingFixture.profileSaves).toHaveLength(1)
      const [save] = billingFixture.profileSaves
      expect(save?.method).toBe('PUT')
      expect(save?.url.pathname).toBe('/billing-profile')
      expect(save?.body).toEqual({
        holderType: 'company',
        holderName: 'Sorveteria Gelato Ltda',
        taxId: '12ABC34501DE35',
        billingEmail: 'financeiro@gelato.com.br',
        phone: '11987654321',
        address: {
          postalCode: '01310100',
          street: 'Avenida Paulista',
          number: 'S/N',
          neighborhood: 'Bela Vista',
          city: 'São Paulo',
          state: 'SP',
          country: 'BR',
        },
      })
      await expect(summary.getByText('Sorveteria Gelato Ltda')).toBeVisible()

      await summary.getByRole('button', { name: 'Editar' }).click()
      const edit = detailsDialog(page)
      await expect(field(edit, 'CNPJ')).toHaveValue('12.ABC.345/01DE-35')
      await expect(field(edit, 'Telefone')).toHaveValue('(11) 98765-4321')
      await expect(field(edit, 'CEP')).toHaveValue('01310-100')
      await expect(field(edit, 'Número')).toHaveValue('S/N')
      await expect(edit.getByRole('combobox', { name: 'UF' })).toContainText('SP')
    })

    test('saves an individual with a CPF and a company number', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await setUpManager({ page, identityFixture, billingFixture }, { hasProfile: false })
      await billingFixture.mockTrial(TRIAL)
      await page.goto(ROUTES.subscription)
      await subscribeButton(page).click()
      const dialog = detailsDialog(page)
      await dialog.getByRole('radio', { name: 'Pessoa física' }).click()

      await fillBillingDetails(page, dialog, {
        ...VALID_DETAILS,
        holderName: 'Maria Souza',
        taxId: '12345678909',
        number: '1000',
        complement: 'Sala 12',
      })
      await dialog.getByRole('button', { name: 'Continuar' }).click()

      await expect(summaryDialog(page)).toBeVisible()
      expect(billingFixture.profileSaves[0]?.body).toMatchObject({
        holderType: 'individual',
        holderName: 'Maria Souza',
        taxId: '12345678909',
        address: { number: '1000', complement: 'Sala 12' },
      })
    })

    test('rejects invalid values, links each message to its field and focuses the first', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await setUpManager({ page, identityFixture, billingFixture }, { hasProfile: false })
      await billingFixture.mockTrial(TRIAL)
      await page.goto(ROUTES.subscription)
      await subscribeButton(page).click()
      const dialog = detailsDialog(page)
      await dialog.getByRole('radio', { name: 'Pessoa física' }).click()

      await field(dialog, 'Nome completo').fill('Maria Souza')
      await field(dialog, 'CPF').pressSequentially('12345678900')
      await field(dialog, 'E-mail de faturamento').fill('maria@gelato.com.br')
      await field(dialog, 'Telefone').pressSequentially('987654321')
      await field(dialog, 'CEP').pressSequentially('0131010')
      await field(dialog, 'Endereço').fill('Avenida Paulista')
      await field(dialog, 'Número').fill('abc')
      await field(dialog, 'Bairro').fill('Bela Vista')
      await field(dialog, 'Cidade').fill('São Paulo')
      await dialog.getByRole('button', { name: 'Continuar' }).click()

      await expectFieldError(page, dialog, field(dialog, 'CPF'), 'Informe um CPF válido.')
      await expectFieldError(
        page,
        dialog,
        field(dialog, 'Telefone'),
        'Informe o DDD e o número completo.',
      )
      await expectFieldError(page, dialog, field(dialog, 'CEP'), 'Informe um CEP válido.')
      await expectFieldError(
        page,
        dialog,
        field(dialog, 'Número'),
        'Informe o número ou S/N.',
      )
      await expectFieldError(
        page,
        dialog,
        dialog.getByRole('combobox', { name: 'UF' }),
        'Selecione um estado válido.',
      )
      await expect(field(dialog, 'CPF')).toBeFocused()
      expect(billingFixture.profileSaves).toHaveLength(0)
      await expect(summaryDialog(page)).toHaveCount(0)
    })

    test('focuses the first empty field of an untouched submit', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await setUpManager({ page, identityFixture, billingFixture }, { hasProfile: false })
      await billingFixture.mockTrial(TRIAL)
      await page.goto(ROUTES.subscription)
      await subscribeButton(page).click()
      const dialog = detailsDialog(page)

      await dialog.getByRole('button', { name: 'Continuar' }).click()

      await expectFieldError(
        page,
        dialog,
        field(dialog, 'Razão social'),
        'Informe a razão social.',
      )
      await expect(field(dialog, 'Razão social')).toBeFocused()
      expect(billingFixture.profileSaves).toHaveLength(0)
    })

    for (const closer of ['Cancelar', 'Fechar', 'Escape'] as const) {
      test(`discards edits when closed with ${closer}`, async ({
        page,
        identityFixture,
        billingFixture,
      }) => {
        await setUpManager({ page, identityFixture, billingFixture })
        await billingFixture.mockActive()
        await page.goto(ROUTES.subscription)
        const edit = page
          .getByRole('region', { name: 'Dados de faturamento' })
          .getByRole('button', { name: 'Editar' })
        await edit.click()
        const dialog = detailsDialog(page)
        await field(dialog, 'Razão social').fill('Outra razão social')

        if (closer === 'Escape') await page.keyboard.press('Escape')
        else await dialog.getByRole('button', { name: closer, exact: true }).click()

        await expect(dialog).toHaveCount(0)
        expect(billingFixture.profileSaves).toHaveLength(0)
        await expect(edit).toBeFocused()
        await edit.click()
        await expect(field(detailsDialog(page), 'Razão social')).toHaveValue(
          'Sorveteria Gelato Ltda',
        )
      })
    }

    test('edits from the summary, replaces it and returns with the new values', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await setUpManager({ page, identityFixture, billingFixture })
      await billingFixture.mockTrial(TRIAL)
      await page.goto(ROUTES.subscription)
      const summary = await openSummary(page)

      await summary.getByRole('button', { name: 'Editar' }).click()

      const edit = detailsDialog(page)
      await expect(edit).toBeVisible()
      await expect(summary).toHaveCount(0)
      await expect(
        edit.getByText('Atualize o titular e o endereço fiscal.'),
      ).toBeVisible()
      await expect(
        edit.getByText(
          'As alterações valem para cobranças e notas futuras. Documentos já emitidos não serão alterados.',
        ),
      ).toBeVisible()
      await expect(field(edit, 'Razão social')).toHaveValue('Sorveteria Gelato Ltda')
      await expect(field(edit, 'CNPJ')).toHaveValue('11.222.333/0001-81')
      await field(edit, 'Razão social').fill('Gelato Novo Ltda')
      await edit.getByRole('button', { name: 'Salvar alterações' }).click()

      const returned = summaryDialog(page)
      await expect(returned).toBeVisible()
      await expect(returned.getByText('Gelato Novo Ltda')).toBeVisible()
      expect(billingFixture.profileSaves).toHaveLength(1)
      expect(billingFixture.profileSaves[0]?.body).toMatchObject({
        holderName: 'Gelato Novo Ltda',
        taxId: '11222333000181',
      })

      await returned.getByRole('button', { name: 'Editar' }).click()
      await detailsDialog(page).getByRole('button', { name: 'Cancelar' }).click()
      await expect(summaryDialog(page)).toBeVisible()
      await expect(summaryDialog(page).getByText('Gelato Novo Ltda')).toBeVisible()
      expect(billingFixture.profileSaves).toHaveLength(1)
    })

    test('keeps the values and explains when Asaas is unavailable or refuses the data', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await setUpManager({ page, identityFixture, billingFixture })
      await billingFixture.mockTrial(TRIAL)
      await page.goto(ROUTES.subscription)
      const summary = await openSummary(page)
      await summary.getByRole('button', { name: 'Editar' }).click()
      const edit = detailsDialog(page)
      await field(edit, 'Razão social').fill('Gelato Novo Ltda')

      billingFixture.mockSaveBillingProfile({
        status: 503,
        message: 'O Asaas não respondeu.',
      })
      await edit.getByRole('button', { name: 'Salvar alterações' }).click()
      await expect(edit.getByRole('alert')).toHaveText(DETAILS_UNAVAILABLE)
      await expect(field(edit, 'Razão social')).toHaveValue('Gelato Novo Ltda')
      await expect(edit.getByRole('button', { name: 'Salvar alterações' })).toBeEnabled()

      billingFixture.mockSaveBillingProfile({
        status: 400,
        message: 'Dados recusados pelo provedor.',
      })
      await edit.getByRole('button', { name: 'Salvar alterações' }).click()
      await expect(edit.getByRole('alert')).toHaveText(DETAILS_REJECTED)
      await expect(field(edit, 'Razão social')).toHaveValue('Gelato Novo Ltda')
      expect(billingFixture.profileSaves).toHaveLength(2)
      await expect(summaryDialog(page)).toHaveCount(0)
    })

    test.describe('postal code lookup', () => {
      const HOLDER_DETAILS = {
        holderName: 'Sorveteria Gelato Ltda',
        taxId: '12abc34501de35',
        billingEmail: 'financeiro@gelato.com.br',
        phone: '11987654321',
      }

      async function openEmptyDetails({
        page,
        identityFixture,
        billingFixture,
      }: SubscriptionFixtures) {
        await setUpManager(
          { page, identityFixture, billingFixture },
          { hasProfile: false },
        )
        await billingFixture.mockTrial(TRIAL)
        await page.goto(ROUTES.subscription)
        await subscribeButton(page).click()
        const dialog = detailsDialog(page)
        await expect(dialog).toBeVisible()

        return dialog
      }

      async function fillHolder(dialog: Locator) {
        await field(dialog, 'Razão social').fill(HOLDER_DETAILS.holderName)
        await field(dialog, 'CNPJ').pressSequentially(HOLDER_DETAILS.taxId)
        await field(dialog, 'E-mail de faturamento').fill(HOLDER_DETAILS.billingEmail)
        await field(dialog, 'Telefone').pressSequentially(HOLDER_DETAILS.phone)
      }

      async function expectAddressEditableAndEmpty(dialog: Locator) {
        for (const label of ['Endereço', 'Bairro', 'Cidade']) {
          await expect(field(dialog, label)).toBeEditable()
          await expect(field(dialog, label)).toHaveValue('')
        }
        const state = dialog.getByRole('combobox', { name: 'UF' })
        await expect(state).toBeEnabled()
        await expect(state).not.toContainText('SP')
        await expect(dialog.getByRole('alert')).toHaveCount(0)
      }

      test('asks ViaCEP once without credentials and fills the empty address fields', async ({
        page,
        identityFixture,
        billingFixture,
      }) => {
        await page
          .context()
          .addCookies([
            { name: 'session', value: 'secret-session', url: 'https://viacep.com.br' },
          ])
        const lookup = await stubPostalCodeLookup(
          page,
          answerPostalCodeWith(POSTAL_CODE_ANSWER),
        )
        const dialog = await openEmptyDetails({ page, identityFixture, billingFixture })
        await fillHolder(dialog)

        await field(dialog, 'CEP').pressSequentially('01310100')

        await expect(field(dialog, 'Endereço')).toHaveValue('Avenida Paulista')
        await expect(field(dialog, 'Bairro')).toHaveValue('Bela Vista')
        await expect(field(dialog, 'Cidade')).toHaveValue('São Paulo')
        await expect(dialog.getByRole('combobox', { name: 'UF' })).toContainText('SP')
        await expect(field(dialog, 'Número')).toBeFocused()
        expect(lookup.requests).toHaveLength(1)
        const [request] = lookup.requests
        expect(request?.method()).toBe('GET')
        const url = new URL(request?.url() ?? '')
        expect(url.origin).toBe('https://viacep.com.br')
        expect(url.pathname).toBe('/ws/01310100/json/')
        expect(url.search).toBe('')
        const headers = await request?.allHeaders()
        expect(headers).not.toHaveProperty('cookie')
        expect(headers).not.toHaveProperty('authorization')
        const sent = JSON.stringify([request?.postData(), headers])
        expect(sent).not.toContain('Sorveteria')
        expect(sent).not.toContain('financeiro@')

        await field(dialog, 'Número').fill('1000')
        await dialog.getByRole('button', { name: 'Continuar' }).click()

        await expect(summaryDialog(page)).toBeVisible()
        expect(billingFixture.profileSaves[0]?.body).toMatchObject({
          address: {
            postalCode: '01310100',
            street: 'Avenida Paulista',
            number: '1000',
            neighborhood: 'Bela Vista',
            city: 'São Paulo',
            state: 'SP',
          },
        })
      })

      for (const { name, answer } of [
        { name: 'an unknown CEP', answer: answerPostalCodeWith({ erro: true }) },
        { name: 'a failed lookup', answer: (route: Route) => route.abort('failed') },
      ]) {
        test(`leaves the address editable and untouched after ${name}, and still saves`, async ({
          page,
          identityFixture,
          billingFixture,
        }) => {
          const lookup = await stubPostalCodeLookup(page, answer)
          const dialog = await openEmptyDetails({ page, identityFixture, billingFixture })
          await fillHolder(dialog)

          await field(dialog, 'CEP').pressSequentially('01310100')
          await waitForPostalCodeAnswer(page, lookup)

          expect(lookup.requests).toHaveLength(1)
          await expect(field(dialog, 'CEP')).toHaveValue('01310-100')
          await expect(field(dialog, 'CEP')).toBeFocused()
          await expectAddressEditableAndEmpty(dialog)

          await field(dialog, 'Endereço').fill('Rua Augusta')
          await field(dialog, 'Número').fill('77')
          await field(dialog, 'Bairro').fill('Consolação')
          await field(dialog, 'Cidade').fill('São Paulo')
          await selectState(page, dialog, 'SP')
          await dialog.getByRole('button', { name: 'Continuar' }).click()

          await expect(summaryDialog(page)).toBeVisible()
          expect(billingFixture.profileSaves).toHaveLength(1)
          expect(billingFixture.profileSaves[0]?.body).toMatchObject({
            address: {
              postalCode: '01310100',
              street: 'Rua Augusta',
              number: '77',
              neighborhood: 'Consolação',
              city: 'São Paulo',
              state: 'SP',
            },
          })
        })
      }
    })
  })

  test.describe('checkout summary dialog', () => {
    test('shows the plan, the charges and the trial row of a running trial', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await setUpManager({ page, identityFixture, billingFixture })
      await billingFixture.mockTrial(TRIAL)
      await page.goto(ROUTES.subscription)

      const dialog = await openSummary(page)

      await expect(
        dialog.getByText('Escolha como pagar e revise os dados.'),
      ).toBeVisible()
      await expect(dialog.getByRole('heading', { name: 'Scoops Completo' })).toBeVisible()
      await expect(
        dialog.getByText('Mensal · impostos inclusos · sem outras taxas'),
      ).toBeVisible()
      await expect(dialog.getByText('/mês')).toBeVisible()
      await expect(rowValue(dialog, 'Cobrança hoje')).toHaveText('R$ 99,90')
      await expect(rowValue(dialog, 'Próxima cobrança')).toHaveText('5 jul · R$ 99,90')
      await expect(rowValue(dialog, 'Teste gratuito')).toHaveText(
        'Termina hoje (faltavam 10 dias)',
      )
      await expect(
        dialog.getByText(
          'O pagamento é feito na página segura do Asaas. O Scoops não recebe dados de cartão nem credenciais bancárias.',
        ),
      ).toBeVisible()
      await expect(acceptanceCheckbox(dialog)).not.toBeChecked()
      await expect(dialog.getByRole('link', { name: 'Termos de Uso' })).toHaveAttribute(
        'target',
        '_blank',
      )
      await expect(
        dialog.getByRole('link', { name: 'Política de Privacidade' }),
      ).toHaveAttribute('target', '_blank')
      await expect(dialog.getByRole('button', { name: 'Voltar' })).toBeEnabled()
      await expect(submitButton(dialog)).toBeEnabled()
      await expect(
        dialog.getByRole('region', { name: 'Dados de faturamento' }),
      ).toContainText('Sorveteria Gelato Ltda')
    })

    test('hides the trial row for a blocked shop', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await setUpManager({ page, identityFixture, billingFixture })
      await billingFixture.mockBlockedAfterTrial(ENDED_TRIAL)
      await page.goto(ROUTES.subscription)

      const dialog = await openSummary(page)

      await expect(rowValue(dialog, 'Cobrança hoje')).toHaveText('R$ 99,90')
      await expect(rowValue(dialog, 'Próxima cobrança')).toHaveText('5 jul · R$ 99,90')
      await expect(dialog.getByText('Teste gratuito')).toHaveCount(0)
      await expect(acceptanceCheckbox(dialog)).not.toBeChecked()
    })

    test('moves through the payment methods with the arrow keys and explains Pix', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await setUpManager({ page, identityFixture, billingFixture })
      await billingFixture.mockTrial(TRIAL)
      await page.goto(ROUTES.subscription)
      const dialog = await openSummary(page)
      const group = dialog.getByRole('radiogroup', { name: 'Forma de pagamento' })
      const card = group.getByRole('radio', { name: /Cartão de crédito/ })
      const pix = group.getByRole('radio', { name: /Pix Automático/ })

      await expect(card).toBeChecked()
      await expect(group.getByText('Cobrança automática a cada renovação.')).toBeVisible()
      await expect(group.getByText('Autorize uma vez no seu banco.')).toBeVisible()
      await expect(dialog.getByText(PIX_NOTE)).toHaveCount(0)

      await card.focus()
      await page.keyboard.press('ArrowDown')
      await expect(pix).toBeChecked()
      await expect(pix).toBeFocused()
      const note = dialog.getByText(PIX_NOTE)
      await expect(note).toBeVisible()
      const noteId = await note.locator('xpath=..').getAttribute('id')
      await expect(pix).toHaveAttribute('aria-describedby', noteId ?? 'missing')

      await page.keyboard.press('ArrowUp')
      await expect(card).toBeChecked()
      await expect(dialog.getByText(PIX_NOTE)).toHaveCount(0)
    })

    test('blocks the submit without acceptance and moves focus to the checkbox', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await setUpManager({ page, identityFixture, billingFixture })
      await billingFixture.mockTrial(TRIAL)
      await page.goto(ROUTES.subscription)
      const dialog = await openSummary(page)

      await submitButton(dialog).click()

      const checkbox = acceptanceCheckbox(dialog)
      await expect(checkbox).toHaveAttribute('aria-invalid', 'true')
      await expect(dialog.getByRole('alert')).toHaveText(ACCEPTANCE_REQUIRED)
      await expect(checkbox).toBeFocused()
      const describedBy = (await checkbox.getAttribute('aria-describedby')) ?? ''
      await expect(dialog.locator(`[id="${describedBy}"]`)).toHaveText(
        ACCEPTANCE_REQUIRED,
      )
      expect(billingFixture.checkoutRequests).toHaveLength(0)

      await checkbox.click()
      await expect(checkbox).toBeChecked()
      await expect(checkbox).toHaveAttribute('aria-invalid', 'false')
      await expect(dialog.getByRole('alert')).toHaveCount(0)
    })

    test('closes with Voltar, X and Escape without sending anything', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await setUpManager({ page, identityFixture, billingFixture })
      await billingFixture.mockTrial(TRIAL)
      await page.goto(ROUTES.subscription)

      for (const closer of ['Voltar', 'Fechar', 'Escape']) {
        const dialog = await openSummary(page)
        if (closer === 'Escape') await page.keyboard.press('Escape')
        else await dialog.getByRole('button', { name: closer, exact: true }).click()
        await expect(dialog).toHaveCount(0)
        await expect(subscribeButton(page)).toBeFocused()
      }
      expect(billingFixture.checkoutRequests).toHaveLength(0)
    })

    test('opens the Asaas page in the same tab and locks the dialog while opening', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await setUpManager({ page, identityFixture, billingFixture })
      await billingFixture.mockTrial(TRIAL)
      const gate = billingFixture.mockStartCheckout(
        { checkoutUrl: ASAAS_CARD_CHECKOUT_URL },
        { isHeld: true },
      )
      await page.goto(ROUTES.subscription)
      const dialog = await openSummary(page)

      await acceptTermsAndSubmit(dialog)

      await expect(
        dialog.getByRole('button', { name: 'Abrindo o Asaas…' }),
      ).toBeDisabled()
      await expect(dialog.getByRole('button', { name: 'Voltar' })).toBeDisabled()
      await expect(dialog.getByRole('button', { name: 'Fechar' })).toBeDisabled()
      await expect(dialog.getByRole('button', { name: 'Editar' })).toBeDisabled()
      await expectStillOpenAfterEscape(page, dialog)
      expect(billingFixture.checkoutRequests).toHaveLength(1)
      const [request] = billingFixture.checkoutRequests
      expect(request?.method).toBe('POST')
      expect(request?.url.pathname).toBe('/subscriptions/checkout')
      expect(request?.body).toEqual({ paymentMethod: 'card', termsAccepted: true })

      gate.release()

      await expect(page).toHaveURL(ASAAS_CARD_CHECKOUT_URL)
      await expect(
        page.getByRole('heading', { name: 'Página segura do Asaas' }),
      ).toBeVisible()
    })

    test('frees the dialog when the browser shows the page again from its cache', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await setUpManager({ page, identityFixture, billingFixture })
      await billingFixture.mockTrial(TRIAL)
      // A cancelled navigation keeps the document, as the cache does when the Manager comes Back.
      await page.route(ASAAS_CARD_CHECKOUT_URL, (route) => route.abort('aborted'))
      await page.goto(ROUTES.subscription)
      const dialog = await openSummary(page)
      const navigationCancelled = page.waitForEvent(
        'requestfailed',
        (request) => request.url() === ASAAS_CARD_CHECKOUT_URL,
      )

      await acceptTermsAndSubmit(dialog)
      await navigationCancelled

      await expect(page).toHaveURL(/\/subscription\/?$/)
      await expect(
        dialog.getByRole('button', { name: 'Abrindo o Asaas…' }),
      ).toBeDisabled()

      await page.evaluate(() =>
        window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: false })),
      )
      await expect(
        dialog.getByRole('button', { name: 'Abrindo o Asaas…' }),
      ).toBeDisabled()

      await page.evaluate(() =>
        window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })),
      )

      await expect(
        dialog.getByRole('button', { name: 'Ir para pagamento' }),
      ).toBeEnabled()
      await expect(dialog.getByRole('button', { name: 'Editar' })).toBeEnabled()
      await expect(dialog.getByRole('button', { name: 'Voltar' })).toBeEnabled()
      await expect(dialog.getByRole('button', { name: 'Fechar' })).toBeEnabled()
      await expect(acceptanceCheckbox(dialog)).toBeEnabled()
      for (const radio of await dialog.getByRole('radio').all()) {
        await expect(radio).toBeEnabled()
      }
      expect(billingFixture.checkoutRequests).toHaveLength(1)

      await page.keyboard.press('Escape')

      await expect(dialog).toHaveCount(0)
    })

    test('starts Automatic Pix when the Manager chooses it', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await setUpManager({ page, identityFixture, billingFixture })
      await billingFixture.mockBlockedAfterTrial(ENDED_TRIAL)
      billingFixture.mockStartCheckout({ checkoutUrl: ASAAS_PIX_CHECKOUT_URL })
      await page.goto(ROUTES.subscription)
      const dialog = await openSummary(page)

      await dialog.getByRole('radio', { name: /Pix Automático/ }).click()
      await acceptTermsAndSubmit(dialog)

      await expect(page).toHaveURL(ASAAS_PIX_CHECKOUT_URL)
      expect(billingFixture.checkoutRequests).toHaveLength(1)
      expect(billingFixture.checkoutRequests[0]?.body).toEqual({
        paymentMethod: 'automatic-pix',
        termsAccepted: true,
      })
    })

    for (const message of [
      'Esta loja não pode iniciar uma assinatura agora.',
      'Seu pagamento anterior já está sendo processado. Aguarde a confirmação.',
      'Um pagamento já está sendo preparado. Tente novamente em instantes.',
    ]) {
      test(`shows the conflict message "${message}"`, async ({
        page,
        identityFixture,
        billingFixture,
      }) => {
        await setUpManager({ page, identityFixture, billingFixture })
        await billingFixture.mockTrial(TRIAL)
        billingFixture.mockStartCheckout({ status: 409, message })
        await page.goto(ROUTES.subscription)
        const dialog = await openSummary(page)

        await acceptTermsAndSubmit(dialog)

        await expect(dialog.getByRole('alert')).toHaveText(message)
        await expect(submitButton(dialog)).toHaveText('Ir para pagamento')
        await expect(submitButton(dialog)).toBeEnabled()
        await expect(page).toHaveURL(/\/subscription\/?$/)
      })
    }

    test('shows the unavailable message and recovers on the next attempt', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await setUpManager({ page, identityFixture, billingFixture })
      await billingFixture.mockTrial(TRIAL)
      billingFixture.mockStartCheckout({ status: 503, message: 'Asaas fora do ar.' })
      await page.goto(ROUTES.subscription)
      const dialog = await openSummary(page)

      await acceptTermsAndSubmit(dialog)

      await expect(dialog.getByRole('alert')).toHaveText(
        'O Asaas não respondeu. Nada foi cobrado. Tente novamente em instantes.',
      )
      await expect(submitButton(dialog)).toBeEnabled()
      await expect(dialog.getByRole('button', { name: 'Voltar' })).toBeEnabled()

      billingFixture.mockStartCheckout({ checkoutUrl: ASAAS_CARD_CHECKOUT_URL })
      await submitButton(dialog).click()

      await expect(page).toHaveURL(ASAAS_CARD_CHECKOUT_URL)
      expect(billingFixture.checkoutRequests).toHaveLength(2)
    })

    test('shows the refused-data message above the billing data', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await setUpManager({ page, identityFixture, billingFixture })
      await billingFixture.mockTrial(TRIAL)
      billingFixture.mockStartCheckout({ status: 400, message: 'CPF/CNPJ inválido.' })
      await page.goto(ROUTES.subscription)
      const dialog = await openSummary(page)

      await acceptTermsAndSubmit(dialog)

      const alert = dialog.getByRole('alert')
      await expect(alert).toHaveText(DETAILS_REJECTED)
      const billingData = dialog.getByRole('region', { name: 'Dados de faturamento' })
      expect((await box(alert)).y).toBeLessThan((await box(billingData)).y)
      await expect(submitButton(dialog)).toBeEnabled()
    })

    test('keeps the chosen method while the Manager edits the data and comes back', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await setUpManager({ page, identityFixture, billingFixture })
      await billingFixture.mockTrial(TRIAL)
      await page.goto(ROUTES.subscription)
      const dialog = await openSummary(page)
      await dialog.getByRole('radio', { name: /Pix Automático/ }).click()

      await dialog.getByRole('button', { name: 'Editar' }).click()
      await detailsDialog(page).getByRole('button', { name: 'Cancelar' }).click()

      await expect(
        summaryDialog(page).getByRole('radio', { name: /Pix Automático/ }),
      ).toBeChecked()
    })
  })

  test.describe('entry from the address', () => {
    test('opens the summary once and removes the value without a history entry', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await setUpManager({ page, identityFixture, billingFixture })
      await billingFixture.mockTrial(TRIAL)

      await page.goto(`${ROUTES.subscription}?checkout=start`)

      await expect(summaryDialog(page)).toBeVisible()
      await expect(page).toHaveURL(/\/subscription\/?$/)
      await summaryDialog(page).getByRole('button', { name: 'Voltar' }).click()
      await expect(summaryDialog(page)).toHaveCount(0)
      await expect(subscribeButton(page)).toBeFocused()
      await page.goBack()
      await expect(page).toHaveURL('about:blank')
    })

    test('opens the billing details first when there is no billing data', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await setUpManager({ page, identityFixture, billingFixture }, { hasProfile: false })
      await billingFixture.mockBlockedAfterTrial(ENDED_TRIAL)

      await page.goto(`${ROUTES.subscription}?checkout=start`)

      await expect(detailsDialog(page)).toBeVisible()
      await expect(page).toHaveURL(/\/subscription\/?$/)
    })

    test('opens no dialog for an active shop and still removes the value', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await setUpManager({ page, identityFixture, billingFixture })
      await billingFixture.mockActive()

      await page.goto(`${ROUTES.subscription}?checkout=start`)

      await expect(page.getByText('Assinatura ativa', { exact: true })).toBeVisible()
      await expect(page).toHaveURL(/\/subscription\/?$/)
      await expect(page.getByRole('dialog')).toHaveCount(0)
    })

    test('ignores an unknown checkout value and removes it', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await setUpManager({ page, identityFixture, billingFixture })
      await billingFixture.mockTrial(TRIAL)

      await page.goto(`${ROUTES.subscription}?checkout=paid`)

      await expect(main(page).getByText('Em teste até 15 de junho')).toBeVisible()
      await expect(page).toHaveURL(/\/subscription\/?$/)
      await expect(page.getByRole('dialog')).toHaveCount(0)
      await expect(page.getByRole('alert')).toHaveCount(0)
      await expect(
        page.getByRole('status').filter({ hasText: /processando|concluído|expirou/ }),
      ).toHaveCount(0)
    })
  })

  test.describe('open checkout attempt', () => {
    test('announces the open card attempt and hides the plan action', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await setUpManager({ page, identityFixture, billingFixture })
      await billingFixture.mockTrial(TRIAL, { latestCheckout: OPEN_CARD_ATTEMPT })
      await page.goto(ROUTES.subscription)

      const notice = main(page).getByRole('region', {
        name: 'Você tem um pagamento em aberto',
      })
      await expect(notice).toBeVisible()
      await expect(
        notice.getByText(
          'Você começou a assinar com cartão de crédito. O link do Asaas vale até 15:05; depois disso, nada é cobrado. Se pagar com Pix Automático, esse link deixa de valer.',
        ),
      ).toBeVisible()
      await expect(
        notice.getByRole('button', { name: 'Continuar pagamento' }),
      ).toBeVisible()
      await expect(
        notice.getByRole('button', { name: 'Pagar com Pix Automático' }),
      ).toBeVisible()
      await expect(subscribeButton(page)).toHaveCount(0)
    })

    test('continues the open attempt in the same tab', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await setUpManager({ page, identityFixture, billingFixture })
      await billingFixture.mockTrial(TRIAL, { latestCheckout: OPEN_CARD_ATTEMPT })
      await page.goto(ROUTES.subscription)

      await main(page).getByRole('button', { name: 'Continuar pagamento' }).click()

      await expect(page).toHaveURL(ASAAS_CARD_CHECKOUT_URL)
      expect(billingFixture.checkoutRequests).toHaveLength(0)
    })

    test('opens the summary with the other method selected', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await setUpManager({ page, identityFixture, billingFixture })
      await billingFixture.mockTrial(TRIAL, { latestCheckout: OPEN_CARD_ATTEMPT })
      await page.goto(ROUTES.subscription)

      await main(page).getByRole('button', { name: 'Pagar com Pix Automático' }).click()

      const dialog = summaryDialog(page)
      await expect(dialog).toBeVisible()
      await expect(dialog.getByRole('radio', { name: /Pix Automático/ })).toBeChecked()
      await expect(dialog.getByText(PIX_NOTE)).toBeVisible()
    })

    test('names Pix and offers the card for an open Pix attempt of a blocked shop', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await setUpManager({ page, identityFixture, billingFixture })
      await billingFixture.mockBlockedAfterTrial(ENDED_TRIAL, {
        latestCheckout: OPEN_PIX_ATTEMPT,
      })
      await page.goto(ROUTES.subscription)

      const notice = main(page).getByRole('region', {
        name: 'Você tem um pagamento em aberto',
      })
      await expect(
        notice.getByText(
          'Você começou a assinar com Pix Automático. O link do Asaas vale até 15:05; depois disso, nada é cobrado. Se pagar com cartão de crédito, esse link deixa de valer.',
        ),
      ).toBeVisible()
      await expect(subscribeButton(page)).toHaveCount(0)
      await notice.getByRole('button', { name: 'Pagar com cartão de crédito' }).click()
      await expect(
        summaryDialog(page).getByRole('radio', { name: /Cartão de crédito/ }),
      ).toBeChecked()
    })

    for (const status of [
      BillingCheckoutStatus.Cancelled,
      BillingCheckoutStatus.Expired,
    ]) {
      test(`shows no notice for a ${status} attempt`, async ({
        page,
        identityFixture,
        billingFixture,
      }) => {
        await setUpManager({ page, identityFixture, billingFixture })
        await billingFixture.mockTrial(TRIAL, {
          latestCheckout: openCheckoutAttempt({ status, url: undefined }),
        })
        await page.goto(ROUTES.subscription)

        await expect(subscribeButton(page)).toBeVisible()
        await expect(page.getByText('Você tem um pagamento em aberto')).toHaveCount(0)
      })
    }
  })

  test.describe('checkout return messages', () => {
    test('confirms the payment once the summary turns active and refreshes every 3 seconds', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      test.setTimeout(90_000)
      await setUpManager({ page, identityFixture, billingFixture })
      await billingFixture.mockTrial(TRIAL)
      await billingFixture.mockActiveAfterSummaryReads(3, {
        paymentMethod: CARD_PAYMENT_METHOD,
      })

      await page.goto(`${ROUTES.subscription}?checkout=success`)

      const processing = returnMessage(page, 'Estamos processando seu pagamento')
      await expect(processing).toBeVisible()
      await expect(processing).toBeFocused()
      await expect(processing).toHaveAttribute('role', 'status')
      await expect(processing).toContainText(
        'O Asaas ainda está confirmando o pagamento. Não é preciso pagar de novo. Seu teste continua valendo até 15 de junho de 2026.',
      )
      await expect(page).toHaveURL(/\/subscription\/?$/)
      await expect(subscribeButton(page)).toBeVisible()

      const confirmed = returnMessage(page, 'Pagamento confirmado')
      await expect(confirmed).toContainText(
        'Sua assinatura do Scoops Completo está ativa. A próxima cobrança será em 5 de julho de 2026, no cartão •••• 4242.',
        { timeout: 30_000 },
      )
      await expect(confirmed).toBeFocused()
      await expect(page.getByText('Assinatura ativa', { exact: true })).toBeVisible()
      await expect(main(page).getByText('Pago em 5 jun')).toBeVisible()
      expect(billingFixture.summaryRequests.length).toBeGreaterThanOrEqual(4)

      await confirmed.getByRole('button', { name: 'Dispensar mensagem' }).click()
      await expect(confirmed).toHaveCount(0)
    })

    test('confirms a Pix payment with the Automatic Pix wording', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await setUpManager({ page, identityFixture, billingFixture })
      await billingFixture.mockBlockedAfterTrial(ENDED_TRIAL)
      await billingFixture.mockActiveAfterSummaryReads(3, {
        paymentMethod: automaticPixPaymentMethod(PaymentMethodStatus.Pending),
      })

      await page.goto(`${ROUTES.subscription}?checkout=success`)

      await expect(returnMessage(page, 'Pagamento confirmado')).toContainText(
        'A próxima cobrança será em 5 de julho de 2026, no Pix Automático.',
        { timeout: 20_000 },
      )
    })

    test('keeps Atualizar status available and refreshes at once', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await setUpManager({ page, identityFixture, billingFixture })
      await billingFixture.mockTrial(TRIAL)
      await page.goto(`${ROUTES.subscription}?checkout=success`)
      const processing = returnMessage(page, 'Estamos processando seu pagamento')
      await expect(processing).toBeVisible()
      await page.clock.pauseAt(new Date(NOW.getTime() + 1000))
      const before = billingFixture.summaryRequests.length

      await processing.getByRole('button', { name: 'Atualizar status' }).click()

      await expect
        .poll(() => billingFixture.summaryRequests.length)
        .toBeGreaterThan(before)
      await expect(processing).toBeVisible()
    })

    test('shows the declined payment as an alert and reopens the summary', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await setUpManager({ page, identityFixture, billingFixture })
      await billingFixture.mockTrial(TRIAL, {
        latestCheckout: openCheckoutAttempt({
          status: BillingCheckoutStatus.Declined,
          url: undefined,
        }),
      })

      await page.goto(`${ROUTES.subscription}?checkout=success`)

      const declined = returnMessage(page, 'Pagamento recusado')
      await expect(declined).toHaveAttribute('role', 'alert')
      await expect(declined).toContainText(
        'Nenhum valor foi cobrado. Confira os dados do cartão ou escolha o Pix Automático. Seu teste continua valendo até 15 de junho de 2026.',
      )
      await expect(declined).toBeFocused()
      await declined.getByRole('button', { name: 'Tentar novamente' }).click()
      await expect(summaryDialog(page)).toBeVisible()
    })

    test('shows the pending screen instead of a return message', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await setUpManager({ page, identityFixture, billingFixture })
      await billingFixture.mockInitialPaymentPending({
        origin: 'trial',
        ...TRIAL,
        latestCheckout: OPEN_CARD_ATTEMPT,
      })

      await page.goto(`${ROUTES.subscription}?checkout=success`)

      await expect(
        main(page).getByText('O Asaas está analisando seu pagamento'),
      ).toBeVisible()
      await expect(page.getByText('Estamos processando seu pagamento')).toHaveCount(0)
      await expect(page).toHaveURL(/\/subscription\/?$/)
    })

    test('explains a cancelled checkout of a trial shop and reopens the summary', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await setUpManager({ page, identityFixture, billingFixture })
      await billingFixture.mockTrial(TRIAL)

      await page.goto(`${ROUTES.subscription}?checkout=cancelled`)

      const message = returnMessage(page, 'Pagamento não concluído')
      await expect(message).toHaveAttribute('role', 'status')
      await expect(message).toContainText(
        'Você saiu do pagamento antes de concluir e nada foi cobrado. Seu teste continua valendo até 15 de junho de 2026.',
      )
      await expect(message).toBeFocused()
      await message.getByRole('button', { name: 'Assinar agora' }).click()
      await expect(summaryDialog(page)).toBeVisible()
    })

    test('omits the trial sentence for a blocked shop and dismisses with the X', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await setUpManager({ page, identityFixture, billingFixture })
      await billingFixture.mockBlockedAfterTrial(ENDED_TRIAL)

      await page.goto(`${ROUTES.subscription}?checkout=cancelled`)

      const message = returnMessage(page, 'Pagamento não concluído')
      await expect(message).toContainText(
        'Você saiu do pagamento antes de concluir e nada foi cobrado.',
      )
      await expect(message).not.toContainText('Seu teste continua valendo')
      await message.getByRole('button', { name: 'Dispensar mensagem' }).click()
      await expect(message).toHaveCount(0)
      await expect(subscribeButton(page)).toBeVisible()
    })

    test('explains an expired checkout and starts again', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await setUpManager({ page, identityFixture, billingFixture })
      await billingFixture.mockTrial(TRIAL)

      await page.goto(`${ROUTES.subscription}?checkout=expired`)

      const message = returnMessage(page, 'O link de pagamento expirou')
      await expect(message).toHaveAttribute('role', 'status')
      await expect(message).toContainText(
        'A sessão de pagamento ficou aberta por tempo demais e nada foi cobrado. Inicie de novo para escolher cartão de crédito ou Pix Automático. Seu teste continua valendo até 15 de junho de 2026.',
      )
      await message.getByRole('button', { name: 'Iniciar novamente' }).click()
      await expect(summaryDialog(page)).toBeVisible()
    })

    test('omits the trial sentence of an expired checkout for a blocked shop', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await setUpManager({ page, identityFixture, billingFixture })
      await billingFixture.mockBlockedAfterTrial(ENDED_TRIAL)

      await page.goto(`${ROUTES.subscription}?checkout=expired`)

      const message = returnMessage(page, 'O link de pagamento expirou')
      await expect(message).toBeVisible()
      await expect(message).not.toContainText('Seu teste continua valendo')
    })
  })

  test.describe('pending initial payment', () => {
    test.beforeEach(async ({ page }) => {
      // 17:32 UTC is 14:32 in the shop's time zone.
      await page.clock.setFixedTime(new Date('2026-06-05T17:32:00.000Z'))
    })

    test('keeps the access of a trial shop while Asaas analyses the payment', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await setUpManager({ page, identityFixture, billingFixture })
      await billingFixture.mockInitialPaymentPending({
        origin: 'trial',
        ...TRIAL,
        latestCheckout: OPEN_CARD_ATTEMPT,
      })
      await page.goto(ROUTES.subscription)

      const content = main(page)
      await expect(
        page.getByText('Aguardando confirmação', { exact: true }),
      ).toBeVisible()
      const banner = content.getByRole('status').filter({
        hasText: 'O Asaas está analisando seu pagamento',
      })
      await expect(banner).toContainText(PENDING_MESSAGE)
      await expect(banner).toContainText('Consultado às 14:32')
      await expect(banner.getByRole('button', { name: 'Atualizar status' })).toBeVisible()
      await expect(content.getByText('Acesso completo mantido')).toBeVisible()
      await expect(
        content.getByText(
          'Enquanto o Asaas analisa, a loja segue liberada até o fim do teste, em 15 de junho de 2026. Com a confirmação, os dias restantes terminam e o ciclo mensal começa.',
        ),
      ).toBeVisible()
      await expect(
        content.getByRole('progressbar', { name: 'Progresso do teste' }),
      ).toBeVisible()
      const payment = content.getByRole('region', { name: 'Forma de pagamento' })
      await expect(payment).toContainText('Cartão de crédito')
      await expect(payment).toContainText(
        'Os dados do cartão aparecem aqui depois da confirmação.',
      )
      await expect(payment).toContainText('Em análise')
      await expect(
        content.getByRole('region', { name: 'Dados de faturamento' }),
      ).toContainText('Sorveteria Gelato Ltda')
      await expect(content.getByRole('button', { name: 'Assinar agora' })).toHaveCount(0)
      await expect(page.getByText('Você tem um pagamento em aberto')).toHaveCount(0)
    })

    test('keeps a blocked shop restricted until the confirmation', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await setUpManager({ page, identityFixture, billingFixture })
      await billingFixture.mockInitialPaymentPending({
        origin: 'blocked',
        ...ENDED_TRIAL,
        latestCheckout: OPEN_CARD_ATTEMPT,
      })
      await page.goto(ROUTES.subscription)

      const content = main(page)
      await expect(
        page.getByText('Aguardando confirmação', { exact: true }),
      ).toBeVisible()
      await expect(content.getByText('Acesso liberado após a confirmação')).toBeVisible()
      await expect(
        content.getByText(
          'A loja continua bloqueada até o Asaas confirmar. Com a confirmação, todos os módulos voltam a abrir.',
        ),
      ).toBeVisible()
      await expect(content.getByRole('progressbar')).toHaveCount(0)
      await expect(content.getByRole('button', { name: 'Assinar agora' })).toHaveCount(0)
      await expect(page.getByText('Você tem um pagamento em aberto')).toHaveCount(0)
    })

    test('names Automatic Pix when the open attempt used it', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await setUpManager({ page, identityFixture, billingFixture })
      await billingFixture.mockInitialPaymentPending({
        origin: 'trial',
        ...TRIAL,
        latestCheckout: OPEN_PIX_ATTEMPT,
      })
      await page.goto(ROUTES.subscription)

      await expect(
        main(page).getByRole('status').filter({ hasText: 'O pagamento de' }),
      ).toContainText('O pagamento de R$ 99,90 no Pix Automático foi feito')
      await expect(
        main(page).getByRole('region', { name: 'Forma de pagamento' }),
      ).toContainText(
        'A autorização do Pix Automático aparece aqui depois da confirmação.',
      )
    })

    test('refreshes the status and the time it was read', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await setUpManager({ page, identityFixture, billingFixture })
      await billingFixture.mockInitialPaymentPending({
        origin: 'trial',
        ...TRIAL,
        latestCheckout: OPEN_CARD_ATTEMPT,
      })
      await page.goto(ROUTES.subscription)
      await expect(main(page).getByText('Consultado às 14:32')).toBeVisible()
      const before = billingFixture.summaryRequests.length
      await page.clock.setFixedTime(new Date('2026-06-05T17:40:00.000Z'))

      await main(page).getByRole('button', { name: 'Atualizar status' }).click()

      await expect(main(page).getByText('Consultado às 14:40')).toBeVisible()
      expect(billingFixture.summaryRequests.length).toBeGreaterThan(before)
    })

    test('edits the billing data from the screen and keeps the screen', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await setUpManager({ page, identityFixture, billingFixture })
      await billingFixture.mockInitialPaymentPending({
        origin: 'trial',
        ...TRIAL,
        latestCheckout: OPEN_CARD_ATTEMPT,
      })
      await page.goto(ROUTES.subscription)
      const card = main(page).getByRole('region', { name: 'Dados de faturamento' })

      await card.getByRole('button', { name: 'Editar' }).click()

      const edit = detailsDialog(page)
      await expect(
        edit.getByText('Atualize o titular e o endereço fiscal.'),
      ).toBeVisible()
      await field(edit, 'Razão social').fill('Gelato Pendente Ltda')
      await edit.getByRole('button', { name: 'Salvar alterações' }).click()
      await expect(edit).toHaveCount(0)
      await expect(card).toContainText('Gelato Pendente Ltda')
      await expect(summaryDialog(page)).toHaveCount(0)
      expect(billingFixture.profileSaves).toHaveLength(1)
    })
  })

  test.describe('active subscription', () => {
    const VARIANTS = [
      {
        name: 'card',
        paymentMethod: CARD_PAYMENT_METHOD,
        nextCharge: 'R$ 99,90 no cartão •••• 4242',
        renewal: AUTO_RENEWAL,
        title: 'Cartão de crédito •••• 4242',
        details: ['Válido até 08/29'],
      },
      {
        name: 'Automatic Pix with the authorization active',
        paymentMethod: automaticPixPaymentMethod(PaymentMethodStatus.Active),
        nextCharge: 'R$ 99,90 no Pix Automático',
        renewal: AUTO_RENEWAL,
        title: 'Pix Automático',
        details: ['Débito mensal autorizado no app do banco.'],
      },
      {
        name: 'Automatic Pix with the authorization pending',
        paymentMethod: automaticPixPaymentMethod(PaymentMethodStatus.Pending),
        nextCharge: 'R$ 99,90 no Pix Automático',
        renewal: AUTO_RENEWAL,
        title: 'Pix Automático – Autorização pendente',
        details: [PIX_AUTHORIZATION_HINT],
      },
      {
        name: 'Automatic Pix with the authorization cancelled',
        paymentMethod: automaticPixPaymentMethod(PaymentMethodStatus.Cancelled),
        nextCharge: 'R$ 99,90 no Pix, sem débito automático',
        renewal: 'Pagamento por Pix a cada mês',
        title: 'Pix Automático – Autorização cancelada',
        details: [PIX_CANCELLED_HINT],
      },
    ]

    for (const variant of VARIANTS) {
      test(`shows the paid period, the next charge and the method for ${variant.name}`, async ({
        page,
        identityFixture,
        billingFixture,
      }) => {
        await setUpManager({ page, identityFixture, billingFixture })
        await billingFixture.mockActive({
          ...TRIAL,
          paymentMethod: variant.paymentMethod,
        })
        await page.goto(ROUTES.subscription)

        const content = main(page)
        await expect(page.getByText('Assinatura ativa', { exact: true })).toBeVisible()
        await expect(
          content.getByRole('heading', { name: 'Scoops Completo' }),
        ).toBeVisible()
        await expect(content.getByText('Pago em 5 jun')).toBeVisible()
        await expect(content.getByText('Renova em 5 jul')).toBeVisible()
        await expect(content.getByText('PRÓXIMA COBRANÇA')).toBeVisible()
        await expect(
          content.getByText('5 de julho de 2026', { exact: true }),
        ).toBeVisible()
        await expect(content.getByText(variant.nextCharge)).toBeVisible()
        await expect(content.getByText(variant.renewal)).toBeVisible()
        if (variant.renewal !== AUTO_RENEWAL) {
          await expect(content.getByText(AUTO_RENEWAL)).toHaveCount(0)
          await expect(content.getByText(/Autorize o Pix Automático/)).toHaveCount(0)
        }
        const payment = content.getByRole('region', { name: 'Forma de pagamento' })
        await expect(payment.getByText(variant.title, { exact: true })).toBeVisible()
        for (const detail of variant.details) {
          await expect(payment.getByText(detail)).toBeVisible()
        }
        await expect(payment.getByText('Em análise')).toHaveCount(0)
        await expect(
          content.getByRole('region', { name: 'Dados de faturamento' }),
        ).toContainText('Sorveteria Gelato Ltda')
        await expect(
          content.getByText(/Alterar|Mudar para Fiscal|Histórico de cobranças/),
        ).toHaveCount(0)
        await expect(
          content.getByRole('button', {
            name: /Alterar|Mudar para Fiscal|Assinar agora/,
          }),
        ).toHaveCount(0)
        await expect(cancelButton(page)).toHaveCount(1)
      })
    }

    test('edits the billing data from the active screen', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await setUpManager({ page, identityFixture, billingFixture })
      await billingFixture.mockActive(TRIAL)
      await page.goto(ROUTES.subscription)
      const card = main(page).getByRole('region', { name: 'Dados de faturamento' })

      await card.getByRole('button', { name: 'Editar' }).click()

      const edit = detailsDialog(page)
      await field(edit, 'Razão social').fill('Gelato Ativo Ltda')
      await edit.getByRole('button', { name: 'Salvar alterações' }).click()
      await expect(edit).toHaveCount(0)
      await expect(card).toContainText('Gelato Ativo Ltda')
      expect(billingFixture.profileSaves).toHaveLength(1)
    })

    test('opens the blocked modules after the confirmation without a reload', async ({
      page,
      identityFixture,
      billingFixture,
      mrpFixture,
    }) => {
      test.setTimeout(90_000)
      await page.setViewportSize({ width: 1440, height: 900 })
      await setUpManager({ page, identityFixture, billingFixture })
      await mockProductsCatalog(mrpFixture)
      await billingFixture.mockBlockedAfterTrial(ENDED_TRIAL)
      await billingFixture.mockActiveAfterSummaryReads(3, {
        paymentMethod: CARD_PAYMENT_METHOD,
      })
      await page.goto(`${ROUTES.subscription}?checkout=success`)
      await expect(returnMessage(page, 'Estamos processando seu pagamento')).toBeVisible()
      await page.evaluate(() => {
        Reflect.set(window, 'loadedOnce', true)
      })

      await expect(returnMessage(page, 'Pagamento confirmado')).toBeVisible({
        timeout: 30_000,
      })
      await page
        .getByRole('complementary')
        .getByRole('link', { name: 'Produtos' })
        .click()

      await expect(page).toHaveURL(/\/products(\/|\?|$)/)
      await expect(page.getByRole('heading', { name: 'Produtos' })).toBeVisible()
      expect(await page.evaluate(() => Reflect.get(window, 'loadedOnce'))).toBe(true)
    })
  })

  test.describe('cancellation availability', () => {
    test.beforeEach(async ({ page }) => {
      await page.clock.setFixedTime(CANCELLATION_NOW)
    })

    for (const { name, paymentMethod } of [
      { name: 'card', paymentMethod: CARD_PAYMENT_METHOD },
      { name: 'Automatic Pix', paymentMethod: automaticPixPaymentMethod() },
    ]) {
      test(`offers one cancel action for an eligible ${name} shop, placed by width`, async ({
        page,
        identityFixture,
        billingFixture,
      }) => {
        await page.setViewportSize({ width: 1440, height: 900 })
        await setUpManager({ page, identityFixture, billingFixture })
        await billingFixture.mockActive({ ...PAID_PERIOD, paymentMethod })
        await page.goto(ROUTES.subscription)
        const content = main(page)
        const payment = content.getByRole('region', { name: 'Forma de pagamento' })
        const billingData = content.getByRole('region', { name: 'Dados de faturamento' })
        await expect(billingData).toBeVisible()
        await expect(cancelButton(page)).toHaveCount(1)

        const panelAction = await box(cancelButton(page))
        const renewal = await box(content.getByText('Renovação automática'))
        expect(panelAction.y).toBeGreaterThanOrEqual(renewal.y + renewal.height)
        expect(panelAction.y + panelAction.height).toBeLessThanOrEqual(
          (await box(payment)).y,
        )
        expect(panelAction.x).toBeGreaterThan(renewal.x)

        await page.setViewportSize(PHONE_VIEWPORT)

        await expect(cancelButton(page)).toHaveCount(1)
        const pageAction = await box(cancelButton(page))
        const lastCard = await box(billingData)
        expect(pageAction.y).toBeGreaterThanOrEqual(lastCard.y + lastCard.height)
        expect(pageAction.height).toBeGreaterThanOrEqual(44)
        expect(
          Math.abs(
            pageAction.x + pageAction.width / 2 - (lastCard.x + lastCard.width / 2),
          ),
        ).toBeLessThan(2)
      })
    }

    for (const viewport of [{ width: 1440, height: 900 }, PHONE_VIEWPORT]) {
      test(`offers no cancel action to ineligible shops at ${viewport.width} px`, async ({
        page,
        identityFixture,
        billingFixture,
      }) => {
        await page.setViewportSize(viewport)
        await setUpManager({ page, identityFixture, billingFixture })
        const shops: [() => Promise<void>, string][] = [
          [
            () => billingFixture.mockActive({ ...PAID_PERIOD, canCancel: false }),
            'Assinatura ativa',
          ],
          [
            () => billingFixture.mockTrial({ trialEndsAt: '2026-07-10T13:00:00.000Z' }),
            'Em teste até 10 de julho',
          ],
          [
            () =>
              billingFixture.mockInitialPaymentPending({
                origin: 'trial',
                trialEndsAt: '2026-07-10T13:00:00.000Z',
                latestCheckout: OPEN_CARD_ATTEMPT,
              }),
            'Aguardando confirmação',
          ],
          [() => billingFixture.mockScheduledCancellation(), 'Cancelamento agendado'],
          [() => billingFixture.mockBlockedAfterTrial(ENDED_TRIAL), 'Bloqueada'],
          [() => billingFixture.mockBlockedAfterCancellation(), 'Bloqueada'],
        ]

        for (const [mockShop, pill] of shops) {
          await mockShop()
          await page.goto(ROUTES.subscription)
          await expect(page.getByText(pill, { exact: true })).toBeVisible()
          await expect(cancelButton(page)).toHaveCount(0)
        }
      })
    }
  })

  test.describe('cancel dialog', () => {
    test.beforeEach(async ({ page }) => {
      await page.clock.setFixedTime(CANCELLATION_NOW)
    })

    test('explains the effect and lists the optional reasons in order', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await openEligibleSubscription({ page, identityFixture, billingFixture })

      const dialog = await openCancelDialog(page)

      for (const text of [
        'Interrompa a renovação ao fim do período já pago.',
        'Acesso até 15 de julho de 2026',
        'Todos os recursos permanecem disponíveis',
        'RENOVAÇÃO',
        'Será cancelada',
        'Cancelar não exclui a sorveteria. Após 15 de julho, o acesso será bloqueado e os dados permanecerão preservados por 90 dias. Não há reembolso proporcional.',
      ]) {
        await expect(dialog.root.getByText(text, { exact: true })).toBeVisible()
      }
      await expect(dialog.reason).toContainText('Selecione um motivo')
      await expect(dialog.keep).toBeEnabled()
      await expect(dialog.confirm).toHaveText('Confirmar cancelamento')
      await expect(dialog.confirm).toBeEnabled()
      await expect(dialog.close).toBeEnabled()

      await dialog.reason.click()

      await expect(page.getByRole('option')).toHaveText(REASON_LABELS)
      await expect(page.getByRole('option', { selected: true })).toHaveCount(0)
    })

    for (const { name, paymentMethod, isWarned } of [
      {
        name: 'a pending Automatic Pix',
        paymentMethod: automaticPixPaymentMethod(PaymentMethodStatus.Pending),
        isWarned: true,
      },
      {
        name: 'an active Automatic Pix',
        paymentMethod: automaticPixPaymentMethod(PaymentMethodStatus.Active),
        isWarned: true,
      },
      {
        name: 'a cancelled Automatic Pix',
        paymentMethod: automaticPixPaymentMethod(PaymentMethodStatus.Cancelled),
        isWarned: false,
      },
      { name: 'a card', paymentMethod: CARD_PAYMENT_METHOD, isWarned: false },
    ]) {
      test(`warns about losing the Pix authorization only when due: ${name}`, async ({
        page,
        identityFixture,
        billingFixture,
      }) => {
        await setUpManager({ page, identityFixture, billingFixture })
        await billingFixture.mockActive({ ...PAID_PERIOD, paymentMethod })
        await page.goto(ROUTES.subscription)
        await expect(heading(page, NEXT_CHARGE_HEADING)).toBeVisible()

        const dialog = await openCancelDialog(page)

        await expect(
          dialog.root.getByText(/Cancelar não exclui a sorveteria/),
        ).toBeVisible()
        await expect(
          dialog.root.getByText(PIX_CANCEL_WARNING, { exact: true }),
        ).toHaveCount(isWarned ? 1 : 0)
      })
    }

    for (const viewport of [{ width: 1440, height: 900 }, PHONE_VIEWPORT]) {
      test(`cycles the focus and dismisses without a request at ${viewport.width} px`, async ({
        page,
        identityFixture,
        billingFixture,
      }) => {
        await page.setViewportSize(viewport)
        await openEligibleSubscription({ page, identityFixture, billingFixture })
        const dialog = await openCancelDialog(page)
        const controls = [dialog.close, dialog.reason, dialog.keep, dialog.confirm]

        await dialog.close.focus()
        for (const control of controls.slice(1)) {
          await page.keyboard.press('Tab')
          await expect(control).toBeFocused()
        }
        await page.keyboard.press('Tab')
        await expect(dialog.close).toBeFocused()
        await page.keyboard.press('Shift+Tab')
        await expect(dialog.confirm).toBeFocused()

        await page.keyboard.press('Escape')
        await expect(dialog.root).toHaveCount(0)
        await expect(cancelButton(page)).toBeFocused()

        for (const closer of ['close', 'keep'] as const) {
          const reopened = await openCancelDialog(page)
          await reopened[closer].click()
          await expect(reopened.root).toHaveCount(0)
          await expect(cancelButton(page)).toBeFocused()
        }
        expect(billingFixture.cancelRequests).toHaveLength(0)
      })
    }

    test('locks while cancelling, then shows the scheduled view with focus and announcement', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await openEligibleSubscription({ page, identityFixture, billingFixture })
      const gate = billingFixture.mockCancelSubscription(undefined, { isHeld: true })
      const dialog = await openCancelDialog(page)
      await chooseReason(page, 'Vou usar outro sistema')

      await dialog.confirm.click()

      await expect(dialog.confirm).toHaveText('Cancelando…')
      await expect(dialog.confirm).toBeDisabled()
      await expect(dialog.keep).toBeDisabled()
      await expect(dialog.close).toBeDisabled()
      await expectStillOpenAfterEscape(page, dialog.root)
      expect(billingFixture.cancelRequests).toHaveLength(1)
      const [request] = billingFixture.cancelRequests
      expect(request?.method).toBe('POST')
      expect(request?.url.pathname).toBe('/subscriptions/cancellation')
      expect(request?.body).toEqual({ reason: 'other-system' })

      gate.release()

      await expect(dialog.root).toHaveCount(0)
      await expect(page.getByText('Cancelamento agendado', { exact: true })).toBeVisible()
      await expect(heading(page, ACCESS_END_HEADING)).toBeFocused()
      await expect(announcement(page, SCHEDULED_ANNOUNCEMENT)).toHaveText(
        SCHEDULED_ANNOUNCEMENT,
      )
      await expect(cancelButton(page)).toHaveCount(0)
      await page.keyboard.press('Tab')
      await expect(keepButton(page)).toBeFocused()
      expect(billingFixture.cancelRequests).toHaveLength(1)
    })

    test('cancels without a reason', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await openEligibleSubscription({ page, identityFixture, billingFixture })
      const dialog = await openCancelDialog(page)

      await dialog.confirm.click()

      await expect(heading(page, ACCESS_END_HEADING)).toBeFocused()
      expect(billingFixture.cancelRequests.map((request) => request.body)).toEqual([{}])
    })

    test('keeps the values when Asaas does not answer and succeeds on a retry', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await openEligibleSubscription({ page, identityFixture, billingFixture })
      billingFixture.mockCancelSubscription({ status: 503, message: 'Asaas fora.' })
      const dialog = await openCancelDialog(page)
      await chooseReason(page, 'Outro motivo')
      const summaryReadsBefore = billingFixture.summaryRequests.length

      await dialog.confirm.click()

      const alert = dialog.root.getByRole('alert')
      await expect(alert).toHaveText(CANCEL_UNAVAILABLE)
      await expect
        .poll(() => billingFixture.summaryRequests.length)
        .toBeGreaterThan(summaryReadsBefore)
      expect((await box(alert)).y).toBeLessThan((await box(dialog.keep)).y)
      await expect(dialog.reason).toContainText('Outro motivo')
      await expect(dialog.confirm).toHaveText('Confirmar cancelamento')
      await expect(dialog.confirm).toBeEnabled()
      await expect(dialog.keep).toBeEnabled()
      await expect(dialog.close).toBeEnabled()

      billingFixture.mockCancelSubscription()
      await dialog.confirm.click()

      await expect(heading(page, ACCESS_END_HEADING)).toBeFocused()
      expect(billingFixture.cancelRequests.map((request) => request.body)).toEqual([
        { reason: 'other' },
        { reason: 'other' },
      ])
    })

    test('shows a committed cancellation when its answer is lost', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await openEligibleSubscription({ page, identityFixture, billingFixture })
      const gate = billingFixture.mockCancelSubscription(
        { status: 503, message: 'Asaas fora.' },
        { isHeld: true },
      )
      const dialog = await openCancelDialog(page)
      await dialog.confirm.click()
      await expect(dialog.confirm).toHaveText('Cancelando…')
      await billingFixture.mockScheduledCancellation()

      gate.release()

      await expect(heading(page, ACCESS_END_HEADING)).toBeVisible()
      await expect(dialog.root).toHaveCount(0)
      await expect(page.getByText(CANCEL_UNAVAILABLE)).toHaveCount(0)
      // Nothing from the dialog is left over the page.
      await keepButton(page).click({ trial: true })
      expect(billingFixture.cancelRequests).toHaveLength(1)
    })

    test('reads the summary again after a conflict and returns focus to the action', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await openEligibleSubscription({ page, identityFixture, billingFixture })
      billingFixture.mockCancelSubscription({ status: 409, message: CANCEL_NOT_ALLOWED })
      const dialog = await openCancelDialog(page)
      const readsBefore = billingFixture.summaryRequests.length

      await dialog.confirm.click()

      await expect(dialog.root.getByRole('alert')).toHaveText(CANCEL_NOT_ALLOWED)
      await expect
        .poll(() => billingFixture.summaryRequests.length)
        .toBeGreaterThan(readsBefore)
      await page.keyboard.press('Escape')
      await expect(dialog.root).toHaveCount(0)
      await expect(cancelButton(page)).toBeFocused()
    })

    test('keeps the dialog usable while another change is still running', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await openEligibleSubscription({ page, identityFixture, billingFixture })
      billingFixture.mockCancelSubscription({ status: 409, message: CHANGE_IN_PROGRESS })
      const dialog = await openCancelDialog(page)
      const readsBefore = billingFixture.summaryRequests.length

      await dialog.confirm.click()

      await expect(dialog.root.getByRole('alert')).toHaveText(CHANGE_IN_PROGRESS)
      await expect(dialog.confirm).toBeEnabled()
      await expect
        .poll(() => billingFixture.summaryRequests.length)
        .toBeGreaterThan(readsBefore)
    })

    test('focuses the next charge when the conflict removed the cancel action', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await openEligibleSubscription({ page, identityFixture, billingFixture })
      const gate = billingFixture.mockCancelSubscription(
        { status: 409, message: CANCEL_NOT_ALLOWED },
        { isHeld: true },
      )
      const dialog = await openCancelDialog(page)
      await dialog.confirm.click()
      await expect(dialog.confirm).toHaveText('Cancelando…')
      await billingFixture.mockActive({ ...PAID_PERIOD, canCancel: false })

      gate.release()

      await expect(dialog.root.getByRole('alert')).toHaveText(CANCEL_NOT_ALLOWED)
      await expect(
        page.getByRole('button', { name: 'Cancelar assinatura', includeHidden: true }),
      ).toHaveCount(0)
      await dialog.keep.click()
      await expect(dialog.root).toHaveCount(0)
      await expect(heading(page, NEXT_CHARGE_HEADING)).toBeFocused()
    })
  })

  test.describe('scheduled cancellation', () => {
    const DESKTOP_RESUME_NOTE =
      'Ao manter a assinatura, a renovação de 15 de julho volta a valer no cartão •••• 4242. Nada é cobrado agora.'
    const MOBILE_RESUME_NOTE =
      'A renovação de 15 de julho volta a valer. Nada é cobrado agora.'

    test.beforeEach(async ({ page }) => {
      await page.clock.setFixedTime(CANCELLATION_NOW)
    })

    for (const viewport of [{ width: 1440, height: 900 }, PHONE_VIEWPORT]) {
      test(`shows what stays and what ends at ${viewport.width} px`, async ({
        page,
        identityFixture,
        billingFixture,
      }) => {
        const isNarrow = viewport.width < 640
        await page.setViewportSize(viewport)
        await openScheduledCancellation({ page, identityFixture, billingFixture })
        const content = main(page)

        await expect(
          page.getByText('Cancelamento agendado', { exact: true }),
        ).toBeVisible()
        for (const text of [
          'Renovação cancelada em 2 de julho por Carlo · sem reembolso proporcional',
          'Pago em 15 jun',
          'Acesso até 15 jul · não renova',
          'Nenhuma nova cobrança será feita. Depois dessa data, os módulos operacionais serão bloqueados.',
        ]) {
          await expect(content.getByText(text, { exact: true })).toBeVisible()
        }
        await expect(
          content.getByRole('progressbar', { name: 'Progresso do período' }),
        ).toBeVisible()
        await expect(content.getByText(/usuários, produtos, pedidos/)).toBeVisible({
          visible: !isNarrow,
        })
        await expect(content.getByText(DESKTOP_RESUME_NOTE, { exact: true })).toBeVisible(
          { visible: !isNarrow },
        )
        await expect(content.getByText(MOBILE_RESUME_NOTE, { exact: true })).toBeVisible({
          visible: isNarrow,
        })

        const payment = content.getByRole('region', { name: 'Forma de pagamento' })
        await expect(
          payment.getByText('Cartão de crédito •••• 4242', { exact: true }),
        ).toBeVisible()
        await expect(
          payment.getByText('Válido até 08/29 · sem cobranças agendadas', {
            exact: true,
          }),
        ).toBeVisible({ visible: !isNarrow })
        await expect(
          payment.getByText('Sem cobranças agendadas', { exact: true }),
        ).toBeVisible({ visible: isNarrow })
        await expect(
          content.getByRole('region', { name: 'Dados de faturamento' }),
        ).toContainText('Sorveteria Gelato Ltda')

        const consequence = content.getByRole('region', {
          name: 'O que acontece em 15 de julho',
        })
        await expect(consequence.getByRole('heading', { level: 2 })).toHaveText(
          'O que acontece em 15 de julho',
        )
        await expect(consequence).toContainText(
          'Pedidos, Nova venda, Produtos, Canais de venda, Descontos e Dashboard ficam bloqueados. Assinatura e Minha conta continuam disponíveis, e todos os dados da loja ficam guardados. Você pode assinar de novo a qualquer momento.',
        )

        await expect(
          content.getByRole('button', {
            name: /Alterar|Editar|Cancelar assinatura|Mudar para Fiscal|Assinar agora/,
          }),
        ).toHaveCount(0)
        await expect(keepButton(page)).toBeEnabled()
        if (isNarrow) {
          const keep = await box(keepButton(page))
          expect(keep.height).toBeGreaterThanOrEqual(44)
          expect(keep.width).toBeGreaterThanOrEqual(viewport.width - 80)
          expect(
            (await box(content.getByText(MOBILE_RESUME_NOTE, { exact: true }))).y,
          ).toBeGreaterThanOrEqual(keep.y + keep.height)
        }
        await expectNoHorizontalScroll(page)
      })
    }

    for (const { name, status, title, chargeMethod } of [
      {
        name: 'a cancelled authorization',
        status: PaymentMethodStatus.Cancelled,
        title: 'Pix Automático – Autorização cancelada',
        chargeMethod: 'no Pix, sem débito automático',
      },
      {
        name: 'an active authorization',
        status: PaymentMethodStatus.Active,
        title: 'Pix Automático',
        chargeMethod: 'no Pix Automático',
      },
    ]) {
      test(`names the charge method of a Pix shop with ${name}`, async ({
        page,
        identityFixture,
        billingFixture,
      }) => {
        await page.setViewportSize({ width: 1440, height: 900 })
        await setUpManager({ page, identityFixture, billingFixture })
        await billingFixture.mockScheduledCancellation({
          paymentMethod: automaticPixPaymentMethod(status),
        })
        await page.goto(ROUTES.subscription)
        const content = main(page)

        await expect(
          content.getByText(
            `Ao manter a assinatura, a renovação de 15 de julho volta a valer ${chargeMethod}. Nada é cobrado agora.`,
            { exact: true },
          ),
        ).toBeVisible()
        const payment = content.getByRole('region', { name: 'Forma de pagamento' })
        await expect(payment.getByText(title, { exact: true })).toBeVisible()
        await expect(payment.getByText('Sem cobranças agendadas')).toBeVisible()
        await expect(payment.getByText(/Pix comum/)).toHaveCount(0)

        await page.setViewportSize(PHONE_VIEWPORT)

        await expect(
          content.getByText(
            `A renovação de 15 de julho volta a valer ${chargeMethod}. Nada é cobrado agora.`,
            { exact: true },
          ),
        ).toBeVisible()
        await expectNoHorizontalScroll(page)
      })
    }

    test('keeps the subscription once and moves focus to the next charge', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await openScheduledCancellation({ page, identityFixture, billingFixture })
      const gate = billingFixture.mockResumeSubscription(undefined, { isHeld: true })

      await keepButton(page).focus()
      await page.keyboard.press('Enter')

      const pending = main(page).getByRole('button', { name: 'Mantendo…' })
      await expect(pending).toHaveAttribute('aria-disabled', 'true')
      await expect(pending).toBeFocused()
      await page.keyboard.press('Enter')

      gate.release()

      await expect(heading(page, NEXT_CHARGE_HEADING)).toBeFocused()
      await expect(page.getByText('Assinatura ativa', { exact: true })).toBeVisible()
      await expect(announcement(page, KEPT_ANNOUNCEMENT)).toHaveText(KEPT_ANNOUNCEMENT)
      await expect(cancelButton(page)).toHaveCount(1)
      expect(billingFixture.resumeRequests).toHaveLength(1)
      const [request] = billingFixture.resumeRequests
      expect(request?.method).toBe('DELETE')
      expect(request?.url.pathname).toBe('/subscriptions/cancellation')
      expect(request?.body).toBeUndefined()
    })

    test('explains that Asaas did not answer and allows another try', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await openScheduledCancellation({ page, identityFixture, billingFixture })
      billingFixture.mockResumeSubscription({ status: 503, message: 'Asaas fora.' })
      const summaryReadsBefore = billingFixture.summaryRequests.length

      await keepButton(page).click()

      await expect(main(page).getByRole('alert')).toHaveText(RESUME_UNAVAILABLE)
      await expect
        .poll(() => billingFixture.summaryRequests.length)
        .toBeGreaterThan(summaryReadsBefore)
      await expect(keepButton(page)).toBeEnabled()
      await expect(keepButton(page)).toBeFocused()
      await expect(heading(page, ACCESS_END_HEADING)).toBeVisible()

      billingFixture.mockResumeSubscription()
      await keepButton(page).click()

      await expect(heading(page, NEXT_CHARGE_HEADING)).toBeFocused()
      await expect(main(page).getByRole('alert')).toHaveCount(0)
      expect(billingFixture.resumeRequests).toHaveLength(2)
    })

    test('explains that another change is still running', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await openScheduledCancellation({ page, identityFixture, billingFixture })
      billingFixture.mockResumeSubscription({ status: 409, message: CHANGE_IN_PROGRESS })
      const readsBefore = billingFixture.summaryRequests.length

      await keepButton(page).click()

      await expect(main(page).getByRole('alert')).toHaveText(CHANGE_IN_PROGRESS)
      await expect(keepButton(page)).toBeEnabled()
      await expect(keepButton(page)).toBeFocused()
      await expect
        .poll(() => billingFixture.summaryRequests.length)
        .toBeGreaterThan(readsBefore)
    })

    test('shows a kept subscription when its answer is lost', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await openScheduledCancellation({ page, identityFixture, billingFixture })
      const gate = billingFixture.mockResumeSubscription(
        { status: 503, message: 'Asaas fora.' },
        { isHeld: true },
      )
      await keepButton(page).click()
      await expect(main(page).getByRole('button', { name: 'Mantendo…' })).toBeVisible()
      await billingFixture.mockActive(PAID_PERIOD)

      gate.release()

      await expect(heading(page, NEXT_CHARGE_HEADING)).toBeVisible()
      await expect(page.getByText(RESUME_UNAVAILABLE)).toHaveCount(0)
      await expect(cancelButton(page)).toHaveCount(1)
      expect(billingFixture.resumeRequests).toHaveLength(1)
    })

    test('reads the summary again after a conflict and shows the block', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await openScheduledCancellation({ page, identityFixture, billingFixture })
      const gate = billingFixture.mockResumeSubscription(
        { status: 409, message: 'Esta assinatura não pode ser mantida agora.' },
        { isHeld: true },
      )
      await keepButton(page).click()
      await expect(main(page).getByRole('button', { name: 'Mantendo…' })).toBeVisible()
      await billingFixture.mockBlockedAfterCancellation()
      const readsBefore = billingFixture.summaryRequests.length

      gate.release()

      await expect(main(page).getByRole('alert')).toContainText(ENDED_SUBSCRIPTION_TITLE)
      await expect(page.getByText('Bloqueada', { exact: true })).toBeVisible()
      await expect(keepButton(page)).toHaveCount(0)
      await expect(subscribeButton(page)).toBeFocused()
      expect(billingFixture.summaryRequests.length).toBeGreaterThan(readsBefore)
      expect(billingFixture.resumeRequests).toHaveLength(1)
    })

    test('says the subscription ended on the last day of access once blocked', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await page.clock.setFixedTime(new Date(CANCELLATION.accessEndsAt))
      await setUpManager({ page, identityFixture, billingFixture })
      await billingFixture.mockBlockedAfterCancellation()

      await page.goto(ROUTES.subscription)

      const alert = main(page).getByRole('alert')
      await expect(alert).toContainText(ENDED_SUBSCRIPTION_TITLE)
      await expect(alert).toContainText(
        'Pedidos, Nova venda, Produtos, Canais de venda, Descontos e Dashboard estão bloqueados. Seus dados continuam guardados.',
      )
      await expect(alert).not.toContainText('O teste terminou')
      await expect(subscribeButton(page)).toBeVisible()
    })

    for (const { name, patch } of [
      {
        name: 'an invalid access end',
        patch: { cancellation: { ...CANCELLATION, accessEndsAt: '15 de julho' } },
      },
      {
        name: 'an empty requester name',
        patch: { cancellation: { ...CANCELLATION, requestedByName: '' } },
      },
      { name: 'no cancel flag', patch: { canCancel: undefined } },
    ]) {
      test(`rejects a summary with ${name} and recovers on retry`, async ({
        page,
        identityFixture,
        billingFixture,
      }) => {
        await setUpManager({ page, identityFixture, billingFixture })
        await billingFixture.mockScheduledCancellation()
        billingFixture.mockSummaryPatch(patch)
        await page.goto(ROUTES.subscription)

        await expect(
          main(page).getByText(
            'Não foi possível carregar a assinatura. Tente novamente.',
          ),
        ).toBeVisible()
        await expect(keepButton(page)).toHaveCount(0)

        billingFixture.mockSummaryPatch({})
        await main(page).getByRole('button', { name: 'Tentar novamente' }).click()

        await expect(heading(page, ACCESS_END_HEADING)).toBeVisible()
      })
    }
  })

  test.describe('responsive layout and keyboard', () => {
    const VIEWPORTS: [string, Viewport][] = [
      ['320 px', NARROW_VIEWPORT],
      ['390 px', PHONE_VIEWPORT],
      ['1440 x 700', DESKTOP_VIEWPORT],
    ]

    async function expectDialogPlacement(dialog: Locator, viewport: Viewport) {
      await settleAnimations(dialog)
      const dialogBox = await box(dialog)
      expect(dialogBox.x).toBeGreaterThanOrEqual(-0.5)
      expect(dialogBox.x + dialogBox.width).toBeLessThanOrEqual(viewport.width + 0.5)
      if (viewport.width < 640) {
        expect(dialogBox.width).toBeGreaterThanOrEqual(viewport.width - 1)
        expect(dialogBox.y + dialogBox.height).toBeGreaterThanOrEqual(viewport.height - 1)
        return
      }

      expect(
        Math.abs(dialogBox.x + dialogBox.width / 2 - viewport.width / 2),
      ).toBeLessThan(2)
      expect(dialogBox.height).toBeLessThanOrEqual(viewport.height - 47)
    }

    async function scrollBodyToTheEnd(anchor: Locator) {
      return anchor.evaluate((element) => {
        let node = element.parentElement
        while (node && !['auto', 'scroll'].includes(getComputedStyle(node).overflowY)) {
          node = node.parentElement
        }
        if (!node) return undefined

        const metrics = {
          scrollHeight: node.scrollHeight,
          clientHeight: node.clientHeight,
        }
        node.scrollTop = node.scrollHeight

        return { ...metrics, scrollTop: node.scrollTop }
      })
    }

    async function expectPinnedHeaderAndFooter(
      dialog: Locator,
      anchor: Locator,
      lastControl: Locator,
      viewport: Viewport,
    ) {
      const title = dialog.getByRole('heading').first()
      const submit = dialog.locator('button[type="submit"]')
      const metrics = await scrollBodyToTheEnd(anchor)
      if (viewport.height <= 700 || viewport.width < 640) {
        expect(metrics?.scrollHeight).toBeGreaterThan(metrics?.clientHeight ?? Infinity)
        expect(metrics?.scrollTop).toBeGreaterThan(0)
      }
      await expect(title).toBeInViewport()
      await expect(submit).toBeInViewport()
      await expect(lastControl).toBeInViewport()
    }

    async function expectFocusRing(locator: Locator) {
      const style = await locator.evaluate((element) => {
        const computed = getComputedStyle(element)

        return {
          boxShadow: computed.boxShadow,
          outlineStyle: computed.outlineStyle,
          outlineWidth: computed.outlineWidth,
        }
      })
      const hasOutline = style.outlineStyle !== 'none' && style.outlineWidth !== '0px'
      expect(hasOutline || style.boxShadow !== 'none').toBe(true)
    }

    async function walkFocusTrap(page: Page, dialog: Locator, presses: number) {
      const visited = new Set<string>()
      for (let press = 0; press < presses; press += 1) {
        await page.keyboard.press('Tab')
        await expect
          .poll(
            () => dialog.evaluate((element) => element.contains(document.activeElement)),
            {
              message: `Tab ${press + 1} left the dialog`,
            },
          )
          .toBe(true)
        visited.add(
          await dialog.evaluate((element) => {
            const active = element.ownerDocument.activeElement

            return [
              active?.tagName,
              active?.getAttribute('id'),
              active?.getAttribute('name'),
              active?.getAttribute('aria-label'),
              active?.textContent?.trim().slice(0, 40),
            ].join('|')
          }),
        )
      }
      await page.keyboard.press('Shift+Tab')
      await expect
        .poll(() =>
          dialog.evaluate((element) => element.contains(document.activeElement)),
        )
        .toBe(true)

      return visited
    }

    for (const [label, viewport] of VIEWPORTS) {
      test(`lays out the summary dialog at ${label}`, async ({
        page,
        identityFixture,
        billingFixture,
      }) => {
        await page.setViewportSize(viewport)
        await setUpManager({ page, identityFixture, billingFixture })
        await billingFixture.mockTrial(TRIAL)
        await page.goto(ROUTES.subscription)
        await expectNoHorizontalScroll(page)
        const opener = subscribeButton(page)

        const dialog = await openSummary(page)

        await expectDialogPlacement(dialog, viewport)
        await expectNoHorizontalScroll(page)
        await expectPinnedHeaderAndFooter(
          dialog,
          dialog.getByText('Forma de pagamento', { exact: true }),
          acceptanceCheckbox(dialog),
          viewport,
        )
        const submit = submitButton(dialog)
        expect((await box(submit)).height).toBeGreaterThanOrEqual(
          viewport.width < 640 ? 47.5 : 39.5,
        )
        if (viewport.width < 640) {
          const back = dialog.getByRole('button', { name: 'Voltar' })
          expect((await box(back)).height).toBeGreaterThanOrEqual(47.5)
          expect((await box(submit)).y).toBeLessThan((await box(back)).y)
        }

        const visited = await walkFocusTrap(page, dialog, 12)
        expect(visited.size).toBeGreaterThanOrEqual(8)
        await submit.focus()
        await page.keyboard.press('Shift+Tab')
        await page.keyboard.press('Tab')
        await expect(submit).toBeFocused()
        await expectFocusRing(submit)

        await page.keyboard.press('Escape')
        await expect(dialog).toHaveCount(0)
        await expect(opener).toBeFocused()
      })

      test(`lays out the first-entry and edit billing details at ${label}`, async ({
        page,
        identityFixture,
        billingFixture,
      }) => {
        await page.setViewportSize(viewport)
        await setUpManager(
          { page, identityFixture, billingFixture },
          { hasProfile: false },
        )
        await billingFixture.mockTrial(TRIAL)
        await page.goto(ROUTES.subscription)
        const opener = subscribeButton(page)
        await opener.click()
        const dialog = detailsDialog(page)
        await expect(dialog).toBeVisible()

        await expectDialogPlacement(dialog, viewport)
        await expectNoHorizontalScroll(page)
        await expectPinnedHeaderAndFooter(
          dialog,
          field(dialog, 'Razão social'),
          dialog.getByRole('button', { name: 'Continuar' }),
          viewport,
        )
        const actionHeight = (
          await box(dialog.getByRole('button', { name: 'Continuar' }))
        ).height
        expect(actionHeight).toBeGreaterThanOrEqual(viewport.width < 640 ? 47.5 : 39.5)
        const visited = await walkFocusTrap(page, dialog, 22)
        expect(visited.size).toBeGreaterThanOrEqual(14)
        await expectFocusRing(page.locator(':focus'))

        await page.keyboard.press('Escape')
        await expect(dialog).toHaveCount(0)
        await expect(opener).toBeFocused()
      })

      test(`lays out the edit variant at ${label}`, async ({
        page,
        identityFixture,
        billingFixture,
      }) => {
        await page.setViewportSize(viewport)
        await setUpManager({ page, identityFixture, billingFixture })
        await billingFixture.mockActive(TRIAL)
        await page.goto(ROUTES.subscription)
        await expectNoHorizontalScroll(page)
        const edit = main(page)
          .getByRole('region', { name: 'Dados de faturamento' })
          .getByRole('button', { name: 'Editar' })
        await edit.click()
        const dialog = detailsDialog(page)
        await expect(dialog).toBeVisible()

        await expectDialogPlacement(dialog, viewport)
        await expectNoHorizontalScroll(page)
        await expectPinnedHeaderAndFooter(
          dialog,
          field(dialog, 'Razão social'),
          dialog.getByRole('button', { name: 'Salvar alterações' }),
          viewport,
        )

        await dialog.getByRole('button', { name: 'Cancelar' }).click()
        await expect(dialog).toHaveCount(0)
        await expect(edit).toBeFocused()
      })

      test(`keeps the notice and the return messages usable at ${label}`, async ({
        page,
        identityFixture,
        billingFixture,
      }) => {
        await page.setViewportSize(viewport)
        await setUpManager({ page, identityFixture, billingFixture })
        await billingFixture.mockTrial(TRIAL, { latestCheckout: OPEN_CARD_ATTEMPT })
        await page.goto(ROUTES.subscription)
        const notice = main(page).getByRole('region', {
          name: 'Você tem um pagamento em aberto',
        })
        await expect(notice).toBeVisible()
        await expectNoHorizontalScroll(page)
        const keep = notice.getByRole('button', { name: 'Continuar pagamento' })
        const other = notice.getByRole('button', { name: 'Pagar com Pix Automático' })
        const noticeBox = await box(notice)
        const keepBox = await box(keep)
        const otherBox = await box(other)
        if (viewport.width < 640) {
          expect(noticeBox.width).toBeGreaterThanOrEqual(viewport.width - 33)
          expect(keepBox.width).toBeGreaterThanOrEqual(noticeBox.width - 36)
          expect(otherBox.width).toBeGreaterThanOrEqual(noticeBox.width - 36)
          expect(keepBox.height).toBeGreaterThanOrEqual(47.5)
          expect(otherBox.height).toBeGreaterThanOrEqual(47.5)
          expect(Math.max(keepBox.y, otherBox.y)).toBeGreaterThanOrEqual(
            Math.min(keepBox.y, otherBox.y) + 47,
          )
        } else {
          expect(Math.abs(keepBox.y - otherBox.y)).toBeLessThan(2)
        }
        await keep.focus()
        await page.keyboard.press('Shift+Tab')
        await page.keyboard.press('Tab')
        await expect(keep).toBeFocused()
        await expectFocusRing(keep)

        for (const [search, title, action] of [
          ['cancelled', 'Pagamento não concluído', 'Assinar agora'],
          ['expired', 'O link de pagamento expirou', 'Iniciar novamente'],
        ] as const) {
          await billingFixture.mockTrial(TRIAL)
          await page.goto(`${ROUTES.subscription}?checkout=${search}`)
          const message = returnMessage(page, title)
          await expect(message).toBeVisible()
          await expectNoHorizontalScroll(page)
          const actionBox = await box(message.getByRole('button', { name: action }))
          if (viewport.width < 640) {
            expect(actionBox.height).toBeGreaterThanOrEqual(47.5)
            expect(actionBox.width).toBeGreaterThanOrEqual(
              (await box(message)).width - 36,
            )
          }
        }
      })

      test(`keeps the processing, confirmed and declined messages usable at ${label}`, async ({
        page,
        identityFixture,
        billingFixture,
      }) => {
        await page.setViewportSize(viewport)
        await setUpManager({ page, identityFixture, billingFixture })
        await billingFixture.mockTrial(TRIAL)
        await page.goto(`${ROUTES.subscription}?checkout=success`)
        const processing = returnMessage(page, 'Estamos processando seu pagamento')
        await expect(processing).toBeVisible()
        await expectNoHorizontalScroll(page)
        const refresh = processing.getByRole('button', { name: 'Atualizar status' })
        if (viewport.width < 640) {
          expect((await box(refresh)).height).toBeGreaterThanOrEqual(47.5)
        }

        await billingFixture.mockActive({ ...TRIAL, paymentMethod: CARD_PAYMENT_METHOD })
        await refresh.click()
        const confirmed = returnMessage(page, 'Pagamento confirmado')
        await expect(confirmed).toBeVisible()
        await expectNoHorizontalScroll(page)

        await billingFixture.mockTrial(TRIAL, {
          latestCheckout: openCheckoutAttempt({
            status: BillingCheckoutStatus.Declined,
            url: undefined,
          }),
        })
        await page.goto(`${ROUTES.subscription}?checkout=success`)
        const declined = returnMessage(page, 'Pagamento recusado')
        await expect(declined).toBeVisible()
        await expectNoHorizontalScroll(page)
        if (viewport.width < 640) {
          expect(
            (await box(declined.getByRole('button', { name: 'Tentar novamente' })))
              .height,
          ).toBeGreaterThanOrEqual(47.5)
        }
      })

      test(`keeps the pending and active screens usable at ${label}`, async ({
        page,
        identityFixture,
        billingFixture,
      }) => {
        await page.setViewportSize(viewport)
        await setUpManager({ page, identityFixture, billingFixture })
        await billingFixture.mockInitialPaymentPending({
          origin: 'trial',
          ...TRIAL,
          latestCheckout: OPEN_CARD_ATTEMPT,
        })
        await page.goto(ROUTES.subscription)
        const refresh = main(page).getByRole('button', { name: 'Atualizar status' })
        await expect(refresh).toBeVisible()
        await expectNoHorizontalScroll(page)
        if (viewport.width < 640) {
          expect((await box(refresh)).height).toBeGreaterThanOrEqual(47.5)
        }
        await refresh.focus()
        await page.keyboard.press('Shift+Tab')
        await page.keyboard.press('Tab')
        await expect(refresh).toBeFocused()
        await expectFocusRing(refresh)

        await billingFixture.mockActive({ ...TRIAL, paymentMethod: CARD_PAYMENT_METHOD })
        await page.reload()
        await expect(main(page).getByText('Pago em 5 jun')).toBeVisible()
        await expectNoHorizontalScroll(page)

        await billingFixture.mockActive({
          ...TRIAL,
          paymentMethod: automaticPixPaymentMethod(PaymentMethodStatus.Pending),
        })
        await page.reload()
        await expect(main(page).getByText(PIX_AUTHORIZATION_HINT)).toBeVisible()
        await expectNoHorizontalScroll(page)
      })
    }

    test('keeps the trial, preparing and blocked states usable at 320 px and 390 px', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await setUpManager({ page, identityFixture, billingFixture })
      for (const viewport of [NARROW_VIEWPORT, PHONE_VIEWPORT]) {
        await page.setViewportSize(viewport)
        await billingFixture.mockTrial(TRIAL)
        await page.goto(ROUTES.subscription)
        await expect(main(page).getByText('15 de junho de 2026')).toBeVisible()
        await expectNoHorizontalScroll(page)
        const subscribe = subscribeButton(page)
        await subscribe.focus()
        await page.keyboard.press('Shift+Tab')
        await page.keyboard.press('Tab')
        await expect(subscribe).toBeFocused()
        await expect(subscribe).not.toHaveCSS('box-shadow', 'none')
        expect((await box(subscribe)).height).toBeGreaterThanOrEqual(44)

        await billingFixture.mockPending()
        await page.reload()
        const account = main(page).getByRole('link', { name: 'Minha conta' })
        await expect(account).toBeVisible()
        await expectNoHorizontalScroll(page)
        await account.focus()
        await page.keyboard.press('Shift+Tab')
        await page.keyboard.press('Tab')
        await expect(account).toBeFocused()
        await expect(account).not.toHaveCSS('box-shadow', 'none')

        await billingFixture.mockBlockedAfterTrial(ENDED_TRIAL)
        await page.reload()
        await expect(main(page).getByRole('alert')).toBeVisible()
        await expectNoHorizontalScroll(page)
        await expect(subscribeButton(page)).toBeVisible()
      }
    })

    async function tabTo(page: Page, target: Locator) {
      for (let press = 0; press < 40; press += 1) {
        await page.keyboard.press('Tab')
        if (await target.evaluate((element) => element === document.activeElement)) break
      }
      await expect(target).toBeFocused()
      await expectFocusRing(target)
    }

    for (const viewport of [
      { width: 320, height: 700 },
      PHONE_VIEWPORT,
      DESKTOP_VIEWPORT,
    ]) {
      test(`cancels and keeps the subscription by keyboard at ${viewport.width} x ${viewport.height}`, async ({
        page,
        identityFixture,
        billingFixture,
      }) => {
        await page.clock.setFixedTime(CANCELLATION_NOW)
        await page.setViewportSize(viewport)
        await openEligibleSubscription({ page, identityFixture, billingFixture })
        await expectNoHorizontalScroll(page)
        billingFixture.mockCancelSubscription({ status: 503, message: 'Asaas fora.' })

        await tabTo(page, cancelButton(page))
        await page.keyboard.press('Enter')

        const dialog = cancelDialog(page)
        await expect(dialog.root).toBeVisible()
        await expectDialogPlacement(dialog.root, viewport)
        await expectNoHorizontalScroll(page)
        await tabTo(page, dialog.close)
        await tabTo(page, dialog.reason)
        await page.keyboard.press('Enter')
        await expect(page.getByRole('option', { name: REASON_LABELS[0] })).toBeFocused()
        await page.keyboard.press('ArrowDown')
        await expect(page.getByRole('option', { name: REASON_LABELS[1] })).toBeFocused()
        await page.keyboard.press('Enter')
        await expect(dialog.reason).toContainText('Não estou usando o suficiente')
        await expect(dialog.reason).toBeFocused()
        await tabTo(page, dialog.keep)
        await tabTo(page, dialog.confirm)
        await page.keyboard.press('Enter')

        await expect(dialog.root.getByRole('alert')).toHaveText(CANCEL_UNAVAILABLE)
        for (const part of [
          dialog.root.getByRole('heading', { name: 'Cancelar assinatura?' }),
          dialog.root.getByRole('alert'),
          dialog.close,
          dialog.keep,
          dialog.confirm,
        ]) {
          await expect(part).toBeInViewport({ ratio: 1 })
        }
        await expectNoHorizontalScroll(page)
        billingFixture.mockCancelSubscription()
        await expect(dialog.confirm).toBeFocused()
        await page.keyboard.press('Enter')

        await expect(heading(page, ACCESS_END_HEADING)).toBeFocused()
        await expectNoHorizontalScroll(page)
        await page.keyboard.press('Tab')
        await expect(keepButton(page)).toBeFocused()
        await expectFocusRing(keepButton(page))
        await page.keyboard.press('Enter')

        await expect(heading(page, NEXT_CHARGE_HEADING)).toBeFocused()
        await expect(announcement(page, KEPT_ANNOUNCEMENT)).toHaveText(KEPT_ANNOUNCEMENT)
        await expectNoHorizontalScroll(page)
        expect(billingFixture.cancelRequests.map((request) => request.body)).toEqual([
          { reason: 'low-usage' },
          { reason: 'low-usage' },
        ])
        expect(billingFixture.resumeRequests).toHaveLength(1)
      })
    }
  })

  test.describe('visual review regressions', () => {
    const ERROR_VIEWPORTS: [string, Viewport][] = [
      ['1440 x 900', { width: 1440, height: 900 }],
      ['390 px', PHONE_VIEWPORT],
      ['320 px', NARROW_VIEWPORT],
    ]
    const PHONE_VIEWPORTS: [string, Viewport][] = [
      ['390 px', PHONE_VIEWPORT],
      ['320 px', NARROW_VIEWPORT],
    ]
    const CLEARANCE_IN_PX = 4

    async function expectAcceptanceErrorClearOfTheFooter(
      dialog: Locator,
      viewport: Viewport,
    ) {
      const alert = dialog.getByRole('alert')
      await expect(alert).toHaveText(ACCEPTANCE_REQUIRED)
      await expect(acceptanceCheckbox(dialog)).toBeFocused()
      const header = dialog.locator('[data-slot="dialog-header"]')
      const footer = dialog.locator('[data-slot="dialog-footer"]')

      await expect
        .poll(
          async () => {
            const alertBox = await box(alert)
            const headerBox = await box(header)
            const footerBox = await box(footer)
            const alertBottom = alertBox.y + alertBox.height

            return {
              isInsideViewport: alertBox.y >= 0 && alertBottom <= viewport.height,
              isBelowHeader: alertBox.y >= headerBox.y + headerBox.height,
              isAboveFooter: alertBottom <= footerBox.y - CLEARANCE_IN_PX,
            }
          },
          {
            message: 'The whole acceptance error row must stay visible above the footer',
          },
        )
        .toEqual({ isInsideViewport: true, isBelowHeader: true, isAboveFooter: true })
    }

    for (const [label, viewport] of ERROR_VIEWPORTS) {
      test(`keeps the whole acceptance error above the footer after each failed submit at ${label}`, async ({
        page,
        identityFixture,
        billingFixture,
      }) => {
        await page.setViewportSize(viewport)
        await setUpManager({ page, identityFixture, billingFixture })
        await billingFixture.mockTrial(TRIAL)
        await page.goto(ROUTES.subscription)
        const dialog = await openSummary(page)
        await settleAnimations(dialog)

        await submitButton(dialog).click()

        await expect(acceptanceCheckbox(dialog)).toHaveAttribute('aria-invalid', 'true')
        await expectAcceptanceErrorClearOfTheFooter(dialog, viewport)

        await dialog
          .locator('form > div.overflow-y-auto')
          .evaluate((scroller) => scroller.scrollTo({ top: 0 }))
        await submitButton(dialog).click()

        await expectAcceptanceErrorClearOfTheFooter(dialog, viewport)
        expect(billingFixture.checkoutRequests).toHaveLength(0)
      })
    }

    for (const [label, viewport] of PHONE_VIEWPORTS) {
      test(`stacks Continuar pagamento above the Pix action in the open-attempt notice at ${label}`, async ({
        page,
        identityFixture,
        billingFixture,
      }) => {
        await page.setViewportSize(viewport)
        await setUpManager({ page, identityFixture, billingFixture })
        await billingFixture.mockTrial(TRIAL, { latestCheckout: OPEN_CARD_ATTEMPT })
        await page.goto(ROUTES.subscription)
        const notice = main(page).getByRole('region', {
          name: 'Você tem um pagamento em aberto',
        })
        await expect(notice).toBeVisible()

        const keepBox = await box(
          notice.getByRole('button', { name: 'Continuar pagamento' }),
        )
        const otherBox = await box(
          notice.getByRole('button', { name: 'Pagar com Pix Automático' }),
        )

        expect(keepBox.y + keepBox.height).toBeLessThanOrEqual(otherBox.y + 0.5)
      })

      test(`puts the plan conditions below the title and price row at ${label}`, async ({
        page,
        identityFixture,
        billingFixture,
      }) => {
        await page.setViewportSize(viewport)
        await setUpManager({ page, identityFixture, billingFixture })
        await billingFixture.mockTrial(TRIAL)
        await page.goto(ROUTES.subscription)
        const dialog = await openSummary(page)
        await settleAnimations(dialog)
        const plan = dialog.locator('section').filter({
          has: page.getByRole('heading', { name: 'Scoops Completo', level: 3 }),
        })
        const title = plan.getByRole('heading', { name: 'Scoops Completo' })
        const price = plan.locator('p', { hasText: '/mês' })
        const conditions = plan.getByText('Mensal · impostos inclusos · sem outras taxas')
        await expect(conditions).toBeVisible()

        const planBox = await box(plan)
        const titleBox = await box(title)
        const priceBox = await box(price)
        const conditionsBox = await box(conditions)

        expect(priceBox.x).toBeGreaterThanOrEqual(titleBox.x + titleBox.width - 1)
        expect(conditionsBox.y).toBeGreaterThanOrEqual(
          Math.max(titleBox.y + titleBox.height, priceBox.y + priceBox.height) - 1,
        )
        expect(conditionsBox.x).toBeLessThanOrEqual(planBox.x + 16)
        expect(conditionsBox.width).toBeGreaterThanOrEqual(planBox.width - 34)
      })
    }

    test('keeps the Pix action left and Continuar pagamento right in the open-attempt notice at 1440 px', async ({
      page,
      identityFixture,
      billingFixture,
    }) => {
      await page.setViewportSize({ width: 1440, height: 900 })
      await setUpManager({ page, identityFixture, billingFixture })
      await billingFixture.mockTrial(TRIAL, { latestCheckout: OPEN_CARD_ATTEMPT })
      await page.goto(ROUTES.subscription)
      const notice = main(page).getByRole('region', {
        name: 'Você tem um pagamento em aberto',
      })
      await expect(notice).toBeVisible()

      const keepBox = await box(
        notice.getByRole('button', { name: 'Continuar pagamento' }),
      )
      const otherBox = await box(
        notice.getByRole('button', { name: 'Pagar com Pix Automático' }),
      )

      expect(otherBox.x + otherBox.width).toBeLessThanOrEqual(keepBox.x + 0.5)
      expect(Math.abs(keepBox.y - otherBox.y)).toBeLessThan(2)
    })
  })
})
