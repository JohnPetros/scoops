import { BillingLegalDocumentVersions } from '@scoops/core/billing/domain/structures'

import { ROUTES } from '../../../src/constants/routes'
import { expect, test } from '../../playwright'

// Browser integration with mocked session transport. These public, static documents
// have no protected actions, data queries, forms, mutations or recovery states.
// Their contract covers direct access, document navigation, keyboard and layout.
const DOCUMENTS = [
  { route: ROUTES.termsOfUse, title: 'Termos de Uso', navigation: 'Termos de uso' },
  {
    route: ROUTES.privacyPolicy,
    title: 'Política de Privacidade',
    navigation: 'Privacidade',
  },
] as const

test.describe('LegalDocumentPage', () => {
  for (const document of DOCUMENTS) {
    test(`opens ${document.title} directly without authentication`, async ({ page }) => {
      await page.goto(document.route)
      await expect(page).toHaveURL(document.route)
      await expect(page).toHaveTitle(`${document.title} — Scoops`)
      await expect(
        page.getByRole('heading', { level: 1, name: document.title, exact: true }),
      ).toBeVisible()
      await expect(page.getByText('Minuta para revisão', { exact: true })).toBeVisible()
      await expect(page.getByRole('article')).toContainText('CNPJ 66.779.955/0001-05')
      const contactLinks = page.getByRole('link', {
        name: 'scoops.app.team@gmail.com',
        exact: true,
      })
      await expect(contactLinks).toHaveCount(2)
      for (const link of await contactLinks.all()) {
        await expect(link).toHaveAttribute('href', 'mailto:scoops.app.team@gmail.com')
      }
      await expect(
        page
          .getByRole('navigation', { name: 'Documentos legais' })
          .getByRole('link', { name: document.navigation, exact: true }),
      ).toHaveAttribute('aria-current', 'page')
      await page.reload()
      await expect(page.getByRole('article', { name: document.title })).toBeVisible()
    })

    test(`navigates ${document.title} by keyboard and preserves fragment links`, async ({
      page,
    }) => {
      await page.goto(document.route)
      const skip = page.getByRole('link', { name: 'Ir para o documento' })
      await page.getByRole('heading', { level: 1, name: document.title }).waitFor()
      await skip.focus()
      await expect(skip).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(page.getByRole('main')).toBeFocused()
      await expect(page).toHaveURL(`${document.route}#documento`)

      const contents = page.getByRole('navigation', { name: 'Nesta página' })
      const contact = contents.getByRole('link', { name: 'Responsável e contato' })
      await contact.focus()
      await page.keyboard.press('Enter')
      await expect(page).toHaveURL(`${document.route}#responsavel`)
      await expect(
        page.getByRole('heading', { name: 'Responsável e contato', exact: true }),
      ).toBeInViewport()
      await page.reload()
      await expect(page).toHaveURL(`${document.route}#responsavel`)
      await expect(
        page.getByRole('heading', { name: 'Responsável e contato', exact: true }),
      ).toBeInViewport()
    })

    test(`keeps ${document.title} readable at narrow widths`, async ({ page }) => {
      await page.goto(document.route)
      for (const width of [390, 320]) {
        await page.setViewportSize({ width, height: 844 })
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
        await expect(page.getByRole('navigation', { name: 'Nesta página' })).toBeVisible()
        expect(
          await page.evaluate(() => globalThis.document.documentElement.scrollWidth),
        ).toBeLessThanOrEqual(width)
        await page.getByRole('link', { name: 'Voltar ao início', exact: true }).focus()
        await page.keyboard.press('Enter')
        await expect(page).toHaveURL(ROUTES.root)
        await page.goto(document.route)
      }
    })
  }

  test('opens both documents from the landing footer and moves between them', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto(ROUTES.root)
    const footer = page.getByRole('contentinfo')
    await footer.getByRole('link', { name: 'Termos de uso', exact: true }).click()
    await expect(page).toHaveURL(ROUTES.termsOfUse)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Termos de Uso')
    await expect(page.getByRole('article')).toContainText(/R\$\s*99,90/)
    await page
      .getByRole('link', { name: 'Leia também a Política de Privacidade' })
      .click()
    await expect(page).toHaveURL(ROUTES.privacyPolicy)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Política de Privacidade',
    )
    await page.getByRole('link', { name: 'Leia também os Termos de Uso' }).click()
    await expect(page).toHaveURL(ROUTES.termsOfUse)
    await page.getByRole('link', { name: 'Scoops — início' }).click()
    await expect(page).toHaveURL(ROUTES.root)
    await footer.getByRole('link', { name: 'Privacidade', exact: true }).click()
    await expect(page).toHaveURL(ROUTES.privacyPolicy)
  })

  test('quotes the current paid price, contracting flow and revision of the Terms of Use', async ({
    page,
  }) => {
    await page.goto(ROUTES.termsOfUse)
    await expect(
      page.getByText(
        `Versão ${BillingLegalDocumentVersions.termsOfUse} · Atualizado em 7 de dezembro de 2026`,
        { exact: true },
      ),
    ).toBeVisible()
    await expect(
      page.getByText('Versão 0.3 — minuta · Atualizado em 7 de dezembro de 2026', {
        exact: true,
      }),
    ).toBeVisible()
    const planSection = page.getByRole('article').locator('section', {
      has: page.getByRole('heading', { name: '3. Teste, plano e cobrança', exact: true }),
    })
    await expect(planSection.locator('p')).toHaveCount(4)
    await expect(planSection).toContainText(
      'O plano Scoops Completo custa R$ 99,90 por mês, com impostos inclusos e sem outras taxas',
    )
    await expect(planSection).toContainText(
      'O pagamento é feito por cartão de crédito ou Pix Automático em página segura do Asaas; o Scoops não recebe números de cartão, códigos de segurança nem credenciais bancárias.',
    )
    await expect(planSection).toContainText(
      'Contratar durante o teste cobra a primeira mensalidade no mesmo dia. A assinatura só é ativada quando o Asaas confirma o pagamento',
    )
    await expect(planSection).toContainText(
      'Recursos de assinatura ainda em implementação, como reembolso pela interface, não devem ser considerados disponíveis apenas por constarem nesta minuta.',
    )
    await expect(planSection).not.toContainText(
      'Quando a contratação paga estiver disponível',
    )
    await expect(page.getByRole('article')).toContainText(
      'O modelo de assinatura previsto permite cancelar a próxima renovação',
    )
    await expect(page.getByRole('article')).not.toContainText('79,90')
  })

  test('describes the paid contracting data, the Asaas processing and the ViaCEP lookup in the Privacy Policy', async ({
    page,
  }) => {
    await page.goto(ROUTES.privacyPolicy)
    await expect(
      page.getByText(
        `Versão ${BillingLegalDocumentVersions.privacyPolicy} · Atualizado em 7 de dezembro de 2026`,
        { exact: true },
      ),
    ).toBeVisible()
    await expect(
      page.getByText('Versão 0.2 — minuta · Atualizado em 7 de dezembro de 2026', {
        exact: true,
      }),
    ).toBeVisible()
    const article = page.getByRole('article')
    await expect(article).toContainText(
      'Contratação paga: titular, CPF/CNPJ, telefone, endereço, e-mail financeiro, referências do Asaas (cliente, assinatura, cobrança e forma de pagamento, como bandeira e últimos quatro dígitos do cartão) e evidências de aceite, incluindo versão dos documentos, usuário, data, horário e IP.',
    )
    await expect(article).not.toContainText('Na futura contratação paga')
    await expect(article).not.toContainText('documentos fiscais da assinatura')
    await expect(article).toContainText(
      'O Asaas processa a cobrança da assinatura do Scoops. Para isso, recebe do Scoops os dados de faturamento do titular',
    )
    await expect(article).toContainText(
      'coleta diretamente, em sua página segura, os dados do cartão ou a autorização do Pix Automático, que o Scoops não recebe.',
    )
    await expect(article).toContainText(
      'Ao preencher o CEP do endereço de faturamento, o navegador consulta o serviço ViaCEP (viacep.com.br), que recebe o CEP digitado e o endereço IP do usuário para sugerir o endereço. Nenhum outro dado de faturamento é enviado ao ViaCEP.',
    )
    await expect(article).not.toContainText('Asaas é o fornecedor previsto')
  })

  for (const profile of ['manager', 'operator'] as const) {
    test(`keeps the legal documents public for an authenticated ${profile}`, async ({
      page,
      identityFixture,
    }) => {
      if (profile === 'manager') {
        await identityFixture.mockManagerSession()
        await identityFixture.mockManagerAccount()
      } else {
        await identityFixture.mockOperatorSession()
        await identityFixture.mockOperatorAccount()
      }
      for (const document of DOCUMENTS) {
        await page.goto(document.route)
        await expect(page).toHaveURL(document.route)
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(document.title)
      }
    })
  }
})
