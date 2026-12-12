import { cleanup, render, screen } from '@testing-library/react'
import {
  PaymentMethodStatus,
  PaymentMethodType,
} from '@scoops/core/billing/domain/structures'
import { afterEach, describe, expect, it } from 'vitest'

import {
  PAYMENT_METHOD_CARD_TITLE,
  PENDING_PAYMENT_COPY,
} from '@/ui/billing/constants/billing-copy'
import { PIX_AUTHORIZATION_HINT } from '@/ui/billing/constants/payment-method-presentation'

import { PaymentMethodCard } from '..'

describe('PaymentMethodCard', () => {
  afterEach(cleanup)

  it('shows the active card with its last digits and expiration', () => {
    render(
      <PaymentMethodCard
        paymentMethod={{
          type: PaymentMethodType.Card,
          status: PaymentMethodStatus.Active,
          lastFourDigits: '4242',
          expirationMonth: 8,
          expirationYear: 2030,
        }}
        state='active'
      />,
    )

    const region = screen.getByRole('region', { name: PAYMENT_METHOD_CARD_TITLE })
    expect(region.textContent).toContain('Cartão de crédito •••• 4242')
    expect(region.textContent).toContain('Válido até 08/30')
    expect(screen.queryByText(PENDING_PAYMENT_COPY.paymentChipLabel)).toBeNull()
  })

  it('shows the active automatic Pix with its authorization', () => {
    render(
      <PaymentMethodCard
        paymentMethod={{
          type: PaymentMethodType.AutomaticPix,
          status: PaymentMethodStatus.Active,
        }}
        state='active'
      />,
    )

    expect(screen.getByText('Pix Automático')).toBeDefined()
    expect(screen.getByText('Débito mensal autorizado no app do banco.')).toBeDefined()
  })

  it('warns when the Pix authorization is still pending', () => {
    render(
      <PaymentMethodCard
        paymentMethod={{
          type: PaymentMethodType.AutomaticPix,
          status: PaymentMethodStatus.Pending,
        }}
        state='active'
      />,
    )

    expect(screen.getByText('Pix Automático – Autorização pendente')).toBeDefined()
    expect(screen.getByText(PIX_AUTHORIZATION_HINT)).toBeDefined()
  })

  it('says that a cancelled Pix authorization turns into a monthly Pix', () => {
    render(
      <PaymentMethodCard
        paymentMethod={{
          type: PaymentMethodType.AutomaticPix,
          status: PaymentMethodStatus.Cancelled,
        }}
        state='active'
      />,
    )

    expect(screen.getByText('Pix Automático – Autorização cancelada')).toBeDefined()
    expect(
      screen.getByText(
        'As próximas mensalidades chegam por e-mail como Pix comum, para pagar a cada mês.',
      ),
    ).toBeDefined()
    expect(screen.queryByText(PIX_AUTHORIZATION_HINT)).toBeNull()
  })

  it('keeps the next-payment hint for a refused Pix authorization', () => {
    render(
      <PaymentMethodCard
        paymentMethod={{
          type: PaymentMethodType.AutomaticPix,
          status: PaymentMethodStatus.Failed,
        }}
        state='active'
      />,
    )

    expect(screen.getByText('Pix Automático – Autorização recusada')).toBeDefined()
    expect(screen.getByText(PIX_AUTHORIZATION_HINT)).toBeDefined()
  })

  it.each([
    [
      PaymentMethodType.Card,
      'Cartão de crédito',
      PENDING_PAYMENT_COPY.paymentCardDescription,
    ],
    [
      PaymentMethodType.AutomaticPix,
      'Pix Automático',
      PENDING_PAYMENT_COPY.paymentCardPixDescription,
    ],
  ])('shows the chosen %s while the payment is under review', (type, title, detail) => {
    render(<PaymentMethodCard paymentMethodType={type} state='pending' />)

    expect(screen.getByText(title)).toBeDefined()
    expect(screen.getByText(detail)).toBeDefined()
    expect(screen.getByText(PENDING_PAYMENT_COPY.paymentChipLabel)).toBeDefined()
  })

  it('says that no charge is scheduled for a cancelled card renewal', () => {
    render(
      <PaymentMethodCard
        paymentMethod={{
          type: PaymentMethodType.Card,
          status: PaymentMethodStatus.Active,
          lastFourDigits: '4242',
          expirationMonth: 8,
          expirationYear: 2029,
        }}
        state='unscheduled'
      />,
    )

    expect(screen.getByText('Cartão de crédito •••• 4242')).toBeDefined()
    expect(screen.getByText('Válido até 08/29 · sem cobranças agendadas')).toBeDefined()
    // The narrow layout drops the expiration.
    expect(screen.getByText('Sem cobranças agendadas')).toBeDefined()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it.each([
    [PaymentMethodStatus.Active, 'Pix Automático'],
    [PaymentMethodStatus.Pending, 'Pix Automático – Autorização pendente'],
    [PaymentMethodStatus.Cancelled, 'Pix Automático – Autorização cancelada'],
  ])(
    'names the %s automatic Pix with no scheduled charge and no next-payment hint',
    (status, title) => {
      render(
        <PaymentMethodCard
          paymentMethod={{ type: PaymentMethodType.AutomaticPix, status }}
          state='unscheduled'
        />,
      )

      expect(screen.getByText(title)).toBeDefined()
      expect(screen.getByText('Sem cobranças agendadas')).toBeDefined()
      expect(screen.queryByText('Débito mensal autorizado no app do banco.')).toBeNull()
      expect(screen.queryByText(PIX_AUTHORIZATION_HINT)).toBeNull()
      expect(screen.queryByText(/chegam por e-mail como Pix comum/)).toBeNull()
    },
  )

  it('lets the review chip wrap below the text instead of squeezing it', () => {
    render(
      <PaymentMethodCard paymentMethodType={PaymentMethodType.Card} state='pending' />,
    )

    const chip = screen.getByText(PENDING_PAYMENT_COPY.paymentChipLabel)
    expect(chip.parentElement?.className).toContain('flex-wrap')
    expect(chip.className).toContain('shrink-0')
  })
})
