import { CANCEL_SUBSCRIPTION_LABEL } from '@/ui/billing/constants/billing-copy'
import { Button } from '@/ui/shadcn/button'
import { cn } from '@/ui/shared/lib/utils'

// The label carries the type styles: the global `button` font rule outranks utilities.
const PLACEMENT_CLASS_NAMES = {
  panel: { button: 'hidden h-6 self-end px-0 sm:inline-flex', label: 'text-[11px]' },
  page: { button: 'h-11 self-center px-4 sm:hidden', label: 'text-sm' },
} as const

export type CancelSubscriptionButtonProps = {
  placement: keyof typeof PLACEMENT_CLASS_NAMES
  onClick: () => void
}

export const CancelSubscriptionButton = ({
  placement,
  onClick,
}: CancelSubscriptionButtonProps) => {
  const classNames = PLACEMENT_CLASS_NAMES[placement]

  return (
    <Button
      className={cn('border-0 text-danger', classNames.button)}
      onClick={onClick}
      type='button'
      variant={null}
    >
      <span className={cn('font-extrabold hover:underline', classNames.label)}>
        {CANCEL_SUBSCRIPTION_LABEL}
      </span>
    </Button>
  )
}
