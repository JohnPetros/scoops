import { BILLING_DATA_EDIT_LABEL } from '@/ui/billing/constants/billing-copy'
import { Button } from '@/ui/shadcn/button'
import { cn } from '@/ui/shared/lib/utils'
import { Icon } from '@/ui/shared/widgets/components/icon'

export type BillingDataEditButtonProps = {
  appearance: 'link' | 'outline'
  isDisabled: boolean
  onEdit: () => void
}

export const BillingDataEditButton = ({
  appearance,
  isDisabled,
  onEdit,
}: BillingDataEditButtonProps) => {
  const isOutline = appearance === 'outline'

  return (
    <Button
      className={cn(
        'shrink-0 font-extrabold',
        isOutline
          ? 'h-9 gap-1.5 rounded-lg px-3 text-xs font-bold'
          : 'h-11 border-transparent! px-1 text-[13px] text-primary hover:bg-transparent hover:underline sm:h-9',
      )}
      disabled={isDisabled}
      onClick={onEdit}
      type='button'
      variant={isOutline ? 'outline' : 'ghost'}
    >
      {isOutline ? <Icon className='size-3.5' name='pencil' /> : null}
      {BILLING_DATA_EDIT_LABEL}
    </Button>
  )
}
