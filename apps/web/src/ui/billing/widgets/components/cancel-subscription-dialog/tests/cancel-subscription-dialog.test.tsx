import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { SubscriptionCancellationReason } from '@scoops/core/billing/domain/structures'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  ASAAS_UNAVAILABLE_CANCEL_MESSAGE,
  CANCEL_SUBSCRIPTION_DIALOG_COPY,
} from '@/ui/billing/constants/billing-copy'

import { CancelSubscriptionDialog, type CancelSubscriptionDialogProps } from '..'
import { useCancelSubscriptionDialog } from '../use-cancel-subscription-dialog'

vi.mock('../use-cancel-subscription-dialog', () => ({
  useCancelSubscriptionDialog: vi.fn(),
}))

const useCancelSubscriptionDialogMock = vi.mocked(useCancelSubscriptionDialog)
const handleReasonChangeMock = vi.fn()
const handleOpenChangeMock = vi.fn()
const handleCloseMock = vi.fn()
const handleSubmitMock = vi.fn()
const resolveFinalFocusMock = vi.fn()
const WARNING_MESSAGE =
  'Cancelar não exclui a sorveteria. Após 15 de julho, o acesso será bloqueado e os dados permanecerão preservados por 90 dias. Não há reembolso proporcional.'

const PIX_WARNING_MESSAGE =
  'O Pix Automático também será cancelado e não volta, mesmo que você retome a assinatura depois.'

function fakeCancelSubscriptionDialog(
  overrides: Partial<ReturnType<typeof useCancelSubscriptionDialog>> = {},
): ReturnType<typeof useCancelSubscriptionDialog> {
  return {
    copy: CANCEL_SUBSCRIPTION_DIALOG_COPY,
    accessUntilTitle: 'Acesso até 15 de julho de 2026',
    warningMessage: WARNING_MESSAGE,
    pixWarningMessage: undefined,
    reason: null,
    alertMessage: '',
    isCancellingSubscription: false,
    handleReasonChange: handleReasonChangeMock,
    handleOpenChange: handleOpenChangeMock,
    handleClose: handleCloseMock,
    handleSubmit: handleSubmitMock,
    resolveFinalFocus: resolveFinalFocusMock,
    ...overrides,
  }
}

function createDialog(props: Partial<CancelSubscriptionDialogProps> = {}) {
  return (
    <CancelSubscriptionDialog
      currentPeriodEndsAt={new Date('2026-07-15T00:00:00.000Z')}
      onCancelled={vi.fn()}
      onClose={vi.fn()}
      open
      shouldWarnAboutPix={false}
      {...props}
    />
  )
}

function getButton(name: string) {
  return screen.getByRole('button', { name }) as HTMLButtonElement
}

function getReasonSelect() {
  return screen.getByRole('combobox', {
    name: CANCEL_SUBSCRIPTION_DIALOG_COPY.reasonLabel,
  })
}

