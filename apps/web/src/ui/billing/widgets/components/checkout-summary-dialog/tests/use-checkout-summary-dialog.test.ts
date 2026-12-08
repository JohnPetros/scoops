import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PaymentMethodType } from '@scoops/core/billing/domain/structures'
import {
  AppError,
  BadRequestError,
  ConflictError,
  ServiceUnavailableError,
} from '@scoops/core/shared/domain/errors'

import {
  ASAAS_REJECTED_DATA_MESSAGE,
  ASAAS_UNAVAILABLE_CHECKOUT_MESSAGE,
  CHECKOUT_ACCEPTANCE_REQUIRED_MESSAGE,
  CHECKOUT_SUMMARY_COPY,
} from '@/ui/billing/constants/billing-copy'
import { useStartBillingCheckoutAction } from '@/ui/billing/hooks/use-start-billing-checkout-action'

import {
  useCheckoutSummaryDialog,
  type UseCheckoutSummaryDialogParams,
} from '../use-checkout-summary-dialog'

vi.mock('@/ui/billing/hooks/use-start-billing-checkout-action', () => ({
  useStartBillingCheckoutAction: vi.fn(),
}))

const useStartBillingCheckoutActionMock = vi.mocked(useStartBillingCheckoutAction)
const startCheckoutMock = vi.fn()
const resetStartCheckoutMock = vi.fn()
const onEditBillingDataMock = vi.fn()
const onCloseMock = vi.fn()

function mockCheckoutAction(
  overrides: Partial<ReturnType<typeof useStartBillingCheckoutAction>> = {},
) {
  useStartBillingCheckoutActionMock.mockReturnValue({
    startCheckout: startCheckoutMock,
    startCheckoutError: null,
    isStartingCheckout: false,
    resetStartCheckout: resetStartCheckoutMock,
    ...overrides,
  })
}

function createParams(
  overrides: Partial<UseCheckoutSummaryDialogParams> = {},
): UseCheckoutSummaryDialogParams {
  return {
    open: true,
    onEditBillingData: onEditBillingDataMock,
    onClose: onCloseMock,
    ...overrides,
  }
}

