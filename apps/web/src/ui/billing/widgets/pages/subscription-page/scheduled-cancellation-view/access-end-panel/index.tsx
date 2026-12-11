import type { Ref } from 'react'

import { SCHEDULED_CANCELLATION_COPY } from '@/ui/billing/constants/billing-copy'
import { BillingInlineAlert } from '@/ui/billing/widgets/components/billing-inline-alert'
import { Button } from '@/ui/shadcn/button'
import { Icon } from '@/ui/shared/widgets/components/icon'

export type AccessEndPanelProps = {
  accessEndDate: string
  alertMessage: string
  headingRef: Ref<HTMLHeadingElement>
  isResuming: boolean
  shortResumeNote: string
  onResume: () => void
}

export const AccessEndPanel = ({
  accessEndDate,
  alertMessage,
  headingRef,
  isResuming,
  shortResumeNote,
  onResume,
}: AccessEndPanelProps) => {
  return (
    <>
      <span className='hidden size-[38px] items-center justify-center rounded-xl bg-card text-primary sm:flex'>
        <Icon className='size-[19px]' name='calendar-x' />
      </span>
      <div className='flex flex-col gap-1'>
        <h3 className='flex flex-col gap-1 rounded-sm' ref={headingRef} tabIndex={-1}>
          <span className='text-[11px] font-black tracking-[1.1px] text-primary'>
            {SCHEDULED_CANCELLATION_COPY.accessUntilLabel}
          </span>{' '}
          <span className='text-base font-black text-foreground sm:text-lg'>
            {accessEndDate}
          </span>
        </h3>
        <p className='text-xs font-medium leading-[1.45] text-muted-foreground'>
          {SCHEDULED_CANCELLATION_COPY.accessUntilDescription}
        </p>
      </div>
      <BillingInlineAlert message={alertMessage} />
      <Button
        className='h-11 w-full shrink-0 gap-1.5 rounded-[10px] shadow-primary sm:h-10'
        disabled={isResuming}
        focusableWhenDisabled
        onClick={onResume}
        type='button'
      >
        <Icon
          className={isResuming ? 'size-3.5 animate-spin' : 'size-3.5'}
          name={isResuming ? 'loader' : 'rotate-ccw'}
        />
        <span className='text-sm font-extrabold sm:text-[13px]'>
          {isResuming
            ? SCHEDULED_CANCELLATION_COPY.keepingLabel
            : SCHEDULED_CANCELLATION_COPY.keepLabel}
        </span>
      </Button>
      <p className='text-center text-[11px] font-semibold text-muted-foreground sm:hidden'>
        {shortResumeNote}
      </p>
    </>
  )
}
