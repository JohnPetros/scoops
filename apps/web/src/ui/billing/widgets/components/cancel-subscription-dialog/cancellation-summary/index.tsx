import { CANCEL_SUBSCRIPTION_DIALOG_COPY } from '@/ui/billing/constants/billing-copy'

export type CancellationSummaryProps = {
  accessUntilTitle: string
}

export const CancellationSummary = ({ accessUntilTitle }: CancellationSummaryProps) => {
  return (
    <div className='flex shrink-0 items-center justify-between gap-3 rounded-lg border border-border-soft bg-muted px-3.5 py-[13px]'>
      <div className='flex min-w-0 flex-col gap-[3px]'>
        <p className='text-[13px] font-extrabold text-foreground'>{accessUntilTitle}</p>
        <p className='text-[11px] font-semibold text-muted-foreground'>
          {CANCEL_SUBSCRIPTION_DIALOG_COPY.accessDescription}
        </p>
      </div>
      <div className='flex shrink-0 flex-col items-end gap-0.5'>
        <p className='text-[10px] font-bold text-muted-foreground'>
          {CANCEL_SUBSCRIPTION_DIALOG_COPY.renewalLabel}
        </p>
        <p className='text-sm font-extrabold text-danger'>
          {CANCEL_SUBSCRIPTION_DIALOG_COPY.renewalStatus}
        </p>
      </div>
    </div>
  )
}