describe('useCheckoutSummaryDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    startCheckoutMock.mockResolvedValue({ checkoutUrl: 'https://asaas.test/checkout' })
    mockCheckoutAction()
  })

  it('starts with the card selected, the acceptance unchecked and no error', () => {
    const { result } = renderHook(() => useCheckoutSummaryDialog(createParams()))

    expect(result.current.copy).toBe(CHECKOUT_SUMMARY_COPY)
    expect(result.current.paymentMethod).toBe(PaymentMethodType.Card)
    expect(result.current.isTermsAccepted).toBe(false)
    expect(result.current.acceptanceError).toBe('')
    expect(result.current.alertMessage).toBe('')
    expect(result.current.rejectedDataMessage).toBe('')
    expect(result.current.isStartingCheckout).toBe(false)
    expect(resetStartCheckoutMock).toHaveBeenCalledOnce()
  })

  it('preselects the method the opener asks for and restores it when reopened', () => {
    const { result, rerender } = renderHook(
      (params: UseCheckoutSummaryDialogParams) => useCheckoutSummaryDialog(params),
      {
        initialProps: createParams({
          initialPaymentMethod: PaymentMethodType.AutomaticPix,
        }),
      },
    )

    expect(result.current.paymentMethod).toBe(PaymentMethodType.AutomaticPix)

    act(() => result.current.handlePaymentMethodChange(PaymentMethodType.Card))
    act(() => result.current.handleTermsAcceptedChange(true))
    rerender(
      createParams({
        open: false,
        initialPaymentMethod: PaymentMethodType.AutomaticPix,
      }),
    )
    rerender(
      createParams({ open: true, initialPaymentMethod: PaymentMethodType.AutomaticPix }),
    )

    expect(result.current.paymentMethod).toBe(PaymentMethodType.AutomaticPix)
    expect(result.current.isTermsAccepted).toBe(false)
    expect(resetStartCheckoutMock).toHaveBeenCalledTimes(2)
  })

  it('sends nothing, focuses the acceptance without scrolling and reveals its whole field', async () => {
    const { result } = renderHook(() => useCheckoutSummaryDialog(createParams()))
    const focusMock = vi.fn()
    const scrollIntoViewMock = vi.fn()
    result.current.acceptanceRef.current = { focus: focusMock } as unknown as HTMLElement
    result.current.acceptanceFieldRef.current = {
      scrollIntoView: scrollIntoViewMock,
    } as unknown as HTMLDivElement
    const preventDefaultMock = vi.fn()

    await act(() =>
      result.current.handleSubmit({
        preventDefault: preventDefaultMock,
      } as unknown as React.FormEvent<HTMLFormElement>),
    )

    expect(preventDefaultMock).toHaveBeenCalledOnce()
    expect(startCheckoutMock).not.toHaveBeenCalled()
    expect(result.current.acceptanceError).toBe(CHECKOUT_ACCEPTANCE_REQUIRED_MESSAGE)
    expect(focusMock).toHaveBeenCalledOnce()
    expect(focusMock).toHaveBeenCalledWith({ preventScroll: true })
    expect(scrollIntoViewMock).toHaveBeenCalledWith({ block: 'nearest' })
  })

  it('clears the acceptance error once the terms are accepted', async () => {
    const { result } = renderHook(() => useCheckoutSummaryDialog(createParams()))
    await act(() =>
      result.current.handleSubmit({
        preventDefault: vi.fn(),
      } as unknown as React.FormEvent<HTMLFormElement>),
    )

    act(() => result.current.handleTermsAcceptedChange(true))

    expect(result.current.isTermsAccepted).toBe(true)
    expect(result.current.acceptanceError).toBe('')
  })

  it.each([[PaymentMethodType.Card], [PaymentMethodType.AutomaticPix]])(
    'starts the checkout with the accepted terms for %s',
    async (paymentMethod) => {
      const { result } = renderHook(() => useCheckoutSummaryDialog(createParams()))
      act(() => result.current.handlePaymentMethodChange(paymentMethod))
      act(() => result.current.handleTermsAcceptedChange(true))

      await act(() =>
        result.current.handleSubmit({
          preventDefault: vi.fn(),
        } as unknown as React.FormEvent<HTMLFormElement>),
      )

      expect(startCheckoutMock).toHaveBeenCalledExactlyOnceWith({
        paymentMethod,
        termsAccepted: true,
      })
    },
  )

  it('keeps the dialog usable when the checkout request fails', async () => {
    startCheckoutMock.mockRejectedValue(new ServiceUnavailableError())
    const { result } = renderHook(() => useCheckoutSummaryDialog(createParams()))
    act(() => result.current.handleTermsAcceptedChange(true))

    await act(() =>
      result.current.handleSubmit({
        preventDefault: vi.fn(),
      } as unknown as React.FormEvent<HTMLFormElement>),
    )

    expect(startCheckoutMock).toHaveBeenCalledOnce()
    expect(onCloseMock).not.toHaveBeenCalled()
  })

  it.each([
    ['a conflict', new ConflictError('Um pagamento já está sendo preparado.'), 'alert'],
    ['an unavailable Asaas', new ServiceUnavailableError(), 'alert'],
    ['an unexpected failure', new AppError('Falha.'), 'alert'],
    ['a rejection of the data', new BadRequestError('Dados inválidos.'), 'rejected'],
  ])('maps %s to the message shown to the Manager', (_label, error, placement) => {
    mockCheckoutAction({ startCheckoutError: error })

    const { result } = renderHook(() => useCheckoutSummaryDialog(createParams()))

    if (placement === 'rejected') {
      expect(result.current.rejectedDataMessage).toBe(ASAAS_REJECTED_DATA_MESSAGE)
      expect(result.current.alertMessage).toBe('')
      return
    }

    expect(result.current.rejectedDataMessage).toBe('')
    expect(result.current.alertMessage).toBe(
      error instanceof ConflictError ? error.message : ASAAS_UNAVAILABLE_CHECKOUT_MESSAGE,
    )
  })

  it('closes and delegates the edit with the selected method when idle', () => {
    const { result } = renderHook(() => useCheckoutSummaryDialog(createParams()))
    act(() => result.current.handlePaymentMethodChange(PaymentMethodType.AutomaticPix))

    act(() => result.current.handleClose())
    act(() => result.current.handleOpenChange(false))
    act(() => result.current.handleOpenChange(true))
    act(() => result.current.handleEditBillingData())

    expect(onCloseMock).toHaveBeenCalledTimes(2)
    expect(onEditBillingDataMock).toHaveBeenCalledExactlyOnceWith(
      PaymentMethodType.AutomaticPix,
    )
  })

  it('ignores every way out and a second submit while Asaas is opening', async () => {
    mockCheckoutAction({ isStartingCheckout: true })
    const { result } = renderHook(() => useCheckoutSummaryDialog(createParams()))
    act(() => result.current.handleTermsAcceptedChange(true))

    act(() => result.current.handleClose())
    act(() => result.current.handleOpenChange(false))
    act(() => result.current.handleEditBillingData())
    await act(() =>
      result.current.handleSubmit({
        preventDefault: vi.fn(),
      } as unknown as React.FormEvent<HTMLFormElement>),
    )

    expect(result.current.isStartingCheckout).toBe(true)
    expect(onCloseMock).not.toHaveBeenCalled()
    expect(onEditBillingDataMock).not.toHaveBeenCalled()
    expect(startCheckoutMock).not.toHaveBeenCalled()
  })
})
