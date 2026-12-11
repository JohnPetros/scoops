import {
  type BillingHolderType,
  SubscriptionCancellationReason,
} from '@scoops/core/billing/domain/structures'

export const BLOCKED_FEATURES_LABEL =
  'Pedidos, Nova venda, Produtos, Canais de venda, Descontos e Dashboard'

export const EMAIL_USED_TRIAL_MESSAGE =
  'Este e-mail já usou o período de teste. Assine para liberar a loja.'

export const BILLING_DATA_TITLE = 'Dados de faturamento'
export const BILLING_DATA_EDIT_LABEL = 'Editar'
export const PAYMENT_METHOD_CARD_TITLE = 'Forma de pagamento'
export const REFRESH_STATUS_LABEL = 'Atualizar status'
export const SUBSCRIBE_NOW_LABEL = 'Assinar agora'
export const CANCEL_SUBSCRIPTION_LABEL = 'Cancelar assinatura'
export const KEEP_SUBSCRIPTION_LABEL = 'Manter assinatura'

export const ASAAS_REJECTED_DATA_MESSAGE =
  'O Asaas não aceitou esses dados. Confira e tente novamente.'
export const ASAAS_UNAVAILABLE_CHECKOUT_MESSAGE =
  'O Asaas não respondeu. Nada foi cobrado. Tente novamente em instantes.'
export const BILLING_PROFILE_SAVE_UNAVAILABLE_MESSAGE =
  'Não foi possível salvar agora. Tente novamente em instantes.'
export const CHECKOUT_NOT_ALLOWED_MESSAGE =
  'Esta loja não pode iniciar uma assinatura agora.'
export const CHECKOUT_ACCEPTANCE_REQUIRED_MESSAGE =
  'Aceite os Termos de Uso e a Política de Privacidade para continuar.'
export const ASAAS_UNAVAILABLE_CANCEL_MESSAGE =
  'O Asaas não respondeu. Nada foi alterado. Tente novamente em instantes.'
export const CANCEL_NOT_ALLOWED_MESSAGE = 'Esta assinatura não pode ser cancelada agora.'
// The server's text for a cancel or resume that arrives while another one still runs.
export const SUBSCRIPTION_CHANGE_IN_PROGRESS_MESSAGE =
  'Já existe uma alteração desta assinatura em andamento. Aguarde um instante e tente novamente.'
export const ASAAS_UNAVAILABLE_RESUME_MESSAGE =
  'O Asaas não respondeu. O cancelamento continua agendado. Tente novamente em instantes.'

export const BILLING_DETAILS_DIALOG_COPY = {
  title: 'Dados de faturamento',
  firstEntryDescription:
    'Informe o titular da assinatura. Você revisa tudo antes de pagar.',
  firstEntryNote:
    'Esses dados identificam o titular nas cobranças do Asaas e nas notas fiscais do Scoops.',
  editDescription: 'Atualize o titular e o endereço fiscal.',
  editNote:
    'As alterações valem para cobranças e notas futuras. Documentos já emitidos não serão alterados.',
  cancelLabel: 'Cancelar',
  continueLabel: 'Continuar',
  saveLabel: 'Salvar alterações',
  savingLabel: 'Salvando…',
  closeLabel: 'Fechar',
  holderTypeLabel: 'Tipo de titular',
  holderSectionLabel: 'Titular e contato',
  addressSectionLabel: 'Endereço fiscal',
  emailLabel: 'E-mail de faturamento',
  emailPlaceholder: 'nome@empresa.com.br',
  emailHint: 'Recebe cobranças e comprovantes. Não dá acesso ao Scoops.',
  phoneLabel: 'Telefone',
  phonePlaceholder: '(00) 00000-0000',
  postalCodeLabel: 'CEP',
  postalCodePlaceholder: '00000-000',
  streetLabel: 'Endereço',
  streetPlaceholder: 'Rua, avenida ou praça',
  numberLabel: 'Número',
  numberPlaceholder: '123 ou S/N',
  complementLabel: 'Complemento',
  complementOptionalSuffix: '(opcional)',
  complementPlaceholder: 'Sala, loja, bloco',
  neighborhoodLabel: 'Bairro',
  cityLabel: 'Cidade',
  stateLabel: 'UF',
  statePlaceholder: '–',
} as const

export const BILLING_HOLDER_COPY: Record<
  BillingHolderType,
  {
    optionLabel: string
    holderNameLabel: string
    holderNamePlaceholder: string
    taxIdLabel: string
    taxIdPlaceholder: string
  }
> = {
  individual: {
    optionLabel: 'Pessoa física',
    holderNameLabel: 'Nome completo',
    holderNamePlaceholder: 'Como consta no CPF',
    taxIdLabel: 'CPF',
    taxIdPlaceholder: '000.000.000-00',
  },
  company: {
    optionLabel: 'Pessoa jurídica',
    holderNameLabel: 'Razão social',
    holderNamePlaceholder: 'Como consta no CNPJ',
    taxIdLabel: 'CNPJ',
    taxIdPlaceholder: '00.000.000/0000-00',
  },
}

