import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { BillingProfileFaker } from '@scoops/core/billing/domain/entities/fakers'
import { BillingHolderType } from '@scoops/core/billing/domain/structures'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { BillingDataCard, type BillingDataCardProps } from '..'

const onEditMock = vi.fn()

function renderCard(props: Partial<BillingDataCardProps> = {}) {
  return render(
    <BillingDataCard
      billingProfile={BillingProfileFaker.fake({
        holderName: 'Sorveteria Central Ltda',
        billingEmail: 'financeiro@central.com.br',
      })}
      onEdit={onEditMock}
      variant='page'
      {...props}
    />,
  )
}

describe('BillingDataCard', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(cleanup)

  it('shows the holder, the masked CNPJ and the billing email in a named region', () => {
    renderCard()

    const region = screen.getByRole('region', { name: 'Dados de faturamento' })
    expect(region.textContent).toContain('Sorveteria Central Ltda')
    expect(region.textContent).toContain('CNPJ 11.222.333/0001-81')
    expect(region.textContent).toContain('financeiro@central.com.br')
  })

  it('keeps a long billing email whole so it can wrap without losing characters', () => {
    const longEmail = 'financeiro.administrativo@sorveteria-gelato-artesanal.com.br'

    renderCard({
      billingProfile: BillingProfileFaker.fake({ billingEmail: longEmail }),
    })

    expect(screen.getByText(longEmail).className).toContain('[overflow-wrap:anywhere]')
  })

  it('shows the masked CPF for an individual holder', () => {
    renderCard({
      billingProfile: BillingProfileFaker.fake({
        holderType: BillingHolderType.Individual,
        taxId: '12345678901',
      }),
    })

    expect(screen.getByText('CPF 123.456.789-01')).toBeDefined()
  })

  it('titles the page variant and delegates the edit', () => {
    renderCard()

    expect(screen.getByRole('heading', { name: 'Dados de faturamento' })).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }))

    expect(onEditMock).toHaveBeenCalledOnce()
  })

  it('omits the title in the summary variant and still delegates the edit', () => {
    renderCard({ variant: 'summary' })

    expect(screen.queryByRole('heading')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }))

    expect(onEditMock).toHaveBeenCalledOnce()
  })

  it('shows the billing data without an edit action when none is given', () => {
    renderCard({ onEdit: undefined })

    const region = screen.getByRole('region', { name: 'Dados de faturamento' })
    expect(region.textContent).toContain('Sorveteria Central Ltda')
    expect(screen.queryByRole('button', { name: 'Editar' })).toBeNull()
  })

  it('disables the edit while the opener asks for it', () => {
    renderCard({ isEditDisabled: true })

    expect(
      (screen.getByRole('button', { name: 'Editar' }) as HTMLButtonElement).disabled,
    ).toBe(true)
  })
})
