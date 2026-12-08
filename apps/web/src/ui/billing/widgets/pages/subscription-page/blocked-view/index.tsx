import type { Ref } from 'react'

import { BLOCKED_FEATURES_LABEL } from '@/ui/billing/constants/billing-copy'
import { Alert, AlertDescription, AlertTitle } from '@/ui/shadcn/alert'
import { Icon, type IconName } from '@/ui/shared/widgets/components/icon'

import { OpenCheckoutNotice, type OpenCheckoutNoticeProps } from '../open-checkout-notice'
import { PlanCard } from '../plan-card'
import { SubscribeAction } from '../subscribe-action'

const PAYMENT_NOTES: readonly { icon: IconName; label: string }[] = [
  { icon: 'credit-card', label: 'Cartão de crédito' },
  { icon: 'qr-code', label: 'Pix Automático' },
  { icon: 'shield-check', label: 'Pagamento seguro pelo Asaas' },
]

export type BlockedViewProps = {
  monthlyPrice: string
  openCheckout?: OpenCheckoutNoticeProps
  planName: string
  subscribeButtonRef?: Ref<HTMLButtonElement>
  title: string
  onSubscribe: () => void
}

export const BlockedView = ({
  monthlyPrice,
  openCheckout,
  planName,
  subscribeButtonRef,
  title,
  onSubscribe,
}: BlockedViewProps) => {
  return (
    <>
      {openCheckout ? <OpenCheckoutNotice {...openCheckout} /> : null}
      <Alert className='flex items-start gap-2.5 rounded-[14px] border-danger-border! bg-danger-bg px-4 py-4 sm:gap-3.5 sm:px-[18px]'>
        <span className='mt-0.5 flex shrink-0 items-center justify-center text-danger sm:mt-0 sm:size-9 sm:rounded-[10px] sm:bg-card'>
          <Icon className='size-4 sm:size-[18px]' name='lock' />
        </span>
        <div className='flex min-w-0 flex-col gap-1'>
          <AlertTitle className='text-sm font-black text-danger sm:text-[15px]'>
            {title}
          </AlertTitle>
          <AlertDescription className='text-xs font-semibold leading-normal text-wrap text-foreground md:text-wrap'>
            {BLOCKED_FEATURES_LABEL} estão bloqueados. Seus dados continuam guardados.
            <span className='hidden sm:inline'>
              {' '}
              Assine para liberar tudo de novo, sem perder nada.
            </span>
          </AlertDescription>
        </div>
      </Alert>
      <PlanCard
        aside={
          <>
            <span className='hidden size-[38px] items-center justify-center rounded-xl bg-card text-primary sm:flex'>
              <Icon className='size-[19px]' name='lock-open' />
            </span>
            <div className='flex flex-col gap-1'>
              <p className='text-base font-black text-foreground sm:text-lg'>
                Libere sua loja
              </p>
              <p className='text-xs font-medium leading-[1.4] text-foreground'>
                O acesso volta em até 1 minuto depois que o pagamento for confirmado.
              </p>
            </div>
            {openCheckout ? null : (
              <SubscribeAction buttonRef={subscribeButtonRef} onSubscribe={onSubscribe} />
            )}
          </>
        }
        eyebrow='PLANO DISPONÍVEL'
        monthlyPrice={monthlyPrice}
        planName={planName}
      >
        <ul className='hidden flex-wrap gap-x-[22px] gap-y-2 sm:flex'>
          {PAYMENT_NOTES.map(({ icon, label }) => (
            <li
              className='flex items-center gap-[7px] text-xs font-bold text-muted-foreground'
              key={label}
            >
              <Icon className='size-3.5' name={icon} />
              {label}
            </li>
          ))}
        </ul>
      </PlanCard>
      <p className='text-xs font-semibold text-muted-foreground'>
        Continuam disponíveis: Minha conta.
      </p>
    </>
  )
}
