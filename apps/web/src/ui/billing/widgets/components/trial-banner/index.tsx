import { buttonVariants } from '@/ui/shadcn/button'
import { Anchor } from '@/ui/shared/widgets/components/anchor'
import { Icon } from '@/ui/shared/widgets/components/icon'
import { cn } from '@/ui/shared/lib/utils'
import { useTrialBanner } from './use-trial-banner'

export const TrialBanner = () => {
  const { isVisible, remainingDaysLabel, trialEndDate } = useTrialBanner()

  if (!isVisible) return null

  return (
    <div
      className='flex flex-col gap-2.5 border-b bg-warning-soft px-4 py-3.5 sm:flex-row sm:items-center sm:gap-3.5 sm:px-6 sm:py-3 lg:px-9'
      role='status'
    >
      <div className='flex min-w-0 flex-1 items-start gap-2.5 sm:items-center sm:gap-3.5'>
        <Icon
          className='mt-0.5 size-4 shrink-0 text-warning sm:mt-0 sm:size-[18px]'
          name='hourglass'
        />
        <p className='min-w-0 text-[13px] font-semibold leading-snug text-warning'>
          <strong className='font-extrabold'>
            Seu teste termina em {remainingDaysLabel}, em {trialEndDate}.
          </strong>{' '}
          Assine para continuar
          <span className='hidden sm:inline'> usando todos os módulos</span> sem
          interrupção.
        </p>
      </div>
      <Anchor
        className={cn(
          buttonVariants(),
          'h-11 w-full gap-1.5 px-3.5 font-bold shadow-primary sm:h-9 sm:w-auto sm:text-[13px]',
        )}
        route='subscription'
        search={{ checkout: 'start' }}
      >
        <Icon className='size-3.5' name='sparkles' />
        Assinar agora
      </Anchor>
    </div>
  )
}
