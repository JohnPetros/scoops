import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  within,
} from '@testing-library/react'
import { useForm } from 'react-hook-form'
import type { BillingProfile } from '@scoops/core/billing/domain/entities'
import { BillingProfileFaker } from '@scoops/core/billing/domain/entities/fakers'
import { BillingHolderType } from '@scoops/core/billing/domain/structures'
import { RestResponse } from '@scoops/core/shared/responses/rest-response'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  ASAAS_REJECTED_DATA_MESSAGE,
  BILLING_DETAILS_DIALOG_COPY,
  BILLING_HOLDER_COPY,
} from '@/ui/billing/constants/billing-copy'
import {
  type BillingDetailsFormInput,
  type BillingDetailsFormValues,
  createBillingDetailsDefaultValues,
} from '@/ui/billing/utils/billing-details-form'

import { BillingDetailsDialog, type BillingDetailsDialogProps } from '..'
import { useBillingDetailsDialog } from '../use-billing-details-dialog'

vi.mock('../use-billing-details-dialog', () => ({
  useBillingDetailsDialog: vi.fn(),
}))

vi.mock('@/ui/shared/hooks/use-rest-context', () => ({
  useRestContext: () => ({
    postalCodeService: {
      findAddress: vi.fn(async () => new RestResponse({ statusCode: 404 })),
    },
  }),
}))

const useBillingDetailsDialogMock = vi.mocked(useBillingDetailsDialog)
const handleOpenChangeMock = vi.fn()
const handleCloseMock = vi.fn()
const handleSubmitMock = vi.fn()

function createForm(billingProfile?: BillingProfile) {
  const { result } = renderHook(() => {
    const form = useForm<BillingDetailsFormInput, unknown, BillingDetailsFormValues>({
      defaultValues: createBillingDetailsDefaultValues(billingProfile),
    })
    void form.formState.errors

    return form
  })

  return result
}

function fakeBillingDetailsDialog(
  form: ReturnType<typeof createForm>['current'],
  overrides: Partial<ReturnType<typeof useBillingDetailsDialog>> = {},
): ReturnType<typeof useBillingDetailsDialog> {
  const { isFirstEntry = true, isSaving = false } = overrides
  const copy = BILLING_DETAILS_DIALOG_COPY

  return {
    form,
    isFirstEntry,
    copy,
    description: isFirstEntry ? copy.firstEntryDescription : copy.editDescription,
    note: isFirstEntry ? copy.firstEntryNote : copy.editNote,
    saveErrorMessage: '',
    isSaving,
    submitLabel: isSaving
      ? copy.savingLabel
      : isFirstEntry
        ? copy.continueLabel
        : copy.saveLabel,
    leadingIcon: isFirstEntry || isSaving ? undefined : 'check',
    trailingIcon: isFirstEntry && !isSaving ? 'arrow' : undefined,
    handleOpenChange: handleOpenChangeMock,
    handleClose: handleCloseMock,
    handleSubmit: handleSubmitMock,
    ...overrides,
  }
}

function renderDialog(
  hookOverrides: Partial<ReturnType<typeof useBillingDetailsDialog>> = {},
  props: Partial<BillingDetailsDialogProps> = {},
  billingProfile?: BillingProfile,
) {
  const formResult = createForm(billingProfile)
  useBillingDetailsDialogMock.mockReturnValue(
    fakeBillingDetailsDialog(formResult.current, {
      isFirstEntry: !billingProfile,
      ...hookOverrides,
    }),
  )
  const rendered = render(
    <BillingDetailsDialog
      billingProfile={billingProfile}
      onClose={vi.fn()}
      onSaved={vi.fn()}
      open
      {...props}
    />,
  )

  return { ...rendered, formResult }
}

