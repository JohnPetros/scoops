import type { FormEvent } from 'react'
import { act, renderHook } from '@testing-library/react'
import { SubscriptionCancellationReason } from '@scoops/core/billing/domain/structures'
import {
  AppError,
  ConflictError,
  ServiceUnavailableError,
} from '@scoops/core/shared/domain/errors'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  ASAAS_UNAVAILABLE_CANCEL_MESSAGE,
  CANCEL_NOT_ALLOWED_MESSAGE,
  CANCEL_SUBSCRIPTION_DIALOG_COPY,
} from '@/ui/billing/constants/billing-copy'
import { useCancelSubscriptionAction } from '@/ui/billing/hooks/use-cancel-subscription-action'

import {
  useCancelSubscriptionDialog,
  type UseCancelSubscriptionDialogParams,
} from '../use-cancel-subscription-dialog'

vi.mock('@/ui/billing/hooks/use-cancel-subscription-action', () => ({
  useCancelSubscriptionAction: vi.fn(),
}))

const useCancelSubscriptionActionMock = vi.mocked(useCancelSubscriptionAction)
const cancelSubscriptionMock = vi.fn()
const resetCancelSubscriptionMock = vi.fn()
const onCancelledMock = vi.fn()
const onCloseMock = vi.fn()
const subscription = { status: 'cancellation-scheduled' }

function mockCancelAction(
  overrides: Partial<ReturnType<typeof useCancelSubscriptionAction>> = {},
) {
  useCancelSubscriptionActionMock.mockReturnValue({
    cancelSubscription: cancelSubscriptionMock,
    cancelSubscriptionError: null,
    isCancellingSubscription: false,
    resetCancelSubscription: resetCancelSubscriptionMock,
    ...overrides,
  })
}

function createParams(
  overrides: Partial<UseCancelSubscriptionDialogParams> = {},
): UseCancelSubscriptionDialogParams {
  return {
    open: true,
    currentPeriodEndsAt: new Date('2026-07-15T00:00:00.000Z'),
    shouldWarnAboutPix: false,
    onCancelled: onCancelledMock,
    onClose: onCloseMock,
    ...overrides,
  }
}

function createSubmitEvent() {
  return { preventDefault: vi.fn() } as unknown as FormEvent<HTMLFormElement>
}