export const CHECKOUT_SUMMARY_COPY = {
  title: 'Confirme sua assinatura',
  description: 'Escolha como pagar e revise os dados.',
  closeLabel: 'Fechar',
  planConditions: 'Mensal · impostos inclusos · sem outras taxas',
  chargeTodayLabel: 'Cobrança hoje',
  nextChargeLabel: 'Próxima cobrança',
  trialLabel: 'Teste gratuito',
  paymentMethodGroupLabel: 'Forma de pagamento',
  securePaymentNote:
    'O pagamento é feito na página segura do Asaas. O Scoops não recebe dados de cartão nem credenciais bancárias.',
  acceptanceBeforeTerms: 'Li e aceito os ',
  acceptanceTermsLabel: 'Termos de Uso',
  acceptanceBetween: ' e a ',
  acceptancePrivacyLabel: 'Política de Privacidade',
  acceptanceAfterPrivacy: ' do Scoops.',
  backLabel: 'Voltar',
  submitLabel: 'Ir para pagamento',
  submittingLabel: 'Abrindo o Asaas…',
  pixNote:
    'Depois do primeiro Pix, autorize o débito no app do banco. Sem essa autorização, as próximas mensalidades chegam como Pix comum, para pagar a cada mês.',
} as const

export const PENDING_PAYMENT_COPY = {
  pillLabel: 'Aguardando confirmação',
  bannerTitle: 'O Asaas está analisando seu pagamento',
  paymentCardDescription: 'Os dados do cartão aparecem aqui depois da confirmação.',
  paymentCardPixDescription:
    'A autorização do Pix Automático aparece aqui depois da confirmação.',
  paymentChipLabel: 'Em análise',
  keptAccessTitle: 'Acesso completo mantido',
  blockedAccessTitle: 'Acesso liberado após a confirmação',
  blockedAccessDescription:
    'A loja continua bloqueada até o Asaas confirmar. Com a confirmação, todos os módulos voltam a abrir.',
} as const

export const ACTIVE_SUBSCRIPTION_COPY = {
  pillLabel: 'Assinatura ativa',
  nextChargeLabel: 'PRÓXIMA COBRANÇA',
  autoRenewalLabel: 'Renovação automática',
  manualPixRenewalLabel: 'Pagamento por Pix a cada mês',
} as const

export const CANCEL_SUBSCRIPTION_DIALOG_COPY = {
  title: 'Cancelar assinatura?',
  description: 'Interrompa a renovação ao fim do período já pago.',
  closeLabel: 'Fechar',
  accessDescription: 'Todos os recursos permanecem disponíveis',
  renewalLabel: 'RENOVAÇÃO',
  renewalStatus: 'Será cancelada',
  reasonLabel: 'Por que está cancelando? (opcional)',
  reasonPlaceholder: 'Selecione um motivo',
  keepLabel: KEEP_SUBSCRIPTION_LABEL,
  confirmLabel: 'Confirmar cancelamento',
  confirmingLabel: 'Cancelando…',
  pixWarning:
    'O Pix Automático também será cancelado e não volta, mesmo que você retome a assinatura depois.',
} as const

export const CANCELLATION_REASON_LABELS: Record<SubscriptionCancellationReason, string> =
  {
    [SubscriptionCancellationReason.TooExpensive]: 'O preço não cabe no orçamento',
    [SubscriptionCancellationReason.LowUsage]: 'Não estou usando o suficiente',
    [SubscriptionCancellationReason.MissingFeatures]: 'Faltam recursos de que preciso',
    [SubscriptionCancellationReason.ProductProblems]: 'Tive problemas com o Scoops',
    [SubscriptionCancellationReason.OtherSystem]: 'Vou usar outro sistema',
    [SubscriptionCancellationReason.BusinessClosing]: 'A sorveteria vai fechar ou pausar',
    [SubscriptionCancellationReason.Other]: 'Outro motivo',
  }

export const CANCELLATION_REASON_OPTIONS = Object.values(SubscriptionCancellationReason)

export const SCHEDULED_CANCELLATION_COPY = {
  pillLabel: 'Cancelamento agendado',
  accessUntilLabel: 'ACESSO ATÉ',
  accessUntilDescription:
    'Nenhuma nova cobrança será feita. Depois dessa data, os módulos operacionais serão bloqueados.',
  keepLabel: KEEP_SUBSCRIPTION_LABEL,
  keepingLabel: 'Mantendo…',
  consequenceDescription: `${BLOCKED_FEATURES_LABEL} ficam bloqueados. Assinatura e Minha conta continuam disponíveis, e todos os dados da loja ficam guardados. Você pode assinar de novo a qualquer momento.`,
} as const

export const OPEN_CHECKOUT_NOTICE_COPY = {
  title: 'Você tem um pagamento em aberto',
  continueLabel: 'Continuar pagamento',
} as const