describe('BillingDetailsDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    handleSubmitMock.mockImplementation((event: Event) => event.preventDefault())
  })

  afterEach(cleanup)

  it('renders the first entry as a named dialog that continues to the summary', () => {
    renderDialog()

    const dialog = screen.getByRole('dialog', { name: BILLING_DETAILS_DIALOG_COPY.title })
    expect(
      within(dialog).getByText(BILLING_DETAILS_DIALOG_COPY.firstEntryDescription),
    ).toBeDefined()
    expect(
      within(dialog).getByText(BILLING_DETAILS_DIALOG_COPY.firstEntryNote),
    ).toBeDefined()
    expect(
      within(dialog).getByRole('button', {
        name: BILLING_DETAILS_DIALOG_COPY.continueLabel,
      }),
    ).toBeDefined()
  })

  it('renders the edit with the saved data, its own description, note and save action', () => {
    const billingProfile = BillingProfileFaker.fake({ holderName: 'Sorveteria Central' })

    renderDialog({}, {}, billingProfile)

    expect(screen.getByText(BILLING_DETAILS_DIALOG_COPY.editDescription)).toBeDefined()
    expect(screen.getByText(BILLING_DETAILS_DIALOG_COPY.editNote)).toBeDefined()
    expect(screen.queryByText(BILLING_DETAILS_DIALOG_COPY.firstEntryNote)).toBeNull()
    expect(
      screen.getByRole('button', { name: BILLING_DETAILS_DIALOG_COPY.saveLabel }),
    ).toBeDefined()
    expect((screen.getByLabelText('Razão social') as HTMLInputElement).value).toBe(
      'Sorveteria Central',
    )
    expect(
      (
        screen.getByLabelText(
          BILLING_HOLDER_COPY[BillingHolderType.Company].taxIdLabel,
        ) as HTMLInputElement
      ).value,
    ).toBe('11.222.333/0001-81')
    expect(
      (screen.getByLabelText(BILLING_DETAILS_DIALOG_COPY.phoneLabel) as HTMLInputElement)
        .value,
    ).toBe('(11) 98765-4321')
    expect(
      (
        screen.getByLabelText(
          BILLING_DETAILS_DIALOG_COPY.postalCodeLabel,
        ) as HTMLInputElement
      ).value,
    ).toBe('01310-100')
    expect(
      screen.getByRole('combobox', { name: BILLING_DETAILS_DIALOG_COPY.stateLabel })
        .textContent,
    ).toContain('SP')
  })

  it('labels every field with the holder type copy', () => {
    renderDialog()

    const company = BILLING_HOLDER_COPY[BillingHolderType.Company]
    expect(screen.getByLabelText(company.holderNameLabel)).toBeDefined()
    expect(screen.getByLabelText(company.taxIdLabel)).toBeDefined()
    expect(screen.getByLabelText(BILLING_DETAILS_DIALOG_COPY.emailLabel)).toBeDefined()
    expect(screen.getByLabelText(BILLING_DETAILS_DIALOG_COPY.phoneLabel)).toBeDefined()
    expect(
      screen.getByLabelText(BILLING_DETAILS_DIALOG_COPY.postalCodeLabel),
    ).toBeDefined()
    expect(screen.getByLabelText(BILLING_DETAILS_DIALOG_COPY.streetLabel)).toBeDefined()
    expect(screen.getByLabelText(BILLING_DETAILS_DIALOG_COPY.numberLabel)).toBeDefined()
    expect(screen.getByLabelText(/Complemento/)).toBeDefined()
    expect(
      screen.getByLabelText(BILLING_DETAILS_DIALOG_COPY.neighborhoodLabel),
    ).toBeDefined()
    expect(screen.getByLabelText(BILLING_DETAILS_DIALOG_COPY.cityLabel)).toBeDefined()
    expect(
      screen.getByRole('combobox', { name: BILLING_DETAILS_DIALOG_COPY.stateLabel }),
    ).toBeDefined()
  })

  it('switches the holder labels and the tax id keyboard for an individual', () => {
    renderDialog(
      {},
      {},
      BillingProfileFaker.fake({
        holderType: BillingHolderType.Individual,
        taxId: '12345678901',
      }),
    )

    const individual = BILLING_HOLDER_COPY[BillingHolderType.Individual]
    expect(screen.getByLabelText(individual.holderNameLabel)).toBeDefined()
    const taxId = screen.getByLabelText(individual.taxIdLabel) as HTMLInputElement
    expect(taxId.getAttribute('inputmode')).toBe('numeric')
    expect(taxId.value).toBe('123.456.789-01')
  })

  it('switches the holder type from the radio group and reformats the tax id', () => {
    renderDialog()
    const group = screen.getByRole('radiogroup', {
      name: BILLING_DETAILS_DIALOG_COPY.holderTypeLabel,
    })
    const company = within(group).getByRole('radio', {
      name: BILLING_HOLDER_COPY[BillingHolderType.Company].optionLabel,
    })
    const individual = within(group).getByRole('radio', {
      name: BILLING_HOLDER_COPY[BillingHolderType.Individual].optionLabel,
    })
    expect(company.getAttribute('aria-checked')).toBe('true')

    fireEvent.click(individual)

    expect(individual.getAttribute('aria-checked')).toBe('true')
    expect(
      screen.getByLabelText(BILLING_HOLDER_COPY[BillingHolderType.Individual].taxIdLabel),
    ).toBeDefined()
  })

  it('formats the tax id, the phone and the postal code while typing', () => {
    renderDialog()

    const taxId = screen.getByLabelText(
      BILLING_HOLDER_COPY[BillingHolderType.Company].taxIdLabel,
    ) as HTMLInputElement
    const phone = screen.getByLabelText(
      BILLING_DETAILS_DIALOG_COPY.phoneLabel,
    ) as HTMLInputElement
    const postalCode = screen.getByLabelText(
      BILLING_DETAILS_DIALOG_COPY.postalCodeLabel,
    ) as HTMLInputElement
    fireEvent.change(taxId, { target: { value: '11222333000181' } })
    fireEvent.change(phone, { target: { value: '11987654321' } })
    fireEvent.change(postalCode, { target: { value: '01310100' } })

    expect(taxId.value).toBe('11.222.333/0001-81')
    expect(phone.value).toBe('(11) 98765-4321')
    expect(postalCode.value).toBe('01310-100')
  })

  it('links each field error to its invalid input', () => {
    const formResult = createForm()
    act(() => {
      formResult.current.setError('holderName', {
        type: 'custom',
        message: 'Informe a razão social.',
      })
      formResult.current.setError('address.postalCode', {
        type: 'custom',
        message: 'Informe um CEP válido.',
      })
    })
    useBillingDetailsDialogMock.mockReturnValue(
      fakeBillingDetailsDialog(formResult.current),
    )
    render(<BillingDetailsDialog onClose={vi.fn()} onSaved={vi.fn()} open />)

    const holderName = screen.getByLabelText(
      BILLING_HOLDER_COPY[BillingHolderType.Company].holderNameLabel,
    )
    const postalCode = screen.getByLabelText(BILLING_DETAILS_DIALOG_COPY.postalCodeLabel)
    const email = screen.getByLabelText(BILLING_DETAILS_DIALOG_COPY.emailLabel)

    expect(holderName.getAttribute('aria-invalid')).toBe('true')
    expect(holderName.getAttribute('aria-describedby')).toBe(
      screen.getByText('Informe a razão social.').closest('p')?.id,
    )
    expect(postalCode.getAttribute('aria-invalid')).toBe('true')
    expect(postalCode.getAttribute('aria-describedby')).toBe(
      screen.getByText('Informe um CEP válido.').closest('p')?.id,
    )
    expect(email.getAttribute('aria-invalid')).toBe('false')
    expect(email.getAttribute('aria-describedby')).toBe(
      screen.getByText(BILLING_DETAILS_DIALOG_COPY.emailHint).id,
    )
  })

  it('shows the state error on the state control', () => {
    const formResult = createForm()
    act(() =>
      formResult.current.setError('address.state', {
        type: 'custom',
        message: 'Selecione a UF.',
      }),
    )
    useBillingDetailsDialogMock.mockReturnValue(
      fakeBillingDetailsDialog(formResult.current),
    )
    render(<BillingDetailsDialog onClose={vi.fn()} onSaved={vi.fn()} open />)

    const trigger = screen.getByRole('combobox', {
      name: BILLING_DETAILS_DIALOG_COPY.stateLabel,
    })

    expect(trigger.getAttribute('aria-invalid')).toBe('true')
    expect(trigger.getAttribute('aria-describedby')).toBe(
      screen.getByText('Selecione a UF.').closest('p')?.id,
    )
  })

  it('shows the save error in an alert', () => {
    renderDialog({ saveErrorMessage: ASAAS_REJECTED_DATA_MESSAGE })

    expect(screen.getByRole('alert').textContent).toContain(ASAAS_REJECTED_DATA_MESSAGE)
  })

  it('delegates the cancel action and the form submission', () => {
    renderDialog()

    fireEvent.click(
      screen.getByRole('button', { name: BILLING_DETAILS_DIALOG_COPY.cancelLabel }),
    )
    const form = screen
      .getByRole('button', { name: BILLING_DETAILS_DIALOG_COPY.continueLabel })
      .closest('form')
    if (!form) throw new Error('Missing billing details form')
    fireEvent.submit(form)

    expect(handleCloseMock).toHaveBeenCalledOnce()
    expect(handleSubmitMock).toHaveBeenCalledOnce()
  })

  it('locks the actions and announces the saving while the profile is saved', () => {
    renderDialog({ isSaving: true })

    expect(
      screen
        .getByRole('button', { name: BILLING_DETAILS_DIALOG_COPY.savingLabel })
        .getAttribute('aria-disabled'),
    ).toBe('true')
    expect(
      (
        screen.getByRole('button', {
          name: BILLING_DETAILS_DIALOG_COPY.cancelLabel,
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true)
  })

  it('renders nothing while closed', () => {
    renderDialog({}, { open: false })

    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
