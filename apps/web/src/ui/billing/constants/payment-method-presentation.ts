import {
  type PaymentMethodSnapshot,
  PaymentMethodStatus,
  PaymentMethodType,
} from '@scoops/core/billing/domain/structures'

import type { IconName } from '@/ui/shared/widgets/components/icon/types'

export type PaymentMethodPresentation = {
  label: string
  optionDescription: string
  inlineLabel: string
  paidWithLabel: string
  switchActionLabel: string
  icon: IconName
}

export const PAYMENT_METHOD_PRESENTATION: Record<
  PaymentMethodType,
  PaymentMethodPresentation
> = {
  [PaymentMethodType.Card]: {
    label: 'Cartão de crédito',
    optionDescription: 'Cobrança automática a cada renovação.',
    inlineLabel: 'cartão de crédito',
    paidWithLabel: 'no cartão de crédito',
    switchActionLabel: 'Pagar com cartão de crédito',
    icon: 'credit-card',
  },
  [PaymentMethodType.AutomaticPix]: {
    label: 'Pix Automático',
    optionDescription: 'Autorize uma vez no seu banco.',
    inlineLabel: 'Pix Automático',
    paidWithLabel: 'no Pix Automático',
    switchActionLabel: 'Pagar com Pix Automático',
    icon: 'qr-code',
  },
}

export const PAYMENT_METHOD_OPTIONS = [
  PaymentMethodType.Card,
  PaymentMethodType.AutomaticPix,
] as const

export const PIX_AUTHORIZATION_HINT =
  'Autorize o Pix Automático no app do banco ao pagar a próxima mensalidade. Sem isso, ela chega como Pix comum.'

const PIX_AUTHORIZATION_STATUS_SUFFIX: Record<PaymentMethodStatus, string | undefined> = {
  [PaymentMethodStatus.Active]: undefined,
  [PaymentMethodStatus.Pending]: 'Autorização pendente',
  [PaymentMethodStatus.Cancelled]: 'Autorização cancelada',
  [PaymentMethodStatus.Failed]: 'Autorização recusada',
}

export type PaymentMethodDescription = {
  icon: IconName
  title: string
  detail?: string
  hint?: string
}

function formatCardExpiration(month?: number, year?: number) {
  if (!month || !year) return undefined

  const paddedMonth = String(month).padStart(2, '0')
  const shortYear = String(year % 100).padStart(2, '0')

  return `Válido até ${paddedMonth}/${shortYear}`
}

function describeCard(snapshot: PaymentMethodSnapshot): PaymentMethodDescription {
  const { label, icon } = PAYMENT_METHOD_PRESENTATION[PaymentMethodType.Card]
  const title = snapshot.lastFourDigits
    ? `${label} •••• ${snapshot.lastFourDigits}`
    : label

  return {
    icon,
    title,
    detail: formatCardExpiration(snapshot.expirationMonth, snapshot.expirationYear),
  }
}

function describeAutomaticPix(snapshot: PaymentMethodSnapshot): PaymentMethodDescription {
  const { label, icon } = PAYMENT_METHOD_PRESENTATION[PaymentMethodType.AutomaticPix]
  const suffix = PIX_AUTHORIZATION_STATUS_SUFFIX[snapshot.status]

  if (!suffix) {
    return { icon, title: label, detail: 'Débito mensal autorizado no app do banco.' }
  }

  return { icon, title: `${label} – ${suffix}`, hint: PIX_AUTHORIZATION_HINT }
}

export function describePaymentMethod(
  snapshot: PaymentMethodSnapshot,
): PaymentMethodDescription {
  return snapshot.type === PaymentMethodType.Card
    ? describeCard(snapshot)
    : describeAutomaticPix(snapshot)
}

export function describeChargeMethod(snapshot: PaymentMethodSnapshot) {
  if (snapshot.type === PaymentMethodType.AutomaticPix) return 'no Pix Automático'

  return snapshot.lastFourDigits
    ? `no cartão •••• ${snapshot.lastFourDigits}`
    : 'no cartão'
}
