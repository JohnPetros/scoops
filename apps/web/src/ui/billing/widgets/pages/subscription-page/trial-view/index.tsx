import type { Ref } from 'react'

import { cn } from '@/ui/shared/lib/utils'
import { Icon } from '@/ui/shared/widgets/components/icon'

import { OpenCheckoutNotice, type OpenCheckoutNoticeProps } from '../open-checkout-notice'
import { PlanCard } from '../plan-card'
import { SubscribeAction } from '../subscribe-action'
import { TrialProgress, type TrialProgressProps } from '../trial-progress'

export type TrialViewProps = {
  endDate: string
  monthlyPrice: string
  openCheckout?: OpenCheckoutNoticeProps
  planName: string
  progress: TrialProgressProps
  subscribeButtonRef?: Ref<HTMLButtonElement>
  onSubscribe: () => void
}

export const TrialView = ({
  endDate,
  monthlyPrice,
  openCheckout,
  planName,
  progress,
  subscribeButtonRef,
  onSubscribe,
}: TrialViewProps) => {
  return (
    <>
      {openCheckout ? <OpenCheckoutNotice {...openCheckout} /> : null}
      <PlanCard
        aside={
          <>
            <span className='hidden size-[38px] items-center justify-center rounded-xl bg-card text-primary sm:flex'>
              <Icon className='size-[19px]' name='calendar-clock' />
            </span>
            <div className='flex flex-col gap-1'>
              <p className='text-[11px] font-black tracking-[1.1px] text-primary'>
                FIM DO TESTE
              </p>
              <p className='text-base font-black text-foreground sm:text-lg'>{endDate}</p>
              <p
                className={cn(
                  'text-xs font-medium leading-[1.45] text-foreground sm:font-semibold sm:text-muted-foreground',
                  progress.isEnding && 'font-semibold text-muted-foreground',
                )}
              >
                {progress.isEnding
                  ? 'Sem assinatura, os módulos operacionais serão bloqueados nessa data. Seus dados continuam guardados.'
                  : 'Nada é cobrado até você assinar.'}
              </p>
            </div>
            {openCheckout ? null : (
              <SubscribeAction buttonRef={subscribeButtonRef} onSubscribe={onSubscribe} />
            )}
            {progress.isEnding && (
              <p className='hidden items-center gap-[7px] text-xs font-bold text-primary sm:flex'>
                <Icon className='size-[13px]' name='shield-check' />
                Nada é cobrado até você assinar
              </p>
            )}
          </>
        }
        eyebrow='SEU PLANO'
        monthlyPrice={monthlyPrice}
        planName={planName}
      >
        <TrialProgress {...progress} />
      </PlanCard>
    </>
  )
}