describe('useCancelSubscriptionDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    cancelSubscriptionMock.mockResolvedValue(subscription)
    mockCancelAction()
  })

  it('starts without a reason and describes the last day of access in UTC', () => {
    const { result } = renderHook(() => useCancelSubscriptionDialog(createParams()))

    expect(result.current.copy).toBe(CANCEL_SUBSCRIPTION_DIALOG_COPY)
    expect(result.current.accessUntilTitle).toBe('Acesso até 15 de julho de 2026')
    expect(result.current.warningMessage).toBe(
      'Cancelar não exclui a sorveteria. Após 15 de julho, o acesso será bloqueado e os dados permanecerão preservados por 90 dias. Não há reembolso proporcional.',
    )
    expect(result.current.reason).toBeNull()
    expect(result.current.alertMessage).toBe('')
    expect(result.current.isCancellingSubscription).toBe(false)
    expect(resetCancelSubscriptionMock).toHaveBeenCalledOnce()
  })

  it.each([
    [
      true,
      'O Pix Automático também será cancelado e não volta, mesmo que você retome a assinatura depois.',
    ],
    [false, undefined],
  ])(
    'words the Pix warning only when the owner asks for it: %s',
    (shouldWarnAboutPix, message) => {
      const { result } = renderHook(() =>
        useCancelSubscriptionDialog(createParams({ shouldWarnAboutPix })),
      )

      expect(result.current.pixWarningMessage).toBe(message)
    },
  )

  it('clears the reason and the previous failure when reopened', () => {
    const { result, rerender } = renderHook(
      (params: UseCancelSubscriptionDialogParams) => useCancelSubscriptionDialog(params),
      { initialProps: createParams() },
    )
    act(() => result.current.handleReasonChange(SubscriptionCancellationReason.Other))
    expect(result.current.reason).toBe(SubscriptionCancellationReason.Other)

    rerender(createParams({ open: false }))
    rerender(createParams())

    expect(result.current.reason).toBeNull()
    expect(resetCancelSubscriptionMock).toHaveBeenCalledTimes(2)
  })

  it('cancels without a reason, then reports the summary and closes', async () => {
    const { result } = renderHook(() => useCancelSubscriptionDialog(createParams()))
    const event = createSubmitEvent()

    await act(() => result.current.handleSubmit(event))

    expect(event.preventDefault).toHaveBeenCalledOnce()
    expect(cancelSubscriptionMock).toHaveBeenCalledExactlyOnceWith({})
    expect(onCancelledMock).toHaveBeenCalledExactlyOnceWith(subscription)
    expect(onCloseMock).toHaveBeenCalledOnce()
    expect(result.current.resolveFinalFocus()).toBe(false)
  })

  it('sends the chosen reason', async () => {
    const { result } = renderHook(() => useCancelSubscriptionDialog(createParams()))
    act(() =>
      result.current.handleReasonChange(SubscriptionCancellationReason.OtherSystem),
    )

    await act(() => result.current.handleSubmit(createSubmitEvent()))

    expect(cancelSubscriptionMock).toHaveBeenCalledExactlyOnceWith({
      reason: SubscriptionCancellationReason.OtherSystem,
    })
  })

  it('stays open with the chosen reason when the request fails', async () => {
    cancelSubscriptionMock.mockRejectedValue(new ServiceUnavailableError())
    const { result } = renderHook(() => useCancelSubscriptionDialog(createParams()))
    act(() => result.current.handleReasonChange(SubscriptionCancellationReason.LowUsage))

    await act(() => result.current.handleSubmit(createSubmitEvent()))

    expect(result.current.reason).toBe(SubscriptionCancellationReason.LowUsage)
    expect(onCancelledMock).not.toHaveBeenCalled()
    expect(onCloseMock).not.toHaveBeenCalled()
    expect(result.current.resolveFinalFocus()).toBe(true)
  })

  it.each([
    [
      'an unavailable Asaas',
      new ServiceUnavailableError(),
      ASAAS_UNAVAILABLE_CANCEL_MESSAGE,
    ],
    [
      'a refused cancellation',
      new ConflictError('Conflito.'),
      CANCEL_NOT_ALLOWED_MESSAGE,
    ],
    ['an unexpected failure', new AppError('Falha.'), ASAAS_UNAVAILABLE_CANCEL_MESSAGE],
    [
      'another change still running',
      new ConflictError(
        'Já existe uma alteração desta assinatura em andamento. Aguarde um instante e tente novamente.',
      ),
      'Já existe uma alteração desta assinatura em andamento. Aguarde um instante e tente novamente.',
    ],
  ])('maps %s to the message shown to the Manager', (_label, error, message) => {
    mockCancelAction({ cancelSubscriptionError: error })

    const { result } = renderHook(() => useCancelSubscriptionDialog(createParams()))

    expect(result.current.alertMessage).toBe(message)
  })

  it('closes without a request and returns the focus where the owner asks', () => {
    const opener = document.createElement('button')
    const { result } = renderHook(() =>
      useCancelSubscriptionDialog(createParams({ finalFocus: () => opener })),
    )

    act(() => result.current.handleClose())
    act(() => result.current.handleOpenChange(false))
    act(() => result.current.handleOpenChange(true))

    expect(onCloseMock).toHaveBeenCalledTimes(2)
    expect(cancelSubscriptionMock).not.toHaveBeenCalled()
    expect(result.current.resolveFinalFocus()).toBe(opener)
  })

  it('ignores every way out and a second submit while cancelling', async () => {
    mockCancelAction({ isCancellingSubscription: true })
    const { result } = renderHook(() => useCancelSubscriptionDialog(createParams()))

    act(() => result.current.handleClose())
    act(() => result.current.handleOpenChange(false))
    await act(() => result.current.handleSubmit(createSubmitEvent()))

    expect(result.current.isCancellingSubscription).toBe(true)
    expect(onCloseMock).not.toHaveBeenCalled()
    expect(cancelSubscriptionMock).not.toHaveBeenCalled()
  })
})
