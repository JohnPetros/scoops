import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { BillingProfileFaker } from '@scoops/core/billing/domain/entities/fakers'
import { PaymentMethodType } from '@scoops/core/billing/domain/structures'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  ASAAS_UNAVAILABLE_CHECKOUT_MESSAGE,
  CHECKOUT_ACCEPTANCE_REQUIRED_MESSAGE,
  CHECKOUT_SUMMARY_COPY,
} from '@/ui/billing/constants/billing-copy'
import { ROUTES } from '@/constants/routes'
import type { AnchorProps } from '@/ui/shared/widgets/components/anchor'

import { CheckoutSummaryDialog, type CheckoutSummaryDialogProps } from '..'
import { useCheckoutSummaryDialog } from '../use-checkout-summary-dialog'

vi.mock('../use-checkout-summary-dialog', () => ({
  useCheckoutSummaryDialog: vi.fn(),
}))

vi.mock('@/ui/shared/widgets/components/anchor', () => ({
  Anchor: ({ children, params: _params, route, ...props }: AnchorProps) => (
    <a href={ROUTES[route]} {...props}>
      {children}
    </a>
  ),
}))

const useCheckoutSummaryDialogMock = vi.mocked(useCheckoutSummaryDialog)
const handlePaymentMethodChangeMock = vi.fn()
const handleTermsAcceptedChangeMock = vi.fn()
const handleOpenChangeMock = vi.fn()
const handleCloseMock = vi.fn()
const handleEditBillingDataMock = vi.fn()
const handleSubmitMock = vi.fn()

function fakeCheckoutSummaryDialog(
  overrides: Partial<ReturnType<typeof useCheckoutSummaryDialog>> = {},
): ReturnType<typeof useCheckoutSummaryDialog> {
  return {
    copy: CHECKOUT_SUMMARY_COPY,
    paymentMethod: PaymentMethodType.Card,
    isTermsAccepted: false,
    acceptanceError: '',
    alertMessage: '',
    rejectedDataMessage: '',
    isStartingCheckout: false,
    acceptanceRef: { current: null },
    acceptanceFieldRef: { current: null },
    handlePaymentMethodChange: handlePaymentMethodChangeMock,
    handleTermsAcceptedChange: handleTermsAcceptedChangeMock,
    handleOpenChange: handleOpenChangeMock,
    handleClose: handleCloseMock,
    handleEditBillingData: handleEditBillingDataMock,
    handleSubmit: handleSubmitMock,
    ...overrides,
  }
}

function normalizeSpaces(value: string | null) {
  return (value ?? '').replace(/\u00a0/g, ' ')
}

function renderDialog(props: Partial<CheckoutSummaryDialogProps> = {}) {
  return render(
    <CheckoutSummaryDialog
      billingProfile={BillingProfileFaker.fake()}
      monthlyPrice={99.9}
      onClose={vi.fn()}
      onEditBillingData={vi.fn()}
      open
      {...props}
    />,
  )
}

