import { z } from 'zod'

const identifierOrObjectSchema = z.union([z.string(), z.looseObject({})]).nullish()

const providerReferenceSchema = z.looseObject({
  id: z.string().nullish(),
  subscription: identifierOrObjectSchema,
  customer: identifierOrObjectSchema,
  externalReference: z.string().nullish(),
})

export const asaasWebhookPayloadSchema = z.looseObject({
  id: z.string().min(1),
  event: z.string().min(1),
  dateCreated: z.string().nullish(),
  payment: providerReferenceSchema.nullish(),
  checkout: providerReferenceSchema.nullish(),
  subscription: providerReferenceSchema.nullish(),
  pixAutomaticAuthorization: providerReferenceSchema.nullish(),
})