describe('CancelSubscriptionDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    handleSubmitMock.mockImplementation((event: Event) => event.preventDefault())
    resolveFinalFocusMock.mockReturnValue(true)
    useCancelSubscriptionDialogMock.mockReturnValue(fakeCancelSubscriptionDialog())
  })

  afterEach(() => {
    cleanup()
  })

  it('shows the access summary, the warning, the empty reason and both actions', () => {
    render(createDialog())

    const dialog = screen.getByRole('dialog', {
      name: CANCEL_SUBSCRIPTION_DIALOG_COPY.title,
    })
    for (const text of [
      'Interrompa a renovação ao fim do período já pago.',
      'Acesso até 15 de julho de 2026',
      'Todos os recursos permanecem disponíveis',
      'RENOVAÇÃO',
      'Será cancelada',
      WARNING_MESSAGE,
    ]) {
      expect(within(dialog).getByText(text)).toBeDefined()
    }
    expect(getReasonSelect().textContent).toContain('Selecione um motivo')
    expect(getButton('Manter assinatura').disabled).toBe(false)
    expect(getButton('Confirmar cancelamento').getAttribute('type')).toBe('submit')
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('adds the Pix warning to the danger alert as its own paragraph', () => {
    useCancelSubscriptionDialogMock.mockReturnValue(
      fakeCancelSubscriptionDialog({ pixWarningMessage: PIX_WARNING_MESSAGE }),
    )

    render(createDialog({ shouldWarnAboutPix: true }))

    const warning = screen.getByText(WARNING_MESSAGE)
    const pixWarning = screen.getByText(PIX_WARNING_MESSAGE)
    expect(pixWarning.tagName).toBe('P')
    expect(warning.tagName).toBe('P')
    expect(pixWarning.parentElement).toBe(warning.parentElement)
    expect(warning.nextElementSibling).toBe(pixWarning)
  })

  it('leaves the Pix warning out when no authorization would be lost', () => {
    render(createDialog())

    expect(screen.getByText(WARNING_MESSAGE).nextElementSibling).toBeNull()
    expect(screen.queryByText(/O Pix Automático também será cancelado/)).toBeNull()
  })

  it('offers the seven reasons in order and delegates the chosen one', async () => {
    render(createDialog())

    fireEvent.click(getReasonSelect())
    const options = await screen.findAllByRole('option')

    expect(options.map((option) => option.textContent)).toEqual([
      'O preço não cabe no orçamento',
      'Não estou usando o suficiente',
      'Faltam recursos de que preciso',
      'Tive problemas com o Scoops',
      'Vou usar outro sistema',
      'A sorveteria vai fechar ou pausar',
      'Outro motivo',
    ])
    expect(
      options.every((option) => option.getAttribute('aria-selected') === 'false'),
    ).toBe(true)

    const option = screen.getByRole('option', { name: 'Vou usar outro sistema' })
    fireEvent.pointerDown(option, { pointerType: 'mouse' })
    fireEvent.click(option)

    await waitFor(() => expect(handleReasonChangeMock).toHaveBeenCalledOnce())
    expect(handleReasonChangeMock.mock.calls[0]?.[0]).toBe(
      SubscriptionCancellationReason.OtherSystem,
    )
  })

  it('shows the chosen reason by its pt-BR label', () => {
    useCancelSubscriptionDialogMock.mockReturnValue(
      fakeCancelSubscriptionDialog({
        reason: SubscriptionCancellationReason.OtherSystem,
      }),
    )

    render(createDialog())

    expect(getReasonSelect().textContent).toContain('Vou usar outro sistema')
    expect(getReasonSelect().textContent).not.toContain('other-system')
  })

  it('delegates the dismiss actions and the confirmation', () => {
    render(createDialog())

    fireEvent.click(getButton('Manter assinatura'))
    expect(handleCloseMock).toHaveBeenCalledOnce()

    fireEvent.click(getButton('Fechar'))
    expect(handleOpenChangeMock).toHaveBeenLastCalledWith(false, expect.anything())

    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(handleOpenChangeMock).toHaveBeenCalledTimes(2)
    expect(handleSubmitMock).not.toHaveBeenCalled()

    fireEvent.click(getButton('Confirmar cancelamento'))
    expect(handleSubmitMock).toHaveBeenCalledOnce()
  })

  it('moves the focus into the dialog and returns it once closed', async () => {
    const opener = document.createElement('button')
    document.body.append(opener)
    resolveFinalFocusMock.mockReturnValue(opener)
    const { rerender } = render(createDialog())

    await waitFor(() =>
      expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true),
    )
    rerender(createDialog({ open: false }))

    await waitFor(() => expect(document.activeElement).toBe(opener))
    expect(screen.queryByRole('dialog')).toBeNull()
    opener.remove()
  })

  it('locks the controls and shows the pending label while cancelling', () => {
    useCancelSubscriptionDialogMock.mockReturnValue(
      fakeCancelSubscriptionDialog({ isCancellingSubscription: true }),
    )

    render(createDialog())

    expect(getButton('Cancelando…').getAttribute('aria-disabled')).toBe('true')
    expect(getButton('Manter assinatura').disabled).toBe(true)
    expect(getButton('Fechar').disabled).toBe(true)
    expect(getReasonSelect().hasAttribute('data-disabled')).toBe(true)
  })

  it('shows the failure in an alert and keeps the actions enabled', () => {
    useCancelSubscriptionDialogMock.mockReturnValue(
      fakeCancelSubscriptionDialog({ alertMessage: ASAAS_UNAVAILABLE_CANCEL_MESSAGE }),
    )

    render(createDialog())

    expect(screen.getByRole('alert').textContent).toContain(
      ASAAS_UNAVAILABLE_CANCEL_MESSAGE,
    )
    expect(getButton('Manter assinatura').disabled).toBe(false)
    expect(getButton('Confirmar cancelamento').getAttribute('aria-disabled')).toBe(
      'false',
    )
  })

  it('renders nothing while closed', () => {
    render(createDialog({ open: false }))

    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
