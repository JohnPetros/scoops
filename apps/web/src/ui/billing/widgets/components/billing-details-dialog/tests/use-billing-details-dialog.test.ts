import { act, renderHook, waitFor } from '@testing-library/react'
import { BillingProfileFaker } from '@scoops/core/billing/domain/entities/fakers'
import { BillingHolderType, BrazilianState } from '@scoops/core/billing/domain/structures'
import {
  BadRequestError,
  ServiceUnavailableError,
} from '@scoops/core/shared/domain/errors'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  ASAAS_REJECTED_DATA_MESSAGE,
  BILLING_DETAILS_DIALOG_COPY,
  BILLING_PROFILE_SAVE_UNAVAILABLE_MESSAGE,
} from '@/ui/billing/constants/billing-copy'
import { useSaveBillingProfileAction } from '@/ui/billing/hooks/use-save-billing-profile-action'

import {
  type UseBillingDetailsDialogParams,
  useBillingDetailsDialog,
} from '../use-billing-details-dialog'

vi.mock('@/ui/billing/hooks/use-save-billing-profile-action', () => ({
  useSaveBillingProfileAction: vi.fn(),
}))

const useSaveBillingProfileActionMock = vi.mocked(useSaveBillingProfileAction)
const saveBillingProfileMock = vi.fn()
const resetSaveBillingProfileMock = vi.fn()
const onSavedMock = vi.fn()
const onCloseMock = vi.fn()

const FIELD_NAMES = [
  'holderName',
  'taxId',
  'billingEmail',
  'phone',
  'address.postalCode',
  'address.street',
  'address.number',
  'address.complement',
  'address.neighborhood',
  'address.city',
] as const

function useBillingDetailsDialogWithErrors(params: UseBillingDetailsDialogParams) {
  const dialog = useBillingDetailsDialog(params)
  const { errors } = dialog.form.formState

  return { ...dialog, errors }
}

type HookResult = { current: ReturnType<typeof useBillingDetailsDialogWithErrors> }

function mockSaveAction(
  overrides: Partial<ReturnType<typeof useSaveBillingProfileAction>> = {},
) {
  useSaveBillingProfileActionMock.mockReturnValue({
    saveBillingProfile: saveBillingProfileMock,
    saveBillingProfileError: null,
    isSavingBillingProfile: false,
    resetSaveBillingProfile: resetSaveBillingProfileMock,
    ...overrides,
  })
}

function createParams(
  overrides: Partial<UseBillingDetailsDialogParams> = {},
): UseBillingDetailsDialogParams {
  return { open: true, onSaved: onSavedMock, onClose: onCloseMock, ...overrides }
}

function bindFields(result: HookResult) {
  const inputs = {} as Record<(typeof FIELD_NAMES)[number], HTMLInputElement>

  for (const name of FIELD_NAMES) {
    const input = document.createElement('input')
    document.body.append(input)
    result.current.form.register(name).ref(input)
    inputs[name] = input
  }

  return inputs
}

