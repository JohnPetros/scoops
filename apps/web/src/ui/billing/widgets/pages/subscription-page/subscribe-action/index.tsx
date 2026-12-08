import type { Ref } from 'react'

import { Button } from '@/ui/shadcn/button'
import { Icon } from '@/ui/shared/widgets/components/icon'

export type SubscribeActionProps = {
  buttonRef?: Ref<HTMLButtonElement>
  onSubscribe: () => void
}

export const SubscribeAction = ({ buttonRef, onSubscribe }: SubscribeActionProps) => {
  return (
    <div className='mt-auto flex flex-col'>
      <Button
        className='h-11 w-full gap-[7px] rounded-[10px] shadow-primary sm:h-10'
        onClick={onSubscribe}
        ref={buttonRef}
        type='button'
      >
        <Icon className='size-3.5' name='sparkles' />
        {/* The span escapes the global `font: inherit` rule for buttons. */}
        <span className='text-sm font-bold sm:text-[13px]'>Assinar agora</span>
      </Button>
    </div>
  )
}