export const CHECKOUT_RETURN_MESSAGES = {
  processing: {
    title: 'Estamos processando seu pagamento',
    description:
      'O Asaas ainda está confirmando o pagamento. Não é preciso pagar de novo.',
    actionLabel: REFRESH_STATUS_LABEL,
    hasTrialSentence: true,
  },
  confirmed: {
    title: 'Pagamento confirmado',
    hasTrialSentence: false,
  },
  declined: {
    title: 'Pagamento recusado',
    description:
      'Nenhum valor foi cobrado. Confira os dados do cartão ou escolha o Pix Automático.',
    actionLabel: 'Tentar novamente',
    hasTrialSentence: true,
  },
  cancelled: {
    title: 'Pagamento não concluído',
    description: 'Você saiu do pagamento antes de concluir e nada foi cobrado.',
    actionLabel: SUBSCRIBE_NOW_LABEL,
    hasTrialSentence: true,
  },
  expired: {
    title: 'O link de pagamento expirou',
    description:
      'A sessão de pagamento ficou aberta por tempo demais e nada foi cobrado. Inicie de novo para escolher cartão de crédito ou Pix Automático.',
    actionLabel: 'Iniciar novamente',
    hasTrialSentence: true,
  },
} as const

export const RETURN_MESSAGE_DISMISS_LABEL = 'Dispensar mensagem'

export function describeTrialRemaining(remainingDays: number) {
  const dayLabel = remainingDays === 1 ? '1 dia' : `${remainingDays} dias`

  return `Termina hoje (faltavam ${dayLabel})`
}

export function describeTrialContinues(trialEndDate: string) {
  return `Seu teste continua valendo até ${trialEndDate}.`
}

export function describePaymentConfirmed(nextChargeDate: string, chargeMethod: string) {
  return `Sua assinatura do Scoops Completo está ativa. A próxima cobrança será em ${nextChargeDate}, ${chargeMethod}.`
}

export function describePendingBanner(amount: string, paidWith: string) {
  return `O pagamento de ${amount} ${paidWith} foi feito e passa por uma análise de segurança. A assinatura fica ativa assim que o Asaas confirmar. Não pague de novo.`
}

export function describeLastCheckedAt(time: string) {
  return `Consultado às ${time}`
}

export function describeKeptAccess(trialEndDate: string) {
  return `Enquanto o Asaas analisa, a loja segue liberada até o fim do teste, em ${trialEndDate}. Com a confirmação, os dias restantes terminam e o ciclo mensal começa.`
}

export function describeOpenCheckoutNotice(
  methodLabel: string,
  otherMethodLabel: string,
  expiresAtTime: string,
) {
  return `Você começou a assinar com ${methodLabel}. O link do Asaas vale até ${expiresAtTime}; depois disso, nada é cobrado. Se pagar com ${otherMethodLabel}, esse link deixa de valer.`
}

export function describeAccessUntil(lastAccessDate: string) {
  return `Acesso até ${lastAccessDate}`
}

export function describeCancellationWarning(lastAccessDay: string) {
  return `Cancelar não exclui a sorveteria. Após ${lastAccessDay}, o acesso será bloqueado e os dados permanecerão preservados por 90 dias. Não há reembolso proporcional.`
}

export function describeCancellationScheduled(lastAccessDate: string) {
  return `Cancelamento agendado. Seu acesso continua até ${lastAccessDate}.`
}

export function describeCancellationRequest(requestDay: string, requestedByName: string) {
  const [firstName] = requestedByName.trim().split(/\s+/)

  return `Renovação cancelada em ${requestDay} por ${firstName} · sem reembolso proporcional`
}

export function describeAccessEndProgress(lastAccessShortDay: string) {
  return `Acesso até ${lastAccessShortDay} · não renova`
}

export function describeResumeNote(renewalDay: string, chargeMethod: string) {
  return `Ao manter a assinatura, a renovação de ${renewalDay} volta a valer ${chargeMethod}. Nada é cobrado agora.`
}

export function describeShortResumeNote(renewalDay: string, pixChargeMethod?: string) {
  const method = pixChargeMethod ? ` ${pixChargeMethod}` : ''

  return `A renovação de ${renewalDay} volta a valer${method}. Nada é cobrado agora.`
}

export function describeNoScheduledCharges(paymentDetail?: string) {
  return paymentDetail
    ? `${paymentDetail} · sem cobranças agendadas`
    : 'Sem cobranças agendadas'
}

export function describeConsequenceTitle(lastAccessDay: string) {
  return `O que acontece em ${lastAccessDay}`
}

export function describeSubscriptionKept(renewalDate: string) {
  return `Assinatura mantida. A renovação de ${renewalDate} volta a valer.`
}

export function describeSubscriptionEndedTitle(lastAccessDate: string) {
  return `Sua assinatura terminou em ${lastAccessDate}`
}

export function describeSubscriptionEndedReason(lastAccessDate: string) {
  return `A assinatura da sua loja terminou em ${lastAccessDate} após o cancelamento. Assine o Scoops Completo para voltar a usar ${BLOCKED_FEATURES_LABEL}. Seus dados continuam guardados.`
}
