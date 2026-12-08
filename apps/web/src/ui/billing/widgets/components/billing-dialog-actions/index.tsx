import { Button } from '@/ui/shadcn/button'
import { Icon, type IconName } from '@/ui/shared/widgets/components/icon'

export type BillingDialogActionsProps = {
  secondaryLabel: string
  submitLabel: string
  isBusy: boolean
  leadingIcon?: IconName
  trailingIcon?: IconName
  onSecondary: () => void
}

export const BillingDialogActions = ({
  isBusy,
  leadingIcon,
  onSecondary,
  secondaryLabel,
  submitLabel,
  trailingIcon,
}: BillingDialogActionsProps) => {
  return (
    <>
      <Button
        className='h-12 w-full shrink-0 rounded-[10px] text-sm font-bold sm:h-10 sm:w-auto sm:px-5 sm:text-[13px]'
        disabled={isBusy}
        onClick={onSecondary}
        type='button'
        variant='outline'
      >
        {secondaryLabel}
      </Button>
      <Button
        className='h-12 w-full shrink-0 gap-1.5 rounded-[10px] text-sm font-bold shadow-primary sm:h-10 sm:w-auto sm:px-5 sm:text-[13px]'
        disabled={isBusy}
        focusableWhenDisabled
        type='submit'
      >
        {leadingIcon ? (
          <Icon
            className={leadingIcon === 'loader' ? 'size-3.5 animate-spin' : 'size-3.5'}
            name={leadingIcon}
          />
        ) : null}
        {submitLabel}
        {trailingIcon ? <Icon className='size-3.5' name={trailingIcon} /> : null}
      </Button>
    </>
  )
}