describe('CheckoutSummaryDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-06-05T13:00:00.000Z'))
    handleSubmitMock.mockImplementation((event: Event) => event.preventDefault())
    useCheckoutSummaryDialogMock.mockReturnValue(fakeCheckoutSummaryDialog())
  })

  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it('renders the plan, the billing data and the secure payment note in a named dialog', () => {
    renderDialog({ timeZone: 'America/Sao_Paulo' })

    const dialog = screen.getByRole('dialog', { name: CHECKOUT_SUMMARY_COPY.title })
    expect(within(dialog).getByText('Scoops Completo')).toBeDefined()
    expect(normalizeSpaces(dialog.textContent)).toContain('R$ 99,90/mês')
    expect(normalizeSpaces(dialog.textContent)).toContain('5 jul · R$ 99,90')
    expect(
      within(dialog).getByText(CHECKOUT_SUMMARY_COPY.securePaymentNote),
    ).toBeDefined()
    expect(
      within(dialog).getByRole('region', { name: 'Dados de faturamento' }),
    ).toBeDefined()
    expect(within(dialog).queryByText(CHECKOUT_SUMMARY_COPY.trialLabel)).toBeNull()
  })

  it('shows the remaining trial row only while a trial end date is given', () => {
    renderDialog({ trialEndsAt: new Date('2026-06-11T13:00:00.000Z') })

    expect(screen.getByText(CHECKOUT_SUMMARY_COPY.trialLabel)).toBeDefined()
    expect(screen.getByText('Termina hoje (faltavam 6 dias)')).toBeDefined()
  })

  it('maps the selected method to a radio group and delegates a change', () => {
    renderDialog()

    const group = screen.getByRole('radiogroup', {
      name: CHECKOUT_SUMMARY_COPY.paymentMethodGroupLabel,
    })
    const card = within(group).getByRole('radio', { name: /Cartão de crédito/ })
    const pix = within(group).getByRole('radio', { name: /Pix Automático/ })

    expect(card.getAttribute('aria-checked')).toBe('true')
    expect(pix.getAttribute('aria-checked')).toBe('false')
    expect(screen.queryByText(CHECKOUT_SUMMARY_COPY.pixNote)).toBeNull()

    fireEvent.click(pix)

    expect(handlePaymentMethodChangeMock).toHaveBeenCalledExactlyOnceWith(
      PaymentMethodType.AutomaticPix,
    )
  })

  it('explains the Pix authorization only while Pix is selected', () => {
    useCheckoutSummaryDialogMock.mockReturnValue(
      fakeCheckoutSummaryDialog({ paymentMethod: PaymentMethodType.AutomaticPix }),
    )

    renderDialog()

    const note = screen.getByText(CHECKOUT_SUMMARY_COPY.pixNote)
    const pix = screen.getByRole('radio', { name: /Pix Automático/ })
    expect(pix.getAttribute('aria-checked')).toBe('true')
    expect(pix.getAttribute('aria-describedby')).toBe(note.closest('div')?.id)
  })

  it('links the terms and the privacy policy in a new tab', () => {
    renderDialog()

    const terms = screen.getByRole('link', {
      name: CHECKOUT_SUMMARY_COPY.acceptanceTermsLabel,
    })
    const privacy = screen.getByRole('link', {
      name: CHECKOUT_SUMMARY_COPY.acceptancePrivacyLabel,
    })

    expect(terms.getAttribute('href')).toBe(ROUTES.termsOfUse)
    expect(privacy.getAttribute('href')).toBe(ROUTES.privacyPolicy)
    for (const link of [terms, privacy]) {
      expect(link.getAttribute('target')).toBe('_blank')
      expect(link.getAttribute('rel')).toBe('noopener noreferrer')
    }
  })

  it('delegates the acceptance toggle', () => {
    renderDialog()

    fireEvent.click(screen.getByRole('checkbox'))

    expect(handleTermsAcceptedChangeMock).toHaveBeenCalledOnce()
    expect(handleTermsAcceptedChangeMock.mock.calls[0]?.[0]).toBe(true)
  })

  it('links the acceptance error to the invalid checkbox', () => {
    useCheckoutSummaryDialogMock.mockReturnValue(
      fakeCheckoutSummaryDialog({
        acceptanceError: CHECKOUT_ACCEPTANCE_REQUIRED_MESSAGE,
      }),
    )

    renderDialog()

    const checkbox = screen.getByRole('checkbox')
    const error = screen.getByText(CHECKOUT_ACCEPTANCE_REQUIRED_MESSAGE)
    expect(checkbox.getAttribute('aria-invalid')).toBe('true')
    expect(checkbox.getAttribute('aria-describedby')).toBe(error.closest('p')?.id)
    expect(error.closest('p')?.getAttribute('role')).toBe('alert')
  })

  it('delegates the billing data edit, the back action and the form submission', () => {
    renderDialog()

    fireEvent.click(screen.getByRole('button', { name: 'Editar' }))
    fireEvent.click(screen.getByRole('button', { name: CHECKOUT_SUMMARY_COPY.backLabel }))
    const form = screen
      .getByRole('button', { name: CHECKOUT_SUMMARY_COPY.submitLabel })
      .closest('form')
    if (!form) throw new Error('Missing checkout form')
    fireEvent.submit(form)

    expect(handleEditBillingDataMock).toHaveBeenCalledOnce()
    expect(handleCloseMock).toHaveBeenCalledOnce()
    expect(handleSubmitMock).toHaveBeenCalledOnce()
  })

  it('shows the conflict or availability message in an alert', () => {
    useCheckoutSummaryDialogMock.mockReturnValue(
      fakeCheckoutSummaryDialog({ alertMessage: ASAAS_UNAVAILABLE_CHECKOUT_MESSAGE }),
    )

    renderDialog()

    expect(screen.getByRole('alert').textContent).toContain(
      ASAAS_UNAVAILABLE_CHECKOUT_MESSAGE,
    )
  })

  it('shows the rejected data message next to the billing data', () => {
    useCheckoutSummaryDialogMock.mockReturnValue(
      fakeCheckoutSummaryDialog({
        rejectedDataMessage:
          'O Asaas não aceitou esses dados. Confira e tente novamente.',
      }),
    )

    renderDialog()

    expect(screen.getByRole('alert').textContent).toContain(
      'O Asaas não aceitou esses dados',
    )
  })

  it('locks every control and announces the opening while Asaas loads', () => {
    useCheckoutSummaryDialogMock.mockReturnValue(
      fakeCheckoutSummaryDialog({ isStartingCheckout: true }),
    )

    renderDialog()

    const submit = screen.getByRole('button', {
      name: CHECKOUT_SUMMARY_COPY.submittingLabel,
    })
    expect(submit.getAttribute('aria-disabled')).toBe('true')
    expect(
      (
        screen.getByRole('button', {
          name: CHECKOUT_SUMMARY_COPY.backLabel,
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true)
    expect(
      (screen.getByRole('button', { name: 'Editar' }) as HTMLButtonElement).disabled,
    ).toBe(true)
    expect(screen.getByRole('checkbox').getAttribute('aria-disabled')).toBe('true')
    expect(
      screen
        .getByRole('radiogroup', { name: CHECKOUT_SUMMARY_COPY.paymentMethodGroupLabel })
        .getAttribute('aria-disabled'),
    ).toBe('true')
  })

  it('renders nothing while closed', () => {
    renderDialog({ open: false })

    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
