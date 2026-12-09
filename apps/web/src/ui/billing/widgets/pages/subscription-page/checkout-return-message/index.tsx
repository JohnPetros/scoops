import { Button } from '@/ui/shadcn/button'
import { cn } from '@/ui/shared/lib/utils'
import { Icon } from '@/ui/shared/widgets/components/icon'

import { StatusBanner } from '../status-banner'
import {
  type UseCheckoutReturnMessageParams,
  useCheckoutReturnMessage,
} from './use-checkout-return-message'

export type CheckoutReturnMessageProps = UseCheckoutReturnMessageParams

export const CheckoutReturnMessage = (props: CheckoutReturnMessageProps) => {
  const { message, messageRef, dismissLabel, handleAction, handleDismiss } =
    useCheckoutReturnMessage(props)

  if (!message) return null

  const { actionIcon, actionLabel, description, icon, role, title, tone } = message
  const isPrimaryAction = tone !== 'info'

  return (
    <StatusBanner
      actions={
        actionLabel ? (
          <Button
            className={cn(
              'h-12 w-full gap-[7px] rounded-xl px-[18px] sm:h-10 sm:w-auto sm:rounded-[10px]',
              isPrimaryAction ? 'shadow-primary' : 'bg-card',
            )}
            onClick={handleAction}
            type='button'
            variant={isPrimaryAction ? 'default' : 'outline'}
          >
            {actionIcon ? <Icon className='size-[15px]' name={actionIcon} /> : null}
            {/* The span escapes the global `font: inherit` rule for buttons. */}
            <span className='text-sm font-bold sm:text-[13px]'>{actionLabel}</span>
          </Button>
        ) : null
      }
      bannerRef={messageRef}
      description={description}
      dismissLabel={dismissLabel}
      icon={icon}
      onDismiss={handleDismiss}
      role={role}
      title={title}
      tone={tone}
    />
  )
}
