import { Button } from '@/ui/shadcn/button'
import { Icon } from '@/ui/shared/widgets/components/icon'

export type BillingErrorStateProps = {
  message: string
  onRetry: () => void
}

export const BillingErrorState = ({ message, onRetry }: BillingErrorStateProps) => {
  return (
    <div
      className='flex flex-col items-center gap-4 rounded-2xl border bg-card px-5 py-10 text-center'
      role='alert'
    >
      <span className='flex size-[52px] items-center justify-center rounded-[14px] bg-danger-soft text-danger'>
        <Icon className='size-6' name='triangle-alert' />
      </span>
      <p className='text-sm font-semibold text-foreground'>{message}</p>
      <Button className='h-11 w-full px-4 sm:h-10 sm:w-auto' onClick={onRetry}>
        <Icon className='size-4' name='refresh' />
        {/* The span escapes the global `font: inherit` rule for buttons. */}
        <span className='text-sm font-bold sm:text-[13px]'>Tentar novamente</span>
      </Button>
    </div>
  )
}
