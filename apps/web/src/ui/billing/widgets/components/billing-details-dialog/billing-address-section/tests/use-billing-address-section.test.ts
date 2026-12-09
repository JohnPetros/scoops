import { act, renderHook, waitFor } from '@testing-library/react'
import { createElement, type PropsWithChildren } from 'react'
import { FormProvider, useForm, type UseFormReturn } from 'react-hook-form'
import { RestResponse } from '@scoops/core/shared/responses/rest-response'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { BILLING_DETAILS_DIALOG_COPY } from '@/ui/billing/constants/billing-copy'
import {
  type BillingDetailsFormInput,
  createBillingDetailsDefaultValues,
} from '@/ui/billing/utils/billing-details-form'

import { useBillingAddressSection } from '../use-billing-address-section'

const findAddress = vi.fn()

vi.mock('@/ui/shared/hooks/use-rest-context', () => ({
  useRestContext: () => ({ postalCodeService: { findAddress } }),
}))

const FOUND_ADDRESS = {
  street: 'Avenida Paulista',
  neighborhood: 'Bela Vista',
  city: 'São Paulo',
  state: 'SP',
}

function found() {
  return new RestResponse({ body: FOUND_ADDRESS, statusCode: 200 })
}

function typePostalCode(
  result: ReturnType<typeof renderSection>['result'],
  value: string,
) {
  return act(async () =>
    result.current.handlePostalCodeChange({
      target: { value },
    } as React.ChangeEvent<HTMLInputElement>),
  )
}

function renderSection() {
  const formRef = {} as { current: UseFormReturn<BillingDetailsFormInput> }
  const Wrapper = ({ children }: PropsWithChildren) => {
    const form = useForm<BillingDetailsFormInput>({
      defaultValues: createBillingDetailsDefaultValues(),
    })
    formRef.current = form

    return createElement(FormProvider<BillingDetailsFormInput>, { ...form, children })
  }

  return {
    ...renderHook(() => useBillingAddressSection(), { wrapper: Wrapper }),
    formRef,
  }
}

describe('useBillingAddressSection', () => {
  beforeEach(() => {
    findAddress.mockReset()
    findAddress.mockResolvedValue(found())
  })

  afterEach(() => {
    document.body.replaceChildren()
  })

  it('exposes the address copy', () => {
    const { result } = renderSection()

    expect(result.current.copy).toBe(BILLING_DETAILS_DIALOG_COPY)
  })

  it('masks the postal code while typing', () => {
    const { result, formRef } = renderSection()
    const input = document.createElement('input')
    document.body.append(input)
    formRef.current.register('address.postalCode').ref(input)

    act(() =>
      result.current.handlePostalCodeChange({
        target: { value: '01310100' },
      } as React.ChangeEvent<HTMLInputElement>),
    )

    expect(input.value).toBe('01310-100')
    expect(formRef.current.getValues('address.postalCode')).toBe('01310-100')
  })
  describe('address autocomplete by postal code', () => {
    it('looks the postal code up once it has eight digits and fills the empty address fields', async () => {
      const { result, formRef } = renderSection()

      await typePostalCode(result, '01310100')

      expect(findAddress).toHaveBeenCalledExactlyOnceWith('01310100')
      expect(formRef.current.getValues('address')).toMatchObject({
        street: 'Avenida Paulista',
        neighborhood: 'Bela Vista',
        city: 'São Paulo',
        state: 'SP',
      })
    })

    it('does not look up an incomplete postal code', async () => {
      const { result } = renderSection()

      await typePostalCode(result, '0131010')

      expect(findAddress).not.toHaveBeenCalled()
    })

    it('does not look the same postal code up twice in a row', async () => {
      const { result } = renderSection()

      await typePostalCode(result, '01310100')
      await typePostalCode(result, '01310-100')

      expect(findAddress).toHaveBeenCalledOnce()
    })

    it('looks the postal code up again after it was shortened and completed', async () => {
      const { result } = renderSection()

      await typePostalCode(result, '01310100')
      await typePostalCode(result, '0131010')
      await typePostalCode(result, '01310100')

      expect(findAddress).toHaveBeenCalledTimes(2)
    })

    it('keeps what the Manager already typed', async () => {
      const { result, formRef } = renderSection()
      formRef.current.setValue('address.street', 'Rua Própria')
      formRef.current.setValue('address.city', 'Campinas')

      await typePostalCode(result, '01310100')

      expect(formRef.current.getValues('address')).toMatchObject({
        street: 'Rua Própria',
        neighborhood: 'Bela Vista',
        city: 'Campinas',
        state: 'SP',
      })
    })

    it('replaces what an earlier lookup filled when the postal code is corrected, but not what the Manager typed afterwards', async () => {
      const { result, formRef } = renderSection()
      findAddress.mockResolvedValueOnce(found()).mockResolvedValueOnce(
        new RestResponse({
          body: {
            street: 'Rua Augusta',
            neighborhood: 'Consolação',
            city: 'São Paulo',
            state: 'SP',
          },
          statusCode: 200,
        }),
      )

      await typePostalCode(result, '01310100')
      await typePostalCode(result, '0131010')
      formRef.current.setValue('address.neighborhood', 'Bairro Próprio')
      await typePostalCode(result, '01310200')

      expect(formRef.current.getValues('address')).toMatchObject({
        street: 'Rua Augusta',
        neighborhood: 'Bairro Próprio',
        city: 'São Paulo',
        state: 'SP',
      })
    })

    it('moves focus to the number only while the postal code field is still focused', async () => {
      const { result, formRef } = renderSection()
      const postalCode = document.createElement('input')
      postalCode.name = 'address.postalCode'
      const number = document.createElement('input')
      document.body.append(postalCode, number)
      formRef.current.register('address.postalCode').ref(postalCode)
      formRef.current.register('address.number').ref(number)
      postalCode.focus()

      await typePostalCode(result, '01310100')

      await waitFor(() => expect(document.activeElement).toBe(number))
    })

    it('leaves focus alone when the Manager already moved to another field', async () => {
      const { result, formRef } = renderSection()
      const postalCode = document.createElement('input')
      postalCode.name = 'address.postalCode'
      const street = document.createElement('input')
      const number = document.createElement('input')
      document.body.append(postalCode, street, number)
      formRef.current.register('address.postalCode').ref(postalCode)
      formRef.current.register('address.number').ref(number)
      street.focus()

      await typePostalCode(result, '01310100')
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve))
      })

      expect(document.activeElement).toBe(street)
    })

    it('stays silent and keeps the fields empty when the postal code is unknown or the lookup fails', async () => {
      const { result, formRef } = renderSection()
      findAddress.mockResolvedValueOnce(new RestResponse({ statusCode: 404 }))

      await typePostalCode(result, '99999999')

      findAddress.mockRejectedValueOnce(new Error('offline'))
      await typePostalCode(result, '88888888')

      expect(formRef.current.getValues('address.street')).toBe('')
      expect(formRef.current.getValues('address.state')).toBeUndefined()
    })

    it('discards a late answer when the postal code changed meanwhile', async () => {
      const { result, formRef } = renderSection()
      let resolveFirst: (response: ReturnType<typeof found>) => void = () => undefined
      findAddress.mockReturnValueOnce(
        new Promise((resolve) => {
          resolveFirst = resolve
        }),
      )

      await typePostalCode(result, '01310100')
      await typePostalCode(result, '0131010')
      await act(async () => resolveFirst(found()))

      expect(formRef.current.getValues('address.street')).toBe('')
    })
  })
})
