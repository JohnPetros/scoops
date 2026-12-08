import { act, renderHook } from '@testing-library/react'
import { createElement, type PropsWithChildren } from 'react'
import { FormProvider, useForm, type UseFormReturn } from 'react-hook-form'
import { BillingHolderType } from '@scoops/core/billing/domain/structures'
import { afterEach, describe, expect, it } from 'vitest'

import {
  type BillingDetailsFormInput,
  createBillingDetailsDefaultValues,
} from '@/ui/billing/utils/billing-details-form'

import { useBillingHolderTypeField } from '../use-billing-holder-type-field'

function renderField() {
  const formRef = {} as { current: UseFormReturn<BillingDetailsFormInput> }
  const Wrapper = ({ children }: PropsWithChildren) => {
    const form = useForm<BillingDetailsFormInput>({
      defaultValues: createBillingDetailsDefaultValues(),
    })
    formRef.current = form

    return createElement(FormProvider<BillingDetailsFormInput>, { ...form, children })
  }

  return {
    ...renderHook(() => useBillingHolderTypeField(), { wrapper: Wrapper }),
    formRef,
  }
}

describe('useBillingHolderTypeField', () => {
  afterEach(() => {
    document.body.replaceChildren()
  })

  it('starts as a company', () => {
    const { result } = renderField()

    expect(result.current.holderType).toBe(BillingHolderType.Company)
  })

  it('switches the holder type and reformats the typed tax id for it', () => {
    const { result, formRef } = renderField()
    const input = document.createElement('input')
    document.body.append(input)
    formRef.current.register('taxId').ref(input)
    act(() => formRef.current.setValue('taxId', '12.345.678/9012-34'))

    act(() => result.current.handleHolderTypeChange(BillingHolderType.Individual))

    expect(result.current.holderType).toBe(BillingHolderType.Individual)
    expect(input.value).toBe('123.456.789-01')
  })

  it('drops the holder name and tax id errors when the type changes', () => {
    const { result, formRef } = renderField()
    act(() => {
      formRef.current.setError('holderName', {
        type: 'custom',
        message: 'Informe o nome.',
      })
      formRef.current.setError('taxId', { type: 'custom', message: 'CNPJ inválido.' })
      formRef.current.setError('billingEmail', {
        type: 'custom',
        message: 'E-mail inválido.',
      })
    })

    act(() => result.current.handleHolderTypeChange(BillingHolderType.Individual))

    expect(formRef.current.getFieldState('holderName').error).toBeUndefined()
    expect(formRef.current.getFieldState('taxId').error).toBeUndefined()
    expect(formRef.current.getFieldState('billingEmail').error?.message).toBe(
      'E-mail inválido.',
    )
  })
})
