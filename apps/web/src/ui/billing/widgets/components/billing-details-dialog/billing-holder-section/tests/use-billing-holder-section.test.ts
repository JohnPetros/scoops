import { act, renderHook } from '@testing-library/react'
import { createElement, type PropsWithChildren } from 'react'
import { FormProvider, useForm, type UseFormReturn } from 'react-hook-form'
import { BillingHolderType } from '@scoops/core/billing/domain/structures'
import { afterEach, describe, expect, it } from 'vitest'

import {
  BILLING_DETAILS_DIALOG_COPY,
  BILLING_HOLDER_COPY,
} from '@/ui/billing/constants/billing-copy'
import {
  type BillingDetailsFormInput,
  createBillingDetailsDefaultValues,
} from '@/ui/billing/utils/billing-details-form'

import { useBillingHolderSection } from '../use-billing-holder-section'

function renderSection(holderType: BillingHolderType = BillingHolderType.Company) {
  const formRef = {} as { current: UseFormReturn<BillingDetailsFormInput> }
  const Wrapper = ({ children }: PropsWithChildren) => {
    const form = useForm<BillingDetailsFormInput>({
      defaultValues: { ...createBillingDetailsDefaultValues(), holderType },
    })
    formRef.current = form

    return createElement(FormProvider<BillingDetailsFormInput>, { ...form, children })
  }

  return { ...renderHook(() => useBillingHolderSection(), { wrapper: Wrapper }), formRef }
}

function bindInput(
  formRef: { current: UseFormReturn<BillingDetailsFormInput> },
  name: 'taxId' | 'phone',
) {
  const input = document.createElement('input')
  document.body.append(input)
  formRef.current.register(name).ref(input)

  return input
}

function changeEvent(value: string) {
  return { target: { value } } as React.ChangeEvent<HTMLInputElement>
}

describe('useBillingHolderSection', () => {
  afterEach(() => {
    document.body.replaceChildren()
  })

  it.each([
    [BillingHolderType.Company, 'CNPJ'],
    [BillingHolderType.Individual, 'CPF'],
  ])('exposes the %s labels', (holderType, taxIdLabel) => {
    const { result } = renderSection(holderType)

    expect(result.current.holderType).toBe(holderType)
    expect(result.current.holderCopy).toBe(BILLING_HOLDER_COPY[holderType])
    expect(result.current.holderCopy.taxIdLabel).toBe(taxIdLabel)
    expect(result.current.copy).toBe(BILLING_DETAILS_DIALOG_COPY)
  })

  it('masks the CNPJ while typing for a company', () => {
    const { result, formRef } = renderSection()
    const input = bindInput(formRef, 'taxId')

    act(() => result.current.handleTaxIdChange(changeEvent('11222333000181')))

    expect(input.value).toBe('11.222.333/0001-81')
    expect(formRef.current.getValues('taxId')).toBe('11.222.333/0001-81')
  })

  it('masks the CPF while typing for an individual', () => {
    const { result, formRef } = renderSection(BillingHolderType.Individual)
    const input = bindInput(formRef, 'taxId')

    act(() => result.current.handleTaxIdChange(changeEvent('12345678901')))

    expect(input.value).toBe('123.456.789-01')
  })

  it('masks the phone while typing', () => {
    const { result, formRef } = renderSection()
    const input = bindInput(formRef, 'phone')

    act(() => result.current.handlePhoneChange(changeEvent('11987654321')))

    expect(input.value).toBe('(11) 98765-4321')
    expect(formRef.current.getValues('phone')).toBe('(11) 98765-4321')
  })

  it('validates the masked value on every keystroke once the form was submitted', async () => {
    const { result, formRef } = renderSection()
    bindInput(formRef, 'taxId')
    await act(() => formRef.current.handleSubmit(() => undefined)())

    act(() => result.current.handleTaxIdChange(changeEvent('112')))

    expect(formRef.current.formState.isSubmitted).toBe(true)
    expect(formRef.current.getValues('taxId')).toBe('11.2')
  })
})
