import {
  get,
  type DefaultValues,
  type FieldErrors,
  type FieldPath,
} from 'react-hook-form'
import type { z } from 'zod'
import type { BillingProfile } from '@scoops/core/billing/domain/entities'
import { BillingHolderType } from '@scoops/core/billing/domain/structures'
import type { billingDetailsFormSchema } from '@scoops/validation'

import {
  maskPhone,
  maskPostalCode,
  maskTaxId,
} from '@/ui/billing/utils/billing-input-masks'

export type BillingDetailsFormInput = z.input<typeof billingDetailsFormSchema>
export type BillingDetailsFormValues = z.output<typeof billingDetailsFormSchema>
export type BillingDetailsFieldPath = FieldPath<BillingDetailsFormInput>

const FIELDS_IN_DISPLAY_ORDER: BillingDetailsFieldPath[] = [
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
  'address.state',
]

export function createBillingDetailsDefaultValues(
  billingProfile?: BillingProfile | null,
): DefaultValues<BillingDetailsFormInput> {
  if (!billingProfile) {
    return {
      holderType: BillingHolderType.Company,
      holderName: '',
      taxId: '',
      billingEmail: '',
      phone: '',
      address: {
        postalCode: '',
        street: '',
        number: '',
        complement: '',
        neighborhood: '',
        city: '',
        state: undefined,
      },
    }
  }

  const { address } = billingProfile

  return {
    holderType: billingProfile.holderType,
    holderName: billingProfile.holderName,
    taxId: maskTaxId(billingProfile.holderType, billingProfile.taxId),
    billingEmail: billingProfile.billingEmail,
    phone: maskPhone(billingProfile.phone),
    address: {
      postalCode: maskPostalCode(address.postalCode),
      street: address.street,
      number: address.number,
      complement: address.complement ?? '',
      neighborhood: address.neighborhood,
      city: address.city,
      state: address.state,
    },
  } as DefaultValues<BillingDetailsFormInput>
}

export function findFirstInvalidBillingDetailsField(
  errors: FieldErrors<BillingDetailsFormInput>,
) {
  return FIELDS_IN_DISPLAY_ORDER.find((fieldName) => Boolean(get(errors, fieldName)))
}
