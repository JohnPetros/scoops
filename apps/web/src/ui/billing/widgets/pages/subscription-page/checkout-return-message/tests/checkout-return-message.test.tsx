import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { CheckoutReturnMessage } from '..'
import { useCheckoutReturnMessage } from '../use-checkout-return-message'

vi.mock('../use-checkout-return-message', () => ({
  useCheckoutReturnMessage: vi.fn(),
}))

const useCheckoutReturnMessageMock = vi.mocked(useCheckoutReturnMessage)
const handleActionMock = vi.fn()
const handleDismissMock = vi.fn()
const onSubscribeMock = vi.fn()
const onDismissMock = vi.fn()

describe('CheckoutReturnMessage', () => {
  function fakeResult(
    message: ReturnType<typeof useCheckoutReturnMessage>['message'],
  ): ReturnType<typeof useCheckoutReturnMessage> {
    return {
      message,
      messageRef: { current: null },
      dismissLabel: 'Dispensar mensagem',
      handleAction: handleActionMock,
      handleDismiss: handleDismissMock,
    }
  }

  function renderMessage() {
    return render(
      <CheckoutReturnMessage
        checkoutReturn='success'
        onDismiss={onDismissMock}
        onSubscribe={onSubscribeMock}
        timeZone='America/Sao_Paulo'
      />,
    )
  }

  beforeEach(() => {
    useCheckoutReturnMessageMock.mockReturnValue(
      fakeResult({
        icon: 'loader',
        actionIcon: 'refresh',
        role: 'status',
        tone: 'info',
        title: 'Estamos processando seu pagamento',
        description: 'O Asaas ainda está confirmando o pagamento.',
        actionLabel: 'Atualizar status',
      }),
    )
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('hands the page props to its hook', () => {
    renderMessage()

    expect(useCheckoutReturnMessageMock).toHaveBeenCalledWith({
      checkoutReturn: 'success',
      onDismiss: onDismissMock,
      onSubscribe: onSubscribeMock,
      timeZone: 'America/Sao_Paulo',
    })
  })

  it('announces an informational message with its text and action', () => {
    renderMessage()

    const message = screen.getByRole('status')
    expect(message.textContent).toContain('Estamos processando seu pagamento')
    expect(message.textContent).toContain('O Asaas ainda está confirmando o pagamento.')
    fireEvent.click(screen.getByRole('button', { name: 'Atualizar status' }))
    expect(handleActionMock).toHaveBeenCalledOnce()
  })

  it('announces a declined payment as an alert', () => {
    useCheckoutReturnMessageMock.mockReturnValue(
      fakeResult({
        icon: 'triangle-alert',
        actionIcon: 'refresh',
        role: 'alert',
        tone: 'danger',
        title: 'Pagamento recusado',
        description: 'Nenhum valor foi cobrado.',
        actionLabel: 'Tentar novamente',
      }),
    )

    renderMessage()

    expect(screen.getByRole('alert').textContent).toContain('Pagamento recusado')
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }))
    expect(handleActionMock).toHaveBeenCalledOnce()
  })

  it('shows a confirmed payment without an action', () => {
    useCheckoutReturnMessageMock.mockReturnValue(
      fakeResult({
        icon: 'circle-check',
        role: 'status',
        tone: 'success',
        title: 'Pagamento confirmado',
        description: 'Sua assinatura do Scoops Completo está ativa.',
        actionLabel: undefined,
      }),
    )

    renderMessage()

    expect(screen.getByRole('status').textContent).toContain('Pagamento confirmado')
    expect(screen.queryByRole('button', { name: 'Atualizar status' })).toBeNull()
    expect(screen.getAllByRole('button')).toHaveLength(1)
  })

  it('dismisses the message with its labelled close button', () => {
    renderMessage()

    fireEvent.click(screen.getByRole('button', { name: 'Dispensar mensagem' }))

    expect(handleDismissMock).toHaveBeenCalledOnce()
  })

  it('renders nothing while there is no message to show', () => {
    useCheckoutReturnMessageMock.mockReturnValue(fakeResult(undefined))

    const { container } = renderMessage()

    expect(container.childElementCount).toBe(0)
  })
})
