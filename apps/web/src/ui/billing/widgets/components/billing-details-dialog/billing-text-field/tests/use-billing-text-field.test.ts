import { act, renderHook } from '@testing-library/react'
import { createElement, type PropsWithChildren } from 'react'
import { FormProvider, useForm, type UseFormReturn } from 'react-hook-form'
import { describe, expect, it } from 'vitest'

import {
  type BillingDetailsFieldPath,
  type BillingDetailsFormInput,
  createBillingDetailsDefaultValues,
} from '@/ui/billing/utils/billing-details-form'

import { useBillingTextField } from '../use-billing-text-field'

function renderField(name: BillingDetailsFieldPath, hint?: string) {
  const formRef = {} as { current: UseFormReturn<BillingDetailsFormInput> }
  const Wrapper = ({ children }: PropsWithChildren) => {
    const form = useForm<BillingDetailsFormInput>({
      defaultValues: createBillingDetailsDefaultValues(),
    })
    formRef.current = form

    return createElement(FormProvider<BillingDetailsFormInput>, { ...form, children })
  }

  return {
    ...renderHook(() => useBillingTextField({ name, hint }), { wrapper: Wrapper }),
    formRef,
  }
}

describe('useBillingTextField', () => {
  it('derives stable ids from the field path', () => {
    const { result } = renderField('address.postalCode')

    expect(result.current.inputId).toBe('billing-details-address.postalCode')
    expect(result.current.hintId).toBe('billing-details-address.postalCode-hint')
    expect(result.current.errorId).toBe('billing-details-address.postalCode-error')
  })

  it('registers the field in the form', () => {
    const { result } = renderField('holderName')

    expect(result.current.registration.name).toBe('holderName')
    expect(typeof result.current.registration.onChange).toBe('function')
    expect(typeof result.current.registration.ref).toBe('function')
  })

  it('has nothing to describe without a hint or an error', () => {
    const { result } = renderField('holderName')

    expect(result.current.error).toBeUndefined()
    expect(result.current.describedBy).toBeUndefined()
  })

  it('describes the input by its hint', () => {
    const { result } = renderField('billingEmail', 'Recebe cobranças.')

    expect(result.current.describedBy).toBe('billing-details-billingEmail-hint')
  })

  it('reads a nested error and describes the input by the error before the hint', () => {
    const { result, formRef } = renderField('address.postalCode', 'Dica do CEP.')

    act(() =>
      formRef.current.setError('address.postalCode', {
        type: 'custom',
        message: 'Informe um CEP válido.',
      }),
    )

    expect(result.current.error).toBe('Informe um CEP válido.')
    expect(result.current.describedBy).toBe(
      'billing-details-address.postalCode-error billing-details-address.postalCode-hint',
    )
  })
})
