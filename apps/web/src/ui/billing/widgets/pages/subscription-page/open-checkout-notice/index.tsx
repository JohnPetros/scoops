import { OPEN_CHECKOUT_NOTICE_COPY } from '@/ui/billing/constants/billing-copy'
import { Button } from '@/ui/shadcn/button'
import { Icon, type IconName } from '@/ui/shared/widgets/components/icon'

export type OpenCheckoutNoticeProps = {
  description: string
  switchIcon: IconName
  switchLabel: string
  onContinue: () => void
  onSwitch: () => void
}

export const OpenCheckoutNotice = ({
  description,
  onContinue,
  onSwitch,
  switchIcon,
  switchLabel,
}: OpenCheckoutNoticeProps) => {
  return (
    <section
      aria-label={OPEN_CHECKOUT_NOTICE_COPY.title}
      className='flex flex-col gap-3.5 rounded-[14px] border bg-card p-4 sm:flex-row sm:items-center sm:gap-4 sm:px-[18px] sm:py-[18px]'
    >
      <div className='flex min-w-0 flex-1 items-start gap-3'>
        <span className='grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-primary'>
          <Icon className='size-5' name='clock' />
        </span>
        <div className='flex min-w-0 flex-1 flex-col gap-1'>
          <h2 className='text-[15px] font-black text-foreground'>
            {OPEN_CHECKOUT_NOTICE_COPY.title}
          </h2>
          <p className='max-w-[620px] text-[13px] leading-normal font-semibold text-muted-foreground'>
            {description}
          </p>
        </div>
      </div>
      <div className='flex shrink-0 flex-col-reverse gap-2 sm:flex-row sm:gap-2.5'>
        <Button
          className='h-12 w-full gap-[7px] rounded-xl bg-card px-[18px] sm:h-10 sm:w-auto sm:rounded-[10px]'
          onClick={onSwitch}
          type='button'
          variant='outline'
        >
          <Icon className='size-[15px]' name={switchIcon} />
          {/* The span escapes the global `font: inherit` rule for buttons. */}
          <span className='text-sm font-extrabold sm:text-[13px]'>{switchLabel}</span>
        </Button>
        <Button
          className='h-12 w-full gap-[7px] rounded-xl px-[18px] shadow-primary sm:h-10 sm:w-auto sm:rounded-[10px]'
          onClick={onContinue}
          type='button'
        >
          <Icon className='size-[15px]' name='arrow-up-right' />
          <span className='text-sm font-bold sm:text-[13px]'>
            {OPEN_CHECKOUT_NOTICE_COPY.continueLabel}
          </span>
        </Button>
      </div>
    </section>
  )
}
