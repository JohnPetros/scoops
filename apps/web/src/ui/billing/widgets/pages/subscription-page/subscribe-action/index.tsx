import { Button } from '@/ui/shadcn/button'
import { cn } from '@/ui/shared/lib/utils'
import { Icon } from '@/ui/shared/widgets/components/icon'

export type SubscribeActionProps = {
  notice: string
  onSubscribe: () => void
}

export const SubscribeAction = ({ notice, onSubscribe }: SubscribeActionProps) => {
  return (
    <div className='mt-auto flex flex-col'>
      <Button
        className='h-11 w-full gap-[7px] rounded-[10px] shadow-primary sm:h-10'
        onClick={onSubscribe}
      >
        <Icon className='size-3.5' name='sparkles' />
        {/* The span escapes the global `font: inherit` rule for buttons. */}
        <span className='text-sm font-bold sm:text-[13px]'>Assinar agora</span>
      </Button>
      {/* Stays mounted so that screen readers announce the text when it arrives. */}
      <p
        className={cn(
          'text-center text-xs font-semibold text-foreground',
          notice && 'mt-2',
        )}
        role='status'
      >
        {notice}
      </p>
    </div>
  )
}