describe('useBillingDetailsDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockSaveAction()
  })

  afterEach(() => {
    document.body.replaceChildren()
  })

  it('starts the first entry as an empty company form', () => {
    const { result } = renderHook(() => useBillingDetailsDialogWithErrors(createParams()))

    expect(result.current.isFirstEntry).toBe(true)
    expect(result.current.copy).toBe(BILLING_DETAILS_DIALOG_COPY)
    expect(result.current.form.getValues('holderType')).toBe(BillingHolderType.Company)
    expect(result.current.form.getValues('holderName')).toBe('')
    expect(result.current.form.getValues('address.state')).toBeUndefined()
    expect(result.current.saveErrorMessage).toBe('')
    expect(result.current.isSaving).toBe(false)
    expect(resetSaveBillingProfileMock).toHaveBeenCalledOnce()
  })

  it('describes the first entry as a continue action with a trailing arrow', () => {
    const { result } = renderHook(() => useBillingDetailsDialogWithErrors(createParams()))

    expect(result.current.description).toBe(
      BILLING_DETAILS_DIALOG_COPY.firstEntryDescription,
    )
    expect(result.current.note).toBe(BILLING_DETAILS_DIALOG_COPY.firstEntryNote)
    expect(result.current.submitLabel).toBe(BILLING_DETAILS_DIALOG_COPY.continueLabel)
    expect(result.current.leadingIcon).toBeUndefined()
    expect(result.current.trailingIcon).toBe('arrow')
  })

  it('describes the edit as a save action with a leading check', () => {
    const { result } = renderHook(() =>
      useBillingDetailsDialogWithErrors(
        createParams({ billingProfile: BillingProfileFaker.fake() }),
      ),
    )

    expect(result.current.description).toBe(BILLING_DETAILS_DIALOG_COPY.editDescription)
    expect(result.current.note).toBe(BILLING_DETAILS_DIALOG_COPY.editNote)
    expect(result.current.submitLabel).toBe(BILLING_DETAILS_DIALOG_COPY.saveLabel)
    expect(result.current.leadingIcon).toBe('check')
    expect(result.current.trailingIcon).toBeUndefined()
  })

  it.each([
    ['first entry', undefined],
    ['edit', BillingProfileFaker.fake()],
  ])(
    'announces the saving and drops both icons while the %s is saved',
    (_label, billingProfile) => {
      mockSaveAction({ isSavingBillingProfile: true })
      const { result } = renderHook(() =>
        useBillingDetailsDialogWithErrors(createParams({ billingProfile })),
      )

      expect(result.current.submitLabel).toBe(BILLING_DETAILS_DIALOG_COPY.savingLabel)
      expect(result.current.leadingIcon).toBeUndefined()
      expect(result.current.trailingIcon).toBeUndefined()
    },
  )

  it('starts the edit with the saved data formatted for typing', () => {
    const billingProfile = BillingProfileFaker.fake()
    const { result } = renderHook(() =>
      useBillingDetailsDialogWithErrors(createParams({ billingProfile })),
    )

    const inputs = bindFields(result)

    expect(result.current.isFirstEntry).toBe(false)
    expect(result.current.form.getValues('address.state')).toBe(BrazilianState.SP)
    expect(inputs.holderName.value).toBe(billingProfile.holderName)
    expect(inputs.taxId.value).toBe('11.222.333/0001-81')
    expect(inputs.phone.value).toBe('(11) 98765-4321')
    expect(inputs['address.postalCode'].value).toBe('01310-100')
  })

  it('shows every required error and focuses the first invalid field on an empty submit', async () => {
    const { result } = renderHook(() => useBillingDetailsDialogWithErrors(createParams()))
    const inputs = bindFields(result)

    await act(() => result.current.handleSubmit())

    expect(saveBillingProfileMock).not.toHaveBeenCalled()
    expect(onSavedMock).not.toHaveBeenCalled()
    expect(result.current.errors.holderName).toBeDefined()
    expect(result.current.errors.taxId).toBeDefined()
    expect(result.current.errors.billingEmail).toBeDefined()
    expect(result.current.errors.address?.postalCode).toBeDefined()
    await waitFor(() => expect(document.activeElement).toBe(inputs.holderName))
  })

  it('focuses the first invalid field in display order when the top fields are valid', async () => {
    const billingProfile = BillingProfileFaker.fake()
    const { result } = renderHook(() =>
      useBillingDetailsDialogWithErrors(createParams({ billingProfile })),
    )
    const inputs = bindFields(result)
    act(() => result.current.form.setValue('address.postalCode', '123'))

    await act(() => result.current.handleSubmit())

    expect(saveBillingProfileMock).not.toHaveBeenCalled()
    await waitFor(() => expect(document.activeElement).toBe(inputs['address.postalCode']))
  })

  it('saves the digits-only payload of a valid form and reports the saved profile', async () => {
    const billingProfile = BillingProfileFaker.fake()
    const savedProfile = BillingProfileFaker.fake({ holderName: 'Sorveteria Central' })
    saveBillingProfileMock.mockResolvedValue(savedProfile)
    const { result } = renderHook(() =>
      useBillingDetailsDialogWithErrors(createParams({ billingProfile })),
    )
    bindFields(result)

    await act(() => result.current.handleSubmit())

    expect(saveBillingProfileMock).toHaveBeenCalledOnce()
    expect(saveBillingProfileMock.mock.calls[0]?.[0]).toMatchObject({
      holderType: BillingHolderType.Company,
      holderName: billingProfile.holderName,
      taxId: '11222333000181',
      billingEmail: billingProfile.billingEmail.toLowerCase(),
      phone: '11987654321',
      address: {
        postalCode: '01310100',
        street: billingProfile.address.street,
        number: '120',
        state: BrazilianState.SP,
      },
    })
    expect(onSavedMock).toHaveBeenCalledExactlyOnceWith(savedProfile)
  })

  it('keeps the dialog open and the data when saving fails', async () => {
    saveBillingProfileMock.mockRejectedValue(new ServiceUnavailableError())
    const { result } = renderHook(() =>
      useBillingDetailsDialogWithErrors(
        createParams({ billingProfile: BillingProfileFaker.fake() }),
      ),
    )
    bindFields(result)

    await act(() => result.current.handleSubmit())

    expect(saveBillingProfileMock).toHaveBeenCalledOnce()
    expect(onSavedMock).not.toHaveBeenCalled()
    expect(onCloseMock).not.toHaveBeenCalled()
  })

  it.each([
    [
      'a rejection of the data',
      new BadRequestError('Dados inválidos.'),
      ASAAS_REJECTED_DATA_MESSAGE,
    ],
    [
      'an unavailable provider',
      new ServiceUnavailableError(),
      BILLING_PROFILE_SAVE_UNAVAILABLE_MESSAGE,
    ],
  ])('maps %s to the message in the alert', (_label, error, message) => {
    mockSaveAction({ saveBillingProfileError: error })

    const { result } = renderHook(() => useBillingDetailsDialogWithErrors(createParams()))

    expect(result.current.saveErrorMessage).toBe(message)
  })

  it('restores the saved data and clears the save error every time it opens', async () => {
    const billingProfile = BillingProfileFaker.fake()
    saveBillingProfileMock.mockResolvedValue(billingProfile)
    const { result, rerender } = renderHook(
      (params: UseBillingDetailsDialogParams) =>
        useBillingDetailsDialogWithErrors(params),
      { initialProps: createParams({ billingProfile }) },
    )
    bindFields(result)
    act(() => result.current.form.setValue('phone', '(21) 99999-0000'))

    rerender(createParams({ open: false, billingProfile }))
    rerender(createParams({ open: true, billingProfile }))
    bindFields(result)
    await act(() => result.current.handleSubmit())

    expect(saveBillingProfileMock.mock.calls[0]?.[0]).toMatchObject({
      phone: '11987654321',
    })
    expect(resetSaveBillingProfileMock).toHaveBeenCalledTimes(2)
  })

  it('closes from the cancel action and from a dismissal when idle', () => {
    const { result } = renderHook(() => useBillingDetailsDialogWithErrors(createParams()))

    act(() => result.current.handleClose())
    act(() => result.current.handleOpenChange(false))
    act(() => result.current.handleOpenChange(true))

    expect(onCloseMock).toHaveBeenCalledTimes(2)
  })

  it('ignores every way out while saving', () => {
    mockSaveAction({ isSavingBillingProfile: true })
    const { result } = renderHook(() => useBillingDetailsDialogWithErrors(createParams()))

    act(() => result.current.handleClose())
    act(() => result.current.handleOpenChange(false))

    expect(result.current.isSaving).toBe(true)
    expect(onCloseMock).not.toHaveBeenCalled()
  })
})
