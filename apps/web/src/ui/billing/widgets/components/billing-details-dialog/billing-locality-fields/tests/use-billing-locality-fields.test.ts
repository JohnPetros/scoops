import { act, renderHook } from '@testing-library/react'
import { createElement, type PropsWithChildren } from 'react'
import { FormProvider, useForm, type UseFormReturn } from 'react-hook-form'
import { BrazilianState } from '@scoops/core/billing/domain/structures'
import { describe, expect, it } from 'vitest'

import { BILLING_DETAILS_DIALOG_COPY } from '@/ui/billing/constants/billing-copy'
import {
  type BillingDetailsFormInput,
  createBillingDetailsDefaultValues,
} from '@/ui/billing/utils/billing-details-form'

import { useBillingLocalityFields } from '../use-billing-locality-fields'

function renderFields() {
  const formRef = {} as { current: UseFormReturn<BillingDetailsFormInput> }
  const Wrapper = ({ children }: PropsWithChildren) => {
    const form = useForm<BillingDetailsFormInput>({
      defaultValues: createBillingDetailsDefaultValues(),
    })
    formRef.current = form

    return createElement(FormProvider<BillingDetailsFormInput>, { ...form, children })
  }

  return {
    ...renderHook(() => useBillingLocalityFields(), { wrapper: Wrapper }),
    formRef,
  }
}

describe('useBillingLocalityFields', () => {
  it('starts without a state and without an error', () => {
    const { result } = renderFields()

    expect(result.current.copy).toBe(BILLING_DETAILS_DIALOG_COPY)
    expect(result.current.stateValue).toBeUndefined()
    expect(result.current.stateError).toBeUndefined()
  })

  it('stores the chosen state', () => {
    const { result } = renderFields()

    act(() => result.current.handleStateChange(BrazilianState.RJ))

    expect(result.current.stateValue).toBe(BrazilianState.RJ)
  })

  it('exposes the state error of the form', () => {
    const { result, formRef } = renderFields()

    act(() =>
      formRef.current.setError('address.state', {
        type: 'custom',
        message: 'Selecione a UF.',
      }),
    )

    expect(result.current.stateError).toBe('Selecione a UF.')
  })

  it('hands the state trigger to the form so it can be focused', () => {
    const { result } = renderFields()

    expect(typeof result.current.stateTriggerRef).toBe('function')
  })
})
